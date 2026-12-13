/* ===== الإشعارات: بانر داخل التطبيق + صوت + اهتزاز + إشعار الجهاز (عند السماح) ===== */
const Notify = {
  seen: null, uid: null, ac: null,
  /* الأحداث الحالية الخاصة بالمستخدم: كل حدث له مفتاح ثابت حتى لا يتكرر */
  events(me) {
    const d = DB.data, out = [], since = now() - DAY;
    const tgt = me.role === 'rider' ? 'riders' : me.role === 'captain' ? 'captains' : 'admins';
    for (const n of d.notifs) if ((n.target === 'all' && me.role !== 'admin') || n.target === tgt || n.target === me.id) out.push({ key: 'n:' + n.id, title: n.title, body: n.body, kind: 'admin' });
    if (me.role === 'rider') {
      for (const t of d.trips) {
        if (t.riderId !== me.id || t.createdAt < since) continue;
        const c = U(t.captainId), car = c ? `${c.car?.model || ''} • ${c.car?.plate || ''}` : '';
        const M = {
          accepted: ['تم قبول طلبك ✅', `الكابتن ${c?.name || ''} في الطريق إليك • ${car}`],
          arrived: ['الكابتن وصل 🚖', `${c?.name || 'الكابتن'} بانتظارك عند نقطة الانطلاق • ${c?.car?.model || ''} ${c?.car?.plate || ''}`],
          ongoing: ['بدأت الرحلة', t.to ? `في الطريق إلى ${t.to.name}` : 'رحلة بدون وجهة، العداد يعمل'],
          completed: ['وصلت بالسلامة 🎉', `المبلغ الإجمالي ${JOD(cashOf(t.fare))} نقداً • قيّم رحلتك مع ${c?.name || 'الكابتن'}`],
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
          out.push({ key: t.id + ':offer:' + Math.round(t.offer.at), title: 'طلب رحلة جديد 🔔', body: `${r?.name || 'راكب'} • من ${t.from.name}${t.to ? ' إلى ' + t.to.name : ' (بدون وجهة)'}${t.to ? ' • ' + JOD(t.est.total) : ''}`, kind: 'ring' });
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
    el.innerHTML = `<div class="nb-h"><img class="nb-ic" src="icons/${APP === 'captain' ? 'captain' : APP === 'admin' ? 'admin' : 'rider'}-192.png" alt=""><b>${APP_NAME}</b><small>الآن</small></div><b class="nb-t">${esc(e.title)}</b><p>${esc(e.body)}</p>`;
    el.onclick = () => { this.open(e); this.hide(el); };
    let y0 = null; el.addEventListener('pointerdown', ev => { y0 = ev.clientY; }); el.addEventListener('pointerup', ev => { if (y0 != null && y0 - ev.clientY > 25) { ev.stopPropagation(); this.hide(el); } y0 = null; });
    bar.prepend(el); while (bar.children.length > 3) bar.lastChild.remove();
    setTimeout(() => this.hide(el), e.kind === 'ring' ? 15000 : e.kind === 'alert' || e.kind === 'admin' ? 9000 : 6000);
    if (e.kind === 'ring') this.startRing(); else { this.sound(e.kind); try { navigator.vibrate && navigator.vibrate(e.kind === 'alert' || e.kind === 'admin' ? [200, 80, 200] : 120); } catch (err) { } }
    if (document.hidden) this.system(e);
  },
  hide(el) { if (!el.isConnected) return; el.classList.add('out'); setTimeout(() => el.remove(), 260); },
  open(e) {
    if (e.page && App.mod === Admin) return Admin.show(e.page);
    if (e.chat) { const t = DB.data.trips.find(x => x.id === e.trip); if (t) return chat(t, e.chat); }
    if (App.mod && App.mod.st && App.mod.st.tab !== 'home' && (e.trip || e.kind === 'alert')) { const b = $('[data-tab="home"]'); b && b.click(); }
  },
  /* الأصوات (بدون ملفات): عالية وواضحة، مع ضاغط صوت حتى ما تتشوه */
  unlock() {
    try {
      // على iPhone: خلي الصوت يطلع حتى لو الجهاز على الصامت
      try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) { }
      if (!this.ac) { this.ac = new (window.AudioContext || window.webkitAudioContext)(); const c = this.ac.createDynamicsCompressor(); c.threshold.value = -10; c.ratio.value = 4; this.out = this.ac.createGain(); this.out.gain.value = 1.4; this.out.connect(c).connect(this.ac.destination); }
      if (this.ac.state !== 'running') {
        const r = this.ac.resume(); r && r.then && r.then(() => this.refreshUI()).catch(() => { });
        // صوت فاضي قصير جوّا الكبسة: هيك Safari بيفتح الصوت فعلياً
        const b = this.ac.createBuffer(1, 1, 22050), src = this.ac.createBufferSource(); src.buffer = b; src.connect(this.ac.destination); src.start(0);
      }
    } catch (e) { }
  },
  get ready() { return !!(this.ac && this.ac.state === 'running'); },
  refreshUI() { try { App.mod && App.mod.refresh && App.mod.refresh(); } catch (e) { } },
  test() { this.unlock(); setTimeout(() => this.ringBurst(), 60); },
  beep(f, at, len, type, vol) {
    const ac = this.ac, o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.setValueAtTime(vol, t + len * .7); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + len + .02);
  },
  // نغمة كل نوع إشعار
  TONES: {
    alert: { notes: [880, 1175, 880, 1175, 1568], gap: .15, len: .14, type: 'triangle', vol: .9 },   // الكابتن وصل
    msg: { notes: [1046, 1318, 1568], gap: .12, len: .12, type: 'triangle', vol: .8 },               // رسالة
    admin: { notes: [784, 988, 1175, 1568], gap: .16, len: .2, type: 'triangle', vol: .85 },        // إشعار من الإدارة
    info: { notes: [988, 1318], gap: .15, len: .16, type: 'triangle', vol: .8 },                     // تحديث رحلة
  },
  sound(kind) {
    const ac = this.ac; if (!ac || ac.state !== 'running') return;
    const T = this.TONES[kind]; if (!T) return;
    T.notes.forEach((f, i) => { this.beep(f, i * T.gap, T.len, T.type, T.vol); this.beep(f * 2, i * T.gap, T.len * .8, 'sine', T.vol * .25); });
  },
  /* رنّة طلب الرحلة عند الكابتن: عالية ومزعجة شوي، وبتضل ترن لحد ما يقبل أو يرفض */
  ringOn: false,
  ringBurst() {
    if (this.ac && this.ac.state === 'running') for (let k = 0; k < 8; k++) this.beep(k % 2 ? 1046 : 1568, k * .11, .1, 'square', .55);
    try { navigator.vibrate && navigator.vibrate([400, 120, 400, 120, 400]); } catch (e) { }
  },
  startRing() { if (this.ringOn) return; this.ringOn = true; this.ringBurst(); this.ringIv = setInterval(() => this.ringBurst(), 1500); },
  stopRing() { document.querySelectorAll('#nbar .nb.ring').forEach(el => this.hide(el)); if (!this.ringOn) return; this.ringOn = false; clearInterval(this.ringIv); try { navigator.vibrate && navigator.vibrate(0); } catch (e) { } },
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
    const opt = { body: e.body, icon: `icons/${APP}-192.png`, badge: `icons/${APP}-192.png`, tag: e.key || String(now()), lang: 'ar', dir: 'rtl', renotify: true, requireInteraction: e.kind === 'ring', vibrate: e.kind === 'ring' ? [400, 120, 400, 120, 400] : [200, 80, 200] };
    try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) return reg.showNotification(e.title, opt); new Notification(e.title, opt); } catch (err) { }
  },
};
['pointerdown', 'touchend', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, () => Notify.unlock(), { passive: true, capture: true }));
document.addEventListener('visibilitychange', () => { if (!document.hidden && Notify.ac && Notify.ac.state !== 'running') try { Notify.ac.resume().then(() => Notify.refreshUI()).catch(() => { }); } catch (e) { } });
