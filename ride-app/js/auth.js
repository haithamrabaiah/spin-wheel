/* ===== تسجيل الدخول، تسجيل راكب/كابتن، استعادة كلمة المرور ===== */
const Auth = {
  st: { screen: 'login', step: 0, reg: {}, docs: {}, err: '', otp: null },
  mount(root) { this.root = root; this.render(); },
  go(screen, extra = {}) { Object.assign(this.st, { screen, err: '', errAct: '', step: 0 }, extra); this.render(); },
  lockKey: p => 'mishwar.lock.' + p,
  /* أذونات تطبيق الكابتن عند أول تشغيل (تطبيق الكابتن فقط) */
  permKey: 'qcar.perm.captain',
  async permState() {
    const q = async n => { try { return (await navigator.permissions.query({ name: n })).state; } catch (e) { return 'prompt'; } };
    let notif = 'Notification' in window ? (Notification.permission === 'default' ? 'prompt' : Notification.permission) : 'unsupported';
    if (window.Native && Native.on) { try { const p = await Capacitor.Plugins.LocalNotifications.checkPermissions(); notif = p.display; } catch (e) { } }
    return { loc: navigator.geolocation ? await q('geolocation') : 'unsupported', notif };
  },
  async perms() {
    const r = this.root, st = await this.permState(), ok = x => x === 'granted';
    const row = (key, icon, title, why, state, btn) => `<div class="card prow ${ok(state) ? 'ok' : ''}"><span class="sq ${ok(state) ? 'lime' : ''}">${ic(ok(state) ? 'check' : icon, 22, 2.2)}</span><div><b>${title}</b><small class="mute">${why}</small>${state === 'denied' ? `<small class="red-t">مرفوض. فعّله من إعدادات الجوال ← التطبيقات ← BOB CAR كابتن ← الأذونات.</small>` : ''}</div>${ok(state) ? '' : `<button class="btn lime sm" data-p="${key}">${btn}</button>`}</div>`;
    r.innerHTML = `<div class="auth"><img class="brandlogo" src="icons/captain-512.png" alt="BOB CAR"><p class="appsub captain">تطبيق الكباتن</p>
      <h1>قبل ما نبلش</h1><p class="mute">حتى توصلك طلبات الرحلات ويشوفك الركاب، التطبيق بحتاج هالأذونات. بنطلب كل وحدة لحالها وبنشرح ليش.</p>
      ${row('loc', 'pin', 'الموقع الجغرافي', 'لتحديد موقعك على الخريطة ووصول الطلبات القريبة منك.', st.loc, 'السماح بالموقع')}
      ${row('notif', 'bell', 'الإشعارات', 'لاستقبال طلبات الرحلات الجديدة مع الرنّة، حتى والتطبيق بالخلفية.', st.notif, 'السماح بالإشعارات')}
      <div class="card prow"><span class="sq">${ic('nav', 22)}</span><div><b>الموقع في الخلفية</b><small class="mute">بنطلبه بس لما تضغط «اضغط لتصبح نشطاً»، حتى يضل موقعك يتحدث أثناء الرحلة والشاشة مقفولة.</small></div></div>
      <div class="card prow"><span class="sq">${ic('upload', 22)}</span><div><b>الكاميرا</b><small class="mute">بتنطلب بس وقت ما تصوّر الهوية أو أوراق السيارة بالتسجيل.</small></div></div>
      <p class="mute sm">صوت الرنّة ما بحتاج إذن، بس تأكد إنه الجوال مش على الصامت.</p>
      <button class="btn lime" data-p="done">متابعة</button><button class="lnk center-b" data-p="skip">لاحقاً</button></div>`;
    $$('[data-p]', r).forEach(b => b.onclick = async () => {
      const k = b.dataset.p;
      if (k === 'loc') { b.disabled = true; navigator.geolocation.getCurrentPosition(() => { toast('تم السماح بالموقع', 'ok'); this.perms(); }, err => { toast(err.code === 1 ? 'تم رفض إذن الموقع' : 'تعذر تحديد الموقع الآن', 'bad'); this.perms(); }, { enableHighAccuracy: true, timeout: 15000 }); return; }
      if (k === 'notif') { b.disabled = true; if (window.Native && Native.on) { await Native.askNotif(); } else if ('Notification' in window) { await Notification.requestPermission(); } else toast('جهازك لا يدعم الإشعارات من المتصفح', 'bad'); return this.perms(); }
      LS.set(this.permKey, '1'); this.go('login');
    });
  },
  render() {
    const s = this.st, r = this.root;
    if (APP === 'captain' && s.screen === 'login' && !LS.get(this.permKey)) return this.perms();
    const back = `<button class="icbtn back" data-a="login" aria-label="رجوع">${ic('chevL', 22)}</button>`;
    const err = s.err ? `<div class="alert bad">${esc(s.err)}${s.errAct ? `<div class="row gap wrap" style="margin-top:10px"><button class="btn sm lime" data-a="loginWith">تسجيل الدخول بهذا الرقم</button><button class="btn sm ghost" data-a="forgot">نسيت كلمة المرور</button></div>` : ''}</div>` : '';
    if (s.screen === 'login') {
      const sub = { rider: 'تطبيق الركاب', captain: 'تطبيق الكباتن', admin: 'لوحة الإدارة' }[APP] || '';
      r.innerHTML = `<div class="auth"><img class="brandlogo" src="icons/${APP === 'captain' ? 'captain' : APP === 'admin' ? 'admin' : 'rider'}-512.png" alt="BOB CAR">${sub ? `<p class="appsub ${APP}">${sub}</p>` : ''}<h1>مرحبًا بعودتك</h1><p class="mute">سجّل الدخول برقم هاتفك وكلمة المرور</p>${err}
      <form id="f" class="form"><label for="ph">رقم الهاتف</label><div class="inp">${ic('phone', 18)}<input id="ph" type="tel" inputmode="tel" dir="ltr" placeholder="07XXXXXXXX" value="${esc(s.reg.phone || '')}" autocomplete="tel" required></div>
      <div class="row between"><label for="pw">كلمة المرور</label><button type="button" class="lnk" data-a="forgot">نسيت كلمة المرور؟</button></div>
      <div class="inp">${ic('lock', 18)}<input id="pw" type="password" dir="ltr" placeholder="••••••" autocomplete="current-password" required></div>
      <button class="btn lime">تسجيل الدخول</button></form>
      ${APP !== 'admin' ? `<p class="mute center or">ما عندك حساب؟</p>` : ''}
      ${APP === 'rider' || APP === 'all' ? `<button class="regc" data-a="regRider"><span class="sq lime">${ic('nav', 24)}</span><span><b>إنشاء حساب راكب</b><small>احصل على رحلاتك</small></span></button>` : ''}
      ${APP === 'captain' || APP === 'all' ? `<button class="regc" data-a="regCaptain"><span class="sq lime">${ic('car', 24)}</span><span><b>التسجيل ككابتن</b><small>قُد سيارتك واكسب معنا</small></span></button>` : ''}
      ${APP === 'all' ? `<button class="lnk adm" data-a="adminHint">${ic('shield', 16)} دخول الإدارة</button>` : ''}
      ${Cloud.on ? '' : `<details class="demo"><summary>حساب تجريبي</summary><div class="num">${{ rider: 'راكب: 0791111111', captain: 'كابتن: 0792222222', admin: 'إدارة: 0790000000' }[APP] || 'راكب: 0791111111<br>كابتن: 0792222222<br>إدارة: 0790000000'}<br>كلمة المرور: 123456</div><small class="mute">${APP === 'admin' ? 'البيانات محفوظة في هذا المتصفح فقط.' : 'افتح تطبيق الراكب وتطبيق الكابتن على نفس المتصفح لتشوف الطلبات والرسائل توصل بينهم مباشرة.'}</small><button class="lnk red-t" data-a="wipe" style="margin-top:8px">${ic('trash', 14)} مسح بيانات التجربة من هذا المتصفح</button></details>`}</div>`;
      $('#f').onsubmit = e => { e.preventDefault(); this.login($('#ph').value, $('#pw').value); };
    } else if (s.screen === 'rider') {
      r.innerHTML = `<div class="auth">${back}<h1>حساب راكب جديد</h1><p class="mute">خطوة واحدة وبتكون جاهز</p>${err}
      <form id="f" class="form"><label for="nm">الاسم الكامل *</label><div class="inp">${ic('user', 18)}<input id="nm" required value="${esc(s.reg.name || '')}" autocomplete="name"></div>
      <label for="ph">رقم الهاتف *</label><div class="inp">${ic('phone', 18)}<input id="ph" type="tel" dir="ltr" placeholder="07XXXXXXXX" required value="${esc(s.reg.phone || '')}"></div>
      <label for="pw">كلمة المرور *</label><div class="inp">${ic('lock', 18)}<input id="pw" type="password" dir="ltr" required minlength="6"></div>
      <label for="pw2">تأكيد كلمة المرور *</label><div class="inp">${ic('lock', 18)}<input id="pw2" type="password" dir="ltr" required></div>
      <label for="rc">كود الدعوة (اختياري)</label><div class="inp">${ic('gift', 18)}<input id="rc" dir="ltr" placeholder="B12345" value="${esc(s.reg.ref || '')}" autocapitalize="characters"></div>
      <p class="mute sm">كلمة المرور يجب أن تكون 6 أحرف على الأقل</p><button class="btn lime">متابعة</button></form></div>`;
      $('#f').onsubmit = e => { e.preventDefault(); const reg = { name: $('#nm').value.trim(), phone: normPhone($('#ph').value), pass: $('#pw').value, ref: $('#rc').value.trim() }; s.reg = reg; const inv = findRef(reg.ref); const er = this.check(reg, $('#pw2').value, 'rider') || (reg.ref && !inv && !(typeof Cloud !== 'undefined' && Cloud.pre()) ? 'كود الدعوة غير صحيح، تأكد منه أو اتركه فاضي' : ''); if (er) return this.go('rider', { err: er, errAct: this._act }); this.otp(() => { DB.tx(db => { db.users = db.users.filter(u => !(u.phone === reg.phone && u.role === 'rider' && u.status === 'rejected')); const nid = uid(), w = db.settings.signupWallet ?? 10; db.users.push({ id: nid, role: 'rider', name: reg.name, phone: reg.phone, pass: reg.pass, status: 'active', wallet: w, walletOn: true, points: 0, rating: 5, refBy: inv ? inv.id : undefined, refCodeUsed: !inv && reg.ref ? reg.ref : undefined, createdAt: now() }); if (w > 0) addTx(db, nid, w, 'رصيد ترحيبي من BOB CAR'); }); toast('تم إنشاء حسابك بنجاح', 'ok'); this.login(reg.phone, reg.pass); }); };
    } else if (s.screen === 'captain') {
      const steps = ['البيانات', 'الصور', 'كلمة المرور'];
      const bar = `<div class="steps">${steps.map((n, i) => `<div class="stp ${i < s.step ? 'done' : i === s.step ? 'cur' : ''}"><i>${i < s.step ? ic('check', 18, 2.6) : i === 2 ? ic('key', 18) : i === 1 ? ic('upload', 18) : ic('user', 18)}</i><small>${n}</small></div>${i < 2 ? '<b class="ln"></b>' : ''}`).join('')}</div>`;
      let body = '';
      if (s.step === 0) body = `<form id="f" class="form"><label for="nm">الاسم *</label><div class="inp"><input id="nm" required value="${esc(s.reg.name || '')}"></div>
        <label for="ph">رقم الهاتف *</label><div class="inp"><input id="ph" type="tel" dir="ltr" placeholder="07XXXXXXXX" required value="${esc(s.reg.phone || '')}"></div>
        <label for="cmk">نوع السيارة *</label><div class="inp">${ic('car', 18)}<select id="cmk" required><option value="">اختر نوع السيارة</option>${Object.entries(CAR_GROUPS).map(([g, makes]) => `<optgroup label="السيارات ${g}">${Object.keys(makes).map(m => `<option ${s.reg.make === m ? 'selected' : ''}>${m}</option>`).join('')}</optgroup>`).join('')}<option value="other" ${s.reg.make === 'other' ? 'selected' : ''}>نوع آخر</option></select></div>
        <div id="cmw"></div>
        <label for="cy">سنة الصنع *</label><div class="inp">${ic('clock', 18)}<select id="cy" required><option value="">اختر سنة الصنع</option>${CAR_YEARS.map(y => `<option ${+s.reg.year === y ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
        <small class="mute">تُقبل السيارات من سنة 2011 وأحدث</small>
        <div class="two"><div><label for="cc">اللون *</label><div class="inp"><input id="cc" required value="${esc(s.reg.color || '')}"></div></div><div><label for="cp">رقم اللوحة *</label><div class="inp"><input id="cp" dir="ltr" required placeholder="12-34567" value="${esc(s.reg.plate || '')}"></div></div></div>
        <label for="rc">كود الدعوة (اختياري)</label><div class="inp">${ic('gift', 18)}<input id="rc" dir="ltr" placeholder="B12345" value="${esc(s.reg.ref || '')}" autocapitalize="characters"></div>
        <button class="btn lime">التالي</button></form>`;
      if (s.step === 1) { const D = [['photo', 'صورة شخصية'], ['license', 'رخصة القيادة'], ['carLicense', 'رخصة السيارة'], ['car', 'صورة السيارة']]; body = `<p class="mute">ارفع صور واضحة للوثائق التالية</p><div class="docs">${D.map(([k, n]) => `<label class="doc ${s.docs[k] ? 'ok' : ''}">${s.docs[k] ? `<img src="${s.docs[k]}" alt="">` : ic('upload', 26)}<span>${n}</span><input type="file" accept="image/*" data-doc="${k}" hidden></label>`).join('')}</div><button class="btn lime" data-a="docsNext">التالي</button>`; }
      if (s.step === 2) body = `<div class="center keyic">${ic('key', 30)}</div><h3 class="center">أنشئ كلمة المرور</h3><p class="mute center">هذه هي الخطوة الأخيرة لإكمال حسابك</p>${err}<form id="f" class="form"><label for="pw">كلمة المرور *</label><div class="inp">${ic('lock', 18)}<input id="pw" type="password" dir="ltr" required></div><label for="pw2">تأكيد كلمة المرور *</label><div class="inp">${ic('lock', 18)}<input id="pw2" type="password" dir="ltr" required></div><p class="mute sm">كلمة المرور يجب أن تكون 6 أحرف على الأقل</p><button class="btn lime">إرسال الطلب</button></form>`;
      r.innerHTML = `<div class="auth"><div class="row"><button class="icbtn back" data-a="${s.step ? 'capBack' : 'login'}">${ic('chevL', 22)}</button><h2>أكمل تسجيلك</h2></div>${bar}${s.step < 2 ? err : ''}${body}</div>`;
      if (s.step === 0) $('#f').onsubmit = e => { e.preventDefault(); const mk = $('#cmk').value, md = (($('#cmd') && $('#cmd').value === '__other') ? ($('#cmo') ? $('#cmo').value : '') : ($('#cmd') ? $('#cmd').value : '')).trim(), yr = $('#cy').value; Object.assign(s.reg, { name: $('#nm').value.trim(), phone: normPhone($('#ph').value), make: mk, carModel: md, year: yr, color: $('#cc').value.trim(), plate: $('#cp').value.trim(), ref: $('#rc').value.trim() }); const er = s.reg.ref && !findRef(s.reg.ref) && !(typeof Cloud !== 'undefined' && Cloud.pre()) ? 'كود الدعوة غير صحيح، تأكد منه أو اتركه فاضي' : !mk ? 'اختر نوع السيارة' : !md ? (mk === 'other' ? 'اكتب نوع السيارة وموديلها' : 'اختر موديل السيارة') : !yr || +yr < 2011 ? 'اختر سنة الصنع (2011 وأحدث)' : this.check(s.reg, null, 'captain'); s.reg.model = `${mk === 'other' ? md : mk + ' ' + md} ${yr}`; if (er) return this.go('captain', { err: er, errAct: this._act, step: 0 }); this.otp(() => this.go('captain', { step: 1 })); };
      if (s.step === 0) { const drawModel = () => { const mk = $('#cmk').value, w = $('#cmw'); if (!mk) { w.innerHTML = ''; return; } w.innerHTML = mk === 'other' ? `<label for="cmd">اكتب نوع السيارة وموديلها *</label><div class="inp"><input id="cmd" required placeholder="مثال: داتسون أون-دو" value="${esc(s.reg.make === 'other' ? s.reg.carModel || '' : '')}"></div>` : `<label for="cmd">الموديل *</label><div class="inp"><select id="cmd" required><option value="">اختر موديل ${esc(mk)} (${CAR_MAKES[mk].length} موديل)</option>${CAR_MAKES[mk].map(m => `<option ${s.reg.make === mk && s.reg.carModel === m ? 'selected' : ''}>${m}</option>`).join('')}<option value="__other" ${s.reg.make === mk && s.reg.carModel && !CAR_MAKES[mk].includes(s.reg.carModel) ? 'selected' : ''}>موديل آخر</option></select></div><div id="cmow"></div>`; const sel = $('#cmd'); if (sel && sel.tagName === 'SELECT') { const other = () => { $('#cmow').innerHTML = sel.value === '__other' ? `<label for="cmo">اكتب اسم الموديل *</label><div class="inp"><input id="cmo" required value="${esc(s.reg.make === mk && !CAR_MAKES[mk].includes(s.reg.carModel || '') ? s.reg.carModel || '' : '')}"></div>` : ''; }; sel.onchange = other; other(); } }; drawModel(); $('#cmk').onchange = () => { s.reg.make = $('#cmk').value; s.reg.carModel = ''; drawModel(); }; }
      if (s.step === 1) $$('[data-doc]').forEach(i => i.onchange = async () => { if (!i.files[0]) return; try { s.docs[i.dataset.doc] = await readImage(i.files[0]); this.render(); } catch (e) { toast('تعذر قراءة الصورة', 'bad'); } });
      if (s.step === 2) $('#f').onsubmit = e => { e.preventDefault(); const pw = $('#pw').value; if (pw.length < 6) return this.go('captain', { step: 2, err: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' }); if (pw !== $('#pw2').value) return this.go('captain', { step: 2, err: 'كلمتا المرور غير متطابقتين' }); const g = s.reg; this.otp(() => { DB.tx(db => { db.users = db.users.filter(u => !(u.phone === g.phone && u.role === 'captain' && u.status === 'rejected')); db.users.push({ id: uid(), role: 'captain', name: g.name, phone: g.phone, pass: pw, status: 'pending', wallet: 0, rating: 5, car: { model: g.model, make: g.make === 'other' ? '' : g.make, name: g.carModel, year: +g.year, color: g.color, plate: g.plate }, docs: { ...s.docs }, sessions: [], refBy: findRef(g.ref)?.id, refCodeUsed: !findRef(g.ref) && g.ref ? g.ref : undefined, createdAt: now() }); }); this.go('sent'); }); };
    } else if (s.screen === 'sent') {
      r.innerHTML = `<div class="auth done"><div class="okc">${ic('check', 40, 2.6)}</div><h1>تم إرسال طلبك</h1><p class="mute">سنقوم بمراجعة طلبك وسيتم تفعيل حسابك عند الموافقة.</p><button class="btn lime" data-a="login">متابعة</button></div>`;
      s.reg = {}; s.docs = {};
    } else if (s.screen === 'forgot') {
      r.innerHTML = `<div class="auth">${back}<div class="sqi">${ic('key', 30)}</div><h1>استعادة كلمة المرور</h1><p class="mute">أدخل رقم هاتفك المسجّل وسنرسل طلبك للدعم</p>${err}<form id="f" class="form"><label for="ph">رقم الهاتف</label><div class="inp">${ic('phone', 18)}<input id="ph" type="tel" dir="ltr" placeholder="07XXXXXXXX" required></div><button class="btn lime">إرسال الطلب</button></form></div>`;
      $('#f').onsubmit = e => { e.preventDefault(); const p = normPhone($('#ph').value); const go = u => { if (!u || u.role === 'admin') return this.go('forgot', { err: 'لا يوجد حساب بهذا الرقم' }); this.otp(() => { const rq = { id: uid(), phone: p, role: u.role, at: now(), status: 'pending' }; if (Cloud.on && Cloud.pre()) { Cloud.resetReq(rq).then(ok => ok ? this.go('resetSent') : this.go('forgot', { err: 'تعذر الإرسال، تأكد من الإنترنت وحاول مرة ثانية' })); return; } DB.tx(db => db.resets.unshift(rq)); this.go('resetSent'); }); }; if (Cloud.on && Cloud.pre()) Cloud.lookup(p).then(go); else go(byPhone(p)); };
    } else if (s.screen === 'resetSent') {
      r.innerHTML = `<div class="auth">${back}<div class="sqi lime">${ic('checkCircle', 32)}</div><h1 class="center">تم إرسال طلبك</h1><p class="mute center">طلب إعادة تعيين كلمة المرور وصل للدعم، وسيتم التواصل معك على رقمك قريباً.</p><button class="btn lime" data-a="login">العودة لتسجيل الدخول</button></div>`;
    } else if (s.screen === 'otp') {
      const c = s.otp.code;
      r.innerHTML = `<div class="auth">${back}<div class="sms" role="status"><div class="row between"><b class="row gap">${ic('msg', 18)} رسالة نصية • BOB CAR</b><small>الآن</small></div><p>رمز التحقق الخاص بك هو:</p><div class="code num" dir="ltr">${c.split('').map(d => `<span>${d}</span>`).join('')}</div><button class="btn lime sm" data-a="fillOtp">${ic('check', 18)} تعبئة الرمز تلقائياً</button></div><h1>رمز التحقق</h1><p class="mute">أدخل الرمز المكوّن من 4 أرقام المرسل إلى <span class="num" dir="ltr">${esc(s.reg.phone || '')}</span></p>${err}<form id="f" class="form"><div class="otp">${[0, 1, 2, 3].map(i => `<input inputmode="numeric" maxlength="1" data-o="${i}" dir="ltr" aria-label="رقم ${i + 1}">`).join('')}</div><button class="btn lime">تحقق</button><button type="button" class="lnk center-b" data-a="resend">${ic('refresh', 14)} إعادة إرسال الرمز</button></form></div>`;
      const ins = $$('[data-o]'); ins[0].focus();
      ins.forEach((i, k) => { i.oninput = () => { i.value = i.value.replace(/\D/g, ''); if (i.value && ins[k + 1]) ins[k + 1].focus(); }; i.onkeydown = e => { if (e.key === 'Backspace' && !i.value && ins[k - 1]) ins[k - 1].focus(); }; });
      $('#f').onsubmit = e => { e.preventDefault(); const v = ins.map(i => i.value).join(''); if (v !== s.otp.code) { s.err = 'الرمز غير صحيح'; return this.render(); } const cb = s.otp.cb; s.err = ''; cb(); };
    }
    $$('input[type=password]', r).forEach(i => { const b = document.createElement('button'); b.type = 'button'; b.className = 'eye'; b.setAttribute('aria-label', 'إظهار كلمة المرور'); b.innerHTML = ic('eye', 18); b.onclick = () => { const v = i.type === 'password'; i.type = v ? 'text' : 'password'; b.innerHTML = ic(v ? 'eyeOff' : 'eye', 18); }; i.after(b); });
    $$('[data-a]', r).forEach(b => b.onclick = e => { e.preventDefault(); this.act(b.dataset.a); });
  },
  // بدون رمز تحقق OTP (لتقليل تكاليف الرسائل): نكمّل مباشرة
  otp(cb) { cb(); },
  check(reg, pw2, role) {
    if (role === 'captain' ? !reg.name || reg.name.length < 2 : !reg.name || reg.name.length < 3) return role === 'captain' ? 'أدخل الاسم' : 'أدخل الاسم الكامل';
    if (!isPhone(reg.phone)) return 'رقم الهاتف غير صحيح، مثال: 0791234567';
    DB.reload(); this._act = '';
    if (DB.data.users.some(u => u.phone === reg.phone && u.status === 'banned')) return 'هذا الرقم محظور. تواصل مع الدعم.';
    const ex = byPhone(reg.phone, role), kind = role === 'rider' ? 'راكب' : 'كابتن';
    if (ex && ex.status === 'pending') return 'لديك طلب تسجيل ككابتن بهذا الرقم قيد المراجعة، وسيتم تفعيل حسابك عند موافقة الإدارة.';
    if (ex && ex.status !== 'rejected') { this._act = 'loginWith'; return /^(r1|c1|adm1|b\d|rr\d|p\d)$/.test(ex.id) ? `هذا الرقم من الحسابات التجريبية الجاهزة (حساب ${kind}). استخدم رقماً آخر، أو سجّل الدخول به بكلمة المرور 123456.` : `هذا الرقم مسجل مسبقاً ك${kind} على هذا الجهاز. سجّل الدخول بكلمة المرور، أو استخدم «نسيت كلمة المرور».`; }
    if (pw2 !== null) { if ((reg.pass || '').length < 6) return 'كلمة المرور يجب أن تكون 6 أحرف على الأقل'; if (reg.pass !== pw2) return 'كلمتا المرور غير متطابقتين'; }
    return '';
  },
  act(a) {
    const s = this.st;
    if (a === 'login') return this.go('login');
    if (a === 'fillOtp') { $$('[data-o]').forEach((x, k) => x.value = s.otp.code[k]); return; }
    if (a === 'resend') { s.otp.code = String(1000 + Math.floor(Math.random() * 9000)); s.err = ''; toast('تم إرسال رمز جديد', 'ok'); return this.render(); }
    if (a === 'loginWith') return this.go('login', { reg: { phone: s.reg.phone } });
    if (a === 'wipe') return ask('مسح بيانات التجربة؟', 'سيتم حذف كل الحسابات والرحلات المحفوظة في هذا المتصفح وإرجاع البيانات التجريبية الأصلية.', 'مسح', true).then(ok => { if (ok) { DB.reset(); toast('تم مسح البيانات', 'ok'); this.go('login'); } });
    if (a === 'regRider') return this.go('rider', { reg: {} });
    if (a === 'regCaptain') return this.go('captain', { reg: {}, docs: {} });
    if (a === 'forgot') return this.go('forgot');
    if (a === 'capBack') { s.step--; s.err = ''; return this.render(); }
    if (a === 'docsNext') { if (Object.keys(s.docs).length < 4) { s.err = 'يرجى رفع جميع الصور المطلوبة'; return this.render(); } s.err = ''; s.step = 2; return this.render(); }
    if (a === 'adminHint') { $('#ph').value = '0790000000'; $('#pw').focus(); toast('أدخل كلمة مرور حساب الإدارة'); }
  },
  login(phone, pass) {
    DB.reload(); const p = normPhone(phone); const lk = this.lockKey(p);
    let lock = {}; try { lock = JSON.parse(LS.get(lk) || '{}'); } catch (e) { }
    if (lock.until && now() < lock.until) return this.go('login', { err: `تم قفل الحساب بسبب محاولات خاطئة كثيرة. حاول مرة أخرى بعد ${Math.ceil((lock.until - now()) / 60000)} دقيقة.`, reg: { phone: p } });
    const u = DB.data.users.find(x => x.phone === p && x.pass === pass && (APP === 'all' || x.role === APP));
    if (!u) { const other = DB.data.users.find(x => x.phone === p && x.pass === pass); if (other) return this.go('login', { err: other.role === 'captain' ? 'هذا حساب كابتن. افتح تطبيق «BOB CAR كابتن» لتسجيل الدخول.' : other.role === 'rider' ? 'هذا حساب راكب. افتح تطبيق «BOB CAR» للركاب لتسجيل الدخول.' : 'هذا حساب إدارة. ادخل من لوحة الإدارة.', reg: { phone: p } }); }
    if (!u) { lock.n = (lock.n || 0) + 1; if (lock.n >= 5) { lock.until = now() + 15 * 60000; lock.n = 0; } LS.set(lk, JSON.stringify(lock)); return this.go('login', { err: lock.until && now() < lock.until ? 'تم قفل الحساب بسبب محاولات خاطئة كثيرة. حاول مرة أخرى بعد 15 دقيقة.' : `رقم الهاتف أو كلمة المرور غير صحيحة (${5 - lock.n} محاولات متبقية)`, reg: { phone: p } }); }
    LS.del(lk);
    if (u.status === 'pending') return this.go('login', { err: 'حسابك قيد المراجعة، سيتم تفعيله عند موافقة الإدارة.', reg: { phone: p } });
    if (u.status === 'rejected') return this.go('login', { err: 'تم رفض طلب التسجيل. تواصل مع الدعم.', reg: { phone: p } });
    if (u.status === 'banned') return this.go('login', { err: 'هذا الحساب موقوف. تواصل مع الدعم.', reg: { phone: p } });
    App.login(u.id);
  },
};
