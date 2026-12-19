/* ===== Q CAR: الأساسيات المشتركة (بيانات، أجرة، أدوات واجهة) ===== */
const APP = window.APP || 'all'; // rider | captain | admin
const APP_NAME = { rider: 'Q CAR', captain: 'Q CAR كابتن', admin: 'Q CAR الإدارة' }[APP] || 'Q CAR';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const now = () => Date.now();
const r3 = v => Math.round((+v || 0) * 1000) / 1000;
const r2 = v => Math.round(((+v || 0) + Number.EPSILON) * 100) / 100; // المبالغ لأقرب قرش
const n3 = v => r2(v).toFixed(2); // عرض المبالغ بمنزلتين
const JOD = v => `${n3(v)} د.أ`;
const arDate = d => new Date(d).toLocaleDateString('ar-JO', { day: 'numeric', month: 'long', year: 'numeric' }) + ' • ' + new Date(d).toLocaleTimeString('ar-JO', { hour: '2-digit', minute: '2-digit' });
const arShort = d => new Date(d).toLocaleDateString('ar-JO', { day: 'numeric', month: 'short' });
const arTime = d => new Date(d).toLocaleTimeString('ar-JO', { hour: '2-digit', minute: '2-digit' });
const ago = d => { const m = Math.round((now() - d) / 60000); if (m < 1) return 'الآن'; if (m < 60) return `منذ ${m} دقيقة`; const h = Math.round(m / 60); if (h < 24) return `منذ ${h} ساعة`; return `منذ ${Math.round(h / 24)} يوم`; };
const dur = ms => { const m = Math.round(ms / 60000); const h = Math.floor(m / 60); return h ? `${h} ساعة ${m % 60} دقيقة` : `${m} دقيقة`; };
const normPhone = p => String(p || '').replace(/\D/g, '').replace(/^962/, '0').replace(/^7/, '07');
const isPhone = p => /^07[789]\d{7}$/.test(normPhone(p));
const startOfDay = (t = now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return +d; };
const DAY = 864e5;
const ACTIVE = ['searching', 'accepted', 'arrived', 'ongoing'];

