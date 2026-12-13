/* ===== ميزات BOB CAR الخاصة: طمّن أهلك، مشاويري الثابتة، طلبات خاصة، هدف اليوم، تنبيه الاستراحة ===== */
const PREFS = [['quiet', '🤫', 'رحلة هادئة'], ['ac', '❄️', 'مكيّف لو سمحت'], ['bags', '🧳', 'معي شنط'], ['kid', '👶', 'معي طفل'], ['wheel', '♿', 'كرسي متحرك'], ['nosmoke', '🚭', 'بدون تدخين'], ['pet', '🐾', 'معي حيوان أليف']];
const DAYS = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
const dayKey = (t = now()) => new Date(t).toDateString();
const hm = (t = now()) => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const updMe = f => DB.tx(db => { const u = db.users.find(x => x.id === App.uid); if (u) f(u, db); });

const Extras = {
  asked: {},
  /* ---------- طلبات خاصة للرحلة ---------- */
  prefsPick(sel = []) {
    return `<div class="prefs"><small class="mute">طلبات خاصة للكابتن (اختياري)</small><div class="chips">${PREFS.map(([k, e, n]) => `<button class="pchip ${sel.includes(k) ? 'on' : ''}" data-pref="${k}" aria-pressed="${sel.includes(k)}">${e} ${n}</button>`).join('')}</div></div>`;
  },
  prefsView(list) {
    const L = (list || []).map(k => PREFS.find(p => p[0] === k)).filter(Boolean);
    return L.length ? `<div class="chips ro">${L.map(p => `<span class="pchip on">${p[1]} ${p[2]}</span>`).join('')}</div>` : '';
  },
  /* ---------- الكابتن المفضل ---------- */
  isFav: (me, cid) => !!cid && (me.favCaps || []).includes(cid),
  toggleFav(me, cid) {
    let on; updMe(u => { const s = new Set(u.favCaps || []); on = !s.has(cid); on ? s.add(cid) : s.delete(cid); u.favCaps = [...s]; });
    toast(on ? 'صار كابتنك المفضل ❤️ رح نبعتله طلباتك أول' : 'شلناه من المفضلين', 'ok');
  },
  favNear(me, from) { return (me.favCaps || []).map(U).filter(c => c && isOnline(c) && !busy(c.id) && c.loc && from && hav(c.loc, from) <= (c.radiusKm ?? S().radiusKm)); },
  favBtn(me, cid) { if (!cid) return ''; const on = this.isFav(me, cid); return `<button class="btn ghost favb ${on ? 'on' : ''}" data-a="fav">${on ? '❤️ كابتنك المفضل' : '🤍 خلّيه كابتني المفضل'}</button>`; },
  favSheet(me) {
    const L = (me.favCaps || []).map(U).filter(Boolean);
    const s = sheet(`<p class="mute">لما تطلب رحلة، بنبعت الطلب لكباتنك المفضلين أول إذا كانوا قريبين ومتاحين.</p>
      ${L.map(c => `<div class="li"><div class="row gap"><div class="av">${esc(c.name[0])}</div><div><b>${esc(c.name)}</b><small class="mute">★ ${c.rating || 5} • ${esc(c.car?.model || '')} • ${isOnline(c) ? 'متصل الآن' : 'غير متصل'}</small></div></div><button class="lnk red-t" data-unfav="${c.id}">إزالة</button></div>`).join('') || `<div class="empty">🤍<p>ما عندك كباتن مفضلين لسا. بعد أي رحلة اضغط «خلّيه كابتني المفضل».</p></div>`}`, { title: 'كباتني المفضلين' });
    $$('[data-unfav]', s.el).forEach(b => b.onclick = () => { this.toggleFav(me, b.dataset.unfav); this.favSheet(App.me()); });
  },
  /* ---------- طمّن أهلك ---------- */
  famLink(t, kind) {
    const me = App.me(), f = me.family, c = U(t.captainId); if (!f?.phone) return '';
    const txt = kind === 'done'
      ? `وصلت بالسلامة ✅\nرحلتي مع BOB CAR خلصت الساعة ${hm(t.endAt || now())}.`
      : `طالع مشوار مع BOB CAR 🚗\nالكابتن: ${c?.name || ''}\nالسيارة: ${c?.car?.model || ''} ${c?.car?.color || ''}\nاللوحة: ${c?.car?.plate || ''}\nمن: ${t.from?.name || ''}\nإلى: ${t.to ? t.to.name : 'بدون وجهة'}\nبحكيلك لما أوصل 👍`;
    return `https://wa.me/${waIntl(f.phone)}?text=${encodeURIComponent(txt)}`;
  },
  famBtn(t, kind) { const f = App.me().family; return f?.phone ? `<button class="btn ghost fam" data-a="${kind === 'done' ? 'famDone' : 'famGo'}">${ic('wa', 18)} ${kind === 'done' ? `بلّغ ${esc(f.name || 'أهلك')} إنك وصلت` : `طمّن ${esc(f.name || 'أهلك')}`}</button>` : ''; },
  famAuto(t) { // سؤال تلقائي مرة وحدة لما يقبل الكابتن
    const f = App.me().family; if (!t || !f?.phone || f.ask === false || t.status !== 'accepted' || this.asked[t.id]) return;
    this.asked[t.id] = 1; if (!$('#sheetM').hidden) return;
    const s = sheet(`<p>الكابتن قبل طلبك. بدك تبعت تفاصيل الرحلة لـ <b>${esc(f.name || 'أهلك')}</b> على الواتساب؟</p><button class="btn lime" id="famY">${ic('wa', 18)} أبعت</button><button class="btn ghost" id="famN">لا، شكراً</button>`, { title: 'طمّن أهلك' });
    $('#famY').onclick = () => { openExt(this.famLink(t, 'go')); s.close(); }; $('#famN').onclick = () => s.close();
  },
  famForm(me) {
    const f = me.family || {};
    const s = sheet(`<form class="form" id="famf"><p class="mute">حط رقم حدا من أهلك. وقت الرحلة بتقدر تبعتله تفاصيل الكابتن والسيارة بكبسة وحدة على الواتساب، ولما توصل بتبلغه.</p>
      <label>الاسم<div class="inp"><input id="fn" value="${esc(f.name || '')}" placeholder="مثلاً: أمي"></div></label>
      <label>رقم الواتساب<div class="inp"><input id="fp" inputmode="tel" value="${esc(f.phone || '')}" placeholder="07XXXXXXXX"></div></label>
      <label class="row between ckrow"><span>اسألني تلقائياً لما يقبل الكابتن</span><input type="checkbox" id="fa" ${f.ask !== false ? 'checked' : ''}></label>
      <button class="btn lime">حفظ</button>${f.phone ? '<button type="button" class="btn ghost red" id="fdel">إزالة الرقم</button>' : ''}</form>`, { title: 'طمّن أهلك' });
    $('#famf').onsubmit = e => { e.preventDefault(); const name = $('#fn').value.trim(), phone = $('#fp').value.replace(/\D/g, ''); if (!/^07\d{8}$/.test(phone) && !/^9627\d{8}$/.test(phone)) return toast('اكتب رقم أردني صحيح يبدأ بـ 07', 'bad'); updMe(u => { u.family = { name: name || 'أهلي', phone, ask: $('#fa').checked }; }); s.close(); toast('تم الحفظ', 'ok'); Rider.render(true); };
    const d = $('#fdel'); if (d) d.onclick = () => { updMe(u => { delete u.family; }); s.close(); toast('تمت الإزالة'); Rider.render(true); };
  },
  /* ---------- مشاويري الثابتة ---------- */
  routesRow(me) {
    const R = me.routes || []; if (!R.length) return '';
    return `<div class="myr"><small class="mute">مشاويري</small><div class="chips">${R.map(r => `<button class="pchip rt" data-route="${r.id}">⭐ ${esc(r.name)}${r.time ? ` <span class="num mute">${r.time}</span>` : ''}</button>`).join('')}</div></div>`;
  },
  saveRoute(st) {
    const s = sheet(`<form class="form" id="rtf"><p class="mute">احفظ هالمشوار عشان تطلبه بكبسة وحدة. وإذا حطيت وقت، بنذكّرك فيه بالأيام اللي بتختارها.</p>
      <div class="card route"><div class="rp"><i class="dot lime"></i><div><small class="mute">من</small><b>${esc(st.from.name)}</b></div></div><div class="rp"><i class="ico">${ic('pin', 18)}</i><div><small class="mute">إلى</small><b>${esc(st.to.name)}</b></div></div></div>
      <label>اسم المشوار<div class="inp"><input id="rn" placeholder="مثلاً: الجامعة، الشغل، البيت" maxlength="24"></div></label>
      <label>وقت التذكير (اختياري)<div class="inp"><input id="rt" type="time"></div></label>
      <div class="chips days">${DAYS.map((d, i) => `<button type="button" class="pchip ${i <= 4 ? 'on' : ''}" data-day="${i}">${d}</button>`).join('')}</div>
      <button class="btn lime">حفظ المشوار</button></form>`, { title: 'مشوار ثابت' });
    $$('[data-day]', s.el).forEach(b => b.onclick = () => b.classList.toggle('on'));
    $('#rtf').onsubmit = e => {
      e.preventDefault(); const name = $('#rn').value.trim(); if (!name) return toast('اكتب اسم للمشوار', 'bad');
      const days = $$('[data-day].on', s.el).map(b => +b.dataset.day), time = $('#rt').value || '';
      if (time && !days.length) return toast('اختار يوم واحد على الأقل للتذكير', 'bad');
      updMe(u => { u.routes = [...(u.routes || []), { id: uid(), name, from: { name: st.from.name, lat: st.from.lat, lng: st.from.lng }, to: { name: st.to.name, lat: st.to.lat, lng: st.to.lng }, time, days }].slice(-8); });
      s.close(); toast(`انحفظ «${name}» ⭐`, 'ok'); Rider.render(true);
    };
  },
  routesSheet(me) {
    const R = me.routes || [];
    const s = sheet(`${R.map(r => `<div class="li"><div><b>⭐ ${esc(r.name)}</b><small class="mute">${esc(r.from.name)} ← ${esc(r.to.name)}${r.time ? ` • ${r.time} • ${r.days.map(d => DAYS[d]).join('، ')}` : ''}</small></div><button class="lnk red-t" data-delr="${r.id}">حذف</button></div>`).join('') || `<div class="empty">⭐<p>لما تحدد مشوار، اضغط «احفظه كمشوار ثابت» تحت السعر.</p></div>`}`, { title: 'مشاويري الثابتة' });
    $$('[data-delr]', s.el).forEach(b => b.onclick = () => { updMe(u => { u.routes = (u.routes || []).filter(r => r.id !== b.dataset.delr); }); this.routesSheet(App.me()); Rider.render(true); });
  },
  async useRoute(id) {
    const me = App.me(), r = (me.routes || []).find(x => x.id === id), st = Rider.st; if (!r || Rider.active()) return;
    st.tab = 'home'; st.from = { ...r.from }; st.to = { ...r.to }; st.stage = 'confirm'; st.route = null; Rider.render(true);
    st.route = await Geo.route(st.from, st.to); Rider.render(true);
  },
  remind(me) { // تذكير المشوار الثابت بوقته (والتطبيق مفتوح أو بالخلفية)
    const d = new Date(), today = dayKey(), cur = d.getHours() * 60 + d.getMinutes();
    for (const r of me.routes || []) {
      if (!r.time || !r.days?.includes(d.getDay()) || r.lastRem === today) continue;
      const [h, m] = r.time.split(':').map(Number), at = h * 60 + m; if (cur < at || cur > at + 15) continue;
      updMe(u => { const x = (u.routes || []).find(y => y.id === r.id); if (x) x.lastRem = today; });
      Notify.show({ key: 'rt' + r.id + today, kind: 'info', title: `صار وقت مشوار «${r.name}» ⭐`, body: 'افتح التطبيق واطلب بكبسة وحدة' });
      if (!Rider.active() && $('#sheetM').hidden) { const s = sheet(`<p>صار وقت مشوارك <b>${esc(r.name)}</b>: ${esc(r.from.name)} ← ${esc(r.to.name)}</p><button class="btn lime" id="rtGo">اطلب هالمشوار</button><button class="btn ghost" id="rtNo">مش هلّق</button>`, { title: 'تذكير مشوار' }); $('#rtGo').onclick = () => { s.close(); this.useRoute(r.id); }; $('#rtNo').onclick = () => s.close(); }
    }
  },
  /* ---------- الكابتن: هدف اليوم وتنبيه الاستراحة ---------- */
  goalCard(me, earn) {
    const g = me.goal || 0;
    if (!g) return `<button class="card goal" data-a="goal">${ic('star', 20)}<span><b>حدد هدف اليوم</b><small class="mute">كم بدك تطلّع اليوم؟ وبنحسبلك قديش باقيلك</small></span></button>`;
    const p = Math.min(100, earn / g * 100), left = Math.max(0, g - earn);
    return `<button class="card goal" data-a="goal"><div class="row between"><b>${p >= 100 ? '🎉 حققت هدف اليوم!' : 'هدف اليوم'}</b><span class="num" dir="ltr">${n3(earn)} / ${n3(g)}</span></div><div class="bar"><i style="width:${p}%"></i></div><small class="mute">${p >= 100 ? 'عاش! كل إشي بعد هيك زيادة خير' : `باقيلك ${JOD(left)}`}</small></button>`;
  },
  goalCheck(me, earn) {
    const day = dayKey(); if (!me.goal || earn < me.goal || me.goalHit === day) return;
    updMe(u => { u.goalHit = day; }); Notify.show({ key: 'goal' + day, kind: 'info', title: 'حققت هدف اليوم 🎉', body: `طلّعت ${JOD(earn)} من هدف ${JOD(me.goal)}. عاش يا كابتن!` });
  },
  goalForm(me) {
    const s = sheet(`<form class="form" id="glf"><p class="mute">حط المبلغ اللي بدك تطلّعه اليوم، وبنوريك قديش باقيلك وبنبلغك لما توصله.</p>
      <div class="chips">${[10, 15, 20, 30].map(v => `<button type="button" class="pchip" data-gv="${v}">${v} د.أ</button>`).join('')}</div>
      <label>الهدف بالدينار<div class="inp"><input id="gv" type="number" min="1" max="500" step="1" value="${me.goal || ''}" inputmode="decimal"></div></label>
      <button class="btn lime">حفظ</button>${me.goal ? '<button type="button" class="btn ghost" id="gdel">بدون هدف</button>' : ''}</form>`, { title: 'هدف اليوم' });
    $$('[data-gv]', s.el).forEach(b => b.onclick = () => { $('#gv').value = b.dataset.gv; });
    $('#glf').onsubmit = e => { e.preventDefault(); const v = +$('#gv').value; if (!(v >= 1 && v <= 500)) return toast('اكتب رقم بين 1 و 500', 'bad'); updMe(u => { u.goal = v; u.goalHit = null; }); s.close(); toast('تم حفظ الهدف 💪', 'ok'); Captain.st.sig = ''; Captain.render(true); };
    const d = $('#gdel'); if (d) d.onclick = () => { updMe(u => { u.goal = 0; }); s.close(); Captain.st.sig = ''; Captain.render(true); };
  },
  onlineMins(me) { const s = (me.sessions || [])[(me.sessions || []).length - 1]; return me.online && s && !s.end ? Math.floor((now() - s.start) / 60000) : 0; },
  restCard(me) {
    const m = this.onlineMins(me); if (m < 240) return '';
    return `<div class="alert rest">☕ صرلك <b class="num">${Math.floor(m / 60)}</b> ساعات شغّال بدون توقف. استراحة ربع ساعة بتفرق على تركيزك وسلامتك.</div>`;
  },
};

