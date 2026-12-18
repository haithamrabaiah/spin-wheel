/* ===== تطبيق الراكب ===== */
const autoPromo = me => { const p = DB.data.promos.find(x => x.userId === me.id && x.active && !(x.usedBy || []).includes(me.id) && (!x.maxUses || (x.used || 0) < x.maxUses) && (!x.expires || now() < x.expires)); return p ? p.code : ''; };
const Rider = {
  st: { tab: 'home', stage: 'home', from: null, to: null, pickFor: 'to', q: '', results: [], promo: '', pay: 'cash', route: null, sig: '', prefs: [] },
  mount(root) {
    this.root = root; const st = this.st; st.tab = 'home'; st.stage = 'home'; st.to = null;
    const me = App.me();
    st.from = st.from || { name: 'موقعي الحالي', ...(me.loc || jitter(C0, .6)) };
    root.innerHTML = `<div class="shell"><div class="mapbox" id="mapEl"></div>
      <div class="topov"><button class="icbtn fab" data-a="locate" aria-label="موقعي">${ic('crosshair', 22)}</button><div class="hello" id="hello"></div><button class="icbtn fab" data-a="goSettings" aria-label="الإعدادات">${ic('settings', 22)}<i class="badge" id="nb" hidden></i></button></div>
      <div class="panel" id="panel"></div><div class="page" id="page" hidden></div>
      <nav class="tabbar">${[['home', 'home', 'الرئيسية'], ['wallet', 'wallet', 'المحفظة']].map(([k, i, n]) => `<button data-tab="${k}" class="${k === 'home' ? 'on' : ''}">${ic(i, 24)}<span>${n}</span></button>`).join('')}</nav></div>`;
    this.map = new MapView($('#mapEl'));
    this.map.onClick(p => this.mapClick(p));
    root.onclick = e => this.click(e);
    if (navigator.geolocation) navigator.geolocation.getCurrentPosition(p => { const loc = { lat: p.coords.latitude, lng: p.coords.longitude }; if (Maps.mode !== 'draw' || hav(loc, C0) < 40) { App.gps = loc; st.from = { name: 'موقعي الحالي', ...loc }; this.render(true); } }, err => { toast(err && err.code === 1 ? 'ما سمحت للتطبيق بالموقع. فعّله من إعدادات الجوال، أو اختار نقطة الانطلاق من الخريطة' : 'ما قدرنا نحدد موقعك الآن، اختار نقطة الانطلاق من الخريطة', 'bad'); }, { timeout: 10000, enableHighAccuracy: true });
    this.render(true);
  },
  unmount() { this.map && this.map.destroy(); this.root.onclick = null; },
  active() { const me = App.me(); return DB.data.trips.find(t => t.riderId === me.id && (ACTIVE.includes(t.status) || (t.status === 'completed' && !t.rated) || (t.status === 'cancelled' && !t.seen && t.cancelledBy !== 'rider'))); },
  refresh() { this.render(); },
  tick() { const me = App.me(); if (me) Extras.remind(me); this.render(); },
  render(force) {
    const me = App.me(); if (!me) return; const st = this.st, t = this.active();
    if (window.Native && Native.bubbleOnline) Native.bubbleOnline(!!(t && ACTIVE.includes(t.status))); // نقطة خضرا وقت الرحلة
    const unread = DB.data.notifs.filter(n => (n.target === 'all' || n.target === 'riders' || n.target === me.id) && n.at > (me.notifSeen || 0)).length;
    const nb = $('#nb'); if (nb) { nb.hidden = !unread; nb.textContent = unread; }
    $('#hello').textContent = 'نتمنى لك رحلة سعيدة';
    const sig = [st.tab, st.stage, t?.id, t?.status, t?.captainId, st.to?.lat, st.from?.lat, st.pay, st.promo, st.route?.km, st.results.length, st.prefs.join(), (me.favCaps || []).length, (me.routes || []).length, me.family?.phone, me.wallet, me.points, me.notifSeen, MapPref.sat, DB.data.rev % 1 && 0].join('|');
    this.drawMap(t);
    if (st.tab !== 'home') { if (this.spinning) return; if (force || sig !== st.sig) { st.sig = sig; this.page(); } return; }
    if (!force && sig === st.sig) { this.live(t); return; }
    st.sig = sig; $('#page').hidden = true; $('#panel').hidden = false;
    const P = $('#panel');
    if (t) P.innerHTML = this.tripPanel(t, me);
    else if (st.stage === 'search') P.innerHTML = this.searchPanel();
    else if (st.stage === 'pick') P.innerHTML = `<div class="ph"><h3>${ic('pin', 20)} اضغط على الخريطة لتحديد ${st.pickFor === 'to' ? 'الوجهة' : 'نقطة الانطلاق'}</h3><p class="mute sm">يمكنك سحب الخريطة للتنقل</p><button class="btn ghost" data-a="back">إلغاء</button></div>`;
    else if (st.stage === 'confirm') P.innerHTML = this.confirmPanel(me);
    else P.innerHTML = this.homePanel(me);
    this.bind(t);
    this.live(t);
    Extras.famAuto(t);
  },
  homePanel(me) {
    const s = S(), near = DB.data.users.filter(u => isOnline(u) && !busy(u.id) && u.loc).map(u => hav(u.loc, this.st.from)).sort((a, b) => a - b)[0];
    return `<h2 class="ttl">إلى أين تريد الذهاب يا ${esc(me.name)}؟</h2>
    <div class="card svc"><div class="row between"><b>${esc(s.serviceName)}</b>${ic('car', 26)}</div><div class="row gap mute sm">${ic('gift', 18)} نقاط: <b class="lime-t num">${me.points || 0}</b></div>
    <div class="tri sm3"><span class="chip2">${ic('clock', 17)} ${near != null ? etaMin(near * 1.3) + ' دقيقة' : 'لا يوجد'}</span><button class="chip2" data-a="openWallet">${ic('wallet', 17)} ${me.walletOn !== false && (me.wallet || 0) >= (s.walletPerTrip ?? .25) ? `<span class="num">${JOD(me.wallet)}</span>` : 'المحفظة مغلقة'}</button><button class="chip2 lime-t" data-a="goSettings">${ic('gift', 17)} ${me.points || 0}</button></div></div>
    ${Extras.routesRow(me)}
    <div class="two btns"><button class="btn outline" data-a="where">${ic('pin', 20)} إلى أين</button><button class="btn lime" data-a="noDest">اطلب الآن بدون وجهة</button></div>`;
  },
  searchPanel() {
    const st = this.st;
    return `<div class="ph"><div class="row gap"><button class="icbtn" data-a="back" aria-label="رجوع">${ic('chevR', 22)}</button><h3>حدد مشوارك</h3></div>
    <div class="card route edit"><button class="rp ${st.pickFor === 'from' ? 'act' : ''}" data-a="editFrom"><i class="dot lime"></i><div><small class="mute">الانطلاق</small><b>${esc(st.from.name)}</b></div></button><button class="rp ${st.pickFor === 'to' ? 'act' : ''}" data-a="editTo"><i class="ico">${ic('pin', 18)}</i><div><small class="mute">الوجهة</small><b>${st.to ? esc(st.to.name) : '<span class="mute">اختر الوجهة</span>'}</b></div></button></div>
    <div class="inp srch">${ic('search', 18)}<input id="q" placeholder="ابحث عن ${st.pickFor === 'to' ? 'وجهتك' : 'نقطة الانطلاق'}…" value="${esc(st.q)}" autocomplete="off"></div>
    <ul class="res">${st.pickFor === 'from' ? `<li><button data-a="useMe"><i class="ico">${ic('crosshair', 18)}</i><span>موقعي الحالي</span></button></li>` : ''}<li><button data-a="pickMap"><i class="ico">${ic('map', 18)}</i><span>حدد على الخريطة</span></button></li>
    ${st.results.map((p, i) => `<li><button data-res="${i}"><i class="ico">${ic('pin', 18)}</i><span>${esc(p.name)}</span>${p.lat != null ? `<small class="num mute">${roadKm(st.from, p).toFixed(1)} كم</small>` : ''}</button></li>`).join('')}</ul></div>`;
  },
  confirmPanel(me) {
    const st = this.st, r = st.route;
    if (!r) return `<div class="ph center"><div class="spin"></div><p class="mute">جاري حساب المسار…</p></div>`;
    const promo = promoFor(st.promo || autoPromo(me), me), f = calcFare({ km: r.km, mins: r.mins, from: st.from, promo, rider: me });
    return `<div class="ph"><div class="row gap"><button class="icbtn" data-a="where" aria-label="تعديل">${ic('chevR', 22)}</button><h3>تأكيد الرحلة</h3></div>
    <div class="card route"><div class="rp"><i class="dot lime"></i><div><small class="mute">الانطلاق</small><b>${esc(st.from.name)}</b></div></div><div class="rp"><i class="ico">${ic('pin', 18)}</i><div><small class="mute">الوجهة</small><b>${esc(st.to.name)}</b></div></div></div>
    <div class="tri"><div class="card st">${ic('route', 20)}<small>المسافة</small><b class="num">${r.km.toFixed(1)} كم</b></div><div class="card st">${ic('clock', 20)}<small>المدة</small><b class="num">${r.mins} دقيقة</b></div><button class="card st" data-a="openWallet">${ic('wallet', 20)}<small>المحفظة</small><b>${f.wallet > 0 ? '-' + n3(f.wallet) : 'مغلقة'}</b></button></div>
    ${promo?.err ? `<div class="alert bad">${esc(promo.err)}</div>` : ''}
    ${fareRows(f, false, 'rider')}
    <p class="mute sm">السعر تقديري حسب المسافة والوقت، والمبلغ النهائي حسب المسافة والوقت الفعليين.${f.wallet > 0 ? ` بينخصم ${JOD(f.wallet)} من محفظتك.` : ''}</p>
    <button class="btn lime big" data-a="request"><span>اطلب ${esc(S().serviceName)}</span><b class="num">${JOD(f.cash)}</b></button></div>`;
  },
  tripPanel(t, me) {
    const c = U(t.captainId);
    if (t.status === 'searching') return `<div class="ph center"><div class="radar"><i>${ic('car', 26, 2)}</i></div><h3>جاري البحث عن كابتن قريب…</h3><p class="mute">${esc(t.from.name)} ← ${t.to ? esc(t.to.name) : 'بدون وجهة'}</p><p class="mute sm num" id="lv"></p><button class="btn ghost red" data-a="cancel">إلغاء الطلب</button></div>`;
    if (t.status === 'completed') return `<div class="ph"><div class="center"><div class="okc sm">${ic('check', 30, 2.6)}</div><h3>وصلت بالسلامة</h3><small class="mute">المبلغ الإجمالي</small><div class="price num">${JOD(cashOf(t.fare))}</div><p class="mute sm">ادفع للكابتن نقداً • كسبت ${Math.floor(t.fare.total * S().pointsPerJod)} نقطة</p></div>${Extras.famBtn(t, 'done')}
      <p class="center mute">قيّم رحلتك مع ${esc(c?.name || 'الكابتن')}</p>${stars(5, this.st.rate || 0)}<button class="btn lime" data-a="rate">إرسال التقييم</button><button class="btn ghost" data-a="skipRate">تخطي</button></div>`;
    if (t.status === 'cancelled') return `<div class="ph center"><div class="okc sm bad">${ic('x', 30, 2.6)}</div><h3>تم إلغاء الرحلة</h3><p class="mute">${esc(t.cancelNote || (t.cancelledBy === 'captain' ? 'ألغى الكابتن الرحلة، يمكنك الطلب مجدداً.' : 'ألغيت من قبل ' + (t.cancelledBy === 'admin' ? 'الإدارة' : 'النظام')))}</p><button class="btn lime" data-a="seen">حسناً</button></div>`;
    const title = { accepted: 'الكابتن في الطريق إليك', arrived: 'الكابتن وصل، بانتظارك', ongoing: t.to?.open || !t.to ? 'رحلة بدون وجهة • العداد يعمل' : 'في الطريق إلى وجهتك' }[t.status];
    return `<div class="ph"><div class="row between"><div class="row gap"><div class="av lg">${esc((c?.name || '?')[0])}</div><div><b class="nm">${esc(c?.name || '')}</b><div class="mute sm">★ ${c?.rating || 5} • ${esc(c?.car?.model || '')} ${esc(c?.car?.color || '')}</div></div></div><div class="row gap"><button class="icbtn round lime-t" data-a="call" aria-label="اتصال">${ic('phone', 22)}</button><button class="icbtn round" data-a="chat" aria-label="محادثة">${ic('msg', 22)}</button></div></div>
    <div class="row between plate-row"><span class="plate num">${esc(c?.car?.plate || '')}</span><span class="mute sm">رقم اللوحة</span></div>
    <div class="status">${title}</div><div class="row between"><span class="mute" id="lv"></span><b class="num" id="lv2"></b></div>
    <div class="card route"><div class="rp"><i class="dot lime"></i><div><small class="mute">الانطلاق</small><b>${esc(t.from.name)}</b></div></div><div class="rp"><i class="ico">${ic('pin', 18)}</i><div><small class="mute">الوجهة</small><b>${t.to ? esc(t.to.name) : 'بدون وجهة'}</b></div></div></div>
    ${Extras.prefsView(t.prefs)}${Extras.famBtn(t, 'go')}
    <div class="two"><button class="btn ghost" data-a="share">${ic('share', 18)} مشاركة الرحلة</button>${t.status === 'ongoing' ? `<button class="btn ghost red" data-a="sos">طوارئ</button>` : `<button class="btn ghost red" data-a="cancel">إلغاء الرحلة</button>`}</div></div>`;
  },
  live(t) {
    const a = $('#lv'), b = $('#lv2'); if (!a || !t) return;
    if (t.status === 'searching') { a.textContent = `مضى ${Math.round((now() - t.createdAt) / 1000)} ثانية`; return; }
    const fresh = locFresh(t.capLocAt), tag = !t.capLoc ? '' : t.capDemo ? ' • تجريبي' : fresh ? ' • مباشر GPS' : ` • آخر موقع ${ago(t.capLocAt)}`;
    if (t.status === 'accepted') { if (t.capLoc && t.capLocAt) { const km = roadKm(t.capLoc, t.from); a.textContent = `يبعد ${km.toFixed(1)} كم${tag}`; b.textContent = `${etaMin(km)} دقيقة`; } else { a.textContent = 'بانتظار موقع الكابتن (GPS)'; b.textContent = ''; } }
    if (t.status === 'arrived') { a.textContent = 'الكابتن ينتظرك منذ'; b.textContent = `${Math.round((now() - t.arrivedAt) / 1000)} ث`; }
    if (t.status === 'ongoing') { if (t.to) { const km = t.capLoc ? roadKm(t.capLoc, t.to) : 0; a.textContent = `متبقي ${km.toFixed(1)} كم`; b.textContent = `${etaMin(km)} دقيقة`; } else { a.textContent = `قطعت ${(t.kmDone || 0).toFixed(2)} كم`; b.textContent = JOD(calcFare({ km: t.kmDone || 0, from: t.from, rider: App.me() }).cash); } }
  },
  drawMap(t) {
    const m = this.map, st = this.st; if (!m) return;
    const bottom = ($('#panel')?.offsetHeight || 300) + 70;
    const caps = st.tab === 'home' && (!t || t.status === 'searching') ? DB.data.users.filter(u => isOnline(u) && !busy(u.id) && u.loc && hav(u.loc, st.from) < 6) : [];
    caps.forEach(u => m.set('cap' + u.id, u.loc, 'carIdle')); m.keep('cap', caps.map(u => 'cap' + u.id));
    if (t && ACTIVE.includes(t.status)) {
      m.set('from', t.from, 'pickup'); m.set('to', t.to, 'drop'); m.del('me');
      if (t.capLoc && t.status !== 'searching') m.set('car', t.capLoc, 'car'); else m.del('car');
      const key = t.id + t.status + (t.leg ? t.leg.start : '');
      if (this.lk !== key) { this.lk = key; if (t.leg) m.line('r', t.leg.path, 'route'); else if (t.to) Geo.route(t.from, t.to).then(r => m.line('r', r.path, 'route')); else m.unline('r'); }
      m.fit([t.status === 'ongoing' ? null : t.from, t.to, t.capLoc], { bottom });
    } else {
      this.lk = null; m.del('car');
      if (st.stage === 'confirm' && st.to) { m.set('from', st.from, 'pickup'); m.set('to', st.to, 'drop'); m.del('me'); if (st.route && this.rk !== st.route) { this.rk = st.route; m.line('r', st.route.path); } m.fit([st.from, st.to], { bottom }); }
      else { m.del('from'); m.del('to'); m.unline('r'); this.rk = null; m.set('me', st.from, 'me'); if (st.stage === 'pick' && st.to) m.set('to', st.to, 'drop'); m.fit([st.from], { bottom, minKm: 1.6 }); }
    }
  },
  bind(t) {
    const q = $('#q');
    if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); let tm; q.oninput = () => { this.st.q = q.value; clearTimeout(tm); tm = setTimeout(() => this.doSearch(), 250); }; if (!this.st.results.length && this.st.q.trim()) this.doSearch(); }
    const pr = $('#promo'); if (pr) pr.onchange = () => { this.st.promo = pr.value.trim().toUpperCase(); const p = promoFor(this.st.promo, App.me()); if (p?.err) toast(p.err, 'bad'); else if (p) toast('تم تطبيق كود الخصم ' + p.code, 'ok'); this.render(true); };
    $$('[data-star]', this.root).forEach(b => b.onclick = () => { this.st.rate = +b.dataset.star; this.render(true); });
  },
  async doSearch() { const qq = this.st.q; const r = await Geo.search(qq); if (qq !== this.st.q) return; this.st.results = r; if (this.st.stage === 'search') { const pos = $('#q')?.selectionStart; this.render(true); const q = $('#q'); if (q && pos != null) q.setSelectionRange(pos, pos); } },
  async choose(p) {
    const st = this.st; try { p = await Geo.resolve(p); } catch (e) { return toast('تعذر تحديد المكان', 'bad'); }
    if (st.pickFor === 'from') { st.from = p; st.pickFor = 'to'; st.q = ''; st.stage = st.to ? 'confirm' : 'search'; }
    else { st.to = p; st.stage = 'confirm'; }
    if (st.stage === 'confirm') { if (hav(st.from, st.to) < 0.15) { toast('الوجهة قريبة جداً من نقطة الانطلاق', 'bad'); st.to = null; st.stage = 'search'; return this.render(true); } st.route = null; this.render(true); st.route = await Geo.route(st.from, st.to); }
    this.render(true);
  },
  async mapClick(p) {
    const st = this.st; if (this.active() || st.tab !== 'home') return;
    if (st.stage === 'home') { st.pickFor = 'to'; }
    if (!['home', 'pick', 'search', 'confirm'].includes(st.stage)) return;
    const name = await Geo.reverse(p); this.choose({ name, ...p });
  },
  page() {
    const me = App.me(), st = this.st, P = $('#page'); $('#panel').hidden = true; P.hidden = false;
    if (st.tab === 'trips') {
      const list = DB.data.trips.filter(t => t.riderId === me.id && !ACTIVE.includes(t.status));
      P.innerHTML = `<div class="row gap"><button class="icbtn" data-a="backSettings" aria-label="رجوع">${ic('chevR', 22)}</button><h1 class="pt">رحلاتي</h1></div>${list.map(t => `<button class="card tripc" data-trip="${t.id}"><div class="row between"><span class="mute sm">${arDate(t.createdAt)}</span><b class="num lime-t">${JOD(t.status === 'cancelled' ? 0 : cashOf(t.fare))}</b></div><div class="row gap">${ic('car', 18)}<span class="ell">${t.to ? esc(t.to.name) : 'بدون وجهة'}</span></div><span class="mute sm">${STATUS[t.status][0]}</span></button>`).join('') || '<div class="empty">' + ic('history', 40) + '<p>لا توجد رحلات بعد</p></div>'}`;
    } else if (st.tab === 'wheel') {
      const w = Wheel.data(), why = Wheel.live(w), pts = me.points || 0, tries = Math.floor(pts / w.cost);
      P.innerHTML = `<div class="row gap"><button class="icbtn" data-a="backSettings" aria-label="رجوع">${ic('chevR', 22)}</button><h1 class="pt">دولاب الحظ</h1></div>
      <div class="card whhead"><div><small class="mute">نقاطك</small><b class="num lime-t">${pts}</b></div><div><small class="mute">المحاولات المتاحة</small><b class="num">${tries}</b></div></div>
      <div class="whwrap"><div class="whpin"></div>${Wheel.svg(w)}<button class="whbtn" data-a="spin" ${why || pts < w.cost ? 'disabled' : ''}>جرّب حظك</button></div>
      ${why ? `<div class="alert bad">${why}</div>` : pts >= w.cost ? `<button class="btn lime big" data-a="spin"><span>لف دولاب الحظ</span><b class="num">-${w.cost} نقطة</b></button>` : `<div class="card center">باقيلك <b class="num lime-t">${w.cost - pts}</b> نقطة للمحاولة الجاية<div class="bar"><i style="width:${Math.min(100, pts / w.cost * 100)}%"></i></div><small class="mute">كل دينار بتدفعه على رحلة بيعطيك ${S().pointsPerJod} نقاط</small></div>`}
      <button class="btn ghost" data-a="myPrizes">${ic('gift', 18)} جوائزي</button>
      <details class="card"><summary><b>الشروط والأحكام</b></summary>${Wheel.terms(w)}</details>
      <h3>الجوائز</h3><div class="prz">${w.prizes.filter(p => p.active).map(p => `<div class="card st"><b>${esc(p.name)}</b><small class="mute">${p.stock > 0 ? `متبقي ${p.stock}` : 'نفذت'}</small></div>`).join('')}</div>`;
    } else if (st.tab === 'prizes') {
      const w = Wheel.data(), L = w.spins.filter(x => x.userId === me.id);
      const stt = x => x.status === 'delivered' ? ['تم التسليم', 'ok'] : x.status === 'auto' ? ['أضيفت تلقائياً', 'ok'] : ['بانتظار التسليم', 'warn'];
      P.innerHTML = `<div class="row gap"><button class="icbtn" data-a="backSettings" aria-label="رجوع">${ic('chevR', 22)}</button><h1 class="pt">جوائزي</h1></div>
      <div class="card row between"><span>نقاطك المتبقية</span><b class="num lime-t">${me.points || 0}</b></div>
      ${L.map(x => `<div class="card capc"><div class="row between"><b>${ic('gift', 18)} ${esc(x.prizeName)}</b><span class="pill ${stt(x)[1]}">${stt(x)[0]}</span></div><small class="mute num">${arDate(x.at)}</small><div class="sm">طريقة الاستلام: ${esc(x.note)}${x.code ? ` • الكود <b class="num">${esc(x.code)}</b>` : ''}</div></div>`).join('') || `<div class="empty">${ic('gift', 40)}<p>لسا ما ربحت جوائز</p></div>`}`;
    } else if (st.tab === 'wallet') {
      const s = S(), on = me.walletOn !== false, per = s.walletPerTrip ?? .25, tx = DB.data.tx.filter(x => x.userId === me.id && !x.internal);
      P.innerHTML = `<h1 class="pt">المحفظة</h1>
      <div class="card wallet rw"><div class="row between"><small>رصيد محفظة BOB CAR</small><span class="pill ${on ? 'ok' : ''}">${on ? 'مفعّلة' : 'مغلقة'}</span></div><b class="num ${me.wallet < 0 ? 'red-t' : ''}">${JOD(me.wallet || 0)}</b>
        <div class="row between wtog"><span><b>${on ? 'المحفظة مفعّلة' : 'المحفظة مغلقة'}</b><small class="mute">${on ? `على كل رحلة بينخصم ${JOD(per)} من المحفظة ومن أجرتك` : 'ما رح ينخصم شي من المحفظة، وبتدفع الأجرة كاملة'}</small></span><button class="tog ${on ? 'on' : ''}" data-a="walletToggle" aria-label="تفعيل أو إغلاق المحفظة"></button></div>
        ${on && (me.wallet || 0) < per ? `<p class="alert bad">رصيدك أقل من ${JOD(per)}، ما رح ينخصم شي لحد ما تشحن.</p>` : ''}
        <button class="btn ghost" data-a="topup">${ic('plus', 18)} طلب شحن</button></div>
      <div class="card ex"><b>مثال</b><div class="fr"><span>أجرة الرحلة</span><b class="num">${JOD(1)}</b></div><div class="fr lime"><span>من المحفظة</span><b class="num">-${JOD(per)}</b></div><div class="fr tot"><span>بتدفع نقداً</span><b class="num">${JOD(1 - per)}</b></div></div>
      <h3>الحركات</h3>${tx.map(x => `<div class="li"><div><b>${esc(x.note)}</b><small class="mute">${arDate(x.at)}</small></div><b class="num ${x.amount >= 0 ? 'green-t' : ''}">${x.amount >= 0 ? '+' : ''}${n3(x.amount)}</b></div>`).join('') || '<p class="mute">لا توجد حركات</p>'}`;
    } else {
      const s = S(), canRedeem = (me.points || 0) >= s.minRedeem;
      P.innerHTML = `<h1 class="pt">الإعدادات</h1>${topSettings(me)}
      <div class="card row gap"><div class="av lg">${esc(me.name[0])}</div><div class="grow"><b>${esc(me.name)}</b><div class="num mute">${esc(me.phone)}</div></div><button class="icbtn" data-a="editName" aria-label="تعديل">${ic('edit', 20)}</button></div>
      <div class="two"><button class="card st" data-a="openWallet"><small>رصيد المحفظة</small><b class="num ${me.wallet < 0 ? 'red-t' : ''}">${JOD(me.wallet || 0)}</b><span class="lnk">فتح المحفظة</span></button><div class="card st"><small>نقاط الولاء</small><b class="num lime-t">${me.points || 0}</b><button class="lnk" data-a="redeem" ${canRedeem ? '' : 'disabled'}>${canRedeem ? 'استبدال بـ ' + JOD(me.points * s.pointValue) : `تحتاج ${s.minRedeem} نقطة للاستبدال`}</button></div></div>
      <button class="card invb" data-a="invite">${ic('gift', 26)}<span><b>ادعُ صديق واكسب ${S().referPts ?? 200} نقطة</b><small>شارك كود الدعوة تبعك</small></span>${ic('chevL', 18)}</button>
      ${menuGroup('رحلاتي ومكافآتي', [['myTrips', 'history', 'رحلاتي'], ...((DB.data.wheel?.spins || []).some(x => x.userId === me.id) ? [['myPrizes', 'star', 'جوائزي']] : [])])}
      ${menuGroup('ميزات BOB CAR', [['routes', 'pin', 'مشاويري الثابتة'], ['family', 'wa', me.family?.phone ? `طمّن أهلك • ${esc(me.family.name)}` : 'طمّن أهلك'], ...(canBubble() ? [['bubble', 'car', 'الأيقونة العائمة']] : [])])}
      ${menuGroup('الحساب', [['editName', 'edit', 'تعديل الاسم'], ['pass', 'key', 'تغيير كلمة المرور'], ['invite', 'users', 'دعوة صديق']])}
      ${menuGroup('تنبيهات الجهاز', [['notifOn', 'bell', 'تفعيل إشعارات الجهاز'], ['mktToggle', 'gift', me.mktOptIn === false ? 'تشغيل إشعارات العروض' : 'إيقاف إشعارات العروض']])}
      ${helpGroups()}${dangerGroup()}`;
    }
  },
  async click(e) {
    const tb = e.target.closest('[data-tab]'); if (tb) { this.st.tab = tb.dataset.tab; $$('.tabbar button').forEach(b => b.classList.toggle('on', b === tb)); return this.render(true); }
    const tr = e.target.closest('[data-trip]'); if (tr) { const t = DB.data.trips.find(x => x.id === tr.dataset.trip); return sheet(tripDetails(t, { role: 'rider' }), { title: 'تفاصيل الرحلة' }); }
    const rs = e.target.closest('[data-res]'); if (rs) return this.choose(this.st.results[+rs.dataset.res]);
    const pf = e.target.closest('[data-pref]'); if (pf) { const k = pf.dataset.pref, P = this.st.prefs; this.st.prefs = P.includes(k) ? P.filter(x => x !== k) : [...P, k]; return this.render(true); }
    const rt = e.target.closest('[data-route]'); if (rt) return Extras.useRoute(rt.dataset.route);
    const b = e.target.closest('[data-a]'); if (!b || b.closest('#sheetM')) return;
    const a = b.dataset.a, st = this.st, me = App.me(), t = this.active();
    const A = {
      locate: () => { const set = loc => { st.from = { name: 'موقعي الحالي', ...loc }; this.map.hold = 0; this.map.fk = null; this.render(true); }; if (navigator.geolocation) navigator.geolocation.getCurrentPosition(p => { const loc = { lat: p.coords.latitude, lng: p.coords.longitude }; App.gps = loc; set(loc); }, () => { toast('فعّل خدمة الموقع للمتصفح', 'bad'); set(App.gps || (st.from.name === 'موقعي الحالي' ? st.from : jitter(C0, .5))); }, { enableHighAccuracy: true, timeout: 8000 }); else set(st.from); },
      where: () => { st.stage = 'search'; st.pickFor = 'to'; st.q = ''; st.results = []; this.render(true); },
      back: () => { st.stage = st.stage === 'pick' ? 'search' : 'home'; if (st.stage === 'home') st.to = null; this.render(true); },
      editFrom: () => { st.pickFor = 'from'; st.q = ''; st.results = []; this.render(true); },
      editTo: () => { st.pickFor = 'to'; st.q = ''; st.results = []; this.render(true); },
      useMe: () => this.choose({ name: 'موقعي الحالي', ...(App.gps || jitter(C0, .4)) }),
      pickMap: () => { st.stage = 'pick'; this.render(true); },
      pay: () => { st.pay = st.pay === 'cash' ? 'wallet' : 'cash'; if (st.pay === 'wallet' && (me.wallet || 0) <= 0) toast('رصيد محفظتك صفر، سيتم الدفع نقداً للمبلغ المتبقي'); this.render(true); },
      clearPromo: () => { st.promo = ''; this.render(true); },
      openWallet: () => { const b2 = $('[data-tab="wallet"]'); b2 && b2.click(); },
      myTrips: () => { st.tab = 'trips'; this.render(true); },
      openWheel: () => { st.tab = 'settings'; this.render(true); }, // دولاب الحظ انشال من التطبيق
      myPrizes: () => { st.tab = 'prizes'; this.render(true); },
      spin: () => this.spin(),
      mktToggle: () => { DB.tx(db => { const u = db.users.find(x => x.id === me.id); u.mktOptIn = u.mktOptIn === false; }); toast(U(me.id).mktOptIn === false ? 'تم إيقاف إشعارات العروض' : 'تم تشغيل إشعارات العروض', 'ok'); window.Native && Native.syncMarketing && Native.syncMarketing(); this.render(true); },
      backSettings: () => { st.tab = 'settings'; this.render(true); },
      walletToggle: () => { DB.tx(db => { const u = db.users.find(x => x.id === me.id); u.walletOn = u.walletOn === false; }); toast(U(me.id).walletOn ? 'تم تفعيل المحفظة' : 'تم إغلاق المحفظة', 'ok'); this.render(true); },
      noDest: () => this.request(null),
      request: () => this.request(st.to),
      cancel: async () => { if (await ask('إلغاء الرحلة؟', 'بدون أي رسوم إلغاء.', 'نعم، ألغِ الرحلة', true)) { DB.tx(db => Engine.cancelIn(db, db.trips.find(x => x.id === t.id), 'rider')); toast('تم إلغاء الرحلة'); st.stage = 'home'; st.to = null; this.render(true); } },
      call: () => callInfo(U(t.captainId)), chat: () => chat(t, 'rider'),
      share: async () => { const c = U(t.captainId); const txt = `أنا برحلة مع BOB CAR: الكابتن ${c?.name} • ${c?.car?.model} • لوحة ${c?.car?.plate}. من ${t.from.name} إلى ${t.to ? t.to.name : 'بدون وجهة'}`; try { await navigator.clipboard.writeText(txt); toast('تم نسخ تفاصيل الرحلة', 'ok'); } catch (err) { sheet(`<p>${esc(txt)}</p>`, { title: 'مشاركة الرحلة' }); } },
      sos: () => sheet(`<p>في حالة الطوارئ اتصل بالرقم <b class="num">911</b> (الدفاع المدني والأمن العام).</p><a class="btn red" href="tel:911">${ic('phone', 18)} اتصل بـ 911</a><p class="mute sm">رقم الرحلة: <span class="num">${t.id}</span> • لوحة السيارة: <span class="num">${esc(U(t.captainId)?.car?.plate || '')}</span></p>`, { title: 'طوارئ' }),
      rate: () => { const r = st.rate || 5; DB.tx(db => { const tr = db.trips.find(x => x.id === t.id); tr.rated = true; tr.riderRating = r; const c = db.users.find(u => u.id === tr.captainId); if (c) c.rating = r3(((c.rating || 5) * 9 + r) / 10); }); st.rate = 0; st.stage = 'home'; st.from = { name: t.to.name, lat: t.to.lat, lng: t.to.lng }; st.to = null; st.promo = ''; toast('شكراً لتقييمك', 'ok'); this.render(true); },
      skipRate: () => { DB.tx(db => { db.trips.find(x => x.id === t.id).rated = true; }); st.stage = 'home'; st.to = null; this.render(true); },
      seen: () => { DB.tx(db => { db.trips.find(x => x.id === t.id).seen = true; }); st.stage = 'home'; this.render(true); },
      goSettings: () => { st.tab = 'settings'; $$('.tabbar button').forEach(b => b.classList.remove('on')); this.render(true); },
      mapNorm: () => { this.map.setSat(false); this.render(true); }, mapSat: () => { this.map.setSat(true); this.render(true); },
      notifs: () => { const L = DB.data.notifs.filter(n => n.target === 'all' || n.target === 'riders' || n.target === me.id); sheet(L.map(n => `<div class="card nt"><b>${esc(n.title)}</b><p>${esc(n.body)}</p><small class="mute">${ago(n.at)}</small></div>`).join('') || '<div class="empty">لا توجد إشعارات</div>', { title: 'الإشعارات' }); DB.tx(db => { db.users.find(u => u.id === me.id).notifSeen = now(); }); },
      wtx: () => sheet(DB.data.tx.filter(x => x.userId === me.id).map(x => `<div class="li"><div><b>${esc(x.note)}</b><small class="mute">${arDate(x.at)}</small></div><b class="num ${x.amount >= 0 ? 'green-t' : ''}">${x.amount >= 0 ? '+' : ''}${n3(x.amount)}</b></div>`).join('') || '<div class="empty">لا توجد حركات</div>', { title: 'حركات المحفظة' }),
      topup: () => topupForm(me), support: () => supportForm(me), pass: () => passForm(me), editName: () => nameForm(me),
      redeem: async () => { const s = S(), v = r3(me.points * s.pointValue); if (await ask('استبدال النقاط', `سيتم تحويل ${me.points} نقطة إلى ${JOD(v)} في محفظتك.`, 'استبدال')) { DB.tx(db => { const u = db.users.find(x => x.id === me.id); u.wallet = r3((u.wallet || 0) + v); addTx(db, u.id, v, `استبدال ${u.points} نقطة`); u.points = 0; }); toast('تمت إضافة الرصيد', 'ok'); this.render(true); } },
      notifOn: () => Notify.enable(),
      fav: () => { Extras.toggleFav(me, t?.captainId); this.render(true); },
      famGo: () => openExt(Extras.famLink(t, 'go')), famDone: () => openExt(Extras.famLink(t, 'done')),
      saveRoute: () => Extras.saveRoute(st), family: () => Extras.famForm(me), favs: () => Extras.favSheet(me), routes: () => Extras.routesSheet(me),
      logout: () => App.logout(),
    };
    if (A[a]) return A[a]();
    sharedSettings[a] && sharedSettings[a](me);
  },
  async spin() {
    if (this.spinning) return; const me = App.me(); this.spinning = true;
    $$('[data-a="spin"]').forEach(b => b.disabled = true);
    const res = Wheel.draw(me.id, uid()); // النتيجة بتنحدد هون قبل الحركة
    if (res.err) { this.spinning = false; toast(res.err, 'bad'); return this.render(true); }
    const w = Wheel.data(), P = w.prizes.filter(p => p.active), k = P.findIndex(p => p.id === res.spin.prizeId), seg = 360 / Math.max(1, P.length);
    const target = 360 * 6 + (360 - (k + .5) * seg) + (Math.random() - .5) * seg * .6, g = $('#whrot'), t0 = performance.now(), D = 5200;
    await new Promise(done => { const step = t => { const x = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - x, 4); if (g) g.style.transform = `rotate(${(target * e).toFixed(2)}deg)`; x < 1 ? requestAnimationFrame(step) : done(); }; requestAnimationFrame(step); });
    this.spinning = false; Notify.sound && Notify.sound('admin');
    sheet(`<div class="center celeb"><div class="confetti">${[...Array(24)].map((_, i) => `<i style="--i:${i}"></i>`).join('')}</div><div class="okc">${ic('gift', 44, 2)}</div><h2>مبروك! 🎉</h2><p class="mute">ربحت</p><h1 class="lime-t">${esc(res.spin.prizeName)}</h1><p class="mute">${esc(res.spin.note)}</p>${res.spin.code ? `<p>الكود: <b class="num">${esc(res.spin.code)}</b></p>` : ''}<button class="btn lime" id="celOk">رائع</button></div>`, { title: '' });
    const ok = $('#celOk'); if (ok) ok.onclick = () => { closeSheet(); this.render(true); };
  },
  request(to) {
    const me = App.me(), st = this.st;
    if (this.active()) return;
    const promo = promoFor(st.promo || autoPromo(me), me); if (promo?.err) return toast(promo.err, 'bad');
    const r = to ? st.route : null, km = r ? r.km : 0, mins = r ? r.mins : 0;
    const est = { ...calcFare({ km, mins, from: st.from, promo, rider: me }), km, mins };
    DB.tx(db => db.trips.unshift({ id: uid(), riderId: me.id, captainId: null, ownerTab: App.tab, from: { ...st.from }, to: to ? { name: to.name, lat: to.lat, lng: to.lng } : null, status: 'searching', pay: st.pay, promoId: promo?.id || null, est, prefs: [...st.prefs], fare: null, pin: String(1000 + Math.floor(Math.random() * 9000)), createdAt: now(), declined: [], chat: [] }));
    st.stage = 'home'; st.prefs = []; this.render(true);
  },
};

