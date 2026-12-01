/* ===== الإشعارات: بانر داخل التطبيق + صوت + اهتزاز + إشعار الجهاز (عند السماح) ===== */
const Notify = {
  seen: null, uid: null, ac: null,
  /* الأحداث الحالية الخاصة بالمستخدم: كل حدث له مفتاح ثابت حتى لا يتكرر */
  events(me) {
    const d = DB.data, out = [], since = now() - DAY;
    const tgt = me.role === 'rider' ? 'riders' : me.role === 'captain' ? 'captains' : 'admins';
    for (const n of d.notifs) if (n.target === 'all' || n.target === tgt || n.target === me.id) out.push({ key: 'n:' + n.id, title: n.title, body: n.body, kind: 'info' });
    if (me.role === 'rider') {
      for (const t of d.trips) {
        if (t.riderId !== me.id || t.createdAt < since) continue;
        const c = U(t.captainId), car = c ? `${c.car?.model || ''} • ${c.car?.plate || ''}` : '';
        const M = {
          accepted: ['تم قبول طلبك ✅', `الكابتن ${c?.name || ''} في الطريق إليك • ${car}`],
          arrived: ['الكابتن وصل 🚖', `${c?.name || 'الكابتن'} بانتظارك عند نقطة الانطلاق • رمز الرحلة ${t.pin}`],
          ongoing: ['بدأت الرحلة', t.to ? `في الطريق إلى ${t.to.name}` : 'رحلة بدون وجهة، العداد يعمل'],
          completed: ['وصلت بالسلامة 🎉', `المبلغ ${JOD(t.fare?.total || 0)}${t.cashDue > 0 ? ' نقداً' : ''} • قيّم رحلتك مع ${c?.name || 'الكابتن'}`],
          cancelled: t.cancelledBy !== 'rider' ? ['تم إلغاء الرحلة', t.cancelNote || (t.cancelledBy === 'captain' ? 'ألغى الكابتن الرحلة، يمكنك الطلب مجدداً' : 'ألغيت الرحلة')] : null,
        }[t.status];
        if (M) out.push({ key: t.id + ':' + t.status, title: M[0], body: M[1], kind: t.status === 'arrived' ? 'alert' : 'info', trip: t.id });
        (t.chat || []).forEach((m, i) => { if (m.from === 'captain' && m.at <= now()) out.push({ key: t.id + ':chat:' + i, title: `رسالة من الكابتن ${c?.name || ''}`, body: m.text, kind: 'msg', trip: t.id, chat: 'rider' }); });
      }
    }
    if (me.role === 'captain') {
      for (const t of d.trips) {
        if (t.createdAt < since) continue;
        const r = U(t.riderId);
        if (t.status === 'searching' && t.offer && t.offer.cid === me.id && now() < t.offer.exp)
          out.push({ key: t.id + ':offer:' + Math.round(t.offer.at), title: 'طلب رحلة جديد 🔔', body: `${r?.name || 'راكب'} • من ${t.from.name}${t.to ? ' إلى ' + t.to.name : ' (بدون وجهة)'}${t.to ? ' • ' + JOD(t.est.total) : ''}`, kind: 'alert' });
        if (t.captainId !== me.id) continue;
        if (t.status === 'cancelled' && t.cancelledBy !== 'captain') out.push({ key: t.id + ':cancelled', title: 'تم إلغاء الرحلة', body: t.cancelledBy === 'rider' ? `ألغى ${r?.name || 'الراكب'} الرحلة${t.fare?.cancelFee ? ' • أضيف تعويض لمحفظتك' : ''}` : 'ألغيت الرحلة من الإدارة', kind: 'info' });
        (t.chat || []).forEach((m, i) => { if (m.from === 'rider') out.push({ key: t.id + ':chat:' + i, title: `رسالة من ${r?.name || 'الراكب'}`, body: m.text, kind: 'msg', trip: t.id, chat: 'captain' }); });
      }
    }
    if (me.role === 'admin') {
      for (const u of d.users) if (u.status === 'pending') out.push({ key: 'p:' + u.id, title: 'طلب تسجيل كابتن جديد', body: `${u.name} • ${u.car?.model || ''}`, kind: 'info', page: 'approvals' });
      for (const t of d.topups) if (t.status === 'pending') out.push({ key: 't:' + t.id, title: 'طلب شحن محفظة', body: `${U(t.userId)?.name || ''} • ${JOD(t.amount)} عبر ${t.method}`, kind: 'info', page: 'topups' });
      for (const m of d.inbox) if (!m.read) out.push({ key: 'm:' + m.id, title: `رسالة دعم من ${U(m.userId)?.name || 'مستخدم'}`, body: m.text, kind: 'msg', page: 'inbox' });
      for (const r of d.resets) if (r.status === 'pending') out.push({ key: 'r:' + r.id, title: 'طلب استعادة كلمة مرور', body: r.phone, kind: 'info', page: 'resets' });
    }
    return out;
  },
  check() {
    const me = App.me(); if (!me) { this.seen = null; return; }
    if (this.uid !== me.id) { this.uid = me.id; this.seen = null; }
    const ev = this.events(me);
    if (!this.seen) { this.seen = new Set(ev.map(e => e.key)); return; } // أول تحميل: لا نعرض القديم
    for (const e of ev) if (!this.seen.has(e.key)) { this.seen.add(e.key); this.show(e); }
  },
  show(e) {
    let bar = $('#nbar'); if (!bar) { bar = document.createElement('div'); bar.id = 'nbar'; document.body.appendChild(bar); }
    const el = document.createElement('div'); el.className = 'nb ' + e.kind; el.setAttribute('role', 'alert');
    el.innerHTML = `<div class="nb-h"><i class="nb-ic">Q</i><b>${APP_NAME}</b><small>الآن</small></div><b class="nb-t">${esc(e.title)}</b><p>${esc(e.body)}</p>`;
    el.onclick = () => { this.open(e); this.hide(el); };
    let y0 = null; el.addEventListener('pointerdown', ev => { y0 = ev.clientY; }); el.addEventListener('pointerup', ev => { if (y0 != null && y0 - ev.clientY > 25) { ev.stopPropagation(); this.hide(el); } y0 = null; });
    bar.prepend(el); while (bar.children.length > 3) bar.lastChild.remove();
    setTimeout(() => this.hide(el), e.kind === 'alert' ? 9000 : 6000);
    this.sound(e.kind); try { navigator.vibrate && navigator.vibrate(e.kind === 'alert' ? [180, 80, 180] : 120); } catch (err) { }
    if (document.hidden) this.system(e);
  },
  hide(el) { if (!el.isConnected) return; el.classList.add('out'); setTimeout(() => el.remove(), 260); },
  open(e) {
    if (e.page && App.mod === Admin) return Admin.show(e.page);
    if (e.chat) { const t = DB.data.trips.find(x => x.id === e.trip); if (t) return chat(t, e.chat); }
    if (App.mod && App.mod.st && App.mod.st.tab !== 'home' && (e.trip || e.kind === 'alert')) { const b = $('[data-tab="home"]'); b && b.click(); }
  },
  /* صوت تنبيه قصير بدون ملفات */
  unlock() { try { if (!this.ac) this.ac = new (window.AudioContext || window.webkitAudioContext)(); if (this.ac.state === 'suspended') this.ac.resume(); } catch (e) { } },
  sound(kind) {
    const ac = this.ac; if (!ac || ac.state !== 'running') return;
    const notes = kind === 'alert' ? [880, 1175, 880, 1175] : kind === 'msg' ? [1046, 1318] : [988];
    notes.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .16; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.25, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .15); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .16); });
  },
  /* إشعار نظام الجهاز (عندما يكون التطبيق بالخلفية) */
  get supported() { return 'Notification' in window; },
  async enable() {
    if (!this.supported) return toast('جهازك لا يدعم الإشعارات من المتصفح. على iPhone أضف التطبيق للشاشة الرئيسية أولاً.', 'bad');
    const p = await Notification.requestPermission();
    toast(p === 'granted' ? 'تم تفعيل الإشعارات على جهازك' : 'لم يتم السماح بالإشعارات', p === 'granted' ? 'ok' : 'bad');
    if (p === 'granted') this.system({ title: 'الإشعارات مفعّلة ✅', body: 'رح توصلك تنبيهات الرحلات والرسائل هون.' });
    return p;
  },
  async system(e) {
    if (!this.supported || Notification.permission !== 'granted') return;
    const opt = { body: e.body, icon: `icons/${APP}-192.png`, badge: `icons/${APP}-192.png`, tag: e.key || String(now()), lang: 'ar', dir: 'rtl' };
    try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) return reg.showNotification(e.title, opt); new Notification(e.title, opt); } catch (err) { }
  },
};
['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => Notify.unlock(), { passive: true }));