/* ---------- الأيقونات ---------- */
const IC = {
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  radio: '<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19.1 4.9a10 10 0 0 1 0 14.2M4.9 19.1a10 10 0 0 1 0-14.2"/>',
  car: '<path d="M19 17h2v-3.5a2 2 0 0 0-.6-1.4L18 9.5l-1.7-3.3A2 2 0 0 0 14.5 5h-5a2 2 0 0 0-1.8 1.2L6 9.5l-2.4 2.6a2 2 0 0 0-.6 1.4V17h2"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M9.5 17h5M6 10h12"/>',
  userCheck: '<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4M16 11l2 2 4-4"/>',
  users: '<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 3.1a4 4 0 0 1 0 7.8M21 21v-2a4 4 0 0 0-3-3.9"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  check: '<path d="M20 6 9 17l-5-5"/>', checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  dollar: '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>', search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  flask: '<path d="M10 2v7.5L4.5 19a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9.5V2M8.5 2h7M7 16h10"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  msg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>', clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  nav: '<path d="m3 11 19-9-9 19-2-8z"/>', crosshair: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  chevL: '<path d="m15 18-6-6 6-6"/>', chevR: '<path d="m9 18 6-6-6-6"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2L5.8 21 7 14.2 2 9.3l6.9-1z"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>', trend: '<path d="m22 7-8.5 8.5-5-5L2 17M16 7h6v6"/>',
  map: '<path d="M14.1 5.1 9.9 3 3 6v15l6.9-3 4.2 2.1L21 17V2z"/><path d="M9.9 3v15M14.1 5.1v15"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  history: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  wa: '<path d="M3 21l1.65-4.5A9 9 0 1 1 7.5 19.35z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-1.9-.9-.8.8c-1-.4-2-1.4-2.4-2.4l.8-.8-.9-1.9z"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/>',
  userX: '<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M17 8l5 5M22 8l-5 5"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>',
  power: '<path d="M12 2v10M18.4 6.6a9 9 0 1 1-12.8 0"/>',
  route: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M9.9 4.2A9.6 9.6 0 0 1 12 4c6.5 0 10 8 10 8a17 17 0 0 1-2.2 3.2M6.6 6.6C3.7 8.5 2 12 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.4-1.6M2 2l20 20M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3.3.3 1.6 1.4 2.8 2.5 2.8z"/>',
};
const ic = (n, s = 20, sw = 1.8) => `<svg class="i" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;

/* ---------- المخزن (localStorage مشترك بين التبويبات) ---------- */
const memStore = {};
const LS = {
  // لو الذاكرة امتلأت بنكمّل من نسخة بالذاكرة، وما منرجع لنسخة قديمة
  get(k) { if (k in memStore) return memStore[k]; try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); delete memStore[k]; } catch (e) { memStore[k] = v; } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { delete memStore[k]; } },
};
const SS = {
  get(k) { try { return sessionStorage.getItem(k); } catch (e) { return memStore['s:' + k] ?? null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { memStore['s:' + k] = v; } },
  del(k) { try { sessionStorage.removeItem(k); } catch (e) { delete memStore['s:' + k]; } },
};
const DB = {
  key: 'mishwar.db.v3', data: null,
  load() { try { this.data = JSON.parse(LS.get(this.key)); } catch (e) { this.data = null; } if (!this.data || !this.data.users) { this.data = seed(); this.save(); } else if (this.migrate(this.data)) this.save(); return this.data; },
  /* تحديث البيانات المحفوظة من نسخة سابقة للتسعيرة والمحفظة الجديدة (بدون لمس الأرصدة أو الرحلات السابقة) */
  migrate(d) {
    const s = d.settings;
    if (!d.brandQ && d.brandBob && s && s.autoN) { // الاسم الجديد Q CAR بنصوص الإشعارات التلقائية (الإشعارات القديمة بتضل زي ما هي)
      d.brandQ = 1; const fq = v => typeof v === 'string' ? v.replace(/BOB CAR/g, 'Q CAR').replace(/بوب كار/g, 'كيو كار') : v;
      for (const k in s.autoN) if (typeof s.autoN[k] === 'string') s.autoN[k] = fq(s.autoN[k]);
    }
    if (!d.brandBob) { // تغيير الاسم لـ Q CAR بدون حذف أي بيانات
      d.brandBob = 1; const fix = v => typeof v === 'string' ? v.replace(/QCAR/g, 'Q CAR').replace(/كيو ?كار/g, 'كيو كار') : v;
      if (s.autoN) { s.autoN.mktTitle = fix(s.autoN.mktTitle); s.autoN.mktBody = fix(s.autoN.mktBody); }
      (d.notifs || []).forEach(n => { n.title = fix(n.title); n.body = fix(n.body); });
      if (s.includedKm != null) return true;
    }
    if (s.includedKm != null) return false;
    Object.assign(s, { includedKm: 3, includedFare: 1, extraPerKm: 1 / 3, walletPerTrip: 0.25, signupWallet: 10, riderCancelFee: 0, welcomeDiscount: 0, demoCaptains: false, routeUrl: s.routeUrl || 'https://router.project-osrm.org' });
    (d.zones || []).forEach(z => { z.active = false; });
    return true;
  },
  // ما منعيد قراءة كل البيانات إلا إذا تغيّرت فعلاً (رقم نسخة صغير) — عشان التطبيق ما يثقل مع كثرة الرحلات
  _rv: null,
  reload() { const rv = LS.get(this.key + '.rev'); if (rv != null && rv === this._rv && this.data) return; try { const d = JSON.parse(LS.get(this.key)); if (d && d.users) { this.data = d; this._rv = rv; } } catch (e) { } },
  save() { this.data.rev = (this.data.rev || 0) + 1; LS.set(this.key, JSON.stringify(this.data)); const rv = Date.now().toString(36) + '.' + this.data.rev + '.' + Math.random().toString(36).slice(2, 6); LS.set(this.key + '.rev', rv); this._rv = rv; },
  tx(fn) { this.reload(); const r = fn(this.data); this.save(); return r; },
  reset() { LS.del(this.key); this.load(); },
};
const U = id => DB.data.users.find(u => u.id === id);
const byPhone = (p, role) => DB.data.users.find(u => u.phone === normPhone(p) && (!role || u.role === role));
const S = () => DB.data.settings;
const AUTO_N = () => Object.assign({ capRemind: true, capEvery: 15, riderMkt: true, mktTitle: 'Q CAR 🚕', mktBody: 'كيو كار أوفر لجيبتك! اطلب مشوارك ووفر مع كل رحلة.', mktTimes: '18:00', mktTarget: 'all' }, S().autoN || {});
const isOnline = u => u && u.role === 'captain' && u.status === 'active' && u.online && (u.bot ? !!(DB.data.settings.demoCaptains) : now() - (u.lastSeen || 0) < ((typeof Cloud !== 'undefined' && Cloud.on) ? 150000 : 20000));
// موقع الكابتن "مباشر" فقط إذا وصل من GPS خلال آخر دقيقة
const locFresh = (at, ms = 60000) => !!at && now() - at < ms;
// الكابتن بيشتغل بس إذا رصيده أكثر من صفر (والشحن عن طريق الإدارة)
const capCanWork = u => (u?.wallet || 0) > 0 && (u?.wallet || 0) >= DB.data.settings.minCaptainBalance;
const NO_BAL = 'رصيدك صفر. ما بتقدر تستقبل طلبات قبل ما تشحن محفظتك عن طريق الإدارة.';
const busy = cid => DB.data.trips.some(t => t.captainId === cid && ACTIVE.includes(t.status)) || !!((typeof Cloud !== 'undefined' && Cloud.on) && U(cid)?.onTrip);
const addTx = (db, userId, amount, note, by = 'system') => db.tx.unshift({ id: uid(), userId, amount: r3(amount), note, by, at: now() });
const notify = (db, target, title, body) => db.notifs.unshift({ id: uid(), target, title, body, at: now() });

/* ---------- الجغرافيا ---------- */
const C0 = { lat: 32.5556, lng: 35.8500 }; // إربد
const PLACES = [
  { name: 'الحي الغربي، إربد', lat: 32.5530, lng: 35.8360 },
  { name: 'الحصن', lat: 32.4886, lng: 35.8814 },
  { name: 'إيدون', lat: 32.5106, lng: 35.8573 },
  { name: 'الصريح', lat: 32.5128, lng: 35.8980 },
  { name: 'بيت راس', lat: 32.5912, lng: 35.8622 },
  { name: 'كفر يوبا', lat: 32.5517, lng: 35.8120 },
  { name: 'حكما', lat: 32.5780, lng: 35.8930 },
  { name: 'النعيمة', lat: 32.4720, lng: 35.9500 },
  { name: 'وسط البلد، إربد', lat: 32.5560, lng: 35.8497 },
  { name: 'جامعة اليرموك', lat: 32.5362, lng: 35.8553 },
  { name: 'دوار القبة', lat: 32.5491, lng: 35.8526 },
  { name: 'شارع الجامعة', lat: 32.5420, lng: 35.8560 },
  { name: 'دوار البياضة', lat: 32.5560, lng: 35.8695 },
  { name: 'شارع الحصن', lat: 32.5450, lng: 35.8700 },
  { name: 'شارع البتراء', lat: 32.5300, lng: 35.8650 },
  { name: 'مجمع الشيخ خليل', lat: 32.5598, lng: 35.8442 },
  { name: 'مستشفى الأميرة بسمة', lat: 32.5590, lng: 35.8605 },
  { name: 'إربد سيتي سنتر', lat: 32.5235, lng: 35.8616 },
  { name: 'المدينة الصناعية', lat: 32.5700, lng: 35.8780 },
  { name: 'الحي الشرقي', lat: 32.5520, lng: 35.8780 },
  { name: 'حي التركمان', lat: 32.5655, lng: 35.8530 },
  { name: 'جامعة العلوم والتكنولوجيا', lat: 32.4950, lng: 35.9900 },
];
const hav = (a, b) => { const R = 6371, t = x => x * Math.PI / 180; const dLa = t(b.lat - a.lat), dLo = t(b.lng - a.lng); const h = Math.sin(dLa / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const roadKm = (a, b) => hav(a, b) * 1.3;
const etaMin = km => Math.max(1, Math.round(km / 22 * 60));
const bearing = (a, b) => { const t = x => x * Math.PI / 180; const y = Math.sin(t(b.lng - a.lng)) * Math.cos(t(b.lat)); const x = Math.cos(t(a.lat)) * Math.sin(t(b.lat)) - Math.sin(t(a.lat)) * Math.cos(t(b.lat)) * Math.cos(t(b.lng - a.lng)); return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; };
const jitter = (p, km) => { const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * km; return { lat: p.lat + Math.cos(a) * d / 110.5, lng: p.lng + Math.sin(a) * d / (111.3 * Math.cos(p.lat * Math.PI / 180)) }; };
const pathKm = p => p.reduce((s, q, i) => i ? s + hav(p[i - 1], q) : 0, 0);
function along(p, f) { if (!p || !p.length) return null; if (f <= 0 || p.length === 1) return { ...p[0], h: p[1] ? bearing(p[0], p[1]) : 0 }; const total = pathKm(p); let d = Math.min(1, f) * total; for (let i = 1; i < p.length; i++) { const l = hav(p[i - 1], p[i]); if (d <= l || i === p.length - 1) { const k = l ? Math.min(1, d / l) : 1; return { lat: p[i - 1].lat + (p[i].lat - p[i - 1].lat) * k, lng: p[i - 1].lng + (p[i].lng - p[i - 1].lng) * k, h: bearing(p[i - 1], p[i]) }; } d -= l; } return { ...p[p.length - 1], h: 0 }; }
const zoneAt = p => p && DB.data.zones.find(z => z.active && hav(p, z) <= z.radius);
const gmapsLink = p => `https://www.google.com/maps/dir/?api=1&destination=${p.lat.toFixed(6)},${p.lng.toFixed(6)}&travelmode=driving`;