/* نماذج مشتركة بين الراكب والكابتن */
function topupForm(me) {
  const s = sheet(`<p class="mute">أرسل المبلغ عبر كليك (CliQ) أو المحافظ الإلكترونية ثم أدخل رقم الحوالة، وسيتم إضافة الرصيد بعد موافقة الإدارة.</p><form id="tf" class="form"><label for="ta">المبلغ (د.أ)</label><div class="inp"><input id="ta" type="number" step="0.5" min="1" max="${S().topupLimit}" required dir="ltr"></div><small class="mute">الحد الأقصى لكل عملية: ${JOD(S().topupLimit)}</small><label for="tm">طريقة الدفع</label><div class="inp"><select id="tm"><option>كليك CliQ</option><option>زين كاش</option><option>أورنج موني</option><option>نقداً لدى المكتب</option></select></div><label for="tr">رقم الحوالة / المرجع</label><div class="inp"><input id="tr" required dir="ltr"></div><button class="btn lime">إرسال الطلب</button></form>`, { title: 'طلب شحن المحفظة' });
  $('#tf').onsubmit = e => { e.preventDefault(); const a = +$('#ta').value; if (a <= 0 || a > S().topupLimit) return toast('المبلغ خارج الحد المسموح', 'bad'); if ((me.wallet || 0) + a > S().maxWallet) return toast('سيتجاوز الرصيد الحد الأقصى للمحفظة', 'bad'); DB.tx(db => db.topups.unshift({ id: uid(), userId: me.id, amount: a, method: $('#tm').value, ref: $('#tr').value.trim(), at: now(), status: 'pending' })); s.close(); toast('تم إرسال طلب الشحن للإدارة', 'ok'); };
}
function supportForm(me) {
  const mine = DB.data.inbox.filter(m => m.userId === me.id).slice().reverse();
  const s = sheet(`<div class="schat">${mine.map(m => `<div class="bub me"><p>${esc(m.text)}</p><small>${ago(m.at)}</small></div>${m.reply ? `<div class="bub them"><b>دعم BOB CAR</b><p>${esc(m.reply)}</p></div>` : `<div class="bub wait"><small>${ic('clock', 14)} بانتظار رد الدعم</small></div>`}`).join('') || `<p class="mute center">اكتبلنا مشكلتك أو سؤالك، وفريق الدعم بيرد عليك هون وبيوصلك إشعار.</p>`}</div>
    <form id="sf" class="form"><div class="inp"><textarea id="st" required rows="3" placeholder="اكتب رسالتك…"></textarea></div><button class="btn lime">${ic('send', 18)} إرسال</button></form>
    <button class="btn ghost" data-x="wa">${ic('wa', 18)} أو راسلنا على واتساب <span class="num" dir="ltr">${esc(S().whatsapp || WA_DEFAULT)}</span></button>`, { title: 'تواصل مع الدعم' });
  const c = $('.schat'); if (c) c.scrollTop = c.scrollHeight;
  $('[data-x="wa"]').onclick = () => sharedSettings.whatsapp(me);
  $('#sf').onsubmit = e => { e.preventDefault(); const txt = $('#st').value.trim(); if (!txt) return; DB.tx(db => db.inbox.unshift({ id: uid(), userId: me.id, text: txt, at: now(), read: false })); s.close(); toast('تم إرسال رسالتك للدعم، وبيوصلك إشعار لما نرد', 'ok'); };
}
const passOk = async (me, p) => Cloud.on ? Cloud.checkPass(p) : U(me.id).pass === p;
function passForm(me) {
  const s = sheet(`<form id="pf" class="form"><label for="p0">كلمة المرور الحالية</label><div class="inp"><input id="p0" type="password" dir="ltr" required></div><label for="p1">كلمة المرور الجديدة</label><div class="inp"><input id="p1" type="password" dir="ltr" minlength="6" required></div><button class="btn lime">حفظ</button></form>`, { title: 'تغيير كلمة المرور' });
  $('#pf').onsubmit = async e => { e.preventDefault(); if (!(await passOk(me, $('#p0').value))) return toast('كلمة المرور الحالية غير صحيحة', 'bad'); DB.tx(db => { db.users.find(u => u.id === me.id).pass = $('#p1').value; }); s.close(); toast('تم تغيير كلمة المرور', 'ok'); };
}
function nameForm(me) {
  const s = sheet(`<form id="nf" class="form"><label for="n0">الاسم</label><div class="inp"><input id="n0" value="${esc(me.name)}" required></div><button class="btn lime">حفظ</button></form>`, { title: 'تعديل الاسم' });
  $('#nf').onsubmit = e => { e.preventDefault(); DB.tx(db => { db.users.find(u => u.id === me.id).name = $('#n0').value.trim(); }); s.close(); App.mod.render(true); };
}

