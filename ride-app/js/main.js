/* ===== التشغيل والتوجيه ===== */
const App = {
  uid: null, tab: null, mod: null,
  me() { return this.uid ? U(this.uid) : null; },
  login(id) { this.uid = id; SS.set('mishwar.uid', id); this.route(); },
  logout() { this.uid = null; SS.del('mishwar.uid'); closeSheet(); Auth.st.screen = 'login'; Auth.st.err = ''; this.route(); },
  mount(mod) { if (this.mod && this.mod.unmount) this.mod.unmount(); this.mod = mod; document.body.dataset.mode = mod === Admin ? 'admin' : mod === Auth ? 'auth' : 'app'; mod.mount($('#root')); },
  route() {
    const u = this.me();
    if (!u || u.status !== 'active') { if (u) { this.uid = null; SS.del('mishwar.uid'); } return this.mount(Auth); }
    this.mount(u.role === 'admin' ? Admin : u.role === 'captain' ? Captain : Rider);
  },
};
(async function boot() {
  DB.load();
  App.tab = SS.get('mishwar.tab') || uid(); SS.set('mishwar.tab', App.tab);
  App.uid = SS.get('mishwar.uid');
  const key = DB.data.settings.mapsKey || (window.MISHWAR_CONFIG && window.MISHWAR_CONFIG.googleMapsKey) || '';
  if (key) { $('#root').innerHTML = '<div class="boot"><div class="spin"></div></div>'; await Maps.load(key); }
  if (!Maps.google) Maps.osm = !!window.L && (DB.data.settings.mapProvider || 'auto') !== 'draw';
  App.route();
  window.addEventListener('storage', e => { if (e.key !== DB.key) return; DB.reload(); const u = App.me(); if (App.uid && (!u || u.status !== 'active')) { toast('تم تسجيل خروجك', 'bad'); return App.logout(); } App.mod && App.mod.refresh && App.mod.refresh(); });
  setInterval(() => { try { Engine.tick(); App.mod && App.mod.tick && App.mod.tick(); } catch (err) { console.error(err); } }, 500);
})();
