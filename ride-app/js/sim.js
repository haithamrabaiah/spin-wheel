/* ===== لوحة الإدارة: صفحة تجربة المشوار =====
   الإدارة بتختار البداية والنهاية على الخريطة (أو بتكتب المسافة) وبتشوف:
   المسافة على الشارع، الوقت، الأجرة بالتفصيل، والسيارة ماشية على الشارع.
   كل شي هون تجربة على هاد الجهاز بس: ما بينحفظ وما بيوصل لأي راكب أو كابتن. */
const Sim = {
  st: { a: null, b: null, route: null, km: null, run: null, speed: 10 },
  card() {
    return `<div class="card sim"><div class="row between"><b>تجربة المشوار</b><span class="tag lime">تجربة • ما بتنحفظ</span></div>
      <p class="mute sm">اكبس على الخريطة مرة لنقطة <b>البداية</b> ومرة ثانية لنقطة <b>النهاية</b>. أو اكتب المسافة اللي بدك إياها تحت.</p>
      <div class="card mapc"><div class="mapbox" id="simMap"></div></div>
      <div class="row gap wrap simbar"><button class="btn ghost sm" data-sim="clear">${ic('trash', 16)} مسح النقاط</button><button class="btn ghost sm" data-sim="swap">${ic('refresh', 16)} اعكس الاتجاه</button></div>
      <form id="simKm" class="form row gap"><div class="inp unit" style="flex:1"><span class="u">كم</span><input id="simKmV" type="number" min="0.1" max="100" step="0.1" dir="ltr" placeholder="مثلاً 7.5"></div><button class="btn lime sm">احسب</button></form>
      <div id="simOut"></div></div>`;
  },
  mount() {
    const A = Admin; A.mkMap('simMap', 'sim');
    const m = A.map; if (!m) return;
    m.onClick(p => { const s = this.st; this.stop(); if (!s.a || s.b) { s.a = p; s.b = null; s.route = null; s.km = null; } else s.b = p; this.draw(); });
    $('#simKm').onsubmit = e => { e.preventDefault(); const v = +$('#simKmV').value; if (!(v > 0 && v <= 100)) return toast('اكتب مسافة بين 0.1 و 100 كم', 'bad'); this.stop(); Object.assign(this.st, { a: null, b: null, route: null, km: v }); this.draw(); };
    $$('[data-sim]').forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); this.act(b.dataset.sim); });
    this.draw();
  },
  act(k) {
    const s = this.st;
    if (k === 'clear') { this.stop(); Object.assign(s, { a: null, b: null, route: null, km: null }); return this.draw(); }
    if (k === 'swap') { if (!s.a || !s.b) return toast('حدد البداية والنهاية أولاً'); this.stop(); [s.a, s.b] = [s.b, s.a]; s.route = null; return this.draw(); }
    if (k === 'go') return this.start();
    if (k === 'stop') { this.stop(); return this.draw(); }
    if (k.startsWith('sp')) { s.speed = +k.slice(2); $$('[data-sim^="sp"]').forEach(b => b.classList.toggle('on', b.dataset.sim === k)); }
  },
  async draw() {
    const s = this.st, m = Admin.map, out = $('#simOut'); if (!m || !out) return;
    m.set('simA', s.a, 'pickup'); m.set('simB', s.b, 'drop');
    if (!s.run) m.del('simCar');
    if (s.a && s.b && !s.route) {
      out.innerHTML = '<div class="center"><span class="spin sm"></span> بجيب المسار على الشارع…</div>';
      const r = await Geo.route(s.a, s.b); if (!s.a || !s.b) return;
      s.route = r; s.km = r.km; m.line('sim', r.path, 'route'); m.fit([s.a, s.b], { top: 30, minKm: 1 });
    }
    if (!s.route) m.unline('sim');
    if (s.km == null) { out.innerHTML = `<p class="mute sm center">${s.a ? 'هسا اكبس على مكان <b>النهاية</b>' : 'اكبس على الخريطة لنقطة <b>البداية</b>'}</p>`; return; }
    out.innerHTML = this.result(s.km, s.route ? s.route.mins : etaMin(s.km), s.a) + (s.route ? this.player() : '');
    $$('[data-sim]', out).forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); this.act(b.dataset.sim); });
  },
  // تفصيل الأجرة بنفس معادلة التطبيق (الراكب مفعّل محفظته)
  result(km, mins, from, done = null) {
    const f = calcFare({ km, mins, from, rider: { walletOn: true, wallet: 99 } }), comm = r2(f.total * (S().commission ?? 0.07));
    const row = (n, v, cls = '') => `<div class="fr ${cls}"><span>${n}</span><b class="num">${v}</b></div>`;
    return `<div class="card fare simres">${done != null ? `<div class="pill ok">المشوار وصل ✓</div>` : ''}
      ${row('المسافة على الشارع', `${r2(km).toFixed(2)} كم`)}${row('الوقت التقريبي', `${mins} دقيقة`)}
      ${row('أجرة المشوار', JOD(f.total), 'tot')}
      ${row('من محفظة الراكب (للكابتن)', JOD(f.wallet))}${row('الكابتن بيجمع نقداً', JOD(f.cash))}
      ${row(`عمولة BOB CAR (${Math.round((S().commission ?? 0.07) * 100)}%) • للإدارة بس`, JOD(comm))}${row('صافي الكابتن', JOD(r2(f.total - comm)))}
      <small class="mute">فتحة العداد ${JOD(S().startFare ?? FARE0.startFare)} + ${JOD(S().kmFare ?? FARE0.kmFare)} لكل كم + ${JOD(S().minuteFare ?? FARE0.minuteFare)} لكل دقيقة، وأقل أجرة ${JOD(S().minimumFare ?? FARE0.minimumFare)}. بتتغير من «إعدادات الأجرة».</small></div>`;
  },
  player() {
    const s = this.st, sp = [1, 5, 10, 30];
    return `<div class="card"><b>تشغيل السيارة على المسار</b><p class="mute sm">السيارة بتمشي على الشارع زي ما بيشوفها الراكب. السرعة الحقيقية تقريباً 40 كم/ساعة.</p>
      <div class="chips">${sp.map(v => `<button class="pchip ${s.speed === v ? 'on' : ''}" data-sim="sp${v}">×${v}</button>`).join('')}</div>
      ${s.run ? `<div class="row between"><span id="simProg" class="num">0.00 كم</span><span id="simFare" class="num lime-t"></span></div><button class="btn red" data-sim="stop">${ic('x', 18)} إيقاف</button>` : `<button class="btn lime" data-sim="go">${ic('car', 18)} شغّل التجربة</button>`}</div>`;
  },
  start() {
    const s = this.st; if (!s.route) return; this.stop();
    const path = s.route.path, total = pathKm(path), t0 = now();
    s.run = { t0, total, pos: 0 }; this.draw();
    const step = () => {
      const r = s.run; if (!r || !Admin.map || !document.getElementById('simMap')) return this.stop();
      r.pos = Math.min(total, r.pos + (40 / 3600) * s.speed); // كل ثانية: 40 كم/ساعة × السرعة
      const p = along(path, r.pos / total); Admin.map.set('simCar', { lat: p.lat, lng: p.lng }, 'car');
      const pr = $('#simProg'), fr = $('#simFare');
      if (pr) pr.textContent = `${r.pos.toFixed(2)} من ${total.toFixed(2)} كم`;
      if (fr) fr.textContent = `العداد: ${JOD(calcFare({ km: r.pos, mins: r.pos / 40 * 60, from: s.a }).total)}`;
      if (r.pos >= total) { this.stop(true); const out = $('#simOut'); if (out) { out.innerHTML = this.result(s.km, s.route.mins, s.a, true) + this.player(); $$('[data-sim]', out).forEach(b => b.onclick = e => { e.preventDefault(); e.stopPropagation(); this.act(b.dataset.sim); }); } return; }
      r.timer = setTimeout(step, 1000);
    };
    step();
  },
  stop(keepCar) { const r = this.st.run; if (r && r.timer) clearTimeout(r.timer); this.st.run = null; if (!keepCar && Admin.map) Admin.map.del('simCar'); },
};
