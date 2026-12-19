/* ===== BOB CAR: الربط مع السيرفر (Firebase - الخطة المجانية Spark) =====
   - كل التطبيقات (راكب، كابتن، إدارة) بتشوف نفس البيانات من Firestore.
   - كلمات المرور ما بتنحفظ أبداً بقاعدة البيانات: بتنحفظ عند Firebase Authentication بس.
   - البيانات بتنحفظ نسخة منها على الجهاز عشان التطبيق يفتح بسرعة حتى لو النت ضعيف.
   - بدون إعدادات Firebase أو بوضع الفحص الآلي، التطبيق بيشتغل محلياً زي قبل. */
const Cloud = (() => {
  const cfg = window.QCAR_CONFIG && window.QCAR_CONFIG.firebase;
  const qs = new URLSearchParams(location.search);
  const C = {
    on: !!(cfg && cfg.projectId && window.firebase) && !qs.has('local') && (!navigator.webdriver || qs.has('cloud')),
    user: null, synced: false, last: {}, at: {}, side: {}, ssent: {}, srv: {}, conf: new Set(), sideOk: null, old: false, liveOff: null, hold: {}, lid: 0, subs: [], applying: false, timer: null, pushing: false, again: false, acct: {},
  };
  if (!C.on) return { on: false, pre: () => false };

  const COLS = ['users', 'trips', 'tx', 'notifs', 'promos', 'zones', 'resets', 'inbox', 'topups', 'bans', 'audit'];
  const META = ['settings', 'wheel'];
  const ADMIN_ONLY = ['resets', 'audit'];
  // حقول بتتغير كثير (موقع الكابتن): بنرفعها كل فترة بدل كل ثانية، عشان نضل ضمن الحد المجاني
  const HOT = { users: ['loc', 'locAt', 'lastSeen'], trips: ['capLoc', 'capLocAt', 'kmDone', 'lastGps', 'capDemo', 'leg'] };
  const HOT_MS = { users: 15000, trips: 5000 };
  /* حقول الكابتن اللي بتتغير كثير أو حجمها كبير: بتنحفظ بجداول لحالها
     live: الموقع بس (ملف صغير بيتابعه الركاب)، capdocs: صور الوثائق (للإدارة وصاحب الحساب بس) */
  const SIDE = { live: ['loc', 'locAt', 'lastSeen', 'online'], capdocs: ['docs'] };
  const SIDEF = ['loc', 'locAt', 'lastSeen', 'docs'];   // بتطلع من ملف الحساب الأساسي (online بيضل بالاثنين)
  const sideOf = f => f === 'docs' ? 'capdocs' : 'live';
  // الموقع: إذا الكابتن تحرك أكثر من 50 متر بنرفعه كل 15 ثانية، وإذا واقف كل دقيقة بس
  const LIVE_MOVE_M = 50, LIVE_MOVE_MS = 15000, LIVE_IDLE_MS = 60000;
  // الإدارة: بتتابع آخر 60 يوم من الرحلات والحركات المالية، والأقدم بينجاب لما تطلبه
  const WIN = { trips: 'createdAt', tx: 'at' }, WIN_DAYS = 60;
  const winFrom = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime() - WIN_DAYS * 864e5; };
  const distM = (a, b) => { if (!a || !b) return 1e9; const k = Math.PI / 180, x = (b.lng - a.lng) * k * Math.cos((a.lat + b.lat) / 2 * k), y = (b.lat - a.lat) * k; return Math.sqrt(x * x + y * y) * 6371e3; };
  const MAIN_ADMIN = 'admin@bobcar.app';
  const J = '\u0001';

  const app = firebase.initializeApp(cfg);
  const auth = firebase.auth(), fs = firebase.firestore();
  const emu = window.QCAR_EMU;
  if (emu) { auth.useEmulator('http://' + emu.auth); fs.useEmulator(emu.host, emu.fsPort); auth.settings.appVerificationDisabledForTesting = true; }
  const FV = firebase.firestore.FieldValue;

  /* ---------- تحويل البيانات (القيم المركبة بتنحفظ كنص JSON عشان Firestore ما بيقبل قوائم داخل قوائم) ---------- */
  const encV = v => (v === null || typeof v === 'boolean' || (typeof v === 'number' && isFinite(v)) || (typeof v === 'string' && v[0] !== J)) ? v : J + JSON.stringify(v);
  const decV = v => typeof v === 'string' && v[0] === J ? JSON.parse(v.slice(1)) : v;
  const enc = o => { const r = {}; for (const k in o) { if (k === 'pass' || o[k] === undefined || typeof o[k] === 'function') continue; r[k] = encV(o[k]); } return r; };
  const dec = o => { const r = {}; for (const k in o) r[k] = decV(o[k]); return r; };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  const loginId = (role, phone) => role + '_' + normPhone(phone);
  const meUser = () => C.user && DB.data && DB.data.users.find(u => u.authUid === C.user.uid);
  const isAdminMe = () => { const m = meUser(); return !!(m && m.role === 'admin'); };
  const errAr = e => ({
    'auth/network-request-failed': 'لا يوجد اتصال بالإنترنت، حاول مرة ثانية.',
    'auth/too-many-requests': 'محاولات كثيرة. استنى شوي وحاول مرة ثانية.',
    'auth/email-already-in-use': 'هذا الرقم مسجل مسبقاً. سجّل الدخول أو استخدم «نسيت كلمة المرور».',
    'auth/weak-password': 'كلمة المرور ضعيفة، لازم تكون 6 أحرف على الأقل.',
    'auth/requires-recent-login': 'لأمانك، سجّل خروج وادخل مرة ثانية وبعدين جرّب.',
  }[e && e.code] || 'صار خطأ بالاتصال بالسيرفر، حاول مرة ثانية.');

  /* ---------- حفظ محلي بدون رفع ---------- */
  const saveLocal = () => { C.applying = true; try { DB.save(); } finally { C.applying = false; } };
  const refreshUI = () => { try { App.mod && App.mod.refresh && App.mod.refresh(); Notify.check(); } catch (e) { } };

  /* ---------- استقبال التحديثات من السيرفر ---------- */
  function applyDocs(col, changes, lid) {
    DB.reload(); const d = DB.data; d[col] = d[col] || [];
    for (const ch of changes) {
      const key = col + '/' + ch.id, i = d[col].findIndex(x => x.id === ch.id);
      const h = C.hold[key] = C.hold[key] || new Set();
      if (ch.type === 'removed') { // انحذف أو طلع من نطاق كل الاستعلامات
        h.delete(lid);
        if (!h.size) { delete C.hold[key]; delete C.last[key]; if (i >= 0) d[col].splice(i, 1); }
        continue;
      }
      h.add(lid);
      const remote = ch.data, prev = C.last[key] || {};
      let item = dec(remote);
      if (i >= 0) { // تعديلات محلية لسا ما انرفعت بتضل
        const loc = enc(d[col][i]);
        for (const k of new Set([...Object.keys(loc), ...Object.keys(prev)])) if (!same(loc[k], prev[k])) { if (loc[k] === undefined) delete item[k]; else item[k] = decV(loc[k]); }
        if (d[col][i].pass !== undefined) item.pass = d[col][i].pass;
        d[col][i] = item;
      } else d[col].unshift(item);
      if (col === 'users' && item.role === 'captain') mergeSide(item);
      C.last[key] = remote; if (col === 'users') C.srv[key] = remote;
    }
    if (col !== 'users') d[col].sort((a, b) => (b.createdAt || b.at || 0) - (a.createdAt || a.at || 0));
    saveLocal();
  }
  /* بيانات الجداول الجانبية (الموقع والوثائق) بتنضاف لحساب الكابتن */
  function mergeSide(u) {
    const self = C.user && u.authUid === C.user.uid;
    for (const side in SIDE) {
      if (side === 'live' && self) continue; // موقعي أنا: النسخة المحلية أحدث
      const sd = C.side[side + '/' + u.id]; if (!sd) continue;
      if (side === 'live' && (u.locAt || 0) > (decV(sd.locAt) || 0)) continue; // نسخة أحدث وصلت من ملف الحساب (تطبيق قديم)
      for (const f of SIDE[side]) if (f in sd && f !== 'online') u[f] = decV(sd[f]);
    }
  }
  function applySide(side, changes) {
    DB.reload(); const d = DB.data; let conf = false;
    for (const ch of changes) {
      if (ch.type === 'removed') continue; // طلع من الاستعلام (مثلاً صار غير متصل): بنخلي آخر بيانات
      const key = side + '/' + ch.id; C.side[key] = ch.data; C.ssent[key] = { ...ch.data }; // آخر نسخة على السيرفر
      if (!ch.pend && !C.conf.has(key)) { C.conf.add(key); conf = true; } // انحفظ فعلاً على السيرفر
      const u = d.users.find(x => x.id === ch.id); if (u) mergeSide(u);
    }
    saveLocal(); if (conf) schedule();
  }
  function listenSide(side, q, onFirst) {
    let first = true;
    const off = q.onSnapshot({ includeMetadataChanges: true }, snap => {
      if (C.sideOk !== false) C.sideOk = true;
      const ch = snap.docChanges({ includeMetadataChanges: true }).map(c => ({ type: c.type, id: c.doc.id, data: c.doc.data(), pend: c.doc.metadata.hasPendingWrites }));
      if (ch.length) { applySide(side, ch); refreshUI(); }
      if (first) { first = false; onFirst && onFirst(); }
    }, err => { console.warn('cloud side', side, err.code); if (err.code === 'permission-denied') C.sideOk = false; if (first) { first = false; onFirst && onFirst(); } });
    C.subs.push(off); return off;
  }
  /* الراكب بيتابع مواقع الكباتن بس لما التطبيق قدامه (مش بالخلفية) */
  function riderLive(on) {
    if (on && !C.liveOff && C.user) C.liveOff = listenSide('live', fs.collection('live').where('online', '==', true));
    else if (!on && C.liveOff) { try { C.liveOff(); } catch (e) { } C.subs = C.subs.filter(f => f !== C.liveOff); C.liveOff = null; }
  }
  document.addEventListener('visibilitychange', () => { const m = meUser(); if (C.synced && m && m.role === 'rider') riderLive(!document.hidden); });
  /* هل قواعد السيرفر بتسمح بالجداول الجديدة؟ (قبل ما تتفعّل القواعد الجديدة بنضل على الطريقة القديمة) */
  async function probeSide(me) {
    try {
      if (me.role === 'captain') { await fs.collection('live').doc(me.id).set({ online: !!me.online }, { merge: true }); C.sideOk = true; }
      else if (me.role === 'admin') { await fs.collection('live').limit(1).get(); C.sideOk = true; }
    } catch (e) { C.sideOk = false; console.warn('cloud side probe', e.code); }
  }
  /* الإدارة: تحميل الرحلات والحركات الأقدم من 60 يوم (مرة وحدة لما تطلبها) */
  async function loadOld() {
    if (C.old || !isAdminMe()) return true;
    try {
      const from = winFrom(), lid = ++C.lid;
      for (const col in WIN) { const s = await fs.collection(col).where(WIN[col], '<', from).get(); applyDocs(col, s.docs.map(x => ({ type: 'added', id: x.id, data: x.data() })), lid); }
      C.old = true; refreshUI(); return true;
    } catch (e) { console.warn('cloud old', e.code); return false; }
  }
  function applyMeta(name, snap) {
    DB.reload(); const key = 'meta/' + name;
    if (!snap.exists) { delete C.last[key]; if (isAdminMe() || name === 'wheel') schedule(); return; }
    const remote = snap.data(), prev = C.last[key] || {}, local = DB.data[name] ? enc(DB.data[name]) : {};
    const item = dec(remote);
    for (const k of new Set([...Object.keys(local), ...Object.keys(prev)])) if (!same(local[k], prev[k]) && C.last[key]) { if (local[k] === undefined) delete item[k]; else item[k] = decV(local[k]); }
    DB.data[name] = item; C.last[key] = remote; saveLocal();
  }

  function listen(q, col, onFirst) {
    let first = true; const lid = ++C.lid;
    const off = q.onSnapshot(snap => {
      const changes = snap.docChanges().map(ch => ({ type: ch.type, id: ch.doc.id, data: ch.doc.data() }));
      if (changes.length) applyDocs(col, changes, lid);
      if (first) { first = false; onFirst && onFirst(); }
      if (changes.length) { checkMe(); if (col === 'trips') fetchRiders(); refreshUI(); }
    }, err => { console.warn('cloud listen', col, err.code); if (first) { first = false; onFirst && onFirst(); } });
    C.subs.push(off);
  }
  function listenMeta(name, onFirst) {
    let first = true;
    const off = fs.collection('meta').doc(name).onSnapshot(s => { applyMeta(name, s); if (first) { first = false; onFirst && onFirst(); } refreshUI(); }, err => { console.warn('cloud meta', err.code); if (first) { first = false; onFirst && onFirst(); } });
    C.subs.push(off);
  }
  const waitAll = (fns, ms) => new Promise(res => { let n = fns.length; const done = () => { if (--n <= 0) res(); }; if (!n) return res(); fns.forEach(f => f(done)); setTimeout(res, ms); });

  /* ---------- بدء المزامنة بعد تسجيل الدخول ---------- */
  async function start() {
    stop(); C.synced = false;
    const U0 = fs.collection('users'), uidNow = C.user.uid;
    // الخصوصية: الإدارة بتجيب كل الحسابات. غيرها: حسابه، والكباتن الفعّالين، واللي سجّلوا بكود دعوته.
    const base = APP === 'admin' ? [cb => listen(U0, 'users', cb)]
      : [cb => listen(U0.where('authUid', '==', uidNow), 'users', cb), cb => listen(U0.where('role', '==', 'captain').where('status', '==', 'active'), 'users', cb), cb => listen(U0.where('refByUid', '==', uidNow), 'users', cb)];
    await waitAll([...base, cb => listenMeta('settings', cb), cb => listenMeta('wheel', cb)], 9000);
    const me = meUser(); if (!me) { C.synced = true; return; }
    await ensureIds(me);
    const cols = [];
    await probeSide(me);
    if (me.role === 'admin') {
      const from = winFrom();
      if (!C.old) DB.tx(db => { for (const col in WIN) db[col] = (db[col] || []).filter(x => (x[WIN[col]] || 0) >= from); }); // النسخة المحلية القديمة بتنجاب من السيرفر لما تنطلب
      COLS.filter(c => c !== 'users').forEach(c => cols.push(cb => listen(WIN[c] && !C.old ? fs.collection(c).where(WIN[c], '>=', from) : fs.collection(c), c, cb)));
      if (C.sideOk) for (const side in SIDE) cols.push(cb => listenSide(side, fs.collection(side), cb));
    }
    else {
      const id = me.id;
      cols.push(cb => listen(fs.collection('trips').where(me.role === 'captain' ? 'captainId' : 'riderId', '==', id), 'trips', cb));
      if (me.role === 'captain') cols.push(cb => listen(fs.collection('trips').where('status', '==', 'searching'), 'trips', cb));
      ['tx', 'inbox', 'topups'].forEach(c => cols.push(cb => listen(fs.collection(c).where('userId', '==', id), c, cb)));
      cols.push(cb => listen(fs.collection('notifs').where('target', 'in', ['all', id, me.role === 'captain' ? 'captains' : 'riders']), 'notifs', cb));
      ['promos', 'zones', 'bans'].forEach(c => cols.push(cb => listen(fs.collection(c), c, cb)));
      if (me.role === 'captain' && C.sideOk) for (const side in SIDE) cols.push(cb => listenSide(side, fs.collection(side).where(firebase.firestore.FieldPath.documentId(), '==', id), cb));
      if (me.role === 'rider' && !document.hidden) cols.push(cb => { riderLive(true); cb(); });
    }
    await waitAll(cols, 9000);
    C.synced = true; schedule();
  }
  /* رقمي ودوري للسيرفر (عشان قواعد الخصوصية)، وكود دعوتي بجدول لحاله */
  async function ensureIds(me) {
    if (me.role === 'admin') return;
    const uid = C.user.uid;
    try { const r = fs.collection('uids').doc(uid); if (!(await r.get()).exists) await r.set({ userId: me.id, role: me.role }); } catch (e) { console.warn('cloud uids', e.code); }
    try { const code = typeof refCodeOf === 'function' ? (me.refCode || refCodeOf(me)) : null; if (code) { const r = fs.collection('refs').doc(code); if (!(await r.get()).exists) await r.set({ userId: me.id, uid }); } } catch (e) { console.warn('cloud refs', e.code); }
  }
  /* الكابتن بيجيب بيانات الراكب تبع الطلب أو الرحلة بس (مش كل الركاب) */
  const fetched = new Set();
  function fetchRiders() {
    const me = meUser(); if (!me || me.role !== 'captain') return;
    const need = [...new Set([...DB.data.trips.map(t => t.riderId), ...DB.data.users.filter(u => u.role === 'rider' && u.refBy && !u.refPaid).map(u => u.refBy)].filter(x => x && !fetched.has(x) && !DB.data.users.some(u => u.id === x)))];
    need.forEach(id => { // متابعة مباشرة لهالراكب بس، عشان أرقامه (النقاط والمحفظة) تضل محدّثة
      fetched.add(id); const lid = ++C.lid;
      C.subs.push(fs.collection('users').doc(id).onSnapshot(s => { applyDocs('users', [{ type: s.exists ? 'modified' : 'removed', id: s.id, data: s.exists ? s.data() : null }], lid); fetchRiders(); refreshUI(); }, e => { fetched.delete(id); console.warn('cloud rider', e.code); }));
    });
  }
  /* كود دعوة: بنجيب صاحبه من جدول الأكواد */
  async function refOwner(code) {
    const c = String(code || '').trim().toUpperCase(); if (!c) return null;
    try { const s = await fs.collection('refs').doc(c).get(); return s.exists ? s.data() : null; }
    catch (e) {
      if (e.code !== 'permission-denied') return null;
      // قواعد السيرفر القديمة (قبل جدول الأكواد): بندوّر على صاحب الكود بين الحسابات
      try {
        const own = x => x && x.status === 'active' && x.role !== 'admin' && ((x.refCode || (typeof refCodeOf === 'function' ? refCodeOf(x) : '')) === c);
        let q = await fs.collection('users').where('refCode', '==', c).limit(1).get(), u = q.docs.map(d => dec(d.data())).find(own);
        if (!u) { q = await fs.collection('users').where('status', '==', 'active').get(); u = q.docs.map(d => dec(d.data())).find(own); }
        return u ? { userId: u.id, uid: u.authUid } : null;
      } catch (e2) { return null; }
    }
  }
  function stop() { C.subs.forEach(f => { try { f(); } catch (e) { } }); C.subs = []; C.hold = {}; C.liveOff = null; fetched.clear();  if (window.Heat) Heat.ext = null; }

  /* ---------- لو الإدارة غيّرت كلمة المرور أو أوقفت الحساب ---------- */
  function checkMe() {
    if (!C.user || !App.uid) return;
    const u = DB.data.users.find(x => x.id === App.uid);
    // حسابي اختفى من عندي (الإدارة غيّرت كلمة المرور فتغيّر حساب الدخول، أو انحذف): لازم يدخل من جديد
    if (!u && C.synced && APP !== 'admin') { toast('تم تغيير كلمة المرور، سجّل الدخول من جديد', 'bad'); App.logout(); return; }
    if (u && u.authUid && u.authUid !== C.user.uid) { toast('تم تغيير كلمة المرور، سجّل الدخول من جديد', 'bad'); App.logout(); }
  }

  /* ---------- إنشاء حسابات الدخول (بدون ما نطلّع المدير من حسابه) ---------- */
  let sec = null;
  function secondary() {
    if (sec) return sec;
    const a = firebase.initializeApp(cfg, 'bobReg');
    const au = a.auth(), f = a.firestore();
    if (emu) { au.useEmulator('http://' + emu.auth); f.useEmulator(emu.host, emu.fsPort); }
    au.setPersistence(firebase.auth.Auth.Persistence.NONE).catch(() => { });
    return (sec = { auth: au, fs: f });
  }
  async function makeAccount(u) {
    const s = secondary();
    const email = `${u.role}.${normPhone(u.phone)}.${Date.now().toString(36)}@bobcar.app`;
    const cred = await s.auth.createUserWithEmailAndPassword(email, u.pass);
    return { uid: cred.user.uid, email, s };
  }
  async function accounts() {
    DB.reload();
    for (const u0 of DB.data.users) {
      if (typeof u0.pass !== 'string' || C.acct[u0.id]) continue;
      const u = { ...u0 }; C.acct[u.id] = 1; let note = null;
      try {
        if (!u.pass) { /* حساب محذوف */ }
        else if (!u.authUid) { // حساب جديد (تسجيل أو إضافة من الإدارة)
          const r = await makeAccount(u); u.authUid = r.uid;
          const asAdmin = isAdminMe(), w = asAdmin ? fs : r.s.fs;
          const doc = enc({ ...u, pass: undefined });
          await w.collection('users').doc(u.id).set(doc);
          await w.collection('logins').doc(loginId(u.role, u.phone)).set({ email: r.email, uid: r.uid });
          if (u.role === 'admin' && asAdmin) await fs.collection('admins').doc(r.uid).set({ at: now(), by: meUser().id });
          C.last['users/' + u.id] = doc;
          await r.s.auth.signOut();
        } else if (C.user && C.user.uid === u.authUid) { // المستخدم غيّر كلمة مروره
          await auth.currentUser.updatePassword(u.pass);
        } else if (isAdminMe()) { // الإدارة عيّنت كلمة مرور جديدة: حساب دخول جديد لنفس المستخدم
          const r = await makeAccount(u); u.authUid = r.uid;
          await fs.collection('logins').doc(loginId(u.role, u.phone)).set({ email: r.email, uid: r.uid });
          if (u.role === 'admin') await fs.collection('admins').doc(r.uid).set({ at: now(), by: meUser().id });
          await r.s.auth.signOut();
        }
      } catch (e) { console.warn('cloud account', e.code || e); note = errAr(e); }
      DB.reload(); const x = DB.data.users.find(y => y.id === u.id);
      if (x) { delete x.pass; if (u.authUid) x.authUid = u.authUid; if (note && !u.authUid) x.cloudErr = note; }
      saveLocal(); delete C.acct[u.id];
      if (note) toast(note, 'bad');
    }
  }

  /* كل التعديلات اللي صارت مع بعض بتنرفع دفعة وحدة (يا كلها يا ولا شي):
     هيك السيرفر بيقدر يتأكد إنه خصم المحفظة صار مع نهاية رحلة حقيقية بنفس اللحظة.
     لو الدفعة انرفضت، بنرفع كل تعديل لحاله عشان ما يضيع شي مسموح. */
  async function commit(jobs) {
    if (!jobs.length) return;
    const one = j => (j.del ? j.ref.delete() : j.ref.set(j.data, { merge: j.merge })).catch(err => console.warn('cloud write', j.key, err.code));
    const put = (b, j) => j.del ? b.delete(j.ref) : b.set(j.ref, j.data, { merge: j.merge });
    for (let i = 0; i < jobs.length; i += 400) {
      const part = jobs.slice(i, i + 400);
      if (part.length === 1) { await one(part[0]); continue; }
      const tryB = async js => { const b = fs.batch(); js.forEach(j => put(b, j)); try { await b.commit(); return true; } catch (err) { console.warn('cloud batch', err.code); return false; } };
      if (await tryB(part)) continue;
      // إذا تعديل واحد انرفض، بنرفع الباقي مع بعض (عشان ما تتأثر نهاية الرحلة والمحافظ) وبنجرب المرفوض لحاله
      let done = false;
      if (part.length <= 12) for (const j of part) { if (await tryB(part.filter(x => x !== j))) { await one(j); done = true; break; } }
      if (!done) await Promise.all(part.map(one));
    }
  }
  /* ملفات الكابتن الجانبية: الموقع (بحساب المسافة والوقت) والوثائق */
  function sideJobs(it, e, t, jobs, setWait) {
    const admin = isAdminMe();
    for (const side in SIDE) {
      if (side === 'live' && admin) continue; // الموقع بيكتبه الكابتن نفسه بس
      const key = side + '/' + it.id, se = {};
      SIDE[side].forEach(f => { if (e[f] !== undefined) se[f] = e[f]; });
      if (!Object.keys(se).length) continue;
      const sp = C.ssent[key];
      const keys = Object.keys(se).filter(k => !same(se[k], (sp || {})[k]));
      if (!keys.length) continue;
      if (side === 'live' && sp && !keys.includes('online')) {
        const moved = distM(decV(sp.loc), decV(se.loc)) > LIVE_MOVE_M;
        const left = (C.at[key] || 0) + (moved ? LIVE_MOVE_MS : LIVE_IDLE_MS) - t;
        if (left > 0) { setWait(Math.min(left, LIVE_MOVE_MS)); continue; }
      }
      const part = {}; keys.forEach(k => { part[k] = se[k]; });
      C.ssent[key] = { ...(sp || {}), ...se }; C.at[key] = t;
      jobs.push({ key, ref: fs.collection(side).doc(it.id), data: part, merge: true });
    }
  }
  /* ---------- رفع التعديلات المحلية للسيرفر ---------- */
  function schedule(ms = 250) { clearTimeout(C.timer); C.timer = setTimeout(push, ms); }
  async function push() {
    if (C.pushing) { C.again = true; return; }
    C.pushing = true;
    try {
      await accounts();
      if (!C.user || !C.synced) return;
      DB.reload(); const d = DB.data, t = now(), admin = isAdminMe(); let wait = 0;
      const jobs = [];
      for (const col of COLS) {
        if (ADMIN_ONLY.includes(col) && !admin) continue;
        const seen = new Set();
        for (const it of d[col] || []) {
          if (!it || !it.id || /\//.test(it.id) || typeof it.pass === 'string') continue;
          const key = col + '/' + it.id; seen.add(key);
          if (!C.last[key] && WIN[col] && admin && !C.old && (it[WIN[col]] || 0) < winFrom()) continue; // قديم ومش محمّل: ما بنرفعه
          let e = enc(it), prev = C.last[key];
          const mineCap = col === 'users' && it.role === 'captain' && (admin || (C.user && it.authUid === C.user.uid));
          if (col === 'users' && it.role === 'captain' && (C.sideOk || !mineCap)) { // الموقع والوثائق بجداول لحالها (وكابتن غيري: ما بنرفع موقعه أبداً)
            const mine = mineCap;
            if (mine) sideJobs(it, e, t, jobs, w => { wait = wait ? Math.min(wait, w) : w; });
            e = { ...e }; SIDEF.forEach(f => delete e[f]);
            // نشيل الحقل من ملف الحساب بس بعد ما يتأكد إنه انحفظ بالجدول الجديد (ما بيضيع شي)
            if (prev) { prev = { ...prev }; SIDEF.forEach(f => { if (!(mine && C.conf.has(sideOf(f) + '/' + it.id))) delete prev[f]; }); }
          }
          const keys = [...new Set([...Object.keys(e), ...Object.keys(prev || {})])].filter(k => !same(e[k], (prev || {})[k]));
          // نقل صور الوثائق: بعد ما تنحفظ بجدولها، بنشيلها من ملف الحساب (اللي ممكن يشوفه أي حد مسجّل)
          if (col === 'users' && it.role === 'captain' && C.sideOk && C.srv[key] && 'docs' in C.srv[key] && C.conf.has('capdocs/' + it.id) && (admin || (C.user && it.authUid === C.user.uid)) && !keys.includes('docs')) keys.push('docs');
          if (!keys.length) continue;
          if (prev && HOT[col] && keys.every(k => HOT[col].includes(k))) {
            const idle = col === 'users' && prev.loc && e.loc && distM(decV(prev.loc), decV(e.loc)) <= LIVE_MOVE_M; // واقف: كل دقيقة بس
            const left = (C.at[key] || 0) + (idle ? LIVE_IDLE_MS : HOT_MS[col]) - t;
            if (left > 0) { wait = wait ? Math.min(wait, left) : left; continue; }
          }
          const part = {}; keys.forEach(k => { part[k] = e[k] === undefined ? FV.delete() : e[k]; });
          C.last[key] = e; C.at[key] = t;
          jobs.push({ key, ref: fs.collection(col).doc(it.id), data: prev ? part : e, merge: !!prev });
        }
        if (admin) for (const key of Object.keys(C.last)) { // حذف من الإدارة
          if (!key.startsWith(col + '/') || seen.has(key)) continue;
          const id = key.slice(col.length + 1), old = dec(C.last[key]); delete C.last[key];
          jobs.push({ key, ref: fs.collection(col).doc(id), del: true });
          if (col === 'users' && old.phone && old.role) jobs.push({ key: 'logins', ref: fs.collection('logins').doc(loginId(old.role, old.phone)), del: true });
        }
      }
      for (const name of META) {
        if (!d[name] || (name === 'settings' && !admin)) continue;
        const key = 'meta/' + name, e = enc(d[name]), prev = C.last[key];
        const keys = [...new Set([...Object.keys(e), ...Object.keys(prev || {})])].filter(k => !same(e[k], (prev || {})[k]));
        if (!keys.length) continue;
        const part = {}; keys.forEach(k => { part[k] = e[k] === undefined ? FV.delete() : e[k]; });
        C.last[key] = e;
        jobs.push({ key, ref: fs.collection('meta').doc(name), data: prev ? part : e, merge: !!prev });
      }
      await commit(jobs);
      if (wait) schedule(wait + 50);
    } finally {
      C.pushing = false;
      if (C.again) { C.again = false; schedule(); }
    }
  }

  /* ---------- قاعدة البيانات المحلية بوضع السيرفر ---------- */
  DB.key = 'bobcar.cloud.v1'; // نسخة منفصلة: بيانات التجربة القديمة ما بتنحذف
  const emptyDB = () => { const d = seed(); return { users: [], settings: d.settings, wheel: null, trips: [], tx: [], notifs: [], promos: [], zones: [], resets: [], inbox: [], topups: [], bans: [], audit: [], rev: 0, brandBob: 1 }; };
  const baseLoad = DB.load.bind(DB);
  DB.load = function () { let ok = false; try { const d = JSON.parse(LS.get(this.key)); ok = !!(d && d.users); } catch (e) { } if (!ok) { this.data = emptyDB(); saveLocal(); } return baseLoad(); };
  DB.reset = function () { this.data = emptyDB(); saveLocal(); };
  const baseSave = DB.save.bind(DB);
  DB.save = function () { baseSave(); if (!C.applying) schedule(); };

  /* ---------- واجهة الاستخدام من باقي الملفات ---------- */
  const api = {
    on: true,
    get user() { return C.user; },
    get synced() { return C.synced; },
    get oldLoaded() { return C.old; },
    loadOld,
    pre: () => !C.user, // قبل تسجيل الدخول ما منقدر نقرأ بيانات المستخدمين
    idle: async () => { for (let k = 0; k < 40 && (C.pushing || Object.keys(C.acct).length || DB.data.users.some(u => typeof u.pass === 'string')); k++) { if (!C.pushing) await push(); else await new Promise(r => setTimeout(r, 150)); } },
    async exists(role, phone) { try { return (await fs.collection('logins').doc(loginId(role, phone)).get()).exists; } catch (e) { return false; } },
    async lookup(phone) { for (const role of ['rider', 'captain']) if (await this.exists(role, phone)) return { role, phone: normPhone(phone) }; return null; },
    async checkPass(pass) { try { await auth.currentUser.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(auth.currentUser.email, pass)); return true; } catch (e) { return false; } },
    /* تسجيل الدخول: يرجع { user } أو { err } */
    async login(phone, pass) {
      const p = normPhone(phone);
      await this.idle(); // إذا لسا بننشئ الحساب (تسجيل جديد)
      let email = null;
      try { const s = await fs.collection('logins').doc(loginId(APP, p)).get(); if (s.exists) email = s.data().email; } catch (e) { return { err: errAr(e) }; }
      if (!email && APP === 'admin') email = MAIN_ADMIN;
      if (!email) {
        for (const r of ['captain', 'rider', 'admin'].filter(r => r !== APP)) if (await this.exists(r, p)) return { err: r === 'captain' ? 'هذا حساب كابتن. افتح تطبيق «BOB CAR كابتن» لتسجيل الدخول.' : r === 'rider' ? 'هذا حساب راكب. افتح تطبيق «BOB CAR» للركاب لتسجيل الدخول.' : 'هذا حساب إدارة. ادخل من لوحة الإدارة.', other: true };
        return { err: 'bad' };
      }
      try { await auth.signInWithEmailAndPassword(email, pass); } catch (e) { return { err: ['auth/wrong-password', 'auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/user-not-found', 'auth/invalid-email'].includes(e.code) ? 'bad' : errAr(e) }; }
      C.user = auth.currentUser; await start();
      let me = meUser();
      if (!me && email === MAIN_ADMIN) { // أول دخول للمدير العام
        const id = C.user.uid;
        DB.tx(db => { db.users.push({ id, role: 'admin', name: 'المدير العام', phone: p, status: 'active', perms: 'all', authUid: id, createdAt: now() }); });
        await start(); me = meUser();
      }
      if (!me) { await this.signOut(); return { err: 'bad' }; }
      if (me.refCodeUsed && !me.refBy) { const inv = await refOwner(me.refCodeUsed); DB.tx(db => { const x = db.users.find(u => u.id === me.id); if (x) { if (inv && inv.userId !== x.id) { x.refBy = inv.userId; x.refByUid = inv.uid; } delete x.refCodeUsed; } }); }
      else if (me.refBy && !me.refByUid && !me.refPaid && typeof refCodeOf === 'function') { const inv = await refOwner(refCodeOf({ id: me.refBy })); if (inv && inv.userId === me.refBy) DB.tx(db => { const x = db.users.find(u => u.id === me.id); if (x) x.refByUid = inv.uid; }); }
      return { user: me };
    },
    async boot() {
      const u = await new Promise(res => { const off = auth.onAuthStateChanged(x => { off(); res(x); }); setTimeout(() => res(auth.currentUser), 6000); });
      if (!u) { if (App.uid) { App.uid = null; LS.del(App.skey); } return; }
      C.user = u; await start();
      const me = meUser();
      if (!me) { App.uid = null; LS.del(App.skey); return this.signOut(); }
      if (needPhone(me) && !(await phoneGate(me))) { App.uid = null; LS.del(App.skey); return; }
      App.uid = me.id; LS.set(App.skey, me.id);
    },
    async signOut() {
      stop(); clearTimeout(C.timer); C.user = null; C.synced = false; C.last = {}; C.at = {};
      try { await auth.signOut(); } catch (e) { }
      DB.data = emptyDB(); saveLocal(); // بيانات المستخدم ما بتضل على الجهاز بعد الخروج
    },
    async resetReq(rq) { try { await fs.collection('resets').doc(rq.id).set(rq); return true; } catch (e) { console.warn('cloud reset', e.code); return false; } },
    push: () => push(),
    _state: C,
  };

  /* ---------- تأكيد رقم الهاتف برسالة SMS (Firebase Phone Auth) ----------
     بيشتغل بس لما الإدارة تفعّله من الإعدادات. الرقم اللي بنأكده هو نفس رقم الحساب، فما حدا بيقدر يسجّل برقم مش إله. */
  const intl = p => '+962' + normPhone(p).replace(/^0/, '');
  const needPhone = me => !!(me && me.role !== 'admin' && DB.data.settings && DB.data.settings.smsVerify && auth.currentUser && !auth.currentUser.phoneNumber && !me.phoneOk);
  const smsErr = e => ({
    'auth/invalid-verification-code': 'الرمز غير صحيح. تأكد منه وجرّب مرة ثانية.',
    'auth/code-expired': 'انتهت صلاحية الرمز. اطلب رمز جديد.',
    'auth/too-many-requests': 'محاولات كثيرة. استنى شوي وجرّب مرة ثانية.',
    'auth/credential-already-in-use': 'هالرقم مأكّد على حساب ثاني. تواصل مع الدعم.',
    'auth/account-exists-with-different-credential': 'هالرقم مأكّد على حساب ثاني. تواصل مع الدعم.',
    'auth/provider-already-linked': 'رقمك مأكّد من قبل.',
    'auth/invalid-phone-number': 'رقم الهاتف غير صحيح.',
    'auth/quota-exceeded': 'خدمة الرسائل وصلت حدها اليوم. جرّب بكرا أو تواصل مع الدعم.',
    'auth/billing-not-enabled': 'خدمة الرسائل مش مفعّلة لسا. تواصل مع الإدارة.',
    'auth/operation-not-allowed': 'خدمة الرسائل مش مفعّلة لسا. تواصل مع الإدارة.',
    'auth/captcha-check-failed': 'صار خطأ بالتحقق. حدّث الصفحة وجرّب مرة ثانية.',
    'auth/network-request-failed': 'ما في اتصال بالإنترنت.',
  })[e && e.code] || 'صار خطأ بإرسال الرسالة. جرّب مرة ثانية.';
  function phoneGate(me) {
    return new Promise(done => {
      const r = $('#root'); let conf = null, verifier = null, wait = 0, tm = null;
      const phone = normPhone(me.phone);
      const draw = (err = '') => {
        r.innerHTML = `<div class="auth"><div class="pvic">${ic('msg', 34, 2)}</div><h1>تأكيد رقم الهاتف</h1>
          <p class="mute">${conf ? 'بعتنالك رسالة فيها رمز من 6 أرقام على' : 'عشان نتأكد إن الرقم إلك، رح نبعتلك رسالة فيها رمز على'} <b class="num" dir="ltr">${esc(phone)}</b></p>
          ${err ? `<div class="alert bad" role="alert">${esc(err)}</div>` : ''}
          ${conf ? `<form id="pvf" class="form"><input id="pvc" class="pvcode num" inputmode="numeric" autocomplete="one-time-code" maxlength="6" dir="ltr" placeholder="••••••" aria-label="رمز التحقق"><button class="btn lime" id="pvok">تأكيد</button></form>
            <button type="button" class="lnk" id="pvre" ${wait > 0 ? 'disabled' : ''}>${wait > 0 ? `إعادة الإرسال بعد <span class="num">${wait}</span> ثانية` : 'ما وصلتني الرسالة، ابعت مرة ثانية'}</button>`
          : `<button class="btn lime" id="pvsend">ابعتلي الرمز</button>`}
          <button type="button" class="lnk red-t" id="pvout">تسجيل الخروج</button><div id="pvcap"></div></div>`;
        const send = $('#pvsend') || $('#pvre'); if (send) send.onclick = sendCode;
        $('#pvout').onclick = async () => { clearInterval(tm); await api.signOut(); done(false); };
        const f = $('#pvf'); if (f) { const i = $('#pvc'); i.focus(); i.oninput = () => { i.value = i.value.replace(/\D/g, '').slice(0, 6); if (i.value.length === 6) f.requestSubmit ? f.requestSubmit() : f.onsubmit(new Event('submit')); }; f.onsubmit = check; }
      };
      async function sendCode() {
        const b = $('#pvsend') || $('#pvre'); if (b) { b.disabled = true; b.innerHTML = '<span class="spin sm"></span>'; }
        try {
          if (!verifier) verifier = new firebase.auth.RecaptchaVerifier('pvcap', { size: 'invisible' });
          conf = await auth.currentUser.linkWithPhoneNumber(intl(phone), verifier);
          wait = 60; clearInterval(tm); tm = setInterval(() => { wait--; const x = $('#pvre'); if (x) { x.disabled = wait > 0; x.innerHTML = wait > 0 ? `إعادة الإرسال بعد <span class="num">${wait}</span> ثانية` : 'ما وصلتني الرسالة، ابعت مرة ثانية'; } if (wait <= 0) clearInterval(tm); }, 1000);
          draw();
        } catch (e) {
          console.warn('sms', e.code || e);
          if (e.code === 'auth/provider-already-linked') { clearInterval(tm); return done(true); }
          try { verifier && verifier.clear(); } catch (x) { } verifier = null; draw(smsErr(e));
        }
      }
      async function check(e) {
        e && e.preventDefault && e.preventDefault();
        const v = ($('#pvc') || {}).value || ''; if (v.length !== 6) return draw('اكتب الرمز كامل (6 أرقام).');
        const b = $('#pvok'); if (b) { b.disabled = true; b.innerHTML = '<span class="spin sm"></span>'; }
        try {
          await conf.confirm(v); clearInterval(tm);
          DB.tx(db => { const u = db.users.find(x => x.id === me.id); if (u) u.phoneOk = now(); });
          toast('تم تأكيد رقمك ✅', 'ok'); done(true);
        } catch (err) {
          console.warn('sms confirm', err.code || err);
          // الرمز صح بس الرقم مربوط بحساب دخول ثاني لنفس الشخص (مثلاً عنده حساب راكب وكابتن، أو الإدارة غيّرت كلمة مروره): الرقم إله فعلاً
          if (err.code === 'auth/credential-already-in-use' || err.code === 'auth/account-exists-with-different-credential') {
            clearInterval(tm); DB.tx(db => { const u = db.users.find(x => x.id === me.id); if (u) u.phoneOk = now(); });
            toast('تم تأكيد رقمك ✅', 'ok'); return done(true);
          }
          draw(smsErr(err));
        }
      }
      draw();
    });
  }
  api.phoneGate = me => needPhone(me) ? phoneGate(me) : Promise.resolve(true);
  api.needPhone = needPhone;

  /* ---------- ربط شاشات الدخول ---------- */
  const baseLogin = Auth.login;
  Auth.login = function (phone, pass) {
    const p = normPhone(phone), lk = this.lockKey(p);
    let lock = {}; try { lock = JSON.parse(LS.get(lk) || '{}'); } catch (e) { }
    if (lock.until && now() < lock.until) return this.go('login', { err: `تم قفل الحساب بسبب محاولات خاطئة كثيرة. حاول مرة أخرى بعد ${Math.ceil((lock.until - now()) / 60000)} دقيقة.`, reg: { phone: p } });
    const root = $('#root'); const btn = root && root.querySelector('button.lime'); if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spin sm"></span>'; }
    api.login(p, pass).then(async r => {
      if (r.err === 'bad') {
        lock.n = (lock.n || 0) + 1; if (lock.n >= 5) { lock.until = now() + 15 * 60000; lock.n = 0; } LS.set(lk, JSON.stringify(lock));
        return this.go('login', { err: lock.until && now() < lock.until ? 'تم قفل الحساب بسبب محاولات خاطئة كثيرة. حاول مرة أخرى بعد 15 دقيقة.' : `رقم الهاتف أو كلمة المرور غير صحيحة (${5 - lock.n} محاولات متبقية)`, reg: { phone: p } });
      }
      if (r.err) return this.go('login', { err: r.err, reg: { phone: p } });
      LS.del(lk);
      const u = r.user, msg = { pending: 'حسابك قيد المراجعة، سيتم تفعيله عند موافقة الإدارة.', rejected: 'تم رفض طلب التسجيل. تواصل مع الدعم.', banned: 'هذا الحساب موقوف. تواصل مع الدعم.', deleted: 'هذا الحساب محذوف.' }[u.status];
      if (msg) { await api.signOut(); return this.go('login', { err: msg, reg: { phone: p } }); }
      if (APP !== 'all' && u.role !== APP) { await api.signOut(); return this.go('login', { err: 'رقم الهاتف أو كلمة المرور غير صحيحة', reg: { phone: p } }); }
      if (!(await api.phoneGate(u))) return this.go('login', { reg: { phone: p } });
      App.login(u.id);
    });
  };
  // قبل إنشاء الحساب: نتأكد إن الرقم مش مسجل
  const baseOtp = Auth.otp;
  Auth.otp = function (cb) {
    const s = this.st, role = s.screen === 'captain' ? 'captain' : 'rider', phone = s.reg && s.reg.phone;
    if (s.screen !== 'rider' && s.screen !== 'captain') return baseOtp.call(this, cb);
    api.exists(role, phone).then(ex => ex ? this.go(s.screen, { err: errAr({ code: 'auth/email-already-in-use' }), step: s.step, errAct: 'loginWith' }) : baseOtp.call(this, cb));
  };
  return api;
})();
