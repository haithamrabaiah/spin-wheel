/* ===== لوحة الإدارة ===== */
const PAGES = [
  ['stats', 'activity', 'الإحصائيات'], ['live', 'radio', 'الرحلات الجارية'], ['book', 'phone', 'حجز رحلة لراكب'], ['trips', 'car', 'جميع الرحلات'], ['captains', 'userCheck', 'إدارة الكباتن'], ['adduser', 'plus', 'تسجيل كابتن أو راكب'], ['riders', 'users', 'إدارة الركاب'],
  ['approvals', 'checkCircle', 'الموافقات'], ['fares', 'dollar', 'إعدادات الأجرة'], ['commissions', 'trend', 'العمولات والإيرادات'], ['daily', 'activity', 'التقرير اليومي'], ['capreport', 'userCheck', 'تقرير الكباتن'], ['loyalty', 'gift', 'نقاط الولاء'], ['zones', 'pin', 'مناطق الازدحام'], ['promos', 'ticket', 'أكواد الخصم'],
  ['sendcode', 'send', 'إرسال كود'], ['addbal', 'search', 'إضافة رصيد'], ['topups', 'wallet', 'شحن المحفظة'], ['bans', 'ban', 'حظر كابتن'], ['notifs', 'bell', 'الإشعارات'], ['autonotifs', 'clock', 'الإشعارات التلقائية'], ['wheel', 'gift', 'إدارة دولاب الحظ'],
  ['test', 'flask', 'تجربة المشوار'], ['resets', 'key', 'استعادة كلمة المرور'], ['inbox', 'inbox', 'البريد الوارد'], ['roles', 'shield', 'الرتب والصلاحيات'], ['audit', 'history', 'سجل العمليات'],
];
// صفحات بتعتمد على سجل الرحلات: بنوضّح إذا الأقدم من 60 يوم لسا مش محمّل
const OLD_PAGES = ['stats', 'trips', 'captains', 'riders', 'commissions', 'daily', 'capreport'];
const LIVE_PAGES = ['stats', 'daily', 'capreport', 'live', 'tripv', 'audit', 'captains', 'trips', 'approvals', 'topups', 'resets', 'inbox'];
const fld = (label, id, val, unit = '', type = 'number', step = 'any') => `<label for="${id}">${label}</label><div class="inp unit">${unit ? `<span class="u">${unit}</span>` : ''}<input id="${id}" type="${type}" step="${step}" value="${esc(val ?? '')}" dir="ltr"></div>`;
const cntBadge = n => n ? `<i class="cnt">${n}</i>` : '';