/* ===== خيارات الإعدادات المشتركة (الراكب والكابتن) ===== */
const WA_DEFAULT = '0795613710';
const waIntl = p => { const d = String(p || WA_DEFAULT).replace(/\D/g, ''); return d.startsWith('962') ? d : '962' + d.replace(/^0/, ''); };
const waLink = (txt = '') => `https://wa.me/${waIntl(S().whatsapp)}${txt ? '?text=' + encodeURIComponent(txt) : ''}`;
const refCodeOf = u => 'B' + (u.id || '').replace(/[^a-z0-9]/gi, '').toUpperCase().slice(-5).padStart(5, '7');
function openExt(url) { try { const w = window.open(url, '_blank'); if (!w) location.href = url; } catch (e) { location.href = url; } }
/* أول قسم بالإعدادات: الإشعارات وشكل الخريطة (كانوا أزرار على الخريطة) */
function topSettings(me) {
  const grp = me.role === 'captain' ? 'captains' : 'riders';
  const unread = DB.data.notifs.filter(n => (n.target === 'all' || n.target === grp || n.target === me.id) && n.at > (me.notifSeen || 0)).length;
  const sat = !!MapPref.sat;
  return `<h3 class="mgh">الإشعارات والخريطة</h3><div class="menu">
    <button data-a="notifs">${ic('bell', 20)}<span>الإشعارات</span>${unread ? `<b class="badge inl num">${unread}</b>` : ''}${ic('chevL', 18)}</button>
    <div class="mrow">${ic('map', 20)}<span>شكل الخريطة</span><span class="seg" role="group" aria-label="شكل الخريطة"><button data-a="mapNorm" class="${sat ? '' : 'on'}" aria-pressed="${!sat}">عادية</button><button data-a="mapSat" class="${sat ? 'on' : ''}" aria-pressed="${sat}">قمر صناعي</button></span></div></div>`;
}
function menuGroup(title, items) {
  if (!items.length) return '';
  return `<h3 class="mgh">${title}</h3><div class="menu">${items.map(([a, i, n, sub, cls]) => `<button data-a="${a}" class="${cls || ''}">${ic(i, 20)}<span>${n}${sub ? `<small class="mute">${sub}</small>` : ''}</span>${cls === 'red-t' ? '' : ic('chevL', 18)}</button>`).join('')}</div>`;
}
function helpGroups() {
  const wa = S().whatsapp || WA_DEFAULT;
  return menuGroup('المساعدة والتواصل', [['support', 'msg', 'تواصل مع الدعم داخل التطبيق', 'رسالة مكتوبة وبنرد عليك هون'], ['whatsapp', 'wa', 'تواصل معنا على واتساب', `<span class="num" dir="ltr">${esc(wa)}</span>`], ['faq', 'help', 'الأسئلة الشائعة']])
    + menuGroup('عن التطبيق', [['terms', 'doc', 'الشروط والأحكام'], ['privacy', 'shield', 'سياسة الخصوصية'], ['about', 'info', 'عن BOB CAR']]);
}
function dangerGroup() {
  return `<div class="menu mtop"><button data-a="logout" class="red-t">${ic('logout', 20)}<span>تسجيل الخروج</span></button><button data-a="deleteAcc" class="red-t">${ic('userX', 20)}<span>حذف الحساب</span></button></div>`;
}
const FAQ = {
  rider: [['كيف بحسبوا الأجرة؟', () => `فتحة العداد ${JOD(S().startFare ?? FARE0.startFare)}، وكل كيلومتر ${JOD(S().kmFare ?? FARE0.kmFare)}، وكل دقيقة ${JOD(S().minuteFare ?? FARE0.minuteFare)}، وأقل أجرة ${JOD(S().minimumFare ?? FARE0.minimumFare)}.`], ['شو المحفظة؟', () => `على كل رحلة بينخصم ${JOD(S().walletPerTrip ?? .25)} من محفظتك ومن الأجرة، والباقي بتدفعه نقداً. بتقدر تطفيها من صفحة المحفظة.`], ['في رسوم إذا لغيت الرحلة؟', () => 'لا، إلغاء الرحلة من الراكب بدون أي رسوم.'], ['كيف بكسب نقاط؟', () => 'مع كل رحلة بتكسب نقاط، وبتقدر تستبدلها برصيد أو تلعب فيها دولاب الحظ.'], ['نسيت غرض بالسيارة، شو بعمل؟', () => 'تواصل معنا من «تواصل مع الدعم» أو على واتساب واذكر وقت الرحلة.']],
  captain: [['كيف بتوصلني الطلبات؟', () => 'اضغط «اضغط لتصبح نشطاً»، والطلبات القريبة ضمن نطاق التوزيع اللي اخترته بتوصلك مع رنة.'], ['كيف بغير نطاق التوزيع؟', () => 'من خانة النطاق على الخريطة بالشاشة الرئيسية، من 1 لـ 10 كم.'], ['كيف بشحن المحفظة؟', () => 'من صفحة المحفظة اضغط «طلب شحن» وابعث رقم الحوالة، والإدارة بتضيف الرصيد.'], ['ليش ما بتوصلني طلبات؟', () => `تأكد إنك نشط، وإن الموقع شغال، وإن رصيدك فوق ${JOD(S().minCaptainBalance)}.`]],
};
const sharedSettings = {
  whatsapp: me => openExt(waLink(`مرحبا BOB CAR، أنا ${me.name} (${me.role === 'captain' ? 'كابتن' : 'راكب'}) رقمي ${me.phone}`)),
  faq: me => sheet(`<div class="faq">${FAQ[me.role === 'captain' ? 'captain' : 'rider'].map(([q, a]) => `<details class="card"><summary><b>${q}</b></summary><p>${esc(a())}</p></details>`).join('')}</div><button class="btn ghost" data-x="wa">${ic('wa', 18)} لسا عندك سؤال؟ راسلنا على واتساب</button>`, { title: 'الأسئلة الشائعة' }) && ($('[data-x="wa"]').onclick = () => sharedSettings.whatsapp(me)),
  terms: () => sheet(`<div class="doct"><p>باستخدامك تطبيق BOB CAR فأنت توافق على التالي:</p><ol><li>BOB CAR منصة بتوصل الراكب بالكابتن داخل الأردن.</li><li>الأجرة بتنحسب حسب المسافة وبتظهر قبل الطلب (تقريبية) وبعد الرحلة (نهائية).</li><li>الدفع نقداً للكابتن، مع خصم المحفظة إذا كانت مفعّلة.</li><li>الاحترام واجب بين الراكب والكابتن، وأي إساءة بتعرّض الحساب للإيقاف.</li><li>الكابتن مسؤول عن صلاحية رخصته وترخيص سيارته.</li><li>بيحق لـ BOB CAR إيقاف أي حساب بيخالف هاي الشروط.</li></ol></div>`, { title: 'الشروط والأحكام' }),
  privacy: () => sheet(`<div class="doct"><ol><li>بنجمع الاسم ورقم الهاتف وموقعك أثناء استخدام التطبيق فقط، عشان نوصلك بالكابتن أو الراكب.</li><li>موقع الكابتن بيظهر للراكب بس خلال الرحلة.</li><li>ما بنبيع بياناتك لأي جهة.</li><li>صور الوثائق للكابتن بتشوفها الإدارة بس للتحقق.</li><li>بتقدر تحذف حسابك من الإعدادات بأي وقت. سجل الرحلات المالي بنحتفظ فيه حسب القانون.</li></ol></div>`, { title: 'سياسة الخصوصية' }),
  about: me => sheet(`<div class="center"><img class="brandlogo" src="icons/${me.role === 'captain' ? 'captain' : 'rider'}-512.png" alt="BOB CAR"><h2>${APP_NAME}</h2><p class="mute">الإصدار <span class="num">1.0.0</span></p><p>تطبيق نقل ركاب أردني، مشوارك أوفر وأسهل.</p></div>`, { title: 'عن BOB CAR' }),
  invite: me => inviteSheet(me),
  deleteAcc: me => deleteAccount(me),
};
function inviteSheet(me) {
  const s = S(), code = refCodeOf(me), cap = me.role === 'captain';
  if (!me.refCode) DB.tx(db => { const u = db.users.find(x => x.id === me.id); if (u && !u.refCode) u.refCode = code; });
  const mine = DB.data.users.filter(u => u.refBy === me.id), paid = mine.filter(u => u.refPaid).length;
  const reward = cap ? `${JOD(s.referJod ?? 1)} لمحفظتك` : `${s.referPts ?? 200} نقطة إلك و${s.referPts ?? 200} نقطة لصاحبك`;
  const when = cap ? 'لما ينضم ككابتن وتوافق عليه الإدارة' : 'لما يكمّل أول رحلة';
  const link = s.appLink ? `\n${s.appLink}` : '';
  const txt = cap ? `انضم لكباتن BOB CAR واكسب من سيارتك 🚖 سجّل بكود الدعوة: ${code}${link}` : `جرّب BOB CAR، مشوارك أوفر 🚕 سجّل بكود الدعوة ${code} وخذ ${s.referPts ?? 200} نقطة هدية!${link}`;
  sheet(`<div class="center invite"><div class="okc">${ic('gift', 40, 2)}</div><h2>ادعُ ${cap ? 'كابتن' : 'صديق'} واكسب</h2><p class="mute">بتاخذ ${reward} ${when}.</p>
    <div class="refc"><small class="mute">كود الدعوة تبعك</small><b class="num" dir="ltr">${code}</b><button class="lnk" data-x="copy">${ic('doc', 16)} نسخ الكود</button></div>
    <div class="two"><button class="btn lime" data-x="wa">${ic('wa', 18)} واتساب</button><button class="btn ghost" data-x="share">${ic('share', 18)} مشاركة</button></div>
    <div class="tri"><div class="card st"><small>دعوات</small><b class="num">${mine.length}</b></div><div class="card st"><small>مكتملة</small><b class="num lime-t">${paid}</b></div><div class="card st"><small>بانتظار</small><b class="num">${mine.length - paid}</b></div></div></div>`, { title: 'دعوة صديق' });
  const copy = async () => { try { await navigator.clipboard.writeText(code); toast('تم نسخ الكود', 'ok'); } catch (e) { toast('الكود: ' + code); } };
  $('[data-x="copy"]').onclick = copy;
  $('[data-x="wa"]').onclick = () => openExt('https://wa.me/?text=' + encodeURIComponent(txt));
  $('[data-x="share"]').onclick = async () => { try { if (navigator.share) return await navigator.share({ title: 'BOB CAR', text: txt }); } catch (e) { return; } try { await navigator.clipboard.writeText(txt); toast('تم نسخ رسالة الدعوة', 'ok'); } catch (e) { toast(txt); } };
}
/* مكافأة الدعوة: مرة وحدة لكل مدعو */
function payReferral(db, invitee) {
  if (!invitee || !invitee.refBy || invitee.refPaid) return;
  const inv = db.users.find(u => u.id === invitee.refBy); if (!inv) return; // صاحب الكود مش واصل لسا: بنصرفها بالرحلة الجاية
  invitee.refPaid = now();
  const s = db.settings, pts = s.referPts ?? 200, jod = s.referJod ?? 1;
  if (inv && inv.status === 'active') {
    inv.lastRef = invitee.id; // السيرفر بيتأكد إنه المكافأة لدعوة حقيقية ومرة وحدة
    if (inv.role === 'captain') { inv.wallet = r2((inv.wallet || 0) + jod); addTx(db, inv.id, jod, `مكافأة دعوة ${invitee.name}`); notify(db, inv.id, 'مكافأة دعوة 🎁', `انضم ${invitee.name} بكود دعوتك، وانضاف ${JOD(jod)} لمحفظتك.`); }
    else { inv.points = (inv.points || 0) + pts; notify(db, inv.id, 'مكافأة دعوة 🎁', `${invitee.name} كمّل أول رحلة بكود دعوتك، وانضافلك ${pts} نقطة.`); }
  }
  if (invitee.role === 'rider') { invitee.points = (invitee.points || 0) + pts; notify(db, invitee.id, 'هدية الدعوة 🎁', `انضافلك ${pts} نقطة لأنك سجلت بكود دعوة.`); }
}
const findRef = code => { const c = String(code || '').trim().toUpperCase(); return c ? DB.data.users.find(u => u.status === 'active' && u.role !== 'admin' && (u.refCode || refCodeOf(u)) === c) : null; };
async function deleteAccount(me) {
  const t = DB.data.trips.find(x => (x.riderId === me.id || x.captainId === me.id) && ACTIVE.includes(x.status));
  if (t) return toast('عندك رحلة شغالة، خلّصها أولاً وبعدين احذف الحساب', 'bad');
  if ((me.wallet || 0) < 0) return toast(`عليك مبلغ مستحق ${JOD(-me.wallet)}، سدّده أولاً من طلب شحن`, 'bad');
  const s = sheet(`<div class="alert bad"><b>حذف الحساب نهائي</b><ul><li>ما رح تقدر تدخل على هذا الحساب مرة ثانية.</li>${me.wallet > 0 ? `<li>رصيد المحفظة (${JOD(me.wallet)}) بيروح. إذا بدك ترجعه تواصل مع الدعم قبل الحذف.</li>` : ''}${me.points ? `<li>نقاطك (${me.points}) بتروح.</li>` : ''}<li>سجل رحلاتك بيضل محفوظ عند الإدارة للضرورة المالية والقانونية بدون ما يرتبط فيك.</li></ul></div>
    <form id="daf" class="form"><label for="dap">اكتب كلمة المرور للتأكيد</label><div class="inp">${ic('lock', 18)}<input id="dap" type="password" dir="ltr" required></div><label for="dar">ليش بدك تحذف حسابك؟ (اختياري)</label><div class="inp"><select id="dar"><option value="">اختر سبب</option><option>ما عاد بستخدم التطبيق</option><option>الأسعار</option><option>مشكلة برحلة</option><option>عندي حساب ثاني</option><option>سبب آخر</option></select></div><button class="btn red">${ic('trash', 18)} حذف حسابي نهائياً</button></form>`, { title: 'حذف الحساب' });
  $('#daf').onsubmit = async e => { e.preventDefault(); if (!(await passOk(me, $('#dap').value))) return toast('كلمة المرور غير صحيحة', 'bad');
    const why = $('#dar').value; s.close();
    if (!await ask('متأكد؟', 'رح ينحذف حسابك نهائياً وما بتقدر ترجعه.', 'نعم، احذف', true, 'لا، رجوع')) return;
    DB.tx(db => { const u = db.users.find(x => x.id === me.id); if (!u) return; u.online = false; u.status = 'deleted'; u.deletedAt = now(); u.deleteReason = why; u.origPhone = u.phone; u.phone = 'deleted-' + u.id; u.pass = ''; const ss = (u.sessions || [])[(u.sessions || []).length - 1]; if (ss && !ss.end) ss.end = now(); });
    App.logout(); toast('تم حذف حسابك. منتمنالك كل الخير 🙏', 'ok'); };
}