/* ---------- الأجرة ---------- */
function promoFor(code, rider) {
  if (!code) return null;
  const p = DB.data.promos.find(x => x.code.toUpperCase() === String(code).trim().toUpperCase());
  if (!p || !p.active) return { err: 'كود الخصم غير صالح' };
  if (p.expires && now() > p.expires) return { err: 'انتهت صلاحية الكود' };
  if (p.maxUses && p.used >= p.maxUses) return { err: 'تم استهلاك الكود بالكامل' };
  if (p.userId && rider && p.userId !== rider.id) return { err: 'هذا الكود مخصص لمستخدم آخر' };
  if (rider && (p.usedBy || []).includes(rider.id)) return { err: 'استخدمت هذا الكود من قبل' };
  return p;
}
/* ===== التسعيرة الموحدة (مصدر واحد لكل التطبيق) =====
   فتحة العداد + سعر كل كم + سعر كل دقيقة، وأقل أجرة 1 د.أ.
   كل القيم من إعدادات الإدارة: startFare, kmFare, minuteFare, minimumFare */
const parseNum = v => { const m = String(v).trim().match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/); return m ? +m[1] / +m[2] : parseFloat(v); };
const FARE0 = { startFare: 0.10, kmFare: 0.20, minuteFare: 0.04, minimumFare: 1 };
function tripFare(km, s = S(), mins = 0) {
  const g = k => s[k] ?? FARE0[k];
  const d = Math.max(0, +km || 0), m = Math.max(0, +mins || 0); // المسافة والوقت الفعليين بدون تقريب
  return r2(Math.max(g('minimumFare'), g('startFare') + d * g('kmFare') + m * g('minuteFare')));
}
function calcFare({ km = 0, mins = 0, from, promo, rider }) {
  const s = S(), fare = tripFare(km, s, mins);
  const z = zoneAt(from), surge = z ? r2(fare * (z.mult - 1)) : 0;
  const gross = r2(fare + surge);
  let discount = 0, code = null;
  if (promo && !promo.err) { discount = promo.type === 'percent' ? gross * promo.value / 100 : promo.value; code = promo.code; }
  else if (rider && s.welcomeDiscount > 0 && !DB.data.trips.some(t => t.riderId === rider.id && t.status === 'completed')) { discount = s.welcomeDiscount; code = 'خصم ترحيبي'; }
  discount = r2(Math.min(discount, gross));
  const total = r2(gross - discount);
  // جزء المحفظة: 0.25 من محفظة الراكب (إذا مفعّلة وفيها رصيد) بينخصم من المطلوب نقداً ويروح للكابتن
  const per = s.walletPerTrip ?? 0.25;
  const wallet = rider && rider.walletOn !== false && (rider.wallet || 0) >= per ? r2(Math.min(per, total)) : 0;
  return { v: 3, km: r3(km), mins: Math.round(+mins || 0), fare, surge, zone: z ? z.name : null, discount, promo: code, wallet, cash: r2(total - wallet), cancelFee: 0, total };
}
const cashOf = f => f ? (f.cash ?? f.total ?? 0) : 0; // اللي بيدفعه الراكب نقداً
/* عرض تفاصيل الأجرة: role = rider | captain | admin (العمولة للإدارة فقط) */
function fareRows(f, cancelled, role = 'admin', trip = null) {
  if (!f) return '';
  const rows = [];
  if (f.v >= 2) {
    rows.push([`أجرة الرحلة${f.km ? ` (${(+f.km).toFixed(2)} كم${f.v >= 3 && f.mins ? ` · ${f.mins} د` : ''})` : ''}`, JOD(f.fare)]);
    if (f.surge > 0) rows.push([`رسوم الازدحام (${esc(f.zone || '')})`, '+' + JOD(f.surge)]);
    if (f.discount > 0) rows.push([`الخصم${f.promo ? ` (${esc(f.promo)})` : ''}`, '-' + JOD(f.discount), 'lime']);
    if (f.wallet > 0) rows.push([role === 'captain' ? 'من محفظة الراكب (لمحفظتك)' : 'من محفظة Q CAR', '-' + JOD(f.wallet), 'lime']);
  } else { // رحلات قديمة بالنظام السابق
    rows.push(['الأجرة الأساسية', JOD(f.base || 0)], ['أجرة المسافة', JOD(f.dist || 0)]);
    if (f.minAdj > 0) rows.push(['تعديل الحد الأدنى', '+' + JOD(f.minAdj)]);
    if (f.discount > 0) rows.push(['الخصم', '-' + JOD(f.discount), 'lime']);
  }
  if (cancelled || f.cancelFee > 0) rows.push(['رسوم الإلغاء', JOD(f.cancelFee || 0)]);
  let tot = cancelled ? [`الإجمالي`, JOD(f.total)] : f.v >= 2 ? [role === 'captain' ? 'اجمع من الراكب نقداً' : 'المطلوب نقداً', JOD(f.cash)] : ['الإجمالي', JOD(f.total)];
  let extra = '';
  if (role === 'admin' && trip && trip.commission != null) extra = `<div class="fr"><span>عمولة Q CAR (${Math.round((trip.commissionRate ?? 0.07) * 100)}%)</span><b class="num">${JOD(trip.commission)}</b></div><div class="fr"><span>مستحقات الكابتن</span><b class="num">${JOD(trip.captainNet)}</b></div>`;
  return `<div class="card fare"><div class="mute sm">تفاصيل الأجرة</div>${rows.map(r => `<div class="fr ${r[2] || ''}"><span>${r[0]}</span><b class="num">${r[1]}</b></div>`).join('')}<div class="fr tot"><span>${tot[0]}</span><b class="num">${tot[1]}</b></div>${extra}</div>`;
}
const STATUS = { searching: ['بحث عن كابتن', 'warn'], accepted: ['في الطريق للراكب', 'live'], arrived: ['الكابتن وصل', 'live'], ongoing: ['جارية', 'live'], completed: ['مكتملة', 'ok'], cancelled: ['ملغاة', 'bad'] };
const pill = st => `<span class="pill ${STATUS[st]?.[1] || ''}">${STATUS[st]?.[0] || st}</span>`;
function tripDetails(t, opts = {}) {
  const r = U(t.riderId), c = U(t.captainId);
  const durMin = t.endAt && t.startAt ? Math.round((t.endAt - t.startAt) / 6000) / 10 : (t.est?.mins || 0);
  const by = { rider: 'الراكب', captain: 'الكابتن', admin: 'الإدارة', system: 'النظام' }[t.cancelledBy] || '';
  return `<div class="row between"><span class="mute sm">${arDate(t.createdAt)}</span>${pill(t.status)}</div>
  <div class="card route"><div class="rp"><i class="dot lime"></i><div><small class="mute">الانطلاق</small><b>${esc(t.from.name)}</b></div></div><div class="rp"><i class="ico">${ic('pin', 18)}</i><div><small class="mute">الوجهة</small><b>${t.to ? esc(t.to.name) : 'بدون وجهة'}</b></div></div></div>
  <div class="tri"><div class="card st">${ic('route', 20)}<small>المسافة</small><b class="num">${r3(t.km || 0).toFixed(2).replace(/\.?0+$/, '') || 0} كم</b></div><div class="card st">${ic('clock', 20)}<small>مدة الرحلة</small><b class="num">${durMin} دقيقة</b></div><div class="card st">${ic('card', 20)}<small>الدفع</small><b>${t.pay === 'wallet' ? 'المحفظة' : 'نقداً'}</b></div></div>
  ${opts.admin ? `<div class="card kv2"><div><small class="mute">الراكب</small><b>${esc(r?.name || '-')}</b><span class="num mute sm">${esc(r?.phone || '')}</span></div><div><small class="mute">الكابتن</small><b>${esc(c?.name || '-')}</b><span class="num mute sm">${esc(c?.phone || '')}</span></div></div>` : ''}
  ${opts.role === 'rider' ? `<div class="card fare"><div class="fr tot"><span>المبلغ الإجمالي</span><b class="num">${JOD(t.status === 'cancelled' ? 0 : cashOf(t.fare || t.est))}</b></div></div>` : fareRows(t.fare || t.est, t.status === 'cancelled', opts.admin ? 'admin' : 'captain', t)}
  ${t.status === 'cancelled' ? `<div class="card danger"><b>أُلغيت بواسطة: ${by}</b>${t.cancelNote ? `<div class="sm">${esc(t.cancelNote)}</div>` : ''}${t.fare?.cancelFee ? `<div class="sm">رسوم الإلغاء: ${JOD(t.fare.cancelFee)}</div>` : ''}</div>` : ''}
  ${t.riderRating ? `<div class="card row between"><span>تقييم الراكب للرحلة</span><b class="lime-t">${'★'.repeat(t.riderRating)}</b></div>` : ''}`;
}

