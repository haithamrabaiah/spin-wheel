/* ===== لوحة الإدارة: مركز العمليات، تفاصيل الرحلة، تسجيل كابتن/راكب، حجز رحلة، سجل العمليات ===== */
const tripNo = t => '#' + (Math.abs([...String(t.id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)) % 90000 + 10000);
const secs = ms => { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? s + 'ث' : Math.floor(s / 60) + 'د ' + (s % 60) + 'ث'; };
const hhmm = t => t ? new Date(t).toLocaleString('ar-JO', { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'numeric' }) : '-';
function audit(db, act, detail = '') { db.audit = db.audit || []; db.audit.unshift({ id: uid(), at: now(), by: App.me()?.name || 'الإدارة', act, detail }); if (db.audit.length > 500) db.audit.length = 500; }

Object.assign(Admin, {
  /* ---------- مركز العمليات: خريطة الكباتن + الرحلات الجارية ---------- */
  p_live() {
    const d = DB.data, L = d.trips.filter(t => ACTIVE.includes(t.status));
    const caps = d.users.filter(u => u.role === 'captain' && isOnline(u)), freeN = caps.filter(c => !busy(c.id)).length;
    const waitN = L.filter(t => t.status === 'searching').length;
    this.after = () => this.mkMap('liveMap', 'ops');
    const row = t => { const r = U(t.riderId), c = U(t.captainId), wait = t.status === 'searching' ? `<b class="num warn-t" data-since="${t.createdAt}">${secs(now() - t.createdAt)}</b>` : `<span class="num mute">${t.acceptedAt ? secs(t.acceptedAt - t.createdAt) : '-'}</span>`;
      return `<tr data-tripv="${t.id}"><td><span class="tno num">${tripNo(t)}</span><div class="sm">${esc(r?.name || '-')}</div></td><td class="route"><b>${esc(t.from.name)}</b><div class="mute sm">← ${t.to ? esc(t.to.name) : 'بدون وجهة'}</div></td><td class="num sm">${hhmm(t.createdAt)}</td><td>${wait}</td><td class="sm">${c ? esc(c.name) : '<span class="mute">—</span>'}</td><td class="sm mute nowrap">عروض: <b class="num">${t.offerN || 0}</b> • رفضت: <b class="num">${t.rejN || 0}</b></td><td class="num nowrap"><b>${JOD(t.fare?.total ?? t.est?.total ?? 0)}</b></td><td>${pill(t.status)}</td><td><button class="chip" data-tripv="${t.id}">التفاصيل</button></td></tr>`; };
    return `<div class="opsk"><div class="card st"><small><i class="dot g"></i> كابتن متاح</small><b class="num">${freeN}</b></div><div class="card st"><small><i class="dot o"></i> في رحلة</small><b class="num">${caps.length - freeN}</b></div><div class="card st"><small><i class="dot br"></i> طلبات تنتظر</small><b class="num">${waitN}</b></div><div class="card st"><small>رحلات نشطة</small><b class="num lime-t">${L.length}</b></div></div>
    <div class="card mapc"><div class="mapbox ops" id="liveMap"></div><div class="lg2"><span><i class="dot g"></i> متاح</span><span><i class="dot o"></i> في رحلة</span><span><i class="dot br"></i> طلب ينتظر كابتن</span><span><i class="dot heat"></i> أماكن طلبات اليوم</span></div></div>
    <div class="row between wrap"><h3>الرحلات الجارية</h3><div class="row gap"><button class="btn lime sm" data-page="book">${ic('plus', 16)} حجز رحلة لراكب</button></div></div>
    ${L.length ? `<div class="tbl ops"><table><thead><tr><th>الزبون</th><th>المسار</th><th>وقت الطلب</th><th>انتظار</th><th>الكابتن</th><th>عروض</th><th>الأجرة</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>${L.map(row).join('')}</tbody></table></div>` : `<div class="empty">${ic('radio', 40)}<p>لا توجد رحلات جارية الآن</p></div>`}`;
  },
  opsTick() { $$('[data-since]').forEach(el => { el.textContent = secs(now() - +el.dataset.since); }); },
  mapOps(m, d, pts) {
    const caps = d.users.filter(u => u.role === 'captain' && isOnline(u) && u.loc && (u.bot || locFresh(u.locAt || u.lastSeen, 10 * 60000)));
    caps.forEach(c => { m.set('c' + c.id, c.loc, busy(c.id) ? 'carB' : 'carA', c.name); pts.push(c.loc); }); m.keep('c', caps.map(c => 'c' + c.id));
    const wait = d.trips.filter(t => t.status === 'searching'); wait.forEach(t => { m.set('q' + t.id, t.from, 'req'); pts.push(t.from); }); m.keep('q', wait.map(t => 'q' + t.id));
    m.heat(Heat.points()); // الخريطة الحرارية: أماكن طلبات اليوم
  },
  /* ---------- صفحة تفاصيل الرحلة ---------- */
  openTrip(id, from) { this.st.tripId = id; this.st.back = from || (this.st.page !== 'tripv' ? this.st.page : this.st.back) || 'live'; this.show('tripv'); },
  p_tripv() {
    const t = DB.data.trips.find(x => x.id === this.st.tripId); if (!t) return `<div class="empty">الرحلة غير موجودة</div>`;
    const r = U(t.riderId), c = U(t.captainId), act = ACTIVE.includes(t.status);
    this.after = () => { if (this.mapTrip0 !== t.id && this.map && this.mapId === 'tripMap') { this.map.destroy(); this.map = null; } if (this.mkMap('tripMap', 'trip')) { this.mapTrip0 = t.id; this.drawTripRoute(t); } };
    const person = (u, role) => u ? `<div class="card pcard"><div class="row gap"><div class="av">${esc(u.name[0])}</div><div class="grow"><small class="mute">${role}</small><b>${esc(u.name)}</b><div class="num mute sm">${esc(u.origPhone || u.phone)}</div>${u.car ? `<div class="sm mute">${esc(u.car.model || '')} • ${esc(u.car.color || '')} • <span class="num">${esc(u.car.plate || '')}</span></div>` : ''}</div><a class="icbtn" href="tel:${esc(u.phone)}" aria-label="اتصال">${ic('phone', 18)}</a><button class="icbtn" data-msg="${u.id}" aria-label="رسالة">${ic('msg', 18)}</button></div></div>` : `<div class="card pcard mute">${role}: لم يتم التعيين بعد</div>`;
    const tl = [['تم الطلب', t.createdAt], ['قبول الكابتن', t.acceptedAt], ['وصول الكابتن', t.arrivedAt], ['بدء الرحلة', t.startAt], [t.status === 'cancelled' ? 'الإلغاء' : 'انتهاء الرحلة', t.endAt]];
    return `<button class="lnk backl" data-a="tripBack">${ic('chevL', 18)} رجوع</button>
    <div class="card mapc"><div class="mapbox trip" id="tripMap"></div></div>
    <div class="card row between wrap tsum"><span class="tno num">${tripNo(t)}</span>${pill(t.status)}<span class="pill">${t.pay === 'wallet' ? 'محفظة' : 'نقداً'}</span><b class="num big">${JOD(t.fare?.total ?? t.est?.total ?? 0)}</b></div>
    ${t.status === 'searching' ? `<div class="alert warn">بانتظار كابتن منذ <b class="num" data-since="${t.createdAt}">${secs(now() - t.createdAt)}</b> • عروض: <b class="num">${t.offerN || 0}</b> • رفضت: <b class="num">${t.rejN || 0}</b></div>` : ''}
    <div class="card"><div class="row gap ftrow">${ic('pin', 18)}<div><small class="mute">من</small><b>${esc(t.from.name)}</b></div></div><hr><div class="row gap ftrow">${ic('nav', 18)}<div><small class="mute">إلى</small><b>${t.to ? esc(t.to.name) : 'بدون وجهة'}</b></div></div>${t.est?.km ? `<hr><div class="row between mute sm"><span>المسافة التقديرية</span><b class="num">${n3(t.km || t.est.km)} كم</b></div>` : ''}</div>
    ${person(r, 'الراكب')}${person(c, 'الكابتن')}
    <div class="card"><b>مراحل الرحلة</b><ol class="tline">${tl.map(([n, at]) => `<li class="${at ? 'done' : ''}"><span>${n}</span><small class="num mute">${at ? hhmm(at) : '—'}</small></li>`).join('')}</ol></div>
    ${t.fare ? `<div class="card">${fareRows(t.fare, t.status === 'cancelled', 'admin', t)}</div>` : ''}
    ${t.bookedBy ? `<p class="mute sm">تم الحجز من الإدارة بواسطة ${esc(t.bookedBy)}</p>` : ''}
    ${act ? `<div class="acts big">${['searching', 'accepted', 'arrived'].includes(t.status) ? `<button class="btn lime" data-op="assign">${ic('userCheck', 18)} ${t.status === 'searching' ? 'تعيين كابتن' : 'تغيير الكابتن'}</button>` : ''}${['arrived', 'ongoing'].includes(t.status) && c ? `<button class="btn ghost" data-op="finish">${ic('check', 18)} إنهاء الرحلة</button>` : ''}<button class="btn ghost red" data-op="cancel">${ic('x', 18)} إلغاء الرحلة</button></div>` : ''}`;
  },
  async drawTripRoute(t) {
    const m = this.map; if (!m) return;
    m.set('tp', t.from, 'pickup'); if (t.to) m.set('td', t.to, 'drop');
    const pts = [t.from, t.to, t.capLoc].filter(Boolean); setTimeout(() => m.fit(pts, { top: 30, minKm: 1 }), 80);
    if (t.to) { try { const r = await Geo.route(t.from, t.to); if (this.map === m && this.st.page === 'tripv') m.line('rt', r.path, 'route'); } catch (e) { } }
  },
  mapTrip(m, d) { const t = d.trips.find(x => x.id === this.st.tripId); if (!t) return; const c = U(t.captainId); m.set('tc', ACTIVE.includes(t.status) && c && c.loc ? (t.capLoc || c.loc) : null, 'carB'); },
  async tripOp(op) {
    const id = this.st.tripId, t = DB.data.trips.find(x => x.id === id); if (!t) return;
    if (op === 'cancel') { if (!(await ask('إلغاء الرحلة؟', 'بدون أي رسوم على الراكب أو الكابتن.', 'إلغاء الرحلة', true))) return; DB.tx(db => { const tr = db.trips.find(x => x.id === id); Engine.cancelIn(db, tr, 'admin', 'ألغيت من الإدارة'); audit(db, 'إلغاء رحلة', tripNo(tr)); }); toast('تم إلغاء الرحلة'); return this.render(true); }
    if (op === 'finish') { if (!(await ask('إنهاء الرحلة؟', 'بتنحسب الأجرة حسب المسافة وبتنتهي الرحلة.', 'إنهاء الرحلة'))) return; DB.tx(db => { const tr = db.trips.find(x => x.id === id); const c = db.users.find(u => u.id === tr.captainId); Engine.completeIn(db, tr, { ...(tr.capLoc || c?.loc || tr.from), name: 'نقطة النزول' }); audit(db, 'إنهاء رحلة من الإدارة', tripNo(tr)); }); toast('تم إنهاء الرحلة', 'ok'); return this.render(true); }
    if (op === 'assign') return this.assignSheet(t);
  },
  assignSheet(t) {
    const L = DB.data.users.filter(u => u.role === 'captain' && u.status === 'active' && isOnline(u) && u.loc && u.id !== t.captainId && !busy(u.id)).map(u => ({ u, km: hav(u.loc, t.from) })).sort((a, b) => a.km - b.km);
    const s = sheet(L.length ? `<p class="mute sm">الكباتن المتاحين الآن، الأقرب أولاً</p>${L.map(({ u, km }) => `<div class="card li"><div><b>${esc(u.name)}</b><small class="mute">${esc(u.car?.model || '')} • <span class="num">${km.toFixed(1)} كم</span> عن الراكب</small></div><div class="row gap"><button class="chip" data-as="offer" data-id="${u.id}">إرسال الطلب</button><button class="chip ok" data-as="force" data-id="${u.id}">تعيين مباشر</button></div></div>`).join('')}<p class="mute sm">«إرسال الطلب»: بيرن عند الكابتن وبيقرر يقبل أو يرفض. «تعيين مباشر»: الرحلة بتصير إله فوراً.</p>` : `<div class="empty">ما في كباتن متاحين ومتصلين الآن</div>`, { title: 'تعيين كابتن' });
    $$('[data-as]').forEach(b => b.onclick = () => { const cid = b.dataset.id, force = b.dataset.as === 'force';
      DB.tx(db => { const tr = db.trips.find(x => x.id === t.id), cap = db.users.find(u => u.id === cid); if (!tr || !ACTIVE.includes(tr.status) || !cap) return;
        if (tr.captainId && tr.captainId !== cid) { notify(db, tr.captainId, 'تم تحويل الرحلة', 'حوّلت الإدارة الرحلة لكابتن آخر.'); tr.declined = [...(tr.declined || []), tr.captainId]; tr.captainId = null; tr.status = 'searching'; tr.leg = null; tr.legKey = null; }
        if (force) { Engine.acceptIn(db, tr, cap); notify(db, cid, 'رحلة جديدة من الإدارة', `تم تعيينك لرحلة من ${tr.from.name}`); }
        else { tr.ownerTab = App.tab; tr.offer = { cid, at: now() + 2500, exp: now() + 20000 }; tr.offerN = (tr.offerN || 0) + 1; tr.declined = (tr.declined || []).filter(x => x !== cid); }
        audit(db, force ? 'تعيين كابتن مباشر' : 'إرسال طلب لكابتن', `${tripNo(tr)} ← ${cap.name}`); });
      s.close(); toast(force ? 'تم تعيين الكابتن' : 'تم إرسال الطلب للكابتن', 'ok'); this.render(true); });
  },
  msgSheet(uidTo) {
    const u = U(uidTo); const s = sheet(`<form id="msf" class="form"><label for="mst">رسالة لـ ${esc(u.name)}</label><textarea id="mst" rows="3" required></textarea><button class="btn lime">${ic('send', 18)} إرسال إشعار</button></form><a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/${waIntl(u.origPhone || u.phone)}">${ic('wa', 18)} واتساب</a>`, { title: 'إرسال رسالة' });
    $('#msf').onsubmit = e => { e.preventDefault(); const txt = $('#mst').value.trim(); DB.tx(db => { notify(db, u.id, 'رسالة من الإدارة', txt); audit(db, 'رسالة لمستخدم', u.name); }); s.close(); toast('تم الإرسال', 'ok'); };
  },
  /* ---------- تسجيل كابتن أو راكب من الإدارة ---------- */
  p_adduser() {
    const st = this.st, k = st.addK || 'captain', s = S();
    this.after = () => {
      if (k === 'captain') { const mk = $('#au_mk'), md = $('#au_md'); const fill = () => { const m = mk.value; md.innerHTML = m && CAR_MAKES[m] ? `<option value="">اختر الموديل</option>${CAR_MAKES[m].map(x => `<option>${x}</option>`).join('')}<option value="__o">موديل آخر</option>` : '<option value="__o">اكتب الموديل</option>'; $('#au_mo').hidden = !(md.value === '__o'); }; mk.onchange = fill; md.onchange = () => { $('#au_mo').hidden = md.value !== '__o'; }; fill(); }
      $('#auf').onsubmit = e => { e.preventDefault(); const v = id => ($('#' + id)?.value || '').trim();
        const phone = normPhone(v('au_ph')); if (!isPhone(phone)) return toast('رقم الهاتف غير صحيح (07XXXXXXXX)', 'bad');
        if (DB.data.users.some(u => u.phone === phone && u.role === k && u.status !== 'rejected')) return toast('هذا الرقم مسجل مسبقاً', 'bad');
        if (v('au_pw').length < 6) return toast('كلمة المرور 6 أحرف على الأقل', 'bad');
        const w = +v('au_w') || 0, name = v('au_nm'); if (!name) return toast('اكتب الاسم', 'bad');
        let car = null;
        if (k === 'captain') { const make = v('au_mk'), mdl = v('au_md') === '__o' || !v('au_md') ? v('au_mo_i') : v('au_md'), yr = v('au_yr'); if (!make || !mdl || !yr || !v('au_cl') || !v('au_pl')) return toast('عبّي معلومات السيارة كاملة', 'bad'); car = { make: make === 'other' ? '' : make, name: mdl, year: +yr, model: `${make === 'other' ? '' : make + ' '}${mdl} ${yr}`.trim(), color: v('au_cl'), plate: v('au_pl') }; }
        const nid = uid();
        DB.tx(db => { db.users = db.users.filter(u => !(u.phone === phone && u.role === k && u.status === 'rejected'));
          db.users.push(k === 'captain' ? { id: nid, role: 'captain', name, phone, pass: v('au_pw'), status: 'active', wallet: w, rating: 5, car, docs: {}, sessions: [], createdAt: now(), addedBy: App.me().name } : { id: nid, role: 'rider', name, phone, pass: v('au_pw'), status: 'active', wallet: w, walletOn: true, points: 0, rating: 5, createdAt: now(), addedBy: App.me().name });
          if (w) addTx(db, nid, w, k === 'captain' ? 'رصيد افتتاحي من الإدارة' : 'رصيد ترحيبي من BOB CAR', 'admin');
          notify(db, nid, 'أهلاً فيك بـ BOB CAR', k === 'captain' ? 'تم إنشاء حسابك ككابتن وتفعيله. سجّل دخولك وابدأ استقبال الطلبات.' : 'تم إنشاء حسابك. اطلب مشوارك الأول!');
          audit(db, k === 'captain' ? 'تسجيل كابتن' : 'تسجيل راكب', `${name} • ${phone}`); });
        toast(`تم تسجيل ${k === 'captain' ? 'الكابتن' : 'الراكب'} وتفعيل حسابه`, 'ok'); st.addK = k; this.render(true); };
    };
    const yrs = CAR_YEARS.map(y => `<option>${y}</option>`).join('');
    return `<div class="seg">${[['captain', 'car', 'كابتن'], ['rider', 'user', 'راكب']].map(([x, i, n]) => `<button data-addk="${x}" class="${k === x ? 'on' : ''}">${ic(i, 18)} ${n}</button>`).join('')}</div>
    <form id="auf" class="card form"><p class="mute sm">الحساب بيتفعّل فوراً بدون مراجعة. أعطِ ${k === 'captain' ? 'الكابتن' : 'الراكب'} رقمه وكلمة المرور ليدخل على التطبيق.</p>
      <label for="au_nm">الاسم</label><div class="inp"><input id="au_nm" required></div>
      <label for="au_ph">رقم الهاتف</label><div class="inp"><input id="au_ph" type="tel" dir="ltr" placeholder="07XXXXXXXX" required></div>
      <label for="au_pw">كلمة المرور</label><div class="inp"><input id="au_pw" dir="ltr" value="${String(100000 + Math.floor(Math.random() * 900000))}" required></div>
      ${k === 'captain' ? `<label for="au_mk">نوع السيارة</label><div class="inp"><select id="au_mk" required><option value="">اختر النوع</option>${Object.entries(CAR_GROUPS).map(([g, m]) => `<optgroup label="السيارات ${g}">${Object.keys(m).map(x => `<option>${x}</option>`).join('')}</optgroup>`).join('')}<option value="other">نوع آخر</option></select></div>
      <label for="au_md">الموديل</label><div class="inp"><select id="au_md"></select></div><div class="inp" id="au_mo" hidden><input id="au_mo_i" placeholder="اكتب الموديل"></div>
      <div class="two"><div><label for="au_yr">سنة الصنع</label><div class="inp"><select id="au_yr" required><option value="">السنة</option>${yrs}</select></div></div><div><label for="au_cl">اللون</label><div class="inp"><input id="au_cl" required></div></div></div>
      <label for="au_pl">رقم اللوحة</label><div class="inp"><input id="au_pl" dir="ltr" placeholder="12-34567" required></div>` : ''}
      ${fld(k === 'captain' ? 'رصيد افتتاحي للمحفظة' : 'رصيد المحفظة عند التسجيل', 'au_w', k === 'captain' ? 0 : (s.signupWallet ?? 10), 'JOD')}
      <button class="btn lime">${ic('plus', 18)} تسجيل ${k === 'captain' ? 'الكابتن' : 'الراكب'}</button></form>
    <h3>آخر المسجلين من الإدارة</h3>${DB.data.users.filter(u => u.addedBy).slice(-8).reverse().map(u => `<div class="li"><div><b>${esc(u.name)}</b> <span class="tag">${u.role === 'captain' ? 'كابتن' : 'راكب'}</span><small class="mute num">${esc(u.phone)} • ${ago(u.createdAt)}</small></div><span class="mute sm">${esc(u.addedBy)}</span></div>`).join('') || '<p class="mute">لا يوجد بعد</p>'}`;
  },
  /* ---------- حجز رحلة لراكب (مركز الاتصال) ---------- */
  p_book() {
    const b = this.st.bk = this.st.bk || { from: null, to: null, q: '', res: [], for: 'from' };
    this.after = () => {
      $('#bk_q').oninput = e => { b.q = e.target.value; clearTimeout(this.bqt); this.bqt = setTimeout(async () => { const q = b.q.trim(), box0 = $('#bk_res'); b.res = q ? PLACES.filter(p => p.name.includes(q)).map(p => ({ name: p.name, lat: p.lat, lng: p.lng })) : []; if (box0) box0.innerHTML = this.bkRes(); let res = b.res; try { if (q.length > 1) res = await Geo.search(q); } catch (er) { } if (b.q.trim() !== q) return; b.res = res.slice(0, 8); const box = $('#bk_res'); if (box) box.innerHTML = this.bkRes(); }, 350); };
      $('#bkf').onsubmit = async e => { e.preventDefault(); const phone = normPhone($('#bk_ph').value); if (!isPhone(phone)) return toast('رقم هاتف الراكب غير صحيح', 'bad'); if (!b.from) return toast('اختر نقطة الانطلاق', 'bad');
        let r = DB.data.users.find(u => u.phone === phone && u.role === 'rider');
        if (r && r.status !== 'active') return toast('حساب هذا الراكب غير فعّال', 'bad');
        if (r && DB.data.trips.some(t => t.riderId === r.id && ACTIVE.includes(t.status))) return toast('هذا الراكب عنده رحلة جارية', 'bad');
        const nm = $('#bk_nm').value.trim(); if (!r && !nm) return toast('راكب جديد: اكتب اسمه', 'bad');
        const rt = b.to ? await Geo.route(b.from, b.to) : { km: 0, mins: 0 }; const id = uid();
        DB.tx(db => { if (!r) { r = { id: uid(), role: 'rider', name: nm, phone, pass: String(100000 + Math.floor(Math.random() * 900000)), status: 'active', wallet: 0, walletOn: true, points: 0, rating: 5, createdAt: now(), addedBy: App.me().name }; db.users.push(r); }
          const rider = db.users.find(u => u.id === r.id);
          db.trips.unshift({ id, riderId: rider.id, captainId: null, ownerTab: App.tab, from: { ...b.from }, to: b.to ? { ...b.to } : null, status: 'searching', pay: 'cash', est: { ...calcFare({ km: rt.km, mins: rt.mins, from: b.from, rider }), km: rt.km, mins: rt.mins }, fare: null, createdAt: now(), declined: [], chat: [], bookedBy: App.me().name });
          notify(db, rider.id, 'تم حجز رحلة لك', `حجزت الإدارة رحلة من ${b.from.name}. رح يوصلك إشعار لما يقبل كابتن.`);
          audit(db, 'حجز رحلة لراكب', `${rider.name} • ${b.from.name}`); });
        this.st.bk = null; toast('تم إنشاء الطلب، جاري البحث عن كابتن', 'ok'); this.openTrip(id, 'live'); };
    };
    const ptxt = p => p ? `<b>${esc(p.name)}</b>` : '<span class="mute">لم يتم الاختيار</span>';
    return `<form id="bkf" class="card form"><p class="mute sm">للطلبات اللي بتوصل بالتلفون أو الواتساب: اكتب رقم الراكب واختار المكان، والطلب بيتوزع على الكباتن مثل أي طلب من التطبيق.</p>
      <label for="bk_ph">رقم هاتف الراكب</label><div class="inp">${ic('phone', 18)}<input id="bk_ph" type="tel" dir="ltr" placeholder="07XXXXXXXX" required></div>
      <label for="bk_nm">اسم الراكب (إذا مش مسجل)</label><div class="inp">${ic('user', 18)}<input id="bk_nm"></div>
      <div class="seg">${[['from', 'من'], ['to', 'إلى (اختياري)']].map(([x, n]) => `<button type="button" data-bkf="${x}" class="${b.for === x ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="card in"><div class="row between"><span class="mute">من:</span>${ptxt(b.from)}</div><div class="row between"><span class="mute">إلى:</span>${b.to ? `${ptxt(b.to)} <button type="button" class="lnk" data-bkclr="to">مسح</button>` : '<span class="mute">بدون وجهة</span>'}</div></div>
      <div class="inp">${ic('search', 18)}<input id="bk_q" placeholder="ابحث عن ${b.for === 'from' ? 'نقطة الانطلاق' : 'الوجهة'}" value="${esc(b.q)}" autocomplete="off"></div>
      <div id="bk_res">${this.bkRes()}</div>
      <button class="btn lime">${ic('send', 18)} اطلب الرحلة</button></form>`;
  },
  bkRes() { const b = this.st.bk; return (b.res || []).map((p, i) => `<button type="button" class="li bkr" data-bkr="${i}">${ic('pin', 18)}<span><b>${esc(p.name)}</b>${p.addr ? `<small class="mute">${esc(p.addr)}</small>` : ''}</span></button>`).join(''); },
  /* ---------- سجل العمليات ---------- */
  p_audit() {
    const L = (DB.data.audit || []).slice(0, 200);
    return `<p class="mute sm">كل العمليات اللي عملتها الإدارة: تسجيل، إلغاء، تعيين، حجز، رسائل.</p>${L.map(a => `<div class="li"><div><b>${esc(a.act)}</b><small class="mute">${esc(a.detail)}</small></div><div class="sm mute center"><div>${esc(a.by)}</div><span class="num">${hhmm(a.at)}</span></div></div>`).join('') || `<div class="empty">${ic('history', 40)}<p>ما في عمليات مسجلة بعد</p></div>`}`;
  },
  /* ---------- تصدير الرحلات ---------- */
  exportTrips() {
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['رقم الرحلة', 'التاريخ', 'الراكب', 'هاتف الراكب', 'الكابتن', 'من', 'إلى', 'المسافة كم', 'الأجرة', 'نقداً', 'من المحفظة', 'العمولة', 'الحالة']];
    DB.data.trips.forEach(t => { const r = U(t.riderId), c = U(t.captainId); rows.push([tripNo(t), new Date(t.createdAt).toLocaleString('ar-JO'), r?.name, r?.origPhone || r?.phone, c?.name, t.from.name, t.to?.name || 'بدون وجهة', t.km ?? t.est?.km ?? '', t.fare?.total ?? t.est?.total ?? '', t.fare?.cash ?? '', t.fare?.wallet ?? '', t.commission ?? '', STATUS[t.status]?.[0] || t.status]); });
    const blob = new Blob(['﻿' + rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `qcar-trips-${new Date().toISOString().slice(0, 10)}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast('تم تنزيل ملف الرحلات (يفتح بالإكسل)', 'ok');
  },
  /* ---------- أحداث الصفحات الجديدة (تتنفذ قبل الأحداث القديمة) ---------- */
  opsClick(e) {
    const g = s => e.target.closest(s); let b;
    if ((b = g('[data-tripv]'))) { this.openTrip(b.dataset.tripv); return true; }
    if (g('#sheetM')) return false;
    if ((b = g('[data-op]'))) { this.tripOp(b.dataset.op); return true; }
    if ((b = g('[data-msg]'))) { this.msgSheet(b.dataset.msg); return true; }
    if ((b = g('[data-addk]'))) { this.st.addK = b.dataset.addk; this.render(true); return true; }
    if ((b = g('[data-bkf]'))) { this.st.bk.for = b.dataset.bkf; this.st.bk.q = ''; this.st.bk.res = []; this.render(true); return true; }
    if ((b = g('[data-bkclr]'))) { this.st.bk.to = null; this.render(true); return true; }
    if ((b = g('[data-bkr]'))) { const bk = this.st.bk, p = bk.res[+b.dataset.bkr]; bk[bk.for] = { name: p.name, lat: p.lat, lng: p.lng }; if (bk.for === 'from') bk.for = 'to'; bk.q = ''; bk.res = []; const keep = { ph: $('#bk_ph').value, nm: $('#bk_nm').value }; this.render(true); $('#bk_ph').value = keep.ph; $('#bk_nm').value = keep.nm; return true; }
    if ((b = g('[data-a="tripBack"]'))) { this.show(this.st.back || 'live'); return true; }
    if ((b = g('[data-a="exportTrips"]'))) { this.exportTrips(); return true; }
    return false;
  },
});
