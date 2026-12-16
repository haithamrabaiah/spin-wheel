/* ===== تطبيق الكابتن ===== */
const Captain = {
  st: { tab: 'home', sig: '' },
  mount(root) {
    this.root = root; this.st.tab = 'home'; this.st.sig = '';
    const me = App.me(); if (!me.loc) DB.tx(db => { db.users.find(u => u.id === me.id).loc = jitter(C0, 1); });
    root.innerHTML = `<div class="shell"><div class="mapbox" id="mapEl"></div>
      <div class="topov"><button class="icbtn fab" data-a="locate" aria-label="موقعي">${ic('crosshair', 22)}</button><span></span><button class="icbtn fab" data-a="goSettings" aria-label="الإعدادات">${ic('settings', 22)}<i class="badge" id="nb" hidden></i></button></div>
      <div class="radbox" id="radbox"><button data-a="radMinus" aria-label="تقليل النطاق">−</button><span><small>نطاق الطلبات</small><b class="num" id="radv"></b></span><button data-a="radPlus" aria-label="زيادة النطاق">+</button></div>
      <div class="panel" id="panel"></div><div class="page" id="page" hidden></div>
      <nav class="tabbar">${[['home', 'home', 'الرئيسية'], ['trips', 'history', 'رحلاتي'], ['wallet', 'wallet', 'المحفظة']].map(([k, i, n]) => `<button data-tab="${k}" class="${k === 'home' ? 'on' : ''}">${ic(i, 24)}<span>${n}</span></button>`).join('')}</nav></div>`;
    this.map = new MapView($('#mapEl'));
    root.onclick = e => this.click(e);
    // موقع GPS حقيقي للكابتن عند تفعيل خرائط Google
    if (navigator.geolocation) this.watch = navigator.geolocation.watchPosition(p => {
      const loc = { lat: p.coords.latitude, lng: p.coords.longitude }; App.gps = loc;
      if (p.coords.heading != null && !isNaN(p.coords.heading)) loc.h = p.coords.heading;
      DB.tx(db => { const u = db.users.find(x => x.id === App.uid); if (!u) return; u.loc = loc; u.locAt = now(); u.lastSeen = now(); db.trips.filter(t => t.captainId === u.id && ACTIVE.includes(t.status)).forEach(t => { t.capLoc = loc; t.capLocAt = now(); t.capDemo = false; if (t.status === 'ongoing' && t.lastGps) t.kmDone = r3((t.kmDone || 0) + hav(t.lastGps, loc)); t.lastGps = loc; }); });
    }, () => toast('فعّل خدمة الموقع لتظهر للركاب', 'bad'), { enableHighAccuracy: true, maximumAge: 3000 });
    this.render(true);
  },
  unmount() { Notify.stopRing(); this.map && this.map.destroy(); this.root.onclick = null; if (this.watch != null) navigator.geolocation.clearWatch(this.watch); this.watch = null; },
  trip() { const me = App.me(); return DB.data.trips.find(t => t.captainId === me.id && (ACTIVE.includes(t.status) || (t.status === 'completed' && !t.capSeen) || (t.status === 'cancelled' && t.cancelledBy !== 'captain' && !t.capSeen && t.acceptedAt))); },
  offer() { const me = App.me(); return DB.data.trips.find(t => t.status === 'searching' && t.offer && t.offer.cid === me.id && now() < t.offer.exp); },
  refresh() { this.render(); }, tick() { this.render(); },
  /* زر الاتصال: واضح وكبير. أخضر = متصل وبتوصلك طلبات، رمادي = غير متصل */
  onSwitch(me) {
    const on = !!me.online, wait = on && window.Net && !Net.ok;
    if (wait) return `<button class="onsw wait" data-a="toggle" role="switch" aria-checked="true" aria-label="بانتظار رجوع النت. اكبس لتصير غير متصل">
      <span class="onsw-t"><b><i class="onsw-d"></i>بانتظار رجوع النت…</b><small>أول ما يرجع الاتصال بترجع تستقبل طلبات تلقائياً</small></span>
      <span class="onsw-k"><i></i></span></button>`;
    return `<button class="onsw ${on ? 'on' : 'off'}" data-a="toggle" role="switch" aria-checked="${on}" aria-label="${on ? 'أنت متصل. اكبس لتصير غير متصل' : 'أنت غير متصل. اكبس لتصير متصل'}">
      <span class="onsw-t"><b><i class="onsw-d"></i>${on ? 'أنت متصل' : 'أنت غير متصل'}</b><small>${on ? `بتوصلك طلبات ضمن <span class="num">${this.radius(me)}</span> كم حولك` : 'ما بتوصلك طلبات. اكبس هون لتصير متصل'}</small></span>
      <span class="onsw-k"><i></i></span></button>`;
  },
  radius(me) { return me.radiusKm ?? S().radiusKm ?? 3; },
  stats(me) {
    const day = startOfDay(), mine = DB.data.trips.filter(t => t.captainId === me.id && t.createdAt >= day);
    const done = mine.filter(t => t.status === 'completed'), earn = done.reduce((s, t) => s + (t.fare?.total || 0), 0);
    return { earn, n: done.length, cancels: mine.filter(t => t.status === 'cancelled' && t.cancelledBy === 'captain').length };
  },
  render(force) {
    const me = App.me(); if (!me) return; const st = this.st, t = this.trip(), o = this.offer();
    if (!o) Notify.stopRing();
    if (window.Native && Native.bubbleOnline) Native.bubbleOnline(!!me.online); // النقطة الخضرا بالأيقونة العائمة
    const unread = DB.data.notifs.filter(n => (n.target === 'all' || n.target === 'captains' || n.target === me.id) && n.at > (me.notifSeen || 0)).length;
    const nb = $('#nb'); if (nb) { nb.hidden = !unread; nb.textContent = unread; }
    const onl = $('#onl'); if (onl) onl.className = 'onl ' + (me.online ? 'on' : ''); if (onl) onl.innerHTML = `<i></i>${me.online ? 'نشط' : 'غير نشط'}`;
    this.drawMap(t, o, me);
    const rb = $('#radbox'); if (rb) { rb.hidden = this.st.tab !== 'home' || !!o || !!(t && ACTIVE.includes(t.status)); $('#radv').textContent = this.radius(me).toFixed(1) + ' كم'; rb.style.bottom = (($('#panel')?.offsetHeight || 300) + 12) + 'px'; }
    const sig = [st.tab, t?.id, t?.status, o?.id, me.online, window.Net && Net.ok, me.notifSeen, MapPref.sat, Notify.ready, window.Native && Native.overlayOk, me.wallet, DB.data.trips.length, me.goal, me.goalHit, Math.floor(Extras.onlineMins(me) / 60)].join('|');
    if (st.tab !== 'home') { if (force || sig !== st.sig) { st.sig = sig; this.page(me); } return; }
    if (!force && sig === st.sig) return this.live(t, o, me);
    st.sig = sig; $('#page').hidden = true; $('#panel').hidden = false;
    const P = $('#panel'), s = this.stats(me);
    const statRow = `<div class="tri"><div class="card st"><small>أرباح اليوم</small><b class="num">${n3(s.earn)}</b></div><div class="card st"><small>رحلات اليوم</small><b class="num">${s.n}</b></div><div class="card st"><small>التقييم</small><b class="num">★ ${me.rating || 5}</b></div></div>`;
    if (o) {
      const pk = roadKm(me.loc, o.from);
      P.innerHTML = `<div class="ph req"><div class="row between"><h3>طلب رحلة جديد</h3><div class="ring" id="ring"><b class="num" id="cd"></b></div></div>
      <div class="two reqbtns"><button class="btn ghost big2" data-a="reject">${ic('x', 22, 2.4)} رفض</button><button class="btn lime big2" data-a="accept">${ic('check', 22, 2.6)} قبول</button></div>
      <div class="row gap"><div class="av">${esc(U(o.riderId)?.name[0] || '?')}</div><div><b>${esc(U(o.riderId)?.name || '')}</b><div class="mute sm">★ ${U(o.riderId)?.rating || 5} • دفع نقداً</div></div></div>
      ${Extras.prefsView(o.prefs)}
      <div class="card route"><div class="rp"><i class="dot lime"></i><div><small class="mute">الانطلاق • ${pk.toFixed(1)} كم منك</small><b>${esc(o.from.name)}</b></div></div><div class="rp"><i class="ico">${ic('pin', 18)}</i><div><small class="mute">الوجهة${o.to ? ` • ${o.est.km.toFixed(1)} كم` : ''}</small><b>${o.to ? esc(o.to.name) : 'بدون وجهة (عداد)'}</b></div></div></div>
      <div class="row between"><span class="mute">الأجرة التقديرية</span><b class="num big lime-t">${o.to ? JOD(o.est.total) : 'حسب العداد'}</b></div>
      </div>`;
    } else if (t) P.innerHTML = this.tripPanel(t, me);
    else if (!me.online) P.innerHTML = `<div class="ph">${this.onSwitch(me)}${!capCanWork(me) ? `<div class="alert bad">رصيد محفظتك ${JOD(me.wallet || 0)}. ${NO_BAL}</div>` : ''}${statRow}</div>`;
    else P.innerHTML = `<div class="ph">${this.onSwitch(me)}${canAutoOpen() && Native.overlayOk === false ? `<button class="alert bad sndbtn" data-a="autoOpen">📲 اسمح للتطبيق يفتح لحاله لما يجيك طلب وهو مسكّر</button>` : ''}${Notify.ready ? '' : `<button class="alert bad sndbtn" data-a="sndOn">🔔 الصوت مسكّر. اكبس هون عشان تسمع نغمة الطلبات</button>`}${Extras.restCard(me)}${statRow}</div>`;
    const sw = $('#swipe'); if (sw) swipe(sw, sw.dataset.label, () => this.advance(t));
    this.live(t, o, me);
  },
  tripPanel(t, me) {
    const r = U(t.riderId);
    if (t.status === 'completed') return `<div class="ph center"><div class="okc sm">${ic('check', 30, 2.6)}</div><h3>تم إنهاء الرحلة</h3><small class="mute">اجمع من الراكب نقداً</small><div class="price num">${JOD(cashOf(t.fare))}</div><button class="btn lime" data-a="seen">تم</button></div>`;
    if (t.status === 'cancelled') return `<div class="ph center"><div class="okc sm bad">${ic('x', 30, 2.6)}</div><h3>ألغى ${t.cancelledBy === 'rider' ? 'الراكب' : 'النظام'} الرحلة</h3>${t.fare?.cancelFee ? `<p class="mute">تمت إضافة تعويض إلغاء إلى محفظتك.</p>` : ''}<button class="btn lime" data-a="seen">حسناً</button></div>`;
    const target = t.status === 'ongoing' ? (t.to || t.autoTo) : t.from;
    const title = { arrived: 'بانتظار الراكب', ongoing: t.to ? 'في الطريق إلى الوجهة' : 'رحلة بدون وجهة • العداد يعمل' }[t.status];
    const lbl = { accepted: 'وصلت', arrived: 'ابدأ الرحلة', ongoing: 'إنهاء الرحلة' }[t.status];
    return `<div class="ph"><div class="row between"><div class="row gap"><div class="av lg">${esc((r?.name || '?')[0])}</div><div><b class="nm">${esc(r?.name || '')}</b><div class="mute num" id="lvk"></div></div></div><div class="row gap"><button class="icbtn round lime-t" data-a="call" aria-label="اتصال">${ic('phone', 22)}</button><button class="icbtn round" data-a="chat" aria-label="محادثة">${ic('msg', 22)}</button></div></div>
    ${title ? `<div class="status">${title}</div>` : ''}${Extras.prefsView(t.prefs)}
    <div class="card row between"><span class="row gap">${ic('pin', 20)} <span class="ell">${t.status === 'ongoing' ? (t.to ? esc(t.to.name) : 'يحدد الراكب مكان النزول') : esc(t.from.name)}</span></span><b class="num lime-t" id="lv"></b></div>
    ${target ? `<a class="btn ghost" href="${gmapsLink(target)}" target="_blank" rel="noopener">${ic('nav', 18)} افتح في خرائط Google</a>` : ''}
    <div id="swipe" data-label="${lbl}"></div>
    ${t.status !== 'ongoing' ? `<button class="lnk red-t center-b" data-a="cancel">إلغاء الرحلة (رسوم ${JOD(S().captainCancelFee)})</button>` : ''}</div>`;
  },
  live(t, o, me) {
    if (o) { const left = Math.max(0, Math.ceil((o.offer.exp - now()) / 1000)), tot = 20; const cd = $('#cd'); if (cd) cd.textContent = left; const ring = $('#ring'); if (ring) ring.style.setProperty('--p', left / tot); }
    if (t && ACTIVE.includes(t.status)) {
      const a = $('#lv'), k = $('#lvk'); const tgt = t.status === 'ongoing' ? t.to : t.from;
      if (a) a.textContent = tgt ? `${roadKm(me.loc, tgt).toFixed(1)} كم` : `${(t.kmDone || 0).toFixed(2)} كم`;
      if (k) k.textContent = t.status === 'ongoing' && !t.to ? `العداد: ${JOD(calcFare({ km: t.kmDone || 0, mins: t.startAt ? (now() - t.startAt) / 60000 : 0, from: t.from }).total)}` : `${t.est?.km ? t.est.km.toFixed(1) + ' كم مشوار' : 'بدون وجهة'}`;
    }
  },
  drawMap(t, o, me) {
    const m = this.map; if (!m) return; const bottom = ($('#panel')?.offsetHeight || 300) + 70;
    m.set('car', me.loc, 'car');
    const tr = o || (t && ACTIVE.includes(t.status) ? t : null);
    if (tr) {
      m.set('from', tr.status === 'ongoing' ? null : tr.from, 'pickup'); m.set('to', tr.to, 'drop');
      const key = tr.id + tr.status + (tr.leg ? tr.leg.start : '');
      if (this.lk !== key) { this.lk = key; if (tr.leg) m.line('r', tr.leg.path); else { const tg = tr.status === 'ongoing' ? tr.to : tr.from; if (tg) Geo.route(me.loc, tg).then(r => m.line('r', r.path)); else m.unline('r'); } }
      m.fit([me.loc, tr.status === 'ongoing' ? null : tr.from, tr.to], { bottom });
    } else { this.lk = null; m.del('from'); m.del('to'); m.unline('r'); m.fit([me.loc], { bottom, minKm: me.online ? this.radius(me) * 2.1 : 1.8 }); }
    DB.data.zones.filter(z => z.active).forEach(z => { if (!m.cc['z' + z.id]) m.circle('z' + z.id, z, z.radius); });
    // دائرة نطاق الطلبات حول الكابتن
    const showRad = me.online && !tr && me.loc && this.st.tab === 'home', rk = showRad ? [me.loc.lat.toFixed(4), me.loc.lng.toFixed(4), this.radius(me)].join(',') : '';
    if (rk !== this.rk) { this.rk = rk; m.circle('rad', showRad ? me.loc : null, this.radius(me), '#0C5235'); }
    // الخريطة الحرارية: أماكن طلبات اليوم الحقيقية، بتبين بس بالرئيسية وما في رحلة شغالة
    const hp = !tr && this.st.tab === 'home' ? Heat.points() : []; m.heat(hp);
  },
  setRadius(me, d) { const v = Math.min(10, Math.max(1, Math.round((this.radius(me) + d) * 2) / 2)); DB.tx(db => { db.users.find(u => u.id === me.id).radiusKm = v; }); this.st.sig = ''; this.render(true); },
  async advance(t) {
    if (t.status === 'ongoing') {
      if (this.ending) return;
      const ok = await ask('تأكيد إنهاء الرحلة', 'هل أنت متأكد أنك تريد إنهاء الرحلة؟', 'نعم، إنهاء الرحلة', false, 'لا، متابعة الرحلة');
      if (!ok) { toast('متابعة الرحلة'); return this.render(true); } // «لا، متابعة الرحلة»
      this.ending = true; const sw = $('#swipe'); if (sw) sw.innerHTML = '<div class="spin"></div><span class="sw-l">جاري إنهاء الرحلة…</span>';
      try {
        DB.tx(db => { const tr = db.trips.find(x => x.id === t.id); if (!tr || tr.status !== 'ongoing') return; const cap = db.users.find(u => u.id === tr.captainId); Engine.completeIn(db, tr, tr.to || cap.loc); });
        if (DB.data.trips.find(x => x.id === t.id)?.status !== 'completed') throw new Error('not saved');
      } catch (e) { toast('تعذر إنهاء الرحلة، تأكد من الاتصال وحاول مرة ثانية. الرحلة ما زالت فعّالة', 'bad'); }
      finally { this.ending = false; }
      return this.render(true);
    }
    DB.tx(db => {
      const tr = db.trips.find(x => x.id === t.id); if (!tr) return;
      if (tr.status === 'accepted') { tr.status = 'arrived'; tr.arrivedAt = now(); tr.leg = null; }
      else if (tr.status === 'arrived') { tr.status = 'ongoing'; tr.startAt = now(); tr.leg = null; tr.legKey = null; }
    });
    this.render(true);
  },
  page(me) {
    const P = $('#page'), st = this.st; $('#panel').hidden = true; P.hidden = false;
    if (st.tab === 'trips') {
      const L = DB.data.trips.filter(t => t.captainId === me.id && !ACTIVE.includes(t.status));
      P.innerHTML = `<h1 class="pt">رحلاتي</h1>${L.map(t => `<button class="card tripc" data-trip="${t.id}"><div class="row between"><span class="mute sm">${arDate(t.createdAt)}</span><b class="num lime-t">${JOD(t.status === 'completed' ? t.fare.total : 0)}</b></div><div class="row gap">${ic('pin', 18)}<span class="ell">${esc(t.from.name)} ← ${t.to ? esc(t.to.name) : 'بدون وجهة'}</span></div><span class="mute sm">${STATUS[t.status][0]}</span></button>`).join('') || `<div class="empty">${ic('history', 40)}<p>لا توجد رحلات بعد</p></div>`}`;
    } else if (st.tab === 'wallet') {
      const tx = DB.data.tx.filter(x => x.userId === me.id && !x.internal), s = this.stats(me);
      P.innerHTML = `<h1 class="pt">المحفظة</h1><div class="card wallet"><small>الرصيد الحالي</small><b class="num ${me.wallet < 0 ? 'red-t' : ''}">${JOD(me.wallet || 0)}</b><span class="mute sm">لازم يكون رصيدك أكثر من صفر عشان تستقبل طلبات. الشحن عن طريق الإدارة: ابعت طلب شحن وبعد موافقة الإدارة بينضاف الرصيد.</span><button class="btn lime" data-a="topup">${ic('plus', 18)} طلب شحن</button></div>
      <div class="tri"><div class="card st"><small>أرباح اليوم</small><b class="num">${n3(s.earn)}</b></div><div class="card st"><small>رحلات اليوم</small><b class="num">${s.n}</b></div><div class="card st"><small>إلغاءاتي اليوم</small><b class="num">${s.cancels}</b></div></div>
      <h3>الحركات</h3>${tx.map(x => `<div class="li"><div><b>${esc(x.note)}</b><small class="mute">${arDate(x.at)}</small></div><b class="num ${x.amount >= 0 ? 'green-t' : ''}">${x.amount >= 0 ? '+' : ''}${n3(x.amount)}</b></div>`).join('') || '<p class="mute">لا توجد حركات</p>'}`;
    } else {
      P.innerHTML = `<h1 class="pt">الإعدادات</h1>${topSettings(me)}<div class="card row gap"><div class="av lg">${esc(me.name[0])}</div><div class="grow"><b>${esc(me.name)}</b><div class="num mute">${esc(me.phone)}</div></div></div>
      <div class="card kv2"><div><small class="mute">السيارة</small><b>${esc(me.car?.model || '')}</b></div><div><small class="mute">اللون</small><b>${esc(me.car?.color || '')}</b></div><div><small class="mute">اللوحة</small><b class="num">${esc(me.car?.plate || '')}</b></div><div><small class="mute">التقييم</small><b class="num">★ ${me.rating || 5}</b></div></div>
      <button class="card invb" data-a="invite">${ic('gift', 26)}<span><b>ادعُ كابتن واكسب ${JOD(S().referJod ?? 1)}</b><small>بتنضاف لمحفظتك لما توافق الإدارة عليه</small></span>${ic('chevL', 18)}</button>
      ${menuGroup('شغلي', [...(canAutoOpen() ? [['autoOpen', 'bell', 'فتح التطبيق عند الطلب']] : []), ...(canBubble() ? [['bubble', 'car', 'الأيقونة العائمة']] : [])])}
      ${menuGroup('الحساب', [['pass', 'key', 'تغيير كلمة المرور'], ['invite', 'users', 'دعوة كابتن']])}
      ${menuGroup('تنبيهات الجهاز', [['notifOn', 'bell', 'تفعيل إشعارات الجهاز'], ['sndTest', 'bell', 'جرّب نغمة الطلب']])}
      ${helpGroups()}${dangerGroup()}`;
    }
  },
  async click(e) {
    const tb = e.target.closest('[data-tab]'); if (tb) { this.st.tab = tb.dataset.tab; $$('.tabbar button').forEach(b => b.classList.toggle('on', b === tb)); return this.render(true); }
    const tr = e.target.closest('[data-trip]'); if (tr) return sheet(tripDetails(DB.data.trips.find(x => x.id === tr.dataset.trip)), { title: 'تفاصيل الرحلة' });
    const b = e.target.closest('[data-a]'); if (!b || b.closest('#sheetM')) return;
    const me = App.me(), t = this.trip(), o = this.offer();
    const A = {
      toggle: () => {
        if (!me.online && !capCanWork(me)) return toast(NO_BAL, 'bad');
        if (me.online && t && ACTIVE.includes(t.status)) return toast('أنهِ الرحلة الحالية أولاً', 'bad');
        DB.tx(db => { const u = db.users.find(x => x.id === me.id); u.online = !u.online; u.lastSeen = now(); u.sessions = u.sessions || []; if (u.online) u.sessions.push({ start: now(), end: null }); else { const s = u.sessions[u.sessions.length - 1]; if (s && !s.end) s.end = now(); } });
        this.render(true);
      },
      radMinus: () => this.setRadius(me, -0.5), radPlus: () => this.setRadius(me, 0.5),
      locate: () => { this.map.hold = 0; this.map.fk = null; this.render(true); },
      accept: () => { DB.tx(db => { const tr = db.trips.find(x => x.id === o.id); if (tr.status !== 'searching' || tr.offer?.cid !== me.id) return; Engine.acceptIn(db, tr, db.users.find(u => u.id === me.id)); }); this.render(true); },
      reject: () => { DB.tx(db => { const tr = db.trips.find(x => x.id === o.id); if (tr.offer) tr.offer.exp = 0; }); this.render(true); },
      cancel: async () => { if (await ask('إلغاء الرحلة؟', `سيتم خصم ${JOD(S().captainCancelFee)} من محفظتك كرسوم إلغاء.`, 'إلغاء الرحلة', true)) { DB.tx(db => Engine.cancelIn(db, db.trips.find(x => x.id === t.id), 'captain')); this.render(true); } },
      seen: () => { DB.tx(db => { db.trips.find(x => x.id === t.id).capSeen = true; }); this.render(true); },
      call: () => callInfo(U(t.riderId)), chat: () => chat(t, 'captain'),
      goSettings: () => { this.st.tab = 'settings'; $$('.tabbar button').forEach(b => b.classList.remove('on')); this.render(true); },
      mapNorm: () => { this.map.setSat(false); this.render(true); }, mapSat: () => { this.map.setSat(true); this.render(true); },
      notifs: () => { const L = DB.data.notifs.filter(n => n.target === 'all' || n.target === 'captains' || n.target === me.id); sheet(L.map(n => `<div class="card nt"><b>${esc(n.title)}</b><p>${esc(n.body)}</p><small class="mute">${ago(n.at)}</small></div>`).join('') || '<div class="empty">لا توجد إشعارات</div>', { title: 'الإشعارات' }); DB.tx(db => { db.users.find(u => u.id === me.id).notifSeen = now(); }); },
      topup: () => topupForm(me), support: () => supportForm(me), pass: () => passForm(me), notifOn: () => Notify.enable(), sndTest: () => Notify.test(), autoOpen: () => Extras.autoOpenSheet(), sndOn: () => { Notify.test(); setTimeout(() => this.render(true), 300); },
      goal: () => Extras.goalForm(me),
      logout: () => { DB.tx(db => { const u = db.users.find(x => x.id === me.id); if (u.online) { u.online = false; const s = (u.sessions || [])[u.sessions.length - 1]; if (s && !s.end) s.end = now(); } }); App.logout(); },
    };
    if (A[b.dataset.a]) return A[b.dataset.a]();
    sharedSettings[b.dataset.a] && sharedSettings[b.dataset.a](me);
  },
};
