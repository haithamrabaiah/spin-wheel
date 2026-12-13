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
  window.addEventListener('storage', e => { if (e.key !== DB.key) return; DB.reload(); const u = App.me(); if (App.uid && (!u || u.status !== 'active')) { toast('تم تسجيل خروجك', 'bad'); return App.logout(); } App.mod && App.mod.refresh && App.mod.refresh(); Notify.check(); });
  // انقطاع الإنترنت
  const net = () => { let b = document.getElementById('netbar'); if (navigator.onLine) { if (b) b.remove(); return; } if (!b) { b = document.createElement('div'); b.id = 'netbar'; b.setAttribute('role', 'alert'); b.textContent = 'لا يوجد اتصال بالإنترنت. الخريطة والمسارات والبحث رح ترجع لما يرجع الاتصال.'; document.body.appendChild(b); } };
  window.addEventListener('online', () => { net(); toast('رجع الاتصال بالإنترنت', 'ok'); }); window.addEventListener('offline', net); net();
  setInterval(() => { try { Engine.tick(); App.mod && App.mod.tick && App.mod.tick(); Notify.check(); } catch (err) { console.error(err); } }, 500);
})();