/* ---------- عناصر الواجهة ---------- */
let toastT;
function toast(msg, kind = '') { const t = $('#toast'); t.textContent = msg; t.className = 'toast ' + kind; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2800); }
function sheet(html, { title = '', onClose, cls = '' } = {}) {
  const m = $('#sheetM'); m.hidden = false;
  m.innerHTML = `<div class="sh-bg" data-x></div><div class="sh ${cls}" role="dialog"><div class="sh-h">${title ? `<h3>${title}</h3>` : '<span></span>'}<button class="icbtn" data-x aria-label="إغلاق">${ic('x')}</button></div><div class="sh-b">${html}</div></div>`;
  const close = () => { m.hidden = true; m.innerHTML = ''; onClose && onClose(); };
  $$('[data-x]', m).forEach(b => b.onclick = close);
  return { el: $('.sh-b', m), close };
}
const closeSheet = () => { const m = $('#sheetM'); m.hidden = true; m.innerHTML = ''; };
function ask(title, body, ok = 'تأكيد', danger = false, no = 'تراجع') {
  return new Promise(res => {
    const s = sheet(`<p class="mute">${body}</p><button class="btn ${danger ? 'red' : 'lime'}" id="askOk">${ok}</button><button class="btn ghost" id="askNo">${no}</button>`, { title, onClose: () => res(false) });
    $('#askOk').onclick = () => { $('#sheetM').hidden = true; $('#sheetM').innerHTML = ''; res(true); };
    $('#askNo').onclick = () => s.close();
  });
}
function swipe(el, label, cb) {
  el.className = 'swipe'; el.innerHTML = `<span class="sw-l">${label} ${ic('chevL', 18)}</span><button class="sw-k" aria-label="${label}">${ic('chevL', 22, 2.4)}</button>`;
  const k = $('.sw-k', el); let x0 = null, max = 0, done = false;
  const pos = dx => { k.style.transform = `translateX(${-dx}px)`; el.style.setProperty('--p', dx / max); };
  k.onpointerdown = e => { x0 = e.clientX; max = el.clientWidth - k.offsetWidth - 12; k.setPointerCapture(e.pointerId); k.style.transition = 'none'; };
  k.onpointermove = e => { if (x0 == null) return; pos(Math.max(0, Math.min(max, x0 - e.clientX))); };
  k.onpointerup = e => { if (x0 == null) return; const dx = Math.max(0, x0 - e.clientX); x0 = null; k.style.transition = ''; if (dx > max * .8 && !done) { done = true; pos(max); cb(); } else pos(0); };
  k.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && !done) { done = true; cb(); } };
}
function stars(n = 5, sel = 0) { return `<div class="stars">${[1, 2, 3, 4, 5].map(i => `<button data-star="${i}" class="${i <= sel ? 'on' : ''}" aria-label="${i}">${ic('star', 34, 1.5)}</button>`).join('')}</div>`; }
function chat(trip, me) {
  const draw = () => { DB.reload(); const t = DB.data.trips.find(x => x.id === trip.id); if (!t) return; const box = $('#chatL'); if (!box) return; box.innerHTML = (t.chat || []).map(m => `<div class="bub ${m.from === me ? 'me' : ''}">${esc(m.text)}<small>${arTime(m.at)}</small></div>`).join('') || '<p class="mute center">ابدأ المحادثة</p>'; box.scrollTop = 1e6; };
  const quick = me === 'rider' ? ['أنا بانتظارك', 'أين أنت الآن؟', 'لحظة وبكون جاهز'] : ['أنا بالطريق', 'وصلت، أنا بانتظارك', 'دقيقتين وبوصل'];
  const s = sheet(`<div class="chat" id="chatL"></div><div class="qr">${quick.map(q => `<button class="chip" data-q="${esc(q)}">${q}</button>`).join('')}</div><form class="chatf" id="chatF"><input id="chatI" placeholder="اكتب رسالة…" autocomplete="off"><button class="icbtn lime">${ic('send', 18)}</button></form>`, { title: 'المحادثة', onClose: () => clearInterval(iv) });
  const send = text => { if (!text.trim()) return; DB.tx(db => { const t = db.trips.find(x => x.id === trip.id); t.chat = t.chat || []; t.chat.push({ from: me, text: text.trim(), at: now() }); const other = U(me === 'rider' ? t.captainId : t.riderId); if (other?.bot) t.chat.push({ from: 'captain', text: 'تمام 👍 أنا بالطريق', at: now() + 1500 }); }); draw(); };
  $('#chatF').onsubmit = e => { e.preventDefault(); send($('#chatI').value); $('#chatI').value = ''; };
  $$('[data-q]', s.el).forEach(b => b.onclick = () => send(b.dataset.q));
  draw(); const iv = setInterval(draw, 1500);
}
function callInfo(u) { sheet(`<div class="center"><div class="av xl">${esc((u?.name || '?')[0])}</div><h3>${esc(u?.name || '')}</h3><p class="num big">${esc(u?.phone || '')}</p><a class="btn lime" href="tel:${esc(u?.phone || '')}">${ic('phone', 18)} اتصال</a></div>`, { title: 'اتصال' }); }
function readImage(file, max = 360) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .7)); }; img.onerror = rej; img.src = r.result; }; r.onerror = rej; r.readAsDataURL(file); });
}



