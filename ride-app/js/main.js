/* ===== التشغيل والتوجيه ===== */
const App = {
  uid: null, tab: null, mod: null,
  me() { return this.uid ? U(this.uid) : null; },
  skey: 'qcar.session.' + APP,
  login(id) { this.uid = id; LS.set(this.skey, id); this.route(); },
  logout() { this.uid = null; LS.del(this.skey); if (Cloud.on) Cloud.signOut(); closeSheet(); Auth.st.screen = 'login'; Auth.st.err = ''; this.route(); },
  mount(mod) { if (this.mod && this.mod.unmount) this.mod.unmount(); this.mod = mod; document.body.dataset.mode = mod === Admin ? 'admin' : mod === Auth ? 'auth' : 'app'; mod.mount($('#root')); },
  route() {
    const u = this.me();
    if (!u || u.status !== 'active' || (APP !== 'all' && u.role !== APP)) { if (u) { this.uid = null; LS.del(this.skey); } return this.mount(Auth); }
    this.mount(u.role === 'admin' ? Admin : u.role === 'captain' ? Captain : Rider);
  },
};
/* ===== انقطاع الإنترنت: فحص حقيقي كل شوي (أحياناً الجوال على واي فاي بس بدون نت) ===== */
const Net = {
  ok: navigator.onLine, fails: 0, busy: false,
  WIFI: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 2l20 20"/><path d="M8.5 16.4a5 5 0 0 1 7 0"/><path d="M5 12.9a10 10 0 0 1 5.2-2.8"/><path d="M19 12.9a10 10 0 0 0-2.3-1.6"/><path d="M2 8.8a15 15 0 0 1 4.2-2.7"/><path d="M22 8.8A15 15 0 0 0 11 5"/><circle cx="12" cy="20" r="1"/></svg>',
  card() { return document.body.dataset.app === 'captain' && document.body.dataset.mode === 'app'; },
  async probe() {
    if (this.busy) return; if (!navigator.onLine) return this.set(false);
    this.busy = true; const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 7000);
    try {
      // بالسحابة بنفحص سيرفر جوجل نفسه، وبدونها بنفحص موقع التطبيق (طلب HEAD ما بيمر على النسخة المحفوظة)
      if (window.Cloud && Cloud.on) await fetch('https://firestore.googleapis.com/?ping=' + Date.now(), { mode: 'no-cors', cache: 'no-store', signal: ac.signal });
      else await fetch(location.href.split('#')[0].split('?')[0] + '?ping=' + Date.now(), { method: 'HEAD', cache: 'no-store', signal: ac.signal });
      this.fails = 0; this.set(true);
    } catch (e) { if (++this.fails >= 2 || !navigator.onLine) this.set(false); }
    finally { clearTimeout(tm); this.busy = false; }
  },
  set(ok) {
    if (ok === this.ok) return this.ui(); this.ok = ok; this.ui(!ok ? null : 'back');
    try { App.mod && App.mod.render && App.mod.render(true); } catch (e) { }
  },
  ui(ev) {
    const card = this.card(); let b = $('#netbar'), c = $('#netcard');
    if (this.ok || card) { if (b) b.remove(); }
    if (this.ok || !card) { if (c) c.remove(); }
    if (!this.ok && !card && !b) { b = document.createElement('div'); b.id = 'netbar'; b.setAttribute('role', 'alert'); b.textContent = 'لا يوجد اتصال بالإنترنت. الخريطة والمسارات والبحث رح ترجع لما يرجع الاتصال.'; document.body.appendChild(b); }
    if (!this.ok && card && !c) { c = document.createElement('div'); c.id = 'netcard'; c.setAttribute('role', 'alert'); c.innerHTML = `<span class="ic">${this.WIFI}</span><span><b>لا يوجد اتصال بالإنترنت</b><small>ما رح توصلك طلبات لحد ما يرجع النت. تأكد من البيانات أو الواي فاي.</small></span>`; document.body.appendChild(c); $('#netok')?.remove(); }
    if (ev === 'back') {
      if (card) { $('#netok')?.remove(); const o = document.createElement('div'); o.id = 'netok'; o.setAttribute('role', 'status'); o.textContent = '✓ رجع الاتصال بالإنترنت'; document.body.appendChild(o); setTimeout(() => o.remove(), 3500); }
      else toast('رجع الاتصال بالإنترنت', 'ok');
    }
  },
  start() {
    window.addEventListener('offline', () => { this.fails = 2; this.set(false); });
    window.addEventListener('online', () => this.probe());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.probe(); });
    const loop = () => { if (!document.hidden) this.probe(); setTimeout(loop, this.ok ? 15000 : 5000); }; loop();
    this.ui();
  },
};
window.Net = Net;
(async function boot() {
  if (typeof Intro !== 'undefined') Intro.show();
  DB.load();
  App.tab = LS.get('qcar.tab.' + APP) || uid(); LS.set('qcar.tab.' + APP, App.tab);
  App.uid = LS.get(App.skey);
  if (Cloud.on) { $('#root').innerHTML = '<div class="boot"><div class="spin"></div></div>'; await Cloud.boot(); }
  document.title = APP_NAME; document.body.dataset.app = APP;
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform())) navigator.serviceWorker.register('sw.js').catch(() => { });
  const key = DB.data.settings.mapsKey || (window.QCAR_CONFIG && window.QCAR_CONFIG.googleMapsKey) || '';
  if (key) { $('#root').innerHTML = '<div class="boot"><div class="spin"></div></div>'; await Maps.load(key); }
  if (!Maps.google) Maps.osm = !!window.L && (DB.data.settings.mapProvider || 'auto') !== 'draw';
  if (Maps.mode === 'osm') await GStyle.load();
  App.route();
  window.addEventListener('storage', e => { if (e.key !== DB.key) return; DB._rv = null; DB.reload(); const u = App.me(); if (App.uid && (!u || u.status !== 'active')) { toast('تم تسجيل خروجك', 'bad'); return App.logout(); } App.mod && App.mod.refresh && App.mod.refresh(); Notify.check(); });
  Net.start();
  setInterval(() => { try { Engine.tick(); App.mod && App.mod.tick && App.mod.tick(); Notify.check(); } catch (err) { console.error(err); } }, 500);
})();