/* ---------- الأيقونة العائمة فوق الشاشة الرئيسية (تطبيق أندرويد) ---------- */
const canBubble = () => !!(window.Native && Native.canBubble && Native.canBubble());
Extras.bubbleSheet = async function () {
  if (!canBubble()) return toast('الأيقونة العائمة بتشتغل بتطبيق الأندرويد', 'bad');
  const st = await Native.bubbleStatus(), on = st.enabled && st.allowed;
  const s = sheet(`<div class="center"><div class="okc sm">${ic('car', 30, 2)}</div></div>
    <p>لما تطلع من التطبيق على الشاشة الرئيسية، بتضل أيقونة BOB CAR صغيرة عائمة على طرف الشاشة. كبسة عليها بترجعك للتطبيق فوراً، وبتقدر تسحبها لأي مكان.</p>
    ${st.enabled && !st.allowed ? '<div class="alert bad">لازم تسمح لـ BOB CAR «بالظهور فوق التطبيقات الأخرى» من إعدادات الجوال.</div>' : ''}
    <button class="btn ${on ? 'ghost' : 'lime'}" id="bbT">${on ? 'إيقاف الأيقونة العائمة' : st.enabled ? 'افتح إعدادات الإذن' : 'تشغيل الأيقونة العائمة'}</button>`, { title: 'الأيقونة العائمة' });
  $('#bbT').onclick = async () => {
    await Native.bubbleSet(!on); s.close();
    toast(on ? 'تم إيقاف الأيقونة العائمة' : st.allowed ? 'تم التشغيل، بتطلع لما تروح للشاشة الرئيسية' : 'فعّل «الظهور فوق التطبيقات» لـ BOB CAR وارجع للتطبيق', on || st.allowed ? 'ok' : '');
  };
};
sharedSettings.bubble = () => Extras.bubbleSheet();
/* ---------- فتح التطبيق لحاله لما يجي طلب (تطبيق الكابتن على أندرويد) ---------- */
const canAutoOpen = () => canBubble() && APP === 'captain';
Extras.autoOpenSheet = async function () {
  if (!canAutoOpen()) return toast('هالميزة بتشتغل بتطبيق الكابتن على أندرويد', 'bad');
  await Native.checkOverlay(); const ok = Native.overlayOk;
  const s = sheet(`<div class="center"><div class="okc sm">${ic('bell', 30, 2)}</div></div>
    <p>لما تكون «نشط» ويجيك طلب رحلة والتطبيق مش مفتوح، التطبيق بيفتح لحاله على الطلب وبتضوي الشاشة، حتى لو كانت مقفولة.</p>
    <p class="mute sm">عشان يشتغل: اسمح لـ BOB CAR «بالظهور فوق التطبيقات الأخرى»، وخليك نشط، وما تسكّر التطبيق من قائمة التطبيقات المفتوحة.</p>
    ${ok ? '<div class="alert ok">✅ مفعّل. التطبيق رح يفتح لحاله لما يجي طلب.</div>' : '<button class="btn lime" id="aoT">السماح بفتح التطبيق تلقائياً</button>'}`, { title: 'فتح التطبيق عند الطلب' });
  const b = $('#aoT'); if (b) b.onclick = async () => { await Native.askOverlay(); s.close(); toast('فعّل «الظهور فوق التطبيقات» لـ BOB CAR وارجع للتطبيق'); };
};