/* ---------- البيانات التجريبية ---------- */
function seed() {
  const t = now();
  const settings = { includedKm: 3, includedFare: 1, extraPerKm: 1 / 3, walletPerTrip: 0.25, signupWallet: 10, perMin: 0, minFare: 1.0, commission: 0.07, radiusKm: 4, captainCancelFee: 0.5, riderCancelFee: 0, welcomeDiscount: 0, topupLimit: 5, maxWallet: 200, minCaptainBalance: -3, demoCaptains: false, autoN: { capRemind: true, capEvery: 15, riderMkt: true, mktTitle: 'Q CAR 🚕', mktBody: 'كيو كار أوفر لجيبتك! اطلب مشوارك ووفر مع كل رحلة.', mktTimes: '18:00', mktTarget: 'all' }, routeUrl: 'https://router.project-osrm.org', pointsPerJod: 10, pointValue: 0.01, minRedeem: 100, otpBalance: null, mapsKey: '', serviceName: 'ستاندرد' };
  const users = [
    { id: 'adm1', role: 'admin', name: 'المدير العام', phone: '0790000000', pass: '123456', status: 'active', perms: 'all', createdAt: t - 40 * DAY },
    { id: 'r1', role: 'rider', name: 'عبدالله', phone: '0791111111', pass: '123456', status: 'active', wallet: 10, walletOn: true, points: 2400, rating: 4.9, createdAt: t - 20 * DAY },
    { id: 'c1', role: 'captain', name: 'طارق', phone: '0792222222', pass: '123456', status: 'active', wallet: 5, rating: 4.8, online: false, loc: jitter(C0, 1.2), car: { model: 'هيونداي إلنترا 2019', color: 'أبيض', plate: '17-30214' }, sessions: [], createdAt: t - 18 * DAY },
  ];
  const cn = ['أحمد خليل', 'محمد عودة', 'سامر ناصر', 'يوسف حمدان', 'ليث بني هاني', 'عمر الزعبي', 'باسل القطامي', 'حمزة العمري'];
  const cars = [['تويوتا كورولا', 'أبيض'], ['كيا سيراتو', 'فضي'], ['هيونداي أفانتي', 'أسود'], ['سكودا أوكتافيا', 'رمادي'], ['كيا K5', 'أبيض'], ['تويوتا بريوس', 'فضي'], ['هيونداي سوناتا', 'أزرق'], ['نيسان صني', 'أبيض']];
  cn.forEach((n, i) => users.push({ id: 'b' + i, role: 'captain', bot: true, name: n, phone: '07' + (9 - i % 3) + String(1000000 + i * 137531).slice(0, 7), pass: '123456', status: 'active', wallet: r3(2 + i * 1.3), rating: r3(4.6 + (i % 4) / 10), online: i < 6, loc: jitter(C0, 3), car: { model: cars[i][0], color: cars[i][1], plate: `${10 + i * 3}-${40000 + i * 2711}` }, sessions: [{ start: startOfDay() + (6 + i) * 36e5, end: i < 6 ? null : startOfDay() + (9 + i) * 36e5 }], createdAt: t - (30 - i) * DAY }));
  users.push({ id: 'p1', role: 'captain', name: 'زيد الشرع', phone: '0785551234', pass: '123456', status: 'pending', wallet: 0, rating: 5, car: { model: 'كيا ريو 2020', color: 'أحمر', plate: '22-81234' }, docs: {}, sessions: [], createdAt: t - 5 * 36e5 });
  users.push({ id: 'p2', role: 'captain', name: 'رامي حداد', phone: '0775559876', pass: '123456', status: 'pending', wallet: 0, rating: 5, car: { model: 'تويوتا كامري 2018', color: 'رمادي', plate: '31-55210' }, docs: {}, sessions: [], createdAt: t - 26 * 36e5 });
  const rn = ['نور', 'ليلى', 'خالد', 'رنا', 'زيد', 'هبة', 'مازن', 'دانة', 'سيف', 'لين'];
  rn.forEach((n, i) => users.push({ id: 'rr' + i, role: 'rider', name: n, phone: '07' + (9 - i % 2) + String(2000000 + i * 91357).slice(0, 7), pass: '123456', status: i === 9 ? 'banned' : 'active', wallet: r3(i * 0.75), points: i * 23, rating: 4.7, createdAt: t - (14 - i) * DAY }));
  const db = { users, settings, wheel: null, trips: [], tx: [], notifs: [], promos: [], zones: [], resets: [], inbox: [], topups: [], bans: [], rev: 0 };
  db.promos = [{ id: uid(), code: 'WELCOME', type: 'fixed', value: 0.5, maxUses: 500, used: 37, usedBy: [], active: true, createdAt: t - 9 * DAY }, { id: uid(), code: 'IRBID20', type: 'percent', value: 20, maxUses: 100, used: 12, usedBy: [], active: true, expires: t + 20 * DAY, createdAt: t - 3 * DAY }];
  db.zones = [{ id: uid(), name: 'وسط البلد', lat: 32.5560, lng: 35.8497, radius: 0.8, mult: 1.2, active: false }];
  // رحلات سابقة للرسوم البيانية
  DB.data = db;
  const riders = users.filter(u => u.role === 'rider' && u.status === 'active'), caps = users.filter(u => u.bot);
  for (let d = 7; d >= 0; d--) {
    const count = d === 0 ? 9 : 5 + ((d * 7) % 6);
    for (let k = 0; k < count; k++) {
      const at = startOfDay(t - d * DAY) + (8 + (k * 13) % 14) * 36e5 + k * 97000; if (at > t - 6e5) continue;
      const a = PLACES[(k + d) % PLACES.length], b = PLACES[(k * 3 + d + 2) % PLACES.length]; if (a === b) continue;
      const km = r3(roadKm(a, b)), mins = etaMin(km), cancelled = (k + d) % 7 === 3;
      const fare = calcFare({ km, from: a }); if (cancelled) { fare.total = 0; fare.cash = 0; }
      const r = riders[(k + d) % riders.length], c = caps[(k * 5 + d) % caps.length];
      db.trips.push({ id: uid(), riderId: r.id, captainId: c.id, from: { name: a.name, lat: a.lat, lng: a.lng }, to: { name: b.name, lat: b.lat, lng: b.lng }, status: cancelled ? 'cancelled' : 'completed', cancelledBy: cancelled ? 'rider' : null, pay: k % 4 === 0 ? 'wallet' : 'cash', km: cancelled ? 0 : km, est: { ...fare, km, mins }, fare, createdAt: at, startAt: at + 4 * 6e4, endAt: at + (4 + mins) * 6e4, riderRating: cancelled ? 0 : 4 + (k % 2), rated: true });
    }
  }
  db.trips.sort((a, b) => b.createdAt - a.createdAt);
  db.resets = [{ id: uid(), phone: '0786969543', role: 'captain', at: t - 3 * 36e5, status: 'pending' }, { id: uid(), phone: '0798554094', role: 'captain', at: t - 9 * 36e5, status: 'done', by: 'المدير العام', doneAt: t - 8 * 36e5 }, { id: uid(), phone: '0791111111', role: 'rider', at: t - 30 * 36e5, status: 'done', by: 'المدير العام', doneAt: t - 29 * 36e5 }];
  db.inbox = [{ id: uid(), userId: 'rr1', text: 'نسيت شنطة بالسيارة برحلة أمس، كيف بقدر أتواصل مع الكابتن؟', at: t - 2 * 36e5, read: false }, { id: uid(), userId: 'b2', text: 'بدي أعدل رقم لوحة السيارة لو سمحت', at: t - 7 * 36e5, read: true, reply: 'أهلاً، تم تعديل الرقم.' }];
  db.topups = [{ id: uid(), userId: 'b3', amount: 5, method: 'كليك CliQ', ref: 'CLQ-88213', at: t - 36e5, status: 'pending' }];
  db.notifs = [{ id: uid(), target: 'all', title: 'أهلاً بكم في Q CAR', body: 'استخدم الكود WELCOME لخصم نصف دينار على رحلتك.', at: t - 2 * DAY }];
  db.tx = [{ id: uid(), userId: 'r1', amount: 5, note: 'شحن رصيد', by: 'المدير العام', at: t - 3 * DAY }];
  DB.data = null;
  return db;
}