const Admin = {
  st: { page: 'stats', chart: 'rev', range: 'week', trF: 'all', trQ: '', trP: 0, capTab: 'list', capF: 'all', capQ: '', rdQ: '', rev: -1 },
  can(p) { if (p === 'tripv') return this.can('live') || this.can('trips'); const me = App.me(); return me.perms === 'all' || (me.perms || []).includes(p); },
  mount(root) {
    this.root = root; const first = PAGES.find(p => this.can(p[0])); if (!this.can(this.st.page)) this.st.page = first ? first[0] : 'stats';
    root.innerHTML = `<div class="adm"><aside class="drawer" id="drawer"><div class="dh"><b class="brand row gap"><img src="icons/admin-192.png" alt="" class="admlogo"> Q CAR <span class="mute">الإدارة</span></b><button class="icbtn" data-a="closeMenu" aria-label="إغلاق">${ic('x', 24)}</button></div><nav id="nav"></nav><button class="navi out" data-a="logout">${ic('logout', 22)}<span>خروج</span></button></aside><div class="dbg" id="dbg" data-a="closeMenu"></div>
      <main class="amain"><header class="ahead"><button class="icbtn" data-a="menu" aria-label="القائمة">${ic('menu', 26)}</button><h1 id="ptitle"></h1><span class="livei num" id="livei"></span></header><div class="acont" id="acont"></div></main></div>`;
    root.onclick = e => this.click(e);
    this.show(this.st.page);
  },
  unmount() { this.map && this.map.destroy(); this.map = null; this.root.onclick = null; this.ro && this.ro.disconnect(); },
  nav() {
    const d = DB.data, badges = { approvals: d.users.filter(u => u.status === 'pending').length, topups: d.topups.filter(t => t.status === 'pending').length, resets: d.resets.filter(r => r.status === 'pending').length, inbox: d.inbox.filter(m => !m.read).length, live: d.trips.filter(t => ACTIVE.includes(t.status)).length };
    $('#nav').innerHTML = PAGES.filter(p => this.can(p[0]) && (p[0] !== 'wheel' || (DB.data.wheel?.spins || []).some(x => x.status === 'pending'))).map(([k, i, n]) => `<button class="navi ${k === this.st.page ? 'on' : ''}" data-page="${k}">${ic(i, 22)}<span>${n}</span>${cntBadge(badges[k])}</button>`).join('');
    $('#livei').innerHTML = `مباشر ${badges.live} <i class="ld"></i>`;
  },
  show(p) {
    if (!this.can(p)) return toast('ليس لديك صلاحية لهذه الصفحة', 'bad');
    this.st.page = p; $('#drawer').classList.remove('open'); $('#dbg').classList.remove('open');
    if (this.map) { this.map.destroy(); this.map = null; }
    this.ro && this.ro.disconnect(); this.ro = null;
    $('#ptitle').textContent = p === 'tripv' ? 'تفاصيل الرحلة' : PAGES.find(x => x[0] === p)[2];
    this.render(true); $('#acont').scrollTop = 0;
  },
  refresh() { this.render(); }, tick() { this.render(); this.opsTick && this.opsTick(); },
  render(force) {
    const st = this.st; this.nav();
    if (this.map) this.mapTick();
    if (!force) { if (DB.data.rev === st.rev || !LIVE_PAGES.includes(st.page)) return; const a = document.activeElement; if (a && a.closest && a.closest('#acont') && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return; if (!$('#sheetM').hidden) return; }
    st.rev = DB.data.rev;
    const sc = $('#acont').scrollTop; const fn = this['p_' + st.page]; $('#acont').innerHTML = (fn ? fn.call(this) : '') + this.oldNote();
    this.after && this.after(); this.after = null; if (!force) $('#acont').scrollTop = sc;
  },
  oldNote() {
    if (typeof Cloud === 'undefined' || !Cloud.on || Cloud.oldLoaded || !OLD_PAGES.includes(this.st.page)) return '';
    return `<div class="alert rest oldn">${ic('clock', 16)} معروض آخر 60 يوم من الرحلات والحركات بس، عشان نوفّر على الخطة المجانية. <button class="lnk" data-oldload>${this.st.oldBusy ? 'جاري التحميل…' : 'تحميل الأقدم'}</button></div>`;
  },
  async loadOld() {
    const st = this.st; if (st.oldBusy) return; st.oldBusy = true; this.render(true);
    const ok = await Cloud.loadOld(); st.oldBusy = false;
    toast(ok ? 'تم تحميل كل الرحلات القديمة' : 'تعذّر التحميل، حاول مرة ثانية', ok ? 'ok' : 'bad'); this.render(true);
  },
  /* ---------- الإحصائيات ---------- */
  p_stats() {
    const d = DB.data, t0 = startOfDay(), y0 = t0 - DAY;
    const tr = (a, b) => d.trips.filter(t => t.createdAt >= a && t.createdAt < b), rev = L => L.filter(t => t.status === 'completed' || t.fare?.cancelFee).reduce((s, t) => s + (t.fare?.total || 0), 0);
    const today = tr(t0, t0 + DAY), yest = tr(y0, t0), pct = (a, b) => b ? Math.round((a - b) / b * 100) : (a ? 100 : 0);
    const rT = rev(today), rY = rev(yest), on = d.users.filter(isOnline).length, act = d.trips.filter(t => ACTIVE.includes(t.status)).length;
    const comp = today.filter(t => t.status === 'completed').length, compRate = today.length ? Math.round(comp / today.length * 100) : 0;
    const trend = p => `<span class="tr ${p < 0 ? 'down' : ''} num">${Math.abs(p)}% ${ic('trend', 16)}</span>`;
    this.after = () => this.chart();
    return `<div class="grid2"><div class="kpi"><i class="kic lime">${ic('activity', 26)}</i><small>رحلات اليوم</small><b class="num">${today.length}</b>${trend(pct(today.length, yest.length))}</div>
      <div class="kpi"><i class="kic blue">${ic('dollar', 26)}</i><small>إيرادات اليوم</small><b class="num">${n3(rT)}<span class="cur">د.أ</span></b>${trend(pct(rT, rY))}</div>
      <div class="kpi"><span class="lv">مباشر <i class="ld"></i></span><i class="kic pink">${ic('activity', 26)}</i><small>الرحلات النشطة</small><b class="num">${act}</b></div>
      <div class="kpi"><span class="lv">مباشر <i class="ld"></i></span><i class="kic green">${ic('users', 26)}</i><small>الكباتن المتصلون</small><b class="num">${on}</b></div></div>
      <div class="card chartc"><div class="row between wrap"><div><small class="mute">${{ rev: 'الإيرادات', trips: 'الرحلات', users: 'المستخدمون الجدد' }[this.st.chart]}</small><b class="num big" id="chTot"></b></div>
      <div class="row gap wrap"><div class="seg">${[['rev', 'الإيرادات'], ['trips', 'الرحلات'], ['users', 'المستخدمون']].map(([k, n]) => `<button data-chart="${k}" class="${this.st.chart === k ? 'on' : ''}">${n}</button>`).join('')}</div><div class="seg">${[['day', 'اليوم'], ['week', 'الأسبوع']].map(([k, n]) => `<button data-range="${k}" class="${this.st.range === k ? 'on' : ''}">${n}</button>`).join('')}</div></div></div><div class="fig" id="fig"></div></div>
      <div class="grid3"><div class="card st"><small>نسبة الإكمال اليوم</small><b class="num">${compRate}%</b></div><div class="card st"><small>عمولة التطبيق اليوم</small><b class="num">${n3(rT * S().commission)}</b></div><div class="card st"><small>إجمالي الركاب</small><b class="num">${d.users.filter(u => u.role === 'rider').length}</b></div><div class="card st"><small>إجمالي الكباتن</small><b class="num">${d.users.filter(u => u.role === 'captain' && u.status === 'active').length}</b></div><button class="card st" data-page="approvals"><small>بانتظار الموافقة</small><b class="num lime-t">${d.users.filter(u => u.status === 'pending').length}</b></button><button class="card st" data-page="topups"><small>طلبات شحن معلقة</small><b class="num lime-t">${d.topups.filter(t => t.status === 'pending').length}</b></button></div>`;
  },
  chart() {
    const fig = $('#fig'); if (!fig) return; const st = this.st, d = DB.data;
    const buckets = st.range === 'week' ? [...Array(7)].map((_, i) => { const a = startOfDay() - (6 - i) * DAY; return { a, b: a + DAY, l: new Date(a).toLocaleDateString('ar-JO', { weekday: 'short' }) }; }) : [...Array(24)].map((_, i) => { const a = startOfDay() + i * 36e5; return { a, b: a + 36e5, l: String(i) }; });
    const val = ({ a, b }) => st.chart === 'users' ? d.users.filter(u => u.createdAt >= a && u.createdAt < b && u.role !== 'admin').length : st.chart === 'trips' ? d.trips.filter(t => t.createdAt >= a && t.createdAt < b).length : d.trips.filter(t => t.createdAt >= a && t.createdAt < b && (t.status === 'completed' || t.fare?.cancelFee)).reduce((s, t) => s + (t.fare?.total || 0), 0);
    const V = buckets.map(val), tot = V.reduce((a, b) => a + b, 0);
    $('#chTot').innerHTML = st.chart === 'rev' ? `${n3(tot)} <span class="cur">د.أ</span>` : tot;
    const draw = () => {
      const W = fig.clientWidth, H = fig.clientHeight, L = 44, R = 12, T = 14, B = 28, mx = Math.max(...V, 0.001) * 1.12;
      const X = i => L + (W - L - R) * i / (V.length - 1), Y = v => T + (H - T - B) * (1 - v / mx);
      const P = V.map((v, i) => [X(i), Y(v)]);
      let path = `M${P[0][0]},${P[0][1]}`; for (let i = 0; i < P.length - 1; i++) { const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2; path += ` C${p1[0] + (p2[0] - p0[0]) / 6},${Math.min(H - B, p1[1] + (p2[1] - p0[1]) / 6)} ${p2[0] - (p3[0] - p1[0]) / 6},${Math.min(H - B, p2[1] - (p3[1] - p1[1]) / 6)} ${p2[0]},${p2[1]}`; }
      const ticks = [0, 1, 2, 3, 4].map(k => mx / 1.12 * k / 4), step = W < 520 ? (V.length > 10 ? 4 : 2) : (V.length > 10 ? 2 : 1);
      fig.innerHTML = `<svg width="${W}" height="${H}"><defs><linearGradient id="gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#222022" stop-opacity=".25"/><stop offset="1" stop-color="#222022" stop-opacity="0"/></linearGradient></defs>
        ${ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" class="ax">${st.chart === 'rev' ? v.toFixed(v < 10 ? 2 : 0) : Math.round(v)}</text>`).join('')}
        ${buckets.map((b, i) => i % step === 0 ? `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" class="ax">${b.l}</text>` : '').join('')}
        <path d="${path} L${X(V.length - 1)},${H - B} L${L},${H - B}Z" fill="url(#gf)"/><path d="${path}" fill="none" stroke="#222022" stroke-width="3" stroke-linecap="round"/>
        <circle cx="${P[P.length - 1][0]}" cy="${P[P.length - 1][1]}" r="5" fill="#222022" stroke="#fff" stroke-width="2"/></svg>`;
    };
    draw(); this.ro = new ResizeObserver(draw); this.ro.observe(fig);
  },
  /* ---------- الرحلات ---------- */
  p_live() {
    const L = DB.data.trips.filter(t => ACTIVE.includes(t.status));
    this.after = () => { this.mkMap('liveMap'); };
    return `<div class="card mapc"><div class="mapbox sm" id="liveMap"></div><div class="lg2"><span><i class="dot lime"></i> رحلة نشطة</span><span><i class="dot w"></i> كابتن متاح</span><span><i class="dot heat"></i> أماكن طلبات اليوم</span></div></div>
    ${L.map(t => this.tripRow(t, true)).join('') || `<div class="empty">${ic('radio', 40)}<p>لا توجد رحلات نشطة الآن</p><button class="btn ghost" data-page="test">أنشئ رحلة تجريبية</button></div>`}`;
  },
  tripRow(t, big) { const r = U(t.riderId), c = U(t.captainId); return `<button class="card trow" data-trip="${t.id}"><div class="row between"><b>${esc(r?.name || '-')} ← ${esc(c?.name || 'بانتظار كابتن')}</b>${pill(t.status)}</div><div class="mute sm ell">${esc(t.from.name)} ← ${t.to ? esc(t.to.name) : 'بدون وجهة'}</div><div class="row between"><span class="mute sm num">${ago(t.createdAt)}</span><b class="num">${JOD(t.fare?.total ?? t.est?.total ?? 0)}</b></div></button>`; },
  p_trips() {
    const st = this.st, q = st.trQ.trim();
    let L = DB.data.trips.filter(t => st.trF === 'all' || (st.trF === 'active' ? ACTIVE.includes(t.status) : t.status === st.trF));
    if (q) L = L.filter(t => [U(t.riderId), U(t.captainId)].some(u => u && (u.name.includes(q) || u.phone.includes(q))));
    const per = 25, pages = Math.max(1, Math.ceil(L.length / per)); st.trP = Math.min(st.trP, pages - 1);
    const rows = L.slice(st.trP * per, st.trP * per + per);
    return `<div class="row between wrap"><span class="mute sm num">${L.length} رحلة</span><button class="btn ghost sm" data-a="exportTrips">${ic('upload', 16)} تصدير لملف إكسل</button></div><div class="inp srch">${ic('search', 18)}<input id="trQ" placeholder="بحث بالاسم أو الهاتف" value="${esc(st.trQ)}"></div>
    <div class="chips">${[['all', 'الكل'], ['active', 'نشطة'], ['completed', 'مكتملة'], ['cancelled', 'ملغاة']].map(([k, n]) => `<button class="chip ${st.trF === k ? 'on' : ''}" data-trf="${k}">${n} <span class="num">${k === 'all' ? DB.data.trips.length : DB.data.trips.filter(t => k === 'active' ? ACTIVE.includes(t.status) : t.status === k).length}</span></button>`).join('')}</div>
    <div class="tbl"><table><thead><tr><th>الراكب</th><th>الكابتن</th><th>الحالة</th><th>المبلغ</th><th>اليوم</th></tr></thead><tbody>${rows.map(t => `<tr data-trip="${t.id}"><td><span class="tno num">${tripNo(t)}</span> ${esc(U(t.riderId)?.name || '-')}</td><td>${esc(U(t.captainId)?.name || '-')}</td><td>${pill(t.status)}</td><td class="num">${n3(t.fare?.total ?? t.est?.total ?? 0)}</td><td class="num mute">${new Date(t.createdAt).toLocaleDateString('ar-JO', { day: 'numeric' })}</td></tr>`).join('') || '<tr><td colspan="5" class="mute center">لا توجد نتائج</td></tr>'}</tbody></table></div>
    <div class="pager"><button class="btn ghost sm" data-a="trPrev" ${st.trP ? '' : 'disabled'}>السابق</button><span class="mute">صفحة <b class="num">${st.trP + 1}</b> من <span class="num">${pages}</span></span><button class="btn ghost sm" data-a="trNext" ${st.trP < pages - 1 ? '' : 'disabled'}>التالي</button></div>`;
  },
  tripSheet(id) {
    const t = DB.data.trips.find(x => x.id === id); if (!t) return;
    const s = sheet(tripDetails(t, { admin: true }) + (ACTIVE.includes(t.status) ? `<button class="btn red" id="admCancel">إلغاء الرحلة من الإدارة</button>` : ''), { title: 'تفاصيل الرحلة' });
    const b = $('#admCancel'); if (b) b.onclick = async () => { s.close(); if (await ask('إلغاء الرحلة؟', 'سيتم إلغاء الرحلة بدون رسوم على الراكب أو الكابتن.', 'إلغاء الرحلة', true)) { DB.tx(db => Engine.cancelIn(db, db.trips.find(x => x.id === id), 'admin', 'ألغيت من الإدارة')); toast('تم إلغاء الرحلة'); this.render(true); } };
  },
  /* ---------- الكباتن ---------- */
  capStats(c) {
    const L = DB.data.trips.filter(t => t.captainId === c.id), done = L.filter(t => t.status === 'completed');
    const gross = done.reduce((s, t) => s + t.fare.total, 0), comm = done.reduce((s, t) => s + (t.commission ?? r2(t.fare.total * S().commission)), 0);
    return { n: done.length, cancels: L.filter(t => t.status === 'cancelled' && t.cancelledBy === 'captain').length, earn: gross - comm, comm };
  },
  capStatus(c) { return c.status === 'banned' ? ['موقوف', 'bad'] : c.status === 'pending' ? ['بانتظار الموافقة', 'warn'] : c.status === 'rejected' ? ['مرفوض', 'bad'] : c.status === 'deleted' ? ['حذف حسابه', 'bad'] : isOnline(c) ? [busy(c.id) ? 'في رحلة' : 'متصل', 'ok'] : ['غير متصل', '']; },
  p_captains() {
    const st = this.st, all = DB.data.users.filter(u => u.role === 'captain'), on = all.filter(isOnline);
    const tabs = `<div class="row between wrap"><div class="seg">${[['list', 'list', 'قائمة'], ['map', 'map', 'خريطة'], ['log', 'history', 'سجل الاتصال']].map(([k, i, n]) => `<button data-captab="${k}" class="${st.capTab === k ? 'on' : ''}">${ic(i, 18)} ${n}</button>`).join('')}</div><span class="mute num">متصل الآن: ${on.length}</span></div>`;
    if (st.capTab === 'map') { this.after = () => this.mkMap('capMap', 'caps'); return tabs + `<div class="card mapc"><div class="mapbox" id="capMap"></div><div class="lg2"><span><i class="dot lime"></i> في رحلة</span><span><i class="dot w"></i> متاح</span></div></div>`; }
    if (st.capTab === 'log') return tabs + this.logHtml(null, st.logF || 'all', st.logR || 'today');
    const q = st.capQ.trim();
    let L = all.filter(c => st.capF === 'all' || (st.capF === 'on' ? isOnline(c) : st.capF === 'off' ? c.status === 'active' && !isOnline(c) : c.status === st.capF));
    if (q) L = L.filter(c => c.name.includes(q) || c.phone.includes(q.replace(/^\+?962/, '0')));
    const f = [['all', 'الكل', all.length], ['on', 'متصل', on.length], ['off', 'غير متصل', all.filter(c => c.status === 'active' && !isOnline(c)).length], ['banned', 'موقوف', all.filter(c => c.status === 'banned').length], ['pending', 'بانتظار', all.filter(c => c.status === 'pending').length]];
    return tabs + `<div class="inp srch">${ic('search', 18)}<input id="capQ" placeholder="بحث بالاسم أو الهاتف" value="${esc(st.capQ)}" dir="auto"></div><div class="chips">${f.map(([k, n, c]) => `<button class="chip ${st.capF === k ? 'on' : ''}" data-capf="${k}">${n} <span class="num">${c}</span></button>`).join('')}</div><p class="tcount">${q || st.capF !== 'all' ? `<span class="num">${L.length.toLocaleString('en')}</span> من ` : ''}<span class="num">${all.length.toLocaleString('en')}</span> كابتن</p>
    ${L.map(c => { const s = this.capStats(c), cs = this.capStatus(c); return `<div class="card capc"><div class="row between"><div class="row gap"><div class="av">${esc(c.name[0])}</div><div><b>${esc(c.name)}</b>${c.bot ? ' <small class="tag">آلي</small>' : ''}<div class="num mute sm">${esc(c.origPhone || c.phone)}</div></div></div><span class="pill ${cs[1]}">${cs[0]}</span></div>
      <div class="mute sm">${esc(c.car?.model || '')} • ${esc(c.car?.color || '')} • <span class="num">${esc(c.car?.plate || '')}</span></div>
      <div class="grid3 mini"><div><small>رحلات</small><b class="num">${s.n}</b></div><div><small>إلغاء</small><b class="num">${s.cancels}</b></div><div><small>تقييم</small><b class="num">★ ${c.rating || 5}</b></div><div><small>أرباح</small><b class="num">${n3(s.earn)}</b></div><div><small>عمولة</small><b class="num">${n3(s.comm)}</b></div><div><small>رصيد</small><b class="num ${c.wallet < 0 ? 'red-t' : ''}">${n3(c.wallet || 0)}</b></div></div>
      <div class="acts">${c.status === 'pending' ? `<button class="chip ok" data-cap="approve" data-id="${c.id}">${ic('check', 16)} موافقة</button><button class="chip" data-cap="reject" data-id="${c.id}">${ic('x', 16)} رفض</button>` : ''}
      ${c.status === 'active' ? `<button class="chip warn" data-cap="ban" data-id="${c.id}">${ic('ban', 16)} إيقاف</button>` : c.status === 'banned' ? `<button class="chip ok" data-cap="unban" data-id="${c.id}">${ic('check', 16)} تفعيل</button>` : ''}
      <button class="chip" data-cap="edit" data-id="${c.id}">${ic('edit', 16)} تعديل</button><button class="chip" data-cap="loc" data-id="${c.id}">${ic('pin', 16)} الموقع</button><button class="chip" data-cap="log" data-id="${c.id}">${ic('history', 16)} سجل الاتصال</button><button class="chip red" data-cap="del" data-id="${c.id}" aria-label="حذف">${ic('trash', 16)}</button></div></div>`; }).join('') || '<div class="empty">لا توجد نتائج</div>'}`;
  },
  logHtml(cid, f = 'all', range = 'today') {
    const from = range === 'today' ? startOfDay() : now() - (range === '7' ? 7 : 30) * DAY;
    const caps = DB.data.users.filter(u => u.role === 'captain' && (!cid || u.id === cid));
    let rows = []; caps.forEach(c => (c.sessions || []).forEach(s => { if ((s.end || now()) >= from) rows.push({ c, s }); }));
    rows = rows.filter(r => f === 'all' || (f === 'on' ? !r.s.end : !!r.s.end)).sort((a, b) => b.s.start - a.s.start);
    const total = rows.reduce((t, r) => t + ((r.s.end || now()) - Math.max(r.s.start, from)), 0);
    return `<div class="grid2"><div class="card st"><small>جلسات ${range === 'today' ? 'اليوم' : 'الفترة'}</small><b class="num lime-t">${rows.length}</b></div><div class="card st"><small>مدة الاتصال</small><b class="num">${dur(total)}</b></div></div>
    <div class="chips">${[['all', 'الكل'], ['on', 'متصل'], ['off', 'غير متصل']].map(([k, n]) => `<button class="chip ${f === k ? 'on' : ''}" data-logf="${k}" data-cid="${cid || ''}" data-range="${range}">${n}</button>`).join('')}<span class="sep"></span>${[['today', 'اليوم'], ['7', 'آخر 7 أيام'], ['30', 'آخر 30 يوم']].map(([k, n]) => `<button class="chip ${range === k ? 'on' : ''}" data-logr="${k}" data-cid="${cid || ''}" data-f="${f}">${n}</button>`).join('')}</div>
    ${rows.map(({ c, s }) => `<div class="card logr"><div><b class="ell">${esc(c.name)}</b><div class="num mute sm">${esc(c.phone)}</div></div><span class="tag">${c.bot ? 'آلي' : 'يدوي'}</span><span class="pill ${s.end ? '' : 'ok'}">${s.end ? 'غير متصل' : '● متصل'}</span><div class="sm"><div class="num">${arDate(s.start)}</div><small class="mute">${s.end ? 'المدة ' + dur(s.end - s.start) : ago(s.start)}</small></div></div>`).join('') || '<div class="empty">لا توجد جلسات</div>'}`;
  },
  logSheet(cid, f, range) { const c = U(cid); const s = sheet(this.logHtml(cid, f, range), { title: `سجل الاتصال${c ? ' • ' + esc(c.name) : ''}` }); s.el.onclick = e => { const b = e.target.closest('[data-logf],[data-logr]'); if (!b) return; this.logSheet(cid, b.dataset.logf || b.dataset.f, b.dataset.logr || b.dataset.range); }; },
  userEdit(u) {
    const cap = u.role === 'captain';
    const s = sheet(`<form id="ue" class="form"><label for="un">الاسم</label><div class="inp"><input id="un" value="${esc(u.name)}" required></div><label for="up">الهاتف</label><div class="inp"><input id="up" value="${esc(u.phone)}" dir="ltr" required></div>
      ${cap ? `<label for="um">السيارة</label><div class="inp"><input id="um" value="${esc(u.car?.model || '')}"></div><div class="two"><div><label for="uc">اللون</label><div class="inp"><input id="uc" value="${esc(u.car?.color || '')}"></div></div><div><label for="ul">اللوحة</label><div class="inp"><input id="ul" value="${esc(u.car?.plate || '')}" dir="ltr"></div></div></div>` : `<label for="upt">النقاط</label><div class="inp"><input id="upt" type="number" value="${u.points || 0}" dir="ltr"></div>`}
      <label for="upw">كلمة مرور جديدة (اختياري)</label><div class="inp"><input id="upw" type="text" dir="ltr" minlength="6"></div><button class="btn lime">حفظ</button></form>`, { title: 'تعديل ' + (cap ? 'الكابتن' : 'الراكب') });
    $('#ue').onsubmit = e => { e.preventDefault(); const ph = normPhone($('#up').value); if (!isPhone(ph)) return toast('رقم هاتف غير صحيح', 'bad'); DB.tx(db => { const x = db.users.find(y => y.id === u.id); x.name = $('#un').value.trim(); x.phone = ph; if (cap) x.car = { model: $('#um').value, color: $('#uc').value, plate: $('#ul').value }; else x.points = +$('#upt').value || 0; if ($('#upw').value.length >= 6) x.pass = $('#upw').value; }); s.close(); toast('تم الحفظ', 'ok'); this.render(true); };
  },
  async capAct(a, id) {
    const c = U(id); if (!c) return;
    if (a === 'edit') return this.userEdit(c);
    if (a === 'log') return this.logSheet(id);
    if (a === 'loc') { if (!c.loc) return toast('لا يوجد موقع معروف'); const s = sheet(`<div class="mapbox sm" id="locMap"></div><p class="mute sm num">${c.loc.lat.toFixed(5)}, ${c.loc.lng.toFixed(5)} • ${isOnline(c) ? 'متصل الآن' : 'آخر موقع معروف'}</p><a class="btn ghost" target="_blank" rel="noopener" href="https://www.google.com/maps?q=${c.loc.lat},${c.loc.lng}">${ic('nav', 18)} فتح في خرائط Google</a>`, { title: 'موقع ' + esc(c.name), onClose: () => mv.destroy() }); const mv = new MapView($('#locMap'), { dark: true }); mv.set('c', c.loc, 'car'); setTimeout(() => mv.fit([c.loc], { top: 20, minKm: 1 }), 50); return; }
    const M = { approve: ['الموافقة على الكابتن', `سيتم تفعيل حساب ${c.name}.`, 'موافقة', 'active'], reject: ['رفض الطلب', `سيتم رفض طلب ${c.name}.`, 'رفض', 'rejected'], ban: ['إيقاف الكابتن', `لن يتمكن ${c.name} من استقبال الطلبات.`, 'إيقاف', 'banned'], unban: ['تفعيل الكابتن', `سيتم إعادة تفعيل ${c.name}.`, 'تفعيل', 'active'], del: ['حذف الحساب', `سيتم حذف حساب ${c.name} نهائياً.`, 'حذف', null] }[a];
    if (!M || !(await ask(M[0], M[1], M[2], ['reject', 'ban', 'del'].includes(a)))) return;
    DB.tx(db => { const i = db.users.findIndex(u => u.id === id); if (a === 'del') { db.users.splice(i, 1); return; } const u = db.users[i]; u.status = M[3]; if (M[3] !== 'active') u.online = false; if (a === 'ban') db.bans.unshift({ id: uid(), userId: id, reason: 'من إدارة الكباتن', at: now(), by: App.me().name }); if (a === 'approve') notify(db, id, 'تم تفعيل حسابك', 'مبروك! تمت الموافقة على حسابك ويمكنك الآن استقبال الطلبات.'); if (a === 'approve' && typeof payReferral === 'function') payReferral(db, u); });
    toast('تم', 'ok'); this.render(true);
  },
  /* ---------- الركاب ---------- */
  p_riders() {
    const q = this.st.rdQ.trim(); let L = DB.data.users.filter(u => u.role === 'rider'); if (q) L = L.filter(u => u.name.includes(q) || u.phone.includes(q));
    return `<div class="inp srch">${ic('search', 18)}<input id="rdQ" placeholder="بحث بالاسم أو الهاتف" value="${esc(this.st.rdQ)}"></div><p class="tcount">${q ? `<span class="num">${L.length.toLocaleString('en')}</span> من ` : ''}<span class="num">${DB.data.users.filter(u => u.role === 'rider').length.toLocaleString('en')}</span> راكب</p>
    ${L.map(u => { const T = DB.data.trips.filter(t => t.riderId === u.id); return `<div class="card capc"><div class="row between"><div class="row gap"><div class="av">${esc(u.name[0])}</div><div><b>${esc(u.name)}</b><div class="num mute sm">${esc(u.origPhone || u.phone)}</div></div></div><span class="pill ${u.status === 'active' ? 'ok' : 'bad'}">${u.status === 'banned' ? 'محظور' : u.status === 'deleted' ? 'حذف حسابه' : 'نشط'}</span></div>
      <div class="grid3 mini"><div><small>رحلات</small><b class="num">${T.filter(t => t.status === 'completed').length}</b></div><div><small>إلغاءات</small><b class="num">${T.filter(t => t.status === 'cancelled' && t.cancelledBy === 'rider').length}</b></div><div><small>رصيد</small><b class="num ${u.wallet < 0 ? 'red-t' : ''}">${n3(u.wallet || 0)}</b></div><div><small>نقاط</small><b class="num lime-t">${u.points || 0}</b></div><div><small>منذ</small><b class="sm">${arShort(u.createdAt)}</b></div><div><small>آخر رحلة</small><b class="sm">${T[0] ? arShort(T[0].createdAt) : '-'}</b></div></div>
      <div class="acts"><button class="chip" data-rd="edit" data-id="${u.id}">${ic('edit', 16)} تعديل</button><button class="chip" data-rd="bal" data-id="${u.id}">${ic('wallet', 16)} رصيد</button><button class="chip" data-rd="trips" data-id="${u.id}">${ic('car', 16)} الرحلات</button>${u.status === 'banned' ? `<button class="chip ok" data-rd="unban" data-id="${u.id}">رفع الحظر</button>` : `<button class="chip warn" data-rd="ban" data-id="${u.id}">${ic('ban', 16)} حظر</button>`}<button class="chip red" data-rd="del" data-id="${u.id}" aria-label="حذف">${ic('trash', 16)}</button></div></div>`; }).join('')}`;
  },
  async rdAct(a, id) {
    const u = U(id); if (!u) return;
    if (a === 'edit') return this.userEdit(u);
    if (a === 'bal') return this.balSheet(u);
    if (a === 'trips') return sheet(DB.data.trips.filter(t => t.riderId === id).map(t => this.tripRow(t)).join('') || '<div class="empty">لا توجد رحلات</div>', { title: 'رحلات ' + esc(u.name) });
    const M = { ban: ['حظر الراكب', 'حظر', 'banned'], unban: ['رفع الحظر', 'رفع الحظر', 'active'], del: ['حذف الراكب نهائياً', 'حذف', null] }[a];
    if (!(await ask(M[0], `${u.name} • ${u.phone}`, M[1], a !== 'unban'))) return;
    DB.tx(db => { const i = db.users.findIndex(x => x.id === id); if (a === 'del') db.users.splice(i, 1); else { db.users[i].status = M[2]; if (a === 'ban') db.bans.unshift({ id: uid(), userId: id, reason: 'من إدارة الركاب', at: now(), by: App.me().name }); } });
    this.render(true);
  },
  balSheet(u) {
    const s = sheet(`<div class="card row between"><span>${esc(u.name)} • <span class="num">${esc(u.phone)}</span></span><b class="num">${JOD(u.wallet || 0)}</b></div><form id="bf" class="form">${fld('المبلغ (سالب للخصم)', 'ba', '', 'JOD')}<label for="bn">ملاحظة</label><div class="inp"><input id="bn" value="إضافة رصيد من الإدارة"></div><button class="btn lime">تنفيذ</button></form>`, { title: 'تعديل الرصيد' });
    $('#bf').onsubmit = e => { e.preventDefault(); const a = +$('#ba').value; if (!a) return; if ((u.wallet || 0) + a > S().maxWallet) return toast(`سيتجاوز الحد الأقصى للمحفظة (${JOD(S().maxWallet)})`, 'bad'); DB.tx(db => { const x = db.users.find(y => y.id === u.id); x.wallet = r3((x.wallet || 0) + a); addTx(db, x.id, a, $('#bn').value, App.me().name); notify(db, x.id, a > 0 ? 'تمت إضافة رصيد' : 'تم خصم رصيد', `${a > 0 ? 'أضيف' : 'خُصم'} ${JOD(Math.abs(a))} ${a > 0 ? 'إلى' : 'من'} محفظتك.`); }); s.close(); toast('تم تعديل الرصيد', 'ok'); this.render(true); };
  },
  /* ---------- الموافقات ---------- */
  p_approvals() {
    const L = DB.data.users.filter(u => u.status === 'pending');
    const D = [['photo', 'صورة شخصية'], ['license', 'رخصة القيادة'], ['carLicense', 'رخصة السيارة'], ['car', 'صورة السيارة']];
    return L.map(c => `<div class="card capc"><div class="row between"><div class="row gap"><div class="av">${c.docs?.photo ? `<img src="${c.docs.photo}" alt="">` : esc(c.name[0])}</div><div><b>${esc(c.name)}</b><div class="num mute sm">${esc(c.phone)}</div></div></div><span class="mute sm">${ago(c.createdAt)}</span></div>
      <div class="mute sm">${esc(c.car?.model || '')} • ${esc(c.car?.color || '')} • <span class="num">${esc(c.car?.plate || '')}</span></div>
      <div class="docs sm">${D.map(([k, n]) => `<div class="doc ${c.docs?.[k] ? 'ok' : ''}" ${c.docs?.[k] ? `data-img="${c.id}:${k}"` : ''}>${c.docs?.[k] ? `<img src="${c.docs[k]}" alt="${n}">` : ic('upload', 20)}<span>${n}</span></div>`).join('')}</div>
      <div class="two"><button class="btn ghost red" data-cap="reject" data-id="${c.id}">رفض</button><button class="btn lime" data-cap="approve" data-id="${c.id}">موافقة</button></div></div>`).join('') || `<div class="empty">${ic('checkCircle', 40)}<p>لا توجد طلبات بانتظار الموافقة</p></div>`;
  },
  /* ---------- الأجرة ---------- */
  p_fares() {
    const s = S();
    this.after = () => {
      $('#ff').onsubmit = e => { e.preventDefault();
        const ks = ['startFare', 'kmFare', 'minuteFare', 'minimumFare', 'walletPerTrip', 'signupWallet', 'referPts', 'referJod', 'commission', 'radiusKm', 'captainCancelFee', 'topupLimit', 'maxWallet', 'minCaptainBalance']; const v = {};
        for (const k of ks) { const x = parseNum($('#f_' + k).value); if (isNaN(x) || x < -100) return toast('تحقق من القيم المدخلة', 'bad'); v[k] = x; }
        if (v.commission < 0 || v.commission > 1) return toast('العمولة كسر بين 0 و 1 (مثال 0.07)', 'bad');
        if (v.startFare < 0 || v.kmFare < 0 || v.minuteFare < 0 || v.minimumFare < 0) return toast('قيم التسعيرة لازم تكون موجبة', 'bad');
        const wa = $('#f_whatsapp').value.replace(/\D/g, ''); if (wa.length < 9) return toast('رقم الواتساب غير صحيح', 'bad'); v.whatsapp = wa; v.appLink = $('#f_appLink').value.trim(); v.serviceName = $('#f_serviceName').value.trim() || 'ستاندرد'; v.routeUrl = $('#f_routeUrl').value.trim() || 'https://router.project-osrm.org';
        DB.tx(db => Object.assign(db.settings, v)); toast('تم حفظ الإعدادات', 'ok'); this.render(true); };
      $('#mk').onsubmit = e => { e.preventDefault(); DB.tx(db => { db.settings.mapsKey = $('#f_mapsKey').value.trim(); }); toast('تم الحفظ، جاري إعادة التحميل…', 'ok'); setTimeout(() => location.reload(), 800); };
    };
    const ex = [[1.5, 6], [2.5, 6], [5, 11], [5.5, 17]].map(([k, m]) => `${k} كم و${m} د = <b class="num lime-t">${JOD(tripFare(k, s, m))}</b>`).join(' • ');
    return `<form id="ff" class="card form">${fld('اسم الخدمة', 'f_serviceName', s.serviceName, '', 'text')}
      <b class="lime-t">التسعيرة</b>${fld('فتحة العداد', 'f_startFare', s.startFare ?? FARE0.startFare, 'JOD')}${fld('سعر كل كيلومتر', 'f_kmFare', s.kmFare ?? FARE0.kmFare, 'JOD')}${fld('سعر كل دقيقة', 'f_minuteFare', s.minuteFare ?? FARE0.minuteFare, 'JOD')}${fld('أقل أجرة للرحلة', 'f_minimumFare', s.minimumFare ?? FARE0.minimumFare, 'JOD')}
      <p class="mute sm">${ex}</p>
      <b class="lime-t">المحفظة</b>${fld('رصيد الراكب عند التسجيل', 'f_signupWallet', s.signupWallet ?? 10, 'JOD')}${fld('الخصم من المحفظة لكل رحلة (يروح للكابتن)', 'f_walletPerTrip', s.walletPerTrip ?? .25, 'JOD')}
      <b class="lime-t">الدعوة والتواصل</b>${fld('رقم واتساب الدعم', 'f_whatsapp', s.whatsapp || '0795613710', '', 'text')}${fld('نقاط الدعوة (للراكب ولصاحبه بعد أول رحلة)', 'f_referPts', s.referPts ?? 200, 'نقطة')}${fld('مكافأة الكابتن لما يدعو كابتن وينقبل', 'f_referJod', s.referJod ?? 1, 'JOD')}${fld('رابط تنزيل التطبيق (بيطلع برسالة الدعوة)', 'f_appLink', s.appLink || '', '', 'text')}
      <b class="lime-t">عام</b>${fld('عمولة Q CAR (تظهر للإدارة فقط)', 'f_commission', s.commission, 'FRACTION')}${fld('نطاق التوزيع الافتراضي (الكابتن بيغيّره من 1 لـ 10 كم)', 'f_radiusKm', s.radiusKm, 'KM')}${fld('رسوم إلغاء الكابتن', 'f_captainCancelFee', s.captainCancelFee, 'JOD')}${fld('حد الشحن لكل عملية', 'f_topupLimit', s.topupLimit, 'JOD')}${fld('الحد الأقصى لرصيد المحفظة', 'f_maxWallet', s.maxWallet, 'JOD')}${fld('الحد الأدنى لرصيد الكابتن', 'f_minCaptainBalance', s.minCaptainBalance, 'JOD')}
      <p class="mute sm">بدون رسوم إلغاء على الراكب.</p>
      <b class="lime-t">مزود المسارات</b>${fld('رابط خادم OSRM', 'f_routeUrl', s.routeUrl || 'https://router.project-osrm.org', '', 'text')}<small class="mute">الخادم العام المجاني للتجربة فقط وبطلب واحد بالثانية. للتشغيل الفعلي استخدم خادم OSRM خاص.</small>
      <button class="btn lime">حفظ الإعدادات</button></form>
    <div class="card"><b class="row gap lime-t">${ic('msg', 22)} <span class="ink">تأكيد رقم الهاتف برسالة SMS</span></b><hr>
      <p class="mute sm">لما يكون مفعّل: كل راكب أو كابتن بيوصله رمز برسالة على رقمه أول مرة بيدخل، وما بيفوت قبل ما يكتبه. هيك ما حدا بيقدر يسجّل برقم مش إله.</p>
      <p class="sm ${s.smsVerify ? 'green-t' : 'red-t'}">${s.smsVerify ? '● مفعّل' : '● مش مفعّل'}</p>
      <p class="alert bad sm">⚠️ لا تفعّله قبل ما تفعّل خدمة الرسائل بـ«فايربيس» (الخطة المدفوعة)، وإلا ما حدا رح يقدر يدخل.</p>
      <button class="btn ${s.smsVerify ? 'ghost' : 'lime'}" data-a="smsToggle">${s.smsVerify ? 'إيقاف تأكيد الرقم' : 'تفعيل تأكيد الرقم'}</button></div>
    <form id="mk" class="card form"><b class="row gap">${ic('map', 22)} خرائط Google</b><p class="mute sm">${Maps.google ? '<span class="green-t">● خرائط Google تعمل</span>' : Maps.mode === 'osm' ? '<span class="green-t">● تعمل خرائط OpenStreetMap المجانية</span>. لخرائط Google أدخل المفتاح (Maps JavaScript وRoutes وPlaces (New) وGeocoding).' : 'تعمل الخريطة البديلة المرسومة (تعذر تحميل OpenStreetMap). أدخل مفتاح Google أو تحقق من الاتصال.'}</p>${fld('مفتاح API', 'f_mapsKey', s.mapsKey, 'KEY', 'text')}<button class="btn ghost">حفظ وإعادة التحميل</button></form>`;
  },
  p_commissions() {
    const st = this.st, range = st.cRange || 'today', from = range === 'today' ? startOfDay() : now() - (range === '7' ? 7 : 30) * DAY;
    const done = DB.data.trips.filter(t => t.status === 'completed' && (t.endAt || t.createdAt) >= from);
    const comm = t => t.commission ?? r2(t.fare.total * (t.commissionRate ?? S().commission)), net = t => t.captainNet ?? r2(t.fare.total - comm(t));
    const sum = f => done.reduce((a, t) => a + f(t), 0);
    const byCap = {}; done.forEach(t => { const b = byCap[t.captainId] = byCap[t.captainId] || { n: 0, fare: 0, comm: 0, net: 0, wallet: 0 }; b.n++; b.fare += t.fare.total; b.comm += comm(t); b.net += net(t); b.wallet += t.fare.wallet || 0; });
    return `<div class="seg">${[['today', 'اليوم'], ['7', 'آخر 7 أيام'], ['30', 'آخر 30 يوم']].map(([k, n]) => `<button data-crange="${k}" class="${range === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="grid2"><div class="card st"><small>عدد الرحلات</small><b class="num">${done.length}</b></div><div class="card st"><small>مجموع أجور الرحلات</small><b class="num">${n3(sum(t => t.fare.total))}</b></div><div class="card st"><small>عمولة Q CAR (${Math.round(S().commission * 100)}%)</small><b class="num lime-t">${n3(sum(comm))}</b></div><div class="card st"><small>مستحقات الكباتن</small><b class="num">${n3(sum(net))}</b></div><div class="card st"><small>المدفوع من محافظ الركاب</small><b class="num">${n3(sum(t => t.fare.wallet || 0))}</b></div><div class="card st"><small>المدفوع نقداً</small><b class="num">${n3(sum(t => cashOf(t.fare)))}</b></div></div>
    <p class="mute sm">العمولة بتظهر للإدارة فقط، وما بتظهر للكابتن بأي شاشة.</p>
    <h3>حسب الكابتن</h3><div class="tbl"><table><thead><tr><th>الكابتن</th><th>رحلات</th><th>الأجور</th><th>العمولة</th><th>المستحق</th></tr></thead><tbody>${Object.entries(byCap).sort((a, b) => b[1].comm - a[1].comm).map(([id, b]) => `<tr><td>${esc(U(id)?.name || '-')}</td><td class="num">${b.n}</td><td class="num">${n3(b.fare)}</td><td class="num lime-t">${n3(b.comm)}</td><td class="num">${n3(b.net)}</td></tr>`).join('') || '<tr><td colspan="5" class="mute center">لا توجد رحلات</td></tr>'}</tbody></table></div>
    <h3>آخر الرحلات</h3>${done.slice(0, 30).map(t => `<button class="card trow" data-trip="${t.id}"><div class="row between"><b>${esc(U(t.captainId)?.name || '-')}</b><span class="num mute sm">${ago(t.endAt || t.createdAt)}</span></div><div class="row between sm"><span>الأجرة <b class="num">${n3(t.fare.total)}</b> • ${(+(t.km || 0)).toFixed(2)} كم</span><span>العمولة <b class="num lime-t">${n3(comm(t))}</b> • المستحق <b class="num">${n3(net(t))}</b></span></div></button>`).join('')}`;
  },
  p_daily() {
    const st = this.st, range = st.dRange || '30', from = range === 'all' ? 0 : startOfDay() - (+range - 1) * DAY;
    const comm = t => t.commission ?? r2(t.fare.total * (t.commissionRate ?? S().commission));
    const days = {}; DB.data.trips.filter(t => t.status === 'completed' && (t.endAt || t.createdAt) >= from).forEach(t => { const d = new Date(t.endAt || t.createdAt); d.setHours(0, 0, 0, 0); const k = d.getTime(); const b = days[k] = days[k] || { n: 0, caps: new Set(), fare: 0, comm: 0 }; b.n++; if (t.captainId) b.caps.add(t.captainId); b.fare += t.fare.total; b.comm += comm(t); });
    const rows = Object.entries(days).sort((a, b) => b[0] - a[0]), tot = rows.reduce((a, [, b]) => ({ n: a.n + b.n, fare: a.fare + b.fare, comm: a.comm + b.comm }), { n: 0, fare: 0, comm: 0 });
    const allCaps = new Set(rows.flatMap(([, b]) => [...b.caps])).size, day = k => new Date(+k).toLocaleDateString('ar-JO-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', ...(new Date(+k).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
    return `<div class="seg">${[['7', 'آخر 7 أيام'], ['30', 'آخر 30 يوم'], ['90', 'آخر 90 يوم'], ['all', 'الكل']].map(([k, n]) => `<button data-drange="${k}" class="${range === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="grid2"><div class="card st"><small>عدد الرحلات</small><b class="num">${tot.n}</b></div><div class="card st"><small>الكباتن اللي اشتغلوا</small><b class="num">${allCaps}</b></div><div class="card st"><small>إجمالي الأجرة</small><b class="num">${n3(tot.fare)}</b></div><div class="card st"><small>العمولة</small><b class="num lime-t">${n3(tot.comm)}</b></div></div>
    <div class="tbl daily"><table><thead><tr><th>اليوم</th><th>الرحلات</th><th>السائقون</th><th>إجمالي الأجرة</th><th>العمولة</th></tr></thead><tbody>${rows.map(([k, b]) => `<tr><td><b>${day(k)}</b></td><td class="num">${b.n}</td><td class="num">${b.caps.size}</td><td class="num">${n3(b.fare)}</td><td class="num lime-t">${n3(b.comm)}</td></tr>`).join('') || '<tr><td colspan="5" class="mute center">لا توجد رحلات مكتملة بهالفترة</td></tr>'}</tbody></table></div>
    <p class="mute sm">المبالغ بالدينار (د.أ.). بيحسب الرحلات المكتملة بس، حسب يوم انتهاء الرحلة. العمولة بتظهر للإدارة فقط.</p>`;
  },
  p_capreport() {
    const st = this.st, range = st.dRange || '30', from = range === 'all' ? 0 : startOfDay() - (+range - 1) * DAY, sel = st.capSel;
    const comm = t => t.commission ?? r2(t.fare.total * (t.commissionRate ?? S().commission)), net = t => t.captainNet ?? r2(t.fare.total - comm(t));
    const done = DB.data.trips.filter(t => t.status === 'completed' && t.captainId && (t.endAt || t.createdAt) >= from), dk = t => { const d = new Date(t.endAt || t.createdAt); d.setHours(0, 0, 0, 0); return d.getTime(); };
    const agg = list => list.reduce((a, t) => { a.n++; a.fare += t.fare.total; a.comm += comm(t); a.net += net(t); a.wallet += t.fare.wallet || 0; a.km += +(t.km || 0); a.days.add(dk(t)); return a; }, { n: 0, fare: 0, comm: 0, net: 0, wallet: 0, km: 0, days: new Set() });
    const seg = `<div class="seg">${[['7', 'آخر 7 أيام'], ['30', 'آخر 30 يوم'], ['90', 'آخر 90 يوم'], ['all', 'الكل']].map(([k, n]) => `<button data-drange="${k}" class="${range === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    const day = k => new Date(+k).toLocaleDateString('ar-JO-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', ...(new Date(+k).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
    if (sel) {
      const c = U(sel), mine = done.filter(t => t.captainId === sel), tot = agg(mine), byDay = {}; mine.forEach(t => (byDay[dk(t)] = byDay[dk(t)] || []).push(t));
      return `<button class="chip" data-capsel="">${ic('chevR', 16)} كل الكباتن</button>${seg}
      <div class="card capc"><div class="row gap"><div class="av">${esc((c?.name || '-')[0])}</div><div><b>${esc(c?.name || '-')}</b><div class="num mute sm">${esc(c?.phone || '')}</div></div></div></div>
      <div class="grid2"><div class="card st"><small>عدد الرحلات</small><b class="num">${tot.n}</b></div><div class="card st"><small>أيام الشغل</small><b class="num">${tot.days.size}</b></div><div class="card st"><small>إجمالي الأجرة</small><b class="num">${n3(tot.fare)}</b></div><div class="card st"><small>العمولة</small><b class="num lime-t">${n3(tot.comm)}</b></div><div class="card st"><small>مستحق الكابتن</small><b class="num">${n3(tot.net)}</b></div><div class="card st"><small>المسافة</small><b class="num">${tot.km.toFixed(1)} كم</b></div></div>
      <div class="tbl daily"><table><thead><tr><th>اليوم</th><th>الرحلات</th><th>إجمالي الأجرة</th><th>العمولة</th><th>المستحق</th></tr></thead><tbody>${Object.entries(byDay).sort((a, b) => b[0] - a[0]).map(([k, l]) => { const a = agg(l); return `<tr><td><b>${day(k)}</b></td><td class="num">${a.n}</td><td class="num">${n3(a.fare)}</td><td class="num lime-t">${n3(a.comm)}</td><td class="num">${n3(a.net)}</td></tr>`; }).join('') || '<tr><td colspan="5" class="mute center">لا توجد رحلات مكتملة بهالفترة</td></tr>'}</tbody></table></div>
      <p class="mute sm">المبالغ بالدينار (د.أ.). العمولة بتظهر للإدارة فقط.</p>`;
    }
    const by = {}; done.forEach(t => (by[t.captainId] = by[t.captainId] || []).push(t));
    const q = (st.capQ || '').trim(), rows = Object.entries(by).map(([id, l]) => [id, agg(l)]).filter(([id]) => !q || (U(id)?.name || '').includes(q) || (U(id)?.phone || '').includes(q)).sort((a, b) => b[1].fare - a[1].fare), tot = agg(done);
    this.after = () => { const i = $('#capq'); if (i) i.oninput = () => { st.capQ = i.value; const p = i.selectionStart; this.render(true); const j = $('#capq'); j.focus(); j.setSelectionRange(p, p); }; };
    return `${seg}<div class="grid2"><div class="card st"><small>الكباتن اللي اشتغلوا</small><b class="num">${Object.keys(by).length}</b></div><div class="card st"><small>عدد الرحلات</small><b class="num">${tot.n}</b></div><div class="card st"><small>إجمالي الأجرة</small><b class="num">${n3(tot.fare)}</b></div><div class="card st"><small>العمولة</small><b class="num lime-t">${n3(tot.comm)}</b></div></div>
    <div class="inp"><input id="capq" placeholder="ابحث باسم الكابتن أو رقمه" value="${esc(q)}"></div>
    <div class="tbl daily ops"><table><thead><tr><th>الكابتن</th><th>الرحلات</th><th class="hm">أيام الشغل</th><th>إجمالي الأجرة</th><th>العمولة</th><th>المستحق</th></tr></thead><tbody>${rows.map(([id, a]) => `<tr data-capsel="${id}"><td><b>${esc(U(id)?.name || '-')}</b><div class="num mute sm">${esc(U(id)?.phone || '')}</div></td><td class="num">${a.n}</td><td class="num hm">${a.days.size}</td><td class="num">${n3(a.fare)}</td><td class="num lime-t">${n3(a.comm)}</td><td class="num">${n3(a.net)}</td></tr>`).join('') || '<tr><td colspan="6" class="mute center">لا توجد رحلات مكتملة بهالفترة</td></tr>'}</tbody></table></div>
    <p class="mute sm">اضغط على أي كابتن لتشوف تقريره يوم بيوم. المبالغ بالدينار (د.أ.)، والعمولة بتظهر للإدارة فقط.</p>`;
  },
  p_autonotifs() {
    const a = AUTO_N();
    this.after = () => { $('#anf').onsubmit = e => { e.preventDefault();
      const ev = parseInt($('#an_every').value, 10); if (!(ev >= 5 && ev <= 720)) return toast('فترة التذكير بين 5 و 720 دقيقة', 'bad');
      const times = $('#an_times').value.split(/[،,\s]+/).filter(Boolean); if (!times.length || times.some(x => !/^([01]?\d|2[0-3]):[0-5]\d$/.test(x))) return toast('اكتب الأوقات بصيغة 18:00 ومفصولة بفاصلة', 'bad'); if (times.length > 3) return toast('حد أقصى 3 إشعارات تسويقية باليوم', 'bad');
      DB.tx(db => { db.settings.autoN = { capRemind: $('#an_cap').checked, capEvery: ev, riderMkt: $('#an_mkt').checked, mktTitle: $('#an_title').value.trim() || 'Q CAR 🚕', mktBody: $('#an_body').value.trim(), mktTimes: times.join(','), mktTarget: $('#an_target').value }; });
      toast('تم حفظ الإشعارات التلقائية', 'ok'); this.render(true); }; };
    const opted = DB.data.users.filter(u => u.role === 'rider' && u.status === 'active'), out = opted.filter(u => u.mktOptIn === false).length;
    return `<form id="anf" class="card form"><b class="lime-t">تذكير الكابتن بفتح التطبيق</b>
      <label class="chk"><input type="checkbox" id="an_cap" ${a.capRemind ? 'checked' : ''}> تشغيل التذكير</label>
      <div class="card in">العنوان: <b>Q CAR</b><br>النص: يرجى فتح تطبيق Q CAR لاستقبال الطلبات.</div>
      ${fld('كل كم دقيقة (الافتراضي 15)', 'an_every', a.capEvery, 'MIN', 'number', '1')}
      <small class="mute">بيوصل للكابتن «النشط» لما يكون التطبيق مسكّر أو بالخلفية، وبيوقف أول ما يفتح التطبيق أو يصير غير نشط. حد أقصى 8 تذكيرات بكل مرة.</small>
      <hr><b class="lime-t">الحملة التسويقية للركاب</b>
      <label class="chk"><input type="checkbox" id="an_mkt" ${a.riderMkt ? 'checked' : ''}> تشغيل الحملة</label>
      <label for="an_title">العنوان</label><div class="inp"><input id="an_title" value="${esc(a.mktTitle)}"></div>
      <label for="an_body">النص</label><textarea id="an_body" rows="2">${esc(a.mktBody)}</textarea>
      ${fld('أوقات الإرسال اليومية (حتى 3، مثل 10:00,18:00)', 'an_times', a.mktTimes, 'TIME', 'text')}
      <label for="an_target">الفئة المستهدفة</label><div class="inp"><select id="an_target"><option value="all" ${a.mktTarget === 'all' ? 'selected' : ''}>كل الركاب</option><option value="inactive" ${a.mktTarget === 'inactive' ? 'selected' : ''}>الركاب اللي ما طلبوا رحلة آخر 7 أيام</option><option value="new" ${a.mktTarget === 'new' ? 'selected' : ''}>الركاب الجدد (بدون رحلات)</option></select></div>
      <small class="mute">للركاب فقط، وما بتوصل للي أوقفوا الإشعارات التسويقية من إعداداتهم (${out} من ${opted.length} راكب أوقفوها). ما بتأثر على إشعارات الرحلات.</small>
      <button class="btn lime">حفظ</button></form>
    <div class="card"><b>طريقة العمل الحالية</b><p class="mute sm">التطبيق الأصلي (أندرويد وآيفون) بيجدول هالإشعارات على جهاز المستخدم نفسه عبر نظام إشعارات الجوال، فبتوصل حتى لو التطبيق مسكّر. بالمتصفح ما بتشتغل.</p>
      <p class="mute sm">لسا ما في خادم: إحصائيات الإرسال والتسليم ما بتنحسب، وتعديل النص من هون بيوصل للأجهزة بس بعد ما نربط التطبيق بخادم (Firebase). بعد الربط بنحوّلها لإشعارات من الخادم (FCM) مع عدّاد للإرسال والتسليم.</p></div>`;
  },
  p_wheel() {
    const w = Wheel.data(), d = x => x ? new Date(x - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) : '';
    this.after = () => {
      $('#wcf').onsubmit = e => { e.preventDefault(); const cost = parseInt($('#w_cost').value, 10); if (!(cost >= 1)) return toast('عدد النقاط غير صحيح', 'bad');
        const st = $('#w_start').value, en = $('#w_end').value; const S0 = st ? new Date(st + 'T00:00').getTime() : null, E0 = en ? new Date(en + 'T23:59').getTime() : null; if (S0 && E0 && E0 < S0) return toast('تاريخ النهاية قبل البداية', 'bad');
        DB.tx(db => { Object.assign(db.wheel, { enabled: $('#w_on').checked, cost, start: S0, end: E0 }); db.wheel.audit.unshift({ at: now(), act: 'settings', by: App.me().name }); }); toast('تم الحفظ', 'ok'); this.render(true); };
      $('#wpf').onsubmit = e => { e.preventDefault(); const v = { name: $('#p_name').value.trim(), type: $('#p_type').value, value: parseFloat($('#p_value').value) || 0, weight: parseFloat($('#p_weight').value), stock: parseInt($('#p_stock').value, 10) };
        if (!v.name || !(v.weight >= 0) || !(v.stock >= 0)) return toast('عبّي الاسم والاحتمال والمخزون', 'bad');
        DB.tx(db => { const ex = this.st.wEdit && db.wheel.prizes.find(p => p.id === this.st.wEdit); if (ex) Object.assign(ex, v); else db.wheel.prizes.push({ id: uid(), active: true, ...v }); db.wheel.audit.unshift({ at: now(), act: ex ? 'edit-prize' : 'add-prize', name: v.name, by: App.me().name }); });
        this.st.wEdit = null; toast('تم حفظ الجائزة', 'ok'); this.render(true); };
    };
    const ed = this.st.wEdit && w.prizes.find(p => p.id === this.st.wEdit) || {};
    const used = w.spins.reduce((a, x) => a + (x.cost || 0), 0), riders = new Set(w.spins.map(x => x.userId)).size;
    return `<form id="wcf" class="card form"><b class="lime-t">الحملة</b><label class="chk"><input type="checkbox" id="w_on" ${w.enabled ? 'checked' : ''}> تشغيل دولاب الحظ</label>${fld('تكلفة المحاولة', 'w_cost', w.cost, 'PTS', 'number', '1')}<div class="two"><div>${fld('تاريخ البداية', 'w_start', d(w.start), '', 'date')}</div><div>${fld('تاريخ النهاية', 'w_end', d(w.end), '', 'date')}</div></div><p class="mute sm">الحالة الآن: ${Wheel.live(w) || '<span class="green-t">شغّال</span>'}</p><button class="btn lime">حفظ</button></form>
    <div class="grid2"><div class="card st"><small>عدد مرات الدوران</small><b class="num">${w.spins.length}</b></div><div class="card st"><small>النقاط المستهلكة</small><b class="num lime-t">${used}</b></div><div class="card st"><small>المشاركين</small><b class="num">${riders}</b></div><div class="card st"><small>جوائز بانتظار التسليم</small><b class="num">${w.spins.filter(x => x.status === 'pending').length}</b></div></div>
    <h3>الجوائز</h3>${w.prizes.map(p => `<div class="card li"><div><b>${esc(p.name)}</b> <span class="tag">${PRIZE_TYPES[p.type]?.[0] || p.type}</span><small class="mute num">الاحتمال ${(Wheel.chance(w, p) * 100).toFixed(1)}% (وزن ${p.weight}) • المخزون ${p.stock}${p.value ? ' • القيمة ' + p.value : ''}</small></div><div class="row gap"><button class="tog ${p.active ? 'on' : ''}" data-wp="tog" data-id="${p.id}" aria-label="إيقاف أو تشغيل الجائزة"></button><button class="icbtn" data-wp="edit" data-id="${p.id}" aria-label="تعديل">${ic('edit', 18)}</button><button class="icbtn red-t" data-wp="del" data-id="${p.id}" aria-label="حذف">${ic('trash', 18)}</button></div></div>`).join('')}
    <form id="wpf" class="card form"><b>${ed.id ? 'تعديل جائزة' : 'إضافة جائزة'}</b><label for="p_name">الاسم</label><div class="inp"><input id="p_name" value="${esc(ed.name || '')}" required></div>
      <label for="p_type">النوع</label><div class="inp"><select id="p_type">${Object.entries(PRIZE_TYPES).map(([k, [n, kind]]) => `<option value="${k}" ${ed.type === k ? 'selected' : ''}>${n} (${kind === 'physical' ? 'تسليم يدوي' : 'تلقائي'})</option>`).join('')}</select></div>
      <div class="two"><div>${fld('القيمة (دينار/نقاط/% خصم)', 'p_value', ed.value ?? 0)}</div><div>${fld('وزن الاحتمال', 'p_weight', ed.weight ?? 10)}</div></div>${fld('المخزون المتوفر', 'p_stock', ed.stock ?? 10, '', 'number', '1')}
      <small class="mute">الاحتمال = وزن الجائزة ÷ مجموع أوزان الجوائز المتاحة. الجائزة الموقوفة أو الخلصانة ما بتطلع.</small><button class="btn lime">حفظ الجائزة</button>${ed.id ? '<button type="button" class="btn ghost" data-wp="cancelEdit">إلغاء التعديل</button>' : ''}</form>
    <h3>الفائزين</h3>${w.spins.slice(0, 60).map(x => { const u = U(x.userId); return `<div class="card li"><div><b>${esc(u?.name || '-')}</b> <span class="num mute sm">${esc(u?.phone || '')}</span><small class="mute">${esc(x.prizeName)} • ${arDate(x.at)}${x.code ? ' • ' + esc(x.code) : ''}</small></div>${x.status === 'pending' ? `<button class="chip ok" data-wd="${x.id}">تم التسليم</button>` : `<span class="pill ok">${x.status === 'auto' ? 'تلقائي' : 'تم التسليم'}</span>`}</div>`; }).join('') || '<p class="mute">لا يوجد فائزين بعد</p>'}
    <details class="card"><summary><b>سجل التدقيق</b></summary>${w.audit.slice(0, 50).map(a => `<div class="li sm"><span>${esc(a.act)} ${a.name ? esc(a.name) : ''} ${a.userId ? esc(U(a.userId)?.name || '') : ''} ${a.pointsBefore != null ? `(${a.pointsBefore}←${a.pointsAfter})` : ''}</span><small class="mute num">${arDate(a.at)}</small></div>`).join('')}</details>`;
  },
  p_loyalty() {
    const s = S(), top = DB.data.users.filter(u => u.role === 'rider').sort((a, b) => (b.points || 0) - (a.points || 0)).slice(0, 10);
    this.after = () => {
      $('#lf').onsubmit = e => { e.preventDefault(); DB.tx(db => { db.settings.pointsPerJod = +$('#l1').value; db.settings.pointValue = +$('#l2').value; db.settings.minRedeem = +$('#l3').value; }); toast('تم الحفظ', 'ok'); this.render(true); };
      $('#lp').onsubmit = e => { e.preventDefault(); const u = byPhone($('#lph').value, 'rider'); if (!u) return toast('لا يوجد راكب بهذا الرقم', 'bad'); const n = parseInt($('#lpn').value) || 0; DB.tx(db => { const x = db.users.find(y => y.id === u.id); x.points = Math.max(0, (x.points || 0) + n); notify(db, x.id, 'نقاط ولاء', `تمت إضافة ${n} نقطة إلى رصيدك.`); }); toast('تم', 'ok'); this.render(true); };
    };
    return `<form id="lf" class="card form">${fld('نقاط لكل دينار', 'l1', s.pointsPerJod, 'PTS')}${fld('قيمة النقطة', 'l2', s.pointValue, 'JOD')}${fld('الحد الأدنى للاستبدال', 'l3', s.minRedeem, 'PTS')}<p class="mute sm">مثال: رحلة بـ 2 د.أ تعطي ${Math.floor(2 * s.pointsPerJod)} نقطة، و${s.minRedeem} نقطة = ${JOD(s.minRedeem * s.pointValue)}.</p><button class="btn lime">حفظ</button></form>
    <form id="lp" class="card form"><b>إضافة نقاط يدوياً</b>${fld('رقم الراكب', 'lph', '', '+962', 'tel')}${fld('عدد النقاط', 'lpn', '', 'PTS', 'number', '1')}<button class="btn ghost">إضافة</button></form>
    <h3>الأعلى نقاطاً</h3>${top.map((u, i) => `<div class="li"><div class="row gap"><b class="num mute">${i + 1}</b><div><b>${esc(u.name)}</b><small class="num mute">${esc(u.phone)}</small></div></div><b class="num lime-t">${u.points || 0}</b></div>`).join('')}`;
  },
  p_zones() {
    this.after = () => { this.mkMap('zMap', 'zones'); $('#zf').onsubmit = e => { e.preventDefault(); if (!this.zp) return toast('اضغط على الخريطة لتحديد مركز المنطقة', 'bad'); DB.tx(db => db.zones.push({ id: uid(), name: $('#zn').value.trim() || 'منطقة', lat: this.zp.lat, lng: this.zp.lng, radius: +$('#zr').value || 1, mult: +$('#zm').value || 1.2, active: true })); this.zp = null; toast('تمت إضافة المنطقة', 'ok'); this.render(true); }; };
    return `<div class="card mapc"><div class="mapbox sm" id="zMap"></div><p class="mute sm" style="padding:8px 12px">اضغط على الخريطة لتحديد مركز منطقة جديدة</p></div>
    <form id="zf" class="card form"><b>منطقة جديدة</b><label for="zn">الاسم</label><div class="inp"><input id="zn" placeholder="مثال: محيط الجامعة"></div><div class="two"><div>${fld('نصف القطر', 'zr', 1, 'KM')}</div><div>${fld('مضاعف السعر', 'zm', 1.2, '×')}</div></div><p class="mute sm" id="zpL">لم يتم تحديد المركز</p><button class="btn lime">إضافة</button></form>
    ${DB.data.zones.map(z => `<div class="card li"><div><b>${esc(z.name)}</b><small class="mute num">${z.radius} كم • ×${z.mult}</small></div><div class="row gap"><button class="tog ${z.active ? 'on' : ''}" data-zone="tog" data-id="${z.id}" aria-label="تفعيل"></button><button class="icbtn red-t" data-zone="del" data-id="${z.id}" aria-label="حذف">${ic('trash', 18)}</button></div></div>`).join('')}`;
  },
  p_promos() {
    this.after = () => { $('#pf').onsubmit = e => { e.preventDefault(); const code = $('#pc').value.trim().toUpperCase(); if (!/^[A-Z0-9_-]{3,20}$/.test(code)) return toast('الكود: أحرف إنجليزية وأرقام فقط (3-20)', 'bad'); if (DB.data.promos.some(p => p.code === code)) return toast('الكود موجود مسبقاً', 'bad'); const days = +$('#pd').value; DB.tx(db => db.promos.unshift({ id: uid(), code, type: $('#pt').value, value: +$('#pv').value, maxUses: +$('#pm').value || 0, used: 0, usedBy: [], active: true, expires: days ? now() + days * DAY : null, createdAt: now() })); toast('تم إنشاء الكود', 'ok'); this.render(true); }; };
    return `<form id="pf" class="card form"><b>كود جديد</b><label for="pc">الكود</label><div class="inp"><input id="pc" dir="ltr" placeholder="SUMMER25" required></div><div class="two"><div><label for="pt">النوع</label><div class="inp"><select id="pt"><option value="fixed">مبلغ ثابت (د.أ)</option><option value="percent">نسبة %</option></select></div></div><div>${fld('القيمة', 'pv', 0.5)}</div></div><div class="two"><div>${fld('أقصى استخدام', 'pm', 100, '', 'number', '1')}</div><div>${fld('الصلاحية (أيام، 0 بلا حد)', 'pd', 30, '', 'number', '1')}</div></div><button class="btn lime">إنشاء</button></form>
    ${DB.data.promos.map(p => `<div class="card li"><div><b class="num">${esc(p.code)}</b>${p.userId ? ` <small class="tag">خاص: ${esc(U(p.userId)?.name || '')}</small>` : ''}<small class="mute">${p.type === 'percent' ? p.value + '%' : JOD(p.value)} • استُخدم <span class="num">${p.used || 0}/${p.maxUses || '∞'}</span>${p.expires ? ' • ينتهي ' + arShort(p.expires) : ''}</small></div><div class="row gap"><button class="tog ${p.active ? 'on' : ''}" data-promo="tog" data-id="${p.id}" aria-label="تفعيل"></button><button class="icbtn red-t" data-promo="del" data-id="${p.id}" aria-label="حذف">${ic('trash', 18)}</button></div></div>`).join('')}`;
  },
  p_sendcode() {
    this.after = () => { $('#scf').onsubmit = e => { e.preventDefault(); const u = byPhone($('#scp').value); if (!u || u.role === 'admin') return toast('لا يوجد مستخدم بهذا الرقم', 'bad'); const val = +$('#scv').value; if (!(val > 0)) return toast('أدخل قيمة صحيحة', 'bad'); const code = 'M' + Math.random().toString(36).slice(2, 7).toUpperCase(); DB.tx(db => { db.promos.unshift({ id: uid(), code, type: $('#sct').value, value: val, maxUses: 1, used: 0, usedBy: [], userId: u.id, active: true, expires: now() + 14 * DAY, createdAt: now() }); notify(db, u.id, 'هدية من Q CAR 🎁', `${$('#scm').value.trim() || 'كود خصم خاص لك'}: ${code} (${$('#sct').value === 'percent' ? val + '%' : JOD(val)}) صالح 14 يوم.`); }); toast(`تم إرسال الكود ${code} إلى ${u.name}`, 'ok'); this.render(true); }; };
    const sent = DB.data.promos.filter(p => p.userId).slice(0, 15);
    return `<form id="scf" class="card form"><p class="mute">أنشئ كود خصم لمرة واحدة وأرسله كإشعار لمستخدم محدد.</p>${fld('رقم الهاتف', 'scp', '', '+962', 'tel')}<div class="two"><div><label for="sct">النوع</label><div class="inp"><select id="sct"><option value="fixed">مبلغ ثابت</option><option value="percent">نسبة %</option></select></div></div><div>${fld('القيمة', 'scv', 0.5)}</div></div><label for="scm">الرسالة</label><div class="inp"><input id="scm" placeholder="شكراً لأنك معنا"></div><button class="btn lime">${ic('send', 18)} إرسال</button></form>
    <h3>آخر الأكواد المرسلة</h3>${sent.map(p => `<div class="li"><div><b class="num">${esc(p.code)}</b><small class="mute">${esc(U(p.userId)?.name || '')} • ${arShort(p.createdAt)}</small></div><span class="pill ${p.used ? 'ok' : ''}">${p.used ? 'مستخدم' : 'لم يُستخدم'}</span></div>`).join('') || '<p class="mute">لا يوجد</p>'}`;
  },
  p_addbal() {
    this.after = () => { const look = () => { const u = byPhone($('#abp').value); const s = $('#abu'); if (!u || u.role === 'admin') { s.innerHTML = '<span class="mute">أدخل رقماً مسجلاً</span>'; this.abU = null; return; } this.abU = u; s.innerHTML = `<b>${esc(u.name)}</b> <span class="tag">${u.role === 'captain' ? 'كابتن' : 'راكب'}</span> • الرصيد <b class="num">${JOD(u.wallet || 0)}</b>`; }; $('#abp').oninput = look; $('#abf').onsubmit = e => { e.preventDefault(); if (!this.abU) return toast('حدد المستخدم أولاً', 'bad'); this.balSheet(U(this.abU.id)); }; };
    const L = DB.data.tx.filter(x => x.by !== 'system').slice(0, 20);
    return `<form id="abf" class="card form">${fld('رقم الهاتف', 'abp', '', '+962', 'tel')}<div class="card in" id="abu"><span class="mute">أدخل رقماً مسجلاً</span></div><button class="btn lime">متابعة</button></form><h3>آخر العمليات اليدوية</h3>${L.map(x => `<div class="li"><div><b>${esc(U(x.userId)?.name || '-')}</b><small class="mute">${esc(x.note)} • ${esc(x.by)} • ${ago(x.at)}</small></div><b class="num ${x.amount >= 0 ? 'green-t' : 'red-t'}">${x.amount >= 0 ? '+' : ''}${n3(x.amount)}</b></div>`).join('')}`;
  },
  p_topups() {
    const L = DB.data.topups;
    return `${L.map(t => { const u = U(t.userId); return `<div class="card capc"><div class="row between"><div><b>${esc(u?.name || '-')}</b> <span class="tag">${u?.role === 'captain' ? 'كابتن' : 'راكب'}</span><div class="num mute sm">${esc(u?.phone || '')}</div></div><b class="num big lime-t">${JOD(t.amount)}</b></div><div class="mute sm">${esc(t.method)} • مرجع <span class="num">${esc(t.ref)}</span> • ${ago(t.at)}</div>${t.status === 'pending' ? `<div class="two"><button class="btn ghost red" data-top="rej" data-id="${t.id}">رفض</button><button class="btn lime" data-top="ok" data-id="${t.id}">موافقة وشحن</button></div>` : `<span class="pill ${t.status === 'done' ? 'ok' : 'bad'}">${t.status === 'done' ? 'تم الشحن' : 'مرفوض'}</span>`}</div>`; }).join('') || `<div class="empty">${ic('wallet', 40)}<p>لا توجد طلبات شحن</p></div>`}`;
  },
  p_bans() {
    this.after = () => { $('#bnf').onsubmit = async e => { e.preventDefault(); const u = byPhone($('#bnp').value, 'captain'); if (!u) return toast('لا يوجد كابتن بهذا الرقم', 'bad'); DB.tx(db => { const x = db.users.find(y => y.id === u.id); x.status = 'banned'; x.online = false; db.bans.unshift({ id: uid(), userId: u.id, reason: $('#bnr').value.trim() || 'بدون سبب', at: now(), by: App.me().name }); notify(db, u.id, 'تم إيقاف حسابك', 'تواصل مع الدعم لمزيد من التفاصيل.'); }); toast('تم حظر ' + u.name, 'ok'); this.render(true); }; };
    const L = DB.data.users.filter(u => u.status === 'banned');
    return `<form id="bnf" class="card form">${fld('رقم الكابتن', 'bnp', '', '+962', 'tel')}<label for="bnr">السبب</label><div class="inp"><input id="bnr" placeholder="مثال: شكاوى متكررة"></div><button class="btn red">${ic('ban', 18)} حظر</button></form>
    <h3>الحسابات المحظورة</h3>${L.map(u => { const b = DB.data.bans.find(x => x.userId === u.id); return `<div class="card li"><div><b>${esc(u.name)}</b> <span class="tag">${u.role === 'captain' ? 'كابتن' : 'راكب'}</span><small class="mute">${esc(u.phone)}${b ? ' • ' + esc(b.reason) + ' • ' + ago(b.at) : ''}</small></div><button class="chip ok" data-unban="${u.id}">رفع الحظر</button></div>`; }).join('') || '<p class="mute">لا يوجد</p>'}`;
  },
  p_notifs() {
    this.after = () => { $('#nf').onsubmit = e => { e.preventDefault(); let tg = $('#nt').value; if (tg === 'one') { const u = byPhone($('#nph').value); if (!u) return toast('لا يوجد مستخدم بهذا الرقم', 'bad'); tg = u.id; } DB.tx(db => notify(db, tg, $('#nti').value.trim(), $('#nb2').value.trim())); toast('تم إرسال الإشعار', 'ok'); this.render(true); }; $('#nt').onchange = () => { $('#nphw').hidden = $('#nt').value !== 'one'; }; };
    const tl = t => ({ all: 'الجميع', riders: 'الركاب', captains: 'الكباتن' }[t] || ('مستخدم: ' + (U(t)?.name || '-')));
    return `<form id="nf" class="card form"><label for="nt">إلى</label><div class="inp"><select id="nt"><option value="all">الجميع</option><option value="riders">الركاب</option><option value="captains">الكباتن</option><option value="one">مستخدم محدد</option></select></div><div id="nphw" hidden>${fld('رقم الهاتف', 'nph', '', '+962', 'tel')}</div><label for="nti">العنوان</label><div class="inp"><input id="nti" required></div><label for="nb2">النص</label><textarea id="nb2" rows="3" required></textarea><button class="btn lime">${ic('send', 18)} إرسال</button></form>
    <h3>السجل</h3>${DB.data.notifs.slice(0, 40).map(n => `<div class="card nt"><div class="row between"><b>${esc(n.title)}</b><span class="tag">${esc(tl(n.target))}</span></div><p>${esc(n.body)}</p><small class="mute">${ago(n.at)}</small></div>`).join('')}`;
  },
  p_test() {
    const bots = DB.data.users.filter(u => u.bot);
    this.after = () => Sim.mount();
    const maps = `<div class="card"><b>الخرائط</b><p class="mute sm">${Maps.google ? '<span class="green-t">● Google Maps محملة</span>' : Maps.mode === 'osm' ? '<span class="green-t">● OpenStreetMap تعمل</span> (مسارات OSRM وبحث Photon وعناوين Nominatim)' : 'تعمل الخريطة البديلة المرسومة.'}</p></div>`;
    if (Cloud.on) return Sim.card() + maps; // مع السيرفر: ما في بيانات أو كباتن وهميين
    return Sim.card() + `<div class="card"><b>محاكاة الطلبات</b><p class="mute sm">أنشئ طلب رحلة من راكب عشوائي ليتم توزيعه على الكباتن المتصلين. يتولى هذا التبويب تشغيل الرحلة حتى تنتهي.</p><div class="two"><button class="btn lime" data-test="trip">طلب بوجهة</button><button class="btn ghost" data-test="tripNo">طلب بدون وجهة</button></div></div>
    <div class="card"><b>الكباتن التجريبيون (وهميين)</b><p class="mute sm">${S().demoCaptains ? `<span class="red-t">● ظاهرين للركاب الآن</span> • ${bots.filter(isOnline).length} من ${bots.length} متصلين` : '<span class="green-t">● مخفيين</span>: الركاب بيشوفوا الكباتن الحقيقيين فقط (بمواقع GPS حقيقية)'}. شغّلهم بس للتجربة على جهاز واحد، وحركتهم محاكاة ومش حقيقية.</p><div class="two"><button class="btn ghost" data-test="botsOn">تشغيل الكل</button><button class="btn ghost" data-test="botsOff">إيقاف الكل</button></div></div>
    <div class="card"><b>الخرائط</b><p class="mute sm">${Maps.google ? '<span class="green-t">● Google Maps محملة</span>' : Maps.mode === 'osm' ? '<span class="green-t">● OpenStreetMap تعمل</span> (مسارات OSRM وبحث Photon وعناوين Nominatim)' : 'تعمل الخريطة البديلة المرسومة.'}</p></div>
    <div class="card"><b>البيانات</b><p class="mute sm">جميع البيانات محفوظة في هذا المتصفح (localStorage) ومشتركة بين التبويبات.</p><button class="btn red" data-test="reset">إعادة ضبط البيانات التجريبية</button></div>`;
  },
  p_resets() {
    return DB.data.resets.map(r => { const u = byPhone(r.phone, r.role); return `<div class="card rst"><div class="row between"><div class="row gap wrap"><b class="num">${esc(u?.name || r.phone)}</b><span class="tag lime">${r.role === 'captain' ? 'كابتن' : 'راكب'}</span></div><span class="pill ${r.status === 'done' ? 'ok' : 'warn'}">${r.status === 'done' ? 'تم' : 'قيد الانتظار'}</span></div><div class="num mute">+962${esc(r.phone.slice(1))}</div><small class="mute num">${arDate(r.at)}</small>${r.status === 'done' ? `<small class="mute">تمت بواسطة ${esc(r.by)} في <span class="num">${arDate(r.doneAt)}</span></small>` : `<button class="btn lime sm" data-reset="${r.id}">تعيين كلمة مرور جديدة</button>`}</div>`; }).join('') || `<div class="empty">${ic('key', 40)}<p>لا توجد طلبات</p></div>`;
  },
  p_inbox() {
    return DB.data.inbox.map(m => { const u = U(m.userId); return `<div class="card nt ${m.read ? '' : 'unread'}"><div class="row between"><div><b>${esc(u?.name || 'مستخدم محذوف')}</b> <span class="tag">${u?.role === 'captain' ? 'كابتن' : 'راكب'}</span></div><small class="mute">${ago(m.at)}</small></div><p>${esc(m.text)}</p>${m.reply ? `<div class="reply"><b>الرد:</b> ${esc(m.reply)}</div>` : `<button class="btn ghost sm" data-reply="${m.id}">${ic('msg', 16)} رد</button>`}</div>`; }).join('') || `<div class="empty">${ic('inbox', 40)}<p>البريد فارغ</p></div>`;
  },
  p_roles() {
    const A = DB.data.users.filter(u => u.role === 'admin');
    return `<button class="btn lime" data-role="new">${ic('plus', 18)} إضافة مشرف</button>${A.map(a => `<div class="card capc"><div class="row between"><div class="row gap"><div class="av">${esc(a.name[0])}</div><div><b>${esc(a.name)}</b><div class="num mute sm">${esc(a.phone)}</div></div></div><span class="tag ${a.perms === 'all' ? 'lime' : ''}">${a.perms === 'all' ? 'مدير عام' : (a.perms || []).length + ' صلاحية'}</span></div>${a.perms !== 'all' ? `<div class="chips">${(a.perms || []).map(p => `<span class="chip sm">${PAGES.find(x => x[0] === p)?.[2] || p}</span>`).join('')}</div>` : ''}<div class="acts"><button class="chip" data-role="edit" data-id="${a.id}">${ic('edit', 16)} تعديل</button>${a.id !== App.me().id ? `<button class="chip red" data-role="del" data-id="${a.id}">${ic('trash', 16)} حذف</button>` : ''}</div></div>`).join('')}`;
  },
  roleSheet(a) {
    const isAll = a?.perms === 'all';
    const s = sheet(`<form id="rf" class="form"><label for="rn">الاسم</label><div class="inp"><input id="rn" value="${esc(a?.name || '')}" required></div><label for="rp">الهاتف</label><div class="inp"><input id="rp" value="${esc(a?.phone || '')}" dir="ltr" required></div>${a ? '' : `<label for="rpw">كلمة المرور</label><div class="inp"><input id="rpw" dir="ltr" minlength="6" required></div>`}
      <label class="chk"><input type="checkbox" id="rall" ${isAll ? 'checked' : ''}> مدير عام (كل الصلاحيات)</label><div class="perms" id="rperms">${PAGES.map(([k, i, n]) => `<label class="chk"><input type="checkbox" value="${k}" ${isAll || (a?.perms || []).includes(k) ? 'checked' : ''}> ${n}</label>`).join('')}</div><button class="btn lime">حفظ</button></form>`, { title: a ? 'تعديل مشرف' : 'مشرف جديد' });
    $('#rall').onchange = () => $$('#rperms input').forEach(i => i.checked = $('#rall').checked);
    $('#rf').onsubmit = e => { e.preventDefault(); const ph = normPhone($('#rp').value); if (!isPhone(ph)) return toast('رقم هاتف غير صحيح', 'bad'); const perms = $('#rall').checked ? 'all' : $$('#rperms input:checked').map(i => i.value); if (a && a.id === App.me().id && perms !== 'all' && !perms.includes('roles')) return toast('لا يمكنك إزالة صلاحية الرتب عن نفسك', 'bad'); DB.tx(db => { if (a) { const x = db.users.find(u => u.id === a.id); x.name = $('#rn').value.trim(); x.phone = ph; x.perms = perms; } else { if (db.users.some(u => u.role === 'admin' && u.phone === ph)) return; db.users.push({ id: uid(), role: 'admin', name: $('#rn').value.trim(), phone: ph, pass: $('#rpw').value, status: 'active', perms, createdAt: now() }); } }); s.close(); toast('تم الحفظ', 'ok'); this.render(true); };
  },
  /* ---------- الخرائط ---------- */
  mkMap(id, mode = 'live') { const el = $('#' + id); if (!el) return; if (this.map && this.mapId === id && this.mapMode === mode) { el.replaceWith(this.map.el); try { this.map.mm && this.map.mm.resize(); this.map.lm && this.map.lm.invalidateSize(); } catch (e) { } this.mapTick(); return false; } if (this.map) this.map.destroy(); this.mapId = id; this.map = new MapView(el, { dark: true }); this.mapMode = mode; this.mapFit = false; if (mode === 'zones') this.map.onClick(p => { this.zp = p; this.map.set('zp', p, 'drop'); const l = $('#zpL'); if (l) l.textContent = `المركز: ${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`; }); this.mapTick(); return true; },
  mapTick() {
    const m = this.map, d = DB.data; if (!m || !document.body.contains(m.el)) return;
    const pts = [];
    if (this.mapMode === 'ops') this.mapOps(m, d, pts);
    else if (this.mapMode === 'trip') this.mapTrip(m, d);
    else if (this.mapMode === 'sim') { /* صفحة التجربة بتتحكم بالخريطة لحالها */ }
    else if (this.mapMode === 'zones') { d.zones.forEach(z => m.circle('z' + z.id, z.active ? z : null, z.radius)); pts.push(...d.zones); }
    else {
      const caps = d.users.filter(u => isOnline(u) && u.loc); caps.forEach(c => { m.set('c' + c.id, c.loc, busy(c.id) ? 'car' : 'carIdle'); pts.push(c.loc); }); m.keep('c', caps.map(c => 'c' + c.id));
      if (this.mapMode === 'live') { const act = d.trips.filter(t => ACTIVE.includes(t.status)); act.forEach(t => { m.set('p' + t.id, t.status === 'ongoing' ? null : t.from, 'pickup'); m.set('d' + t.id, t.to, 'drop'); pts.push(t.from); }); m.keep('p', act.map(t => 'p' + t.id)); m.keep('d', act.map(t => 'd' + t.id)); m.heat(Heat.points()); }
    }
    if (!this.mapFit && pts.length) { this.mapFit = true; setTimeout(() => m.fit(pts.length ? pts : [C0], { top: 20, minKm: 3 }), 60); }
  },
  /* ---------- الأحداث ---------- */
  async click(e) {
    const g = (s) => e.target.closest(s);
    let b;
    if (this.opsClick && this.opsClick(e)) return;
    if ((b = g('[data-page]'))) return this.show(b.dataset.page);
    if ((b = g('[data-trip]'))) return this.openTrip(b.dataset.trip);
    if (g('#sheetM')) return;
    const st = this.st;
    if ((b = g('[data-wp]'))) { const id = b.dataset.id, a = b.dataset.wp;
      if (a === 'cancelEdit') { st.wEdit = null; return this.render(true); }
      if (a === 'edit') { st.wEdit = id; this.render(true); $('#wpf') && $('#wpf').scrollIntoView({ behavior: 'smooth' }); return; }
      if (a === 'del' && !(await ask('حذف الجائزة؟', 'الجوائز اللي انربحت قبل بتضل بسجل الفائزين.', 'حذف', true))) return;
      DB.tx(db => { const i = db.wheel.prizes.findIndex(p => p.id === id); if (i < 0) return; const p = db.wheel.prizes[i]; if (a === 'del') db.wheel.prizes.splice(i, 1); else p.active = !p.active; db.wheel.audit.unshift({ at: now(), act: a === 'del' ? 'delete-prize' : 'toggle-prize', name: p.name, by: App.me().name }); }); return this.render(true); }
    if ((b = g('[data-wd]'))) { DB.tx(db => { const x = db.wheel.spins.find(y => y.id === b.dataset.wd); if (x) { x.status = 'delivered'; x.deliveredAt = now(); x.note = 'تم تسليم الجائزة'; notify(db, x.userId, 'تم تسليم جائزتك', x.prizeName); db.wheel.audit.unshift({ at: now(), act: 'deliver', name: x.prizeName, userId: x.userId, by: App.me().name }); } }); toast('تم تسجيل التسليم', 'ok'); return this.render(true); }
    if ((b = g('[data-crange]'))) { st.cRange = b.dataset.crange; return this.render(true); }
    if ((b = g('[data-capsel]'))) { st.capSel = b.dataset.capsel || null; return this.render(true); }
    if ((b = g('[data-oldload]'))) return this.loadOld();
    if ((b = g('[data-drange]'))) { st.dRange = b.dataset.drange; if (['90', 'all'].includes(st.dRange) && typeof Cloud !== 'undefined' && Cloud.on && !Cloud.oldLoaded) this.loadOld(); return this.render(true); }
    if ((b = g('[data-chart]'))) { st.chart = b.dataset.chart; return this.render(true); }
    if ((b = g('[data-range]')) && !b.dataset.logf) { st.range = b.dataset.range; return this.render(true); }
    if ((b = g('[data-trf]'))) { st.trF = b.dataset.trf; st.trP = 0; return this.render(true); }
    if ((b = g('[data-captab]'))) { st.capTab = b.dataset.captab; if (this.map) { this.map.destroy(); this.map = null; } return this.render(true); }
    if ((b = g('[data-capf]'))) { st.capF = b.dataset.capf; return this.render(true); }
    if ((b = g('[data-logf],[data-logr]'))) { st.logF = b.dataset.logf || b.dataset.f; st.logR = b.dataset.logr || b.dataset.range; return this.render(true); }
    if ((b = g('[data-cap]'))) return this.capAct(b.dataset.cap, b.dataset.id);
    if ((b = g('[data-rd]'))) return this.rdAct(b.dataset.rd, b.dataset.id);
    if ((b = g('[data-img]'))) { const [id, k] = b.dataset.img.split(':'); return sheet(`<img class="full" src="${U(id).docs[k]}" alt="">`, { title: 'الوثيقة' }); }
    if ((b = g('[data-zone]'))) { const id = b.dataset.id; if (b.dataset.zone === 'del' && !(await ask('حذف المنطقة؟', '', 'حذف', true))) return; DB.tx(db => { const i = db.zones.findIndex(z => z.id === id); if (b.dataset.zone === 'del') db.zones.splice(i, 1); else db.zones[i].active = !db.zones[i].active; }); this.map && this.map.circle('z' + id, null); return this.render(true); }
    if ((b = g('[data-promo]'))) { const id = b.dataset.id; if (b.dataset.promo === 'del' && !(await ask('حذف الكود؟', '', 'حذف', true))) return; DB.tx(db => { const i = db.promos.findIndex(z => z.id === id); if (b.dataset.promo === 'del') db.promos.splice(i, 1); else db.promos[i].active = !db.promos[i].active; }); return this.render(true); }
    if ((b = g('[data-top]'))) { const ok = b.dataset.top === 'ok'; DB.tx(db => { const t = db.topups.find(x => x.id === b.dataset.id); const u = db.users.find(x => x.id === t.userId); t.status = ok ? 'done' : 'rejected'; t.by = App.me().name; if (ok && u) { u.wallet = r3((u.wallet || 0) + t.amount); addTx(db, u.id, t.amount, `شحن محفظة (${t.method})`, App.me().name); } if (u) notify(db, u.id, ok ? 'تم شحن محفظتك' : 'تم رفض طلب الشحن', ok ? `أضيف ${JOD(t.amount)} إلى محفظتك.` : 'تواصل مع الدعم للتفاصيل.'); }); toast(ok ? 'تم الشحن' : 'تم الرفض', 'ok'); return this.render(true); }
    if ((b = g('[data-unban]'))) { DB.tx(db => { db.users.find(u => u.id === b.dataset.unban).status = 'active'; }); toast('تم رفع الحظر', 'ok'); return this.render(true); }
    if ((b = g('[data-reset]'))) { const r = DB.data.resets.find(x => x.id === b.dataset.reset), u = byPhone(r.phone, r.role); if (!u) return toast('الحساب غير موجود', 'bad'); const pw = String(100000 + Math.floor(Math.random() * 900000)); const s = sheet(`<p>تعيين كلمة مرور جديدة لـ <b>${esc(u.name)}</b> (<span class="num">${esc(u.phone)}</span>)</p><form id="rsf" class="form">${fld('كلمة المرور الجديدة', 'rsp', pw, '', 'text')}<p class="mute sm">أبلغ المستخدم بكلمة المرور عبر اتصال هاتفي أو رسالة.</p><button class="btn lime">حفظ</button></form>`, { title: 'استعادة كلمة المرور' }); $('#rsf').onsubmit = e2 => { e2.preventDefault(); const np = $('#rsp').value; if (np.length < 6) return toast('6 أحرف على الأقل', 'bad'); DB.tx(db => { db.users.find(x => x.id === u.id).pass = np; const rr = db.resets.find(x => x.id === r.id); rr.status = 'done'; rr.by = App.me().name; rr.doneAt = now(); }); s.close(); toast('تم تعيين كلمة المرور', 'ok'); this.render(true); }; return; }
    if ((b = g('[data-reply]'))) { const id = b.dataset.reply; const s = sheet(`<form id="rpf" class="form"><textarea id="rpt" rows="4" required></textarea><button class="btn lime">إرسال الرد</button></form>`, { title: 'رد على الرسالة' }); $('#rpf').onsubmit = e2 => { e2.preventDefault(); DB.tx(db => { const m = db.inbox.find(x => x.id === id); m.reply = $('#rpt').value.trim(); m.read = true; notify(db, m.userId, 'رد من الدعم', m.reply); }); s.close(); toast('تم إرسال الرد', 'ok'); this.render(true); }; DB.tx(db => { db.inbox.find(x => x.id === id).read = true; }); return; }
    if ((b = g('[data-role]'))) { const a = U(b.dataset.id); if (b.dataset.role === 'del') { if (await ask('حذف المشرف؟', a.name, 'حذف', true)) { DB.tx(db => db.users.splice(db.users.findIndex(u => u.id === a.id), 1)); this.render(true); } return; } return this.roleSheet(b.dataset.role === 'edit' ? a : null); }
    if ((b = g('[data-test]'))) return this.test(b.dataset.test);
    if ((b = g('[data-a]'))) {
      const a = b.dataset.a;
      if (a === 'menu') { $('#drawer').classList.add('open'); $('#dbg').classList.add('open'); }
      if (a === 'closeMenu') { $('#drawer').classList.remove('open'); $('#dbg').classList.remove('open'); }
      if (a === 'logout') App.logout();
      if (a === 'trPrev') { st.trP--; this.render(true); } if (a === 'trNext') { st.trP++; this.render(true); }
      if (a === 'smsToggle') { (async () => { const on = !S().smsVerify; if (on && !(await ask('تفعيل تأكيد الرقم؟', 'تأكد إنك فعّلت خدمة الرسائل بفايربيس قبل. بعد التفعيل، كل راكب وكابتن رح يطلب منه رمز برسالة أول مرة بيدخل.', 'تفعيل'))) return; DB.tx(db => { db.settings.smsVerify = on; }); toast(on ? 'تم تفعيل تأكيد الرقم' : 'تم إيقاف تأكيد الرقم', 'ok'); this.render(true); })(); }
    }
  },
  async test(k) {
    if (k === 'trip' || k === 'tripNo') {
      const riders = DB.data.users.filter(u => u.role === 'rider' && u.status === 'active' && !DB.data.trips.some(t => t.riderId === u.id && ACTIVE.includes(t.status)));
      if (!riders.length) return toast('كل الركاب لديهم رحلات نشطة', 'bad');
      const r = riders[Math.floor(Math.random() * riders.length)], a = PLACES[Math.floor(Math.random() * 10)]; let b = PLACES[Math.floor(Math.random() * 13)]; if (a === b) b = PLACES[13];
      const from = { ...jitter(a, .2), name: a.name }, to = k === 'trip' ? { name: b.name, lat: b.lat, lng: b.lng } : null;
      const rt = to ? await Geo.route(from, to) : { km: 0, mins: 0 };
      DB.tx(db => db.trips.unshift({ id: uid(), riderId: r.id, captainId: null, ownerTab: App.tab, from, to, status: 'searching', pay: 'cash', est: { ...calcFare({ km: rt.km, mins: rt.mins, from, rider: r }), km: rt.km, mins: rt.mins }, pin: String(1000 + Math.floor(Math.random() * 9000)), createdAt: now(), declined: [], chat: [], rated: true, seen: true }));
      toast(`تم إنشاء طلب من ${r.name}`, 'ok'); return this.show('live');
    }
    if (k === 'botsOn' || k === 'botsOff') { DB.tx(db => { db.settings.demoCaptains = k === 'botsOn'; }); DB.tx(db => db.users.filter(u => u.bot && u.status === 'active').forEach(u => { const on = k === 'botsOn'; if (u.online !== on) { u.online = on; u.sessions = u.sessions || []; if (on) u.sessions.push({ start: now(), end: null }); else { const s = u.sessions[u.sessions.length - 1]; if (s && !s.end) s.end = now(); } } })); toast('تم', 'ok'); return this.render(true); }
    if (k === 'reset' && await ask('إعادة ضبط البيانات؟', 'سيتم حذف كل البيانات وإعادة البيانات التجريبية. ستحتاج لتسجيل الدخول مجدداً.', 'إعادة الضبط', true)) { DB.reset(); App.logout(); }
  },
};
document.addEventListener('input', e => {
  if (App.mod !== Admin) return; const id = e.target.id;
  if (id === 'trQ' || id === 'capQ' || id === 'rdQ') { Admin.st[id] = e.target.value; clearTimeout(Admin.qt); Admin.qt = setTimeout(() => { const pos = e.target.selectionStart; Admin.render(true); const n = $('#' + id); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 300); }
});
