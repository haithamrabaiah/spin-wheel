/* ===== الخرائط: Google Maps بمفتاح، أو خريطة بستايل Google مجانية (OpenFreeMap)، ثم OpenStreetMap، ثم خريطة مرسومة ===== */
const Maps = {
  google: false, osm: false, osmFailed: false,
  get mode() { return this.google ? 'google' : this.osm && !this.osmFailed ? 'osm' : 'draw'; },
  load(key) {
    if (!key) return Promise.resolve(false);
    if (window.google && window.google.maps) { this.google = true; return Promise.resolve(true); }
    return new Promise(res => {
      let done = false; const fin = v => { if (!done) { done = true; Maps.google = v; res(v); } };
      window.__gmReady = () => fin(true);
      window.gm_authFailure = () => { Maps.google = false; toast('مفتاح خرائط Google غير صالح، راجع إعدادات الإدارة', 'bad'); };
      const s = document.createElement('script');
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&libraries=places,geometry,routes&language=ar&region=JO&callback=__gmReady`;
      s.async = true; s.onerror = () => fin(false); document.head.appendChild(s);
      setTimeout(() => fin(!!(window.google && window.google.maps)), 9000);
    });
  },
};

/* ستايل شبيه بخرائط Google فوق بيانات OpenStreetMap المجانية (OpenFreeMap + MapLibre) */
const GStyle = {
  raw: null, failed: false,
  async load() {
    if (this.raw || this.failed || !window.maplibregl) return !!this.raw;
    try {
      this.raw = await Geo.get('https://tiles.openfreemap.org/styles/liberty');
      try { maplibregl.setRTLTextPlugin('vendor/maplibre/mapbox-gl-rtl-text.js', true); } catch (e) { }
      return true;
    } catch (e) { this.failed = true; console.warn('OpenFreeMap style:', e.message); return false; }
  },
  build(dark, sat) {
    const s = JSON.parse(JSON.stringify(this.raw));
    const C = dark
      ? { land: '#1f2124', water: '#17263c', park: '#1f3326', resid: '#232528', special: '#26282c', building: '#2a2d31', bline: '#33363b', road: '#3a3d42', casing: '#2b2e33', major: '#484c52', majorCase: '#33363b', motor: '#5b5f66', motorCase: '#41454b', text: '#9aa0a6', strong: '#c4c7cb', halo: '#1f2124' }
      : { land: '#ecebe7', water: '#9fd1f7', park: '#bfe3ae', resid: '#e8e6e1', special: '#e2dfd8', building: '#d9d6cf', bline: '#c9c5bd', road: '#ffffff', casing: '#cdc9c2', major: '#fff3c4', majorCase: '#e3c46a', motor: '#fbcf5c', motorCase: '#d9a632', text: '#4a4f55', strong: '#1b1d21', halo: '#ffffff' };
    s.layers = s.layers.filter(l => !['natural_earth', 'building-3d', 'road_area_pattern', 'park_outline'].includes(l.id) && !/hatching|shield-us|road_shield_us/.test(l.id));
    const nameField = ['coalesce', ['get', 'name:ar'], ['get', 'name'], ['get', 'name:latin']];
    for (const l of s.layers) {
      const p = l.paint = l.paint || {}, y = l.layout = l.layout || {}, id = l.id, sl = l['source-layer'];
      if (l.type === 'background') p['background-color'] = C.land;
      else if (sl === 'water' && l.type === 'fill') p['fill-color'] = C.water;
      else if (sl === 'waterway' && l.type === 'line') p['line-color'] = C.water;
      else if (sl === 'park' || /landcover_(wood|grass|wetland)/.test(id)) { p['fill-color'] = C.park; p['fill-opacity'] = 1; }
      else if (id === 'landuse_residential') { p['fill-color'] = C.resid; p['fill-opacity'] = 1; }
      else if (sl === 'landuse' || id === 'landcover_sand' || id === 'aeroway_fill') p['fill-color'] = C.special;
      else if (id === 'building') { p['fill-color'] = C.building; p['fill-outline-color'] = C.bline; }
      else if (sl === 'transportation' && l.type === 'line' && !/rail|path|pedestrian|aeroway/.test(id)) {
        const cas = /casing/.test(id), mot = /motorway/.test(id), maj = /trunk_primary/.test(id);
        p['line-color'] = cas ? (mot ? C.motorCase : maj ? C.majorCase : C.casing) : (mot ? C.motor : maj ? C.major : C.road);
      }
      if (l.type === 'symbol' && y['text-field'] && JSON.stringify(y['text-field']).includes('name')) {
        y['text-field'] = nameField;
        p['text-color'] = /label_(city|town|state|country)|airport/.test(id) ? C.strong : C.text;
        p['text-halo-color'] = C.halo; p['text-halo-width'] = 1.6;
      }
    }
    // نقاط الاهتمام (محلات، مساجد، مدارس) تظهر أبكر
    for (const l of s.layers) { if (l.id === 'poi_r1') l.minzoom = 13.5; if (l.id === 'poi_r7') l.minzoom = 14.5; if (l.id === 'poi_r20') l.minzoom = 15.5; }
    if (sat) {
      // صور قمر صناعي حقيقية تحت الشوارع والأسماء
      s.sources.sat = { type: 'raster', tiles: [SAT_URL], tileSize: 256, maxzoom: 19, attribution: 'صور القمر الصناعي © Esri, Maxar, Earthstar Geographics' };
      const at = s.layers.findIndex(l => l['source-layer'] === 'transportation' && l.type === 'line');
      s.layers.splice(at < 0 ? 1 : at, 0, { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-fade-duration': 150 } });
      for (const l of s.layers) {
        const p = l.paint;
        if (l['source-layer'] === 'transportation' && l.type === 'line') { p['line-opacity'] = /casing/.test(l.id) ? 0 : 0.55; }
        if (l.type === 'symbol' && p && p['text-color']) { p['text-color'] = '#ffffff'; p['text-halo-color'] = 'rgba(0,0,0,.85)'; p['text-halo-width'] = 1.6; }
        if (l.id === 'building' || l.id === 'building-3d') l.layout = { ...(l.layout || {}), visibility: 'none' };
      }
    }
    return s;
  },
};
const SAT_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const MapPref = { get sat() { try { return localStorage.getItem('qcar.mapSat') === '1'; } catch (e) { return false; } }, set sat(v) { try { localStorage.setItem('qcar.mapSat', v ? '1' : '0'); } catch (e) { } } };

const ll = p => ({ lat: typeof p.lat === 'function' ? p.lat() : p.lat, lng: typeof p.lng === 'function' ? p.lng() : p.lng });
const Geo = {
  cache: {}, lib: {},
  // طابور بسيط: طلب واحد بالثانية لكل خادم مجاني (سياسة Nominatim و OSRM العام)
  q: {}, async polite(host, fn) { const last = this.q[host] || 0, wait = Math.max(0, last + 1100 - Date.now()); this.q[host] = Date.now() + wait; if (wait) await new Promise(r => setTimeout(r, wait)); return fn(); },
  async get(url) { const c = new AbortController(); const t = setTimeout(() => c.abort(), 7000); try { const r = await fetch(url, { signal: c.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(t); } },
  async imp(n) { if (!(n in this.lib)) { try { this.lib[n] = await google.maps.importLibrary(n); } catch (e) { this.lib[n] = null; } } return this.lib[n]; },
  async route(a, b) {
    const k = [a.lat, a.lng, b.lat, b.lng].map(v => v.toFixed(5)).join(',');
    if (this.cache[k]) return this.cache[k];
    let r = null;
    if (Maps.google) {
      // Routes API (الجديدة) أولاً، ثم Directions (القديمة)
      try {
        const R = await this.imp('routes');
        if (R && R.Route && R.Route.computeRoutes) {
          const { routes } = await R.Route.computeRoutes({ origin: { lat: a.lat, lng: a.lng }, destination: { lat: b.lat, lng: b.lng }, travelMode: 'DRIVING', fields: ['path', 'distanceMeters', 'durationMillis'] });
          const rt = routes && routes[0];
          if (rt && rt.path && rt.path.length) r = { path: rt.path.map(ll), km: rt.distanceMeters / 1000, mins: Math.max(1, Math.round((rt.durationMillis || 0) / 60000)) };
        }
      } catch (e) { console.warn('Routes API:', e.message); }
      if (!r) try {
        const res = await new google.maps.DirectionsService().route({ origin: a, destination: b, travelMode: 'DRIVING' });
        const leg = res.routes[0].legs[0];
        r = { path: res.routes[0].overview_path.map(ll), km: leg.distance.value / 1000, mins: Math.max(1, Math.round(leg.duration.value / 60)) };
      } catch (e) { console.warn('Directions API:', e.message); }
    }
    if (!r && Maps.mode === 'osm') {
      try {
        const base = (S().routeUrl || 'https://router.project-osrm.org').replace(/\/$/, '');
        const j = await Geo.polite('route', () => Geo.get(`${base}/route/v1/driving/${a.lng.toFixed(6)},${a.lat.toFixed(6)};${b.lng.toFixed(6)},${b.lat.toFixed(6)}?overview=full&geometries=geojson`));
        const rt = j.routes && j.routes[0];
        if (rt) r = { path: rt.geometry.coordinates.map(c => ({ lat: c[1], lng: c[0] })), km: rt.distance / 1000, mins: Math.max(etaMin(rt.distance / 1000), Math.round(rt.duration / 60)) /* وقت المدينة الحقيقي أبطأ من تقدير الخادم */ };
      } catch (e) { console.warn('OSRM:', e.message); }
    }
    if (!r) { const path = [a, { lat: a.lat, lng: b.lng }, b]; const km = pathKm(path); r = { path, km, mins: etaMin(km) }; }
    r.km = r3(r.km); this.cache[k] = r; return r;
  },
  /* مسار السيارة على الشارع بين نقطتين (لتحريك السيارة على الطريق بالضبط). يرجّع null إذا ما في خدمة طرق */
  async snap(a, b) {
    if (Maps.mode !== 'osm') return null;
    try {
      const base = (S().routeUrl || 'https://router.project-osrm.org').replace(/\/$/, '');
      const j = await Geo.polite('route', () => Geo.get(`${base}/route/v1/driving/${a.lng.toFixed(6)},${a.lat.toFixed(6)};${b.lng.toFixed(6)},${b.lat.toFixed(6)}?overview=full&geometries=geojson&steps=false`));
      const rt = j && j.routes && j.routes[0]; if (!rt || !rt.geometry) return null;
      const path = rt.geometry.coordinates.map(c => ({ lat: c[1], lng: c[0] }));
      return path.length ? path : null;
    } catch (e) { return null; }
  },
  /* مطابقة آخر نقاط GPS مع الشوارع (بيعرف الشارع الصح حتى لو GPS مش دقيق) */
  async match(pts) {
    if (Maps.mode !== 'osm' || pts.length < 2) return null;
    try {
      const base = (S().routeUrl || 'https://router.project-osrm.org').replace(/\/$/, '');
      const c = pts.map(p => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(';'), rad = pts.map(() => 30).join(';');
      const j = await Geo.polite('route', () => Geo.get(`${base}/match/v1/driving/${c}?overview=full&geometries=geojson&radiuses=${rad}&gaps=ignore&tidy=true`));
      const mt = j && j.matchings && j.matchings[j.matchings.length - 1];
      return mt && mt.geometry ? mt.geometry.coordinates.map(q => ({ lat: q[1], lng: q[0] })) : null;
    } catch (e) { return null; }
  },
  async search(q) {
    q = q.trim(); if (!q) return []; // بدون قائمة أماكن جاهزة: النتائج بتطلع بس بعد الكتابة
    const local = PLACES.filter(p => p.name.includes(q)).map(p => ({ ...p }));
    if (q.length < 2) return local;
    if (!Maps.google) {
      if (Maps.mode !== 'osm') return local;
      try {
        const j = await Geo.get(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${C0.lat}&lon=${C0.lng}&limit=10&bbox=34.9,29.1,39.4,33.4`);
        const seen = new Set(), out = [];
        for (const f of j.features || []) { const p = f.properties || {}; const name = [p.name || p.street, p.district || p.locality || (p.city !== p.name ? p.city : '')].filter(Boolean).join('، '); if (!name || seen.has(name)) continue; seen.add(name); out.push({ name, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }); }
        return [...out, ...local].slice(0, 12);
      } catch (e) { console.warn('Photon:', e.message); return local; }
    }
    const clean = t => String(t).replace(/[،,]\s*(الأردن|Jordan)$/, '');
    // Places API (الجديدة) أولاً
    try {
      const P = await this.imp('places');
      if (P && P.AutocompleteSuggestion) {
        this.tok = this.tok || new P.AutocompleteSessionToken();
        const { suggestions } = await P.AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: q, sessionToken: this.tok, language: 'ar', region: 'jo', includedRegionCodes: ['jo'], locationBias: { center: C0, radius: 30000 } });
        const out = suggestions.filter(x => x.placePrediction).map(x => ({ name: clean(x.placePrediction.text.toString()), pred: x.placePrediction }));
        return [...out, ...local].slice(0, 12);
      }
    } catch (e) { console.warn('Places (New):', e.message); }
    try {
      const preds = await new Promise(res => new google.maps.places.AutocompleteService().getPlacePredictions({ input: q, componentRestrictions: { country: 'jo' }, location: new google.maps.LatLng(C0), radius: 30000 }, p => res(p || [])));
      return [...preds.map(p => ({ name: clean(p.description), placeId: p.place_id })), ...local].slice(0, 12);
    } catch (e) { return local; }
  },
  async resolve(item) {
    if (item.lat != null) return item;
    if (item.pred) { const pl = item.pred.toPlace(); await pl.fetchFields({ fields: ['location'] }); this.tok = null; return { name: item.name, ...ll(pl.location) }; }
    const r = await new google.maps.Geocoder().geocode({ placeId: item.placeId });
    return { name: item.name, ...ll(r.results[0].geometry.location) };
  },
  async reverse(p) {
    if (Maps.google) {
      try { const r = await new google.maps.Geocoder().geocode({ location: p, language: 'ar' }); const best = r.results.find(x => !x.types.includes('plus_code')) || r.results[0]; if (best) return best.formatted_address.split(/[،,]/).slice(0, 2).join('،').trim(); } catch (e) { }
    }
    else if (Maps.mode === 'osm') {
      try {
        const rk = p.lat.toFixed(4) + ',' + p.lng.toFixed(4); if (this.cache['rv' + rk]) return this.cache['rv' + rk];
        const j = await Geo.polite('nominatim', () => Geo.get(`https://nominatim.openstreetmap.org/reverse?lat=${p.lat.toFixed(6)}&lon=${p.lng.toFixed(6)}&format=jsonv2&zoom=17&accept-language=ar`));
        const a = j.address || {}; const n = [j.name || a.road || a.pedestrian, a.neighbourhood || a.suburb || a.quarter || a.city || a.town || a.village].filter(Boolean);
        if (n.length) return this.cache['rv' + rk] = [...new Set(n)].join('، ');
      } catch (e) { console.warn('Nominatim:', e.message); }
    }
    let best = null, bd = 1e9; for (const q of PLACES) { const d = hav(p, q); if (d < bd) { bd = d; best = q; } }
    return bd < 0.25 ? best.name : `قرب ${best.name}`;
  },
};

/* شكل السيارة من الأعلى (يتجه للشمال) */
const CAR_PATH = 'M-5,-10 L5,-10 Q8,-10 8,-6 L8,7 Q8,11 4,11 L-4,11 Q-8,11 -8,7 L-8,-6 Q-8,-10 -5,-10 Z';
const PIN_PATH = 'M0,0 C-2,-6 -9,-10 -9,-17 A9,9 0 1 1 9,-17 C9,-10 2,-6 0,0 Z';
const G_LIGHT = [{ featureType: 'poi.business', stylers: [{ visibility: 'off' }] }, { featureType: 'transit', stylers: [{ visibility: 'off' }] }];
const G_DARK = [{ elementType: 'geometry', stylers: [{ color: '#1d1f22' }] }, { elementType: 'labels.text.fill', stylers: [{ color: '#8a8f98' }] }, { elementType: 'labels.text.stroke', stylers: [{ color: '#111214' }] }, { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2e3136' }] }, { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: '#3a3e44' }] }, { featureType: 'water', stylers: [{ color: '#0d1b26' }] }, { featureType: 'poi', stylers: [{ visibility: 'off' }] }, { featureType: 'transit', stylers: [{ visibility: 'off' }] }];

/* ----- الخريطة الحرارية: أماكن طلبات اليوم الحقيقية (للكابتن والإدارة بس) ----- */
const Heat = {
  ext: null, // عند الكابتن بالسحابة: طلبات اليوم من كل الركاب (الموقع والوقت بس)
  today() { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); },
  points() {
    const t0 = this.today(), src = this.ext || DB.data.trips;
    return src.filter(t => t && t.from && isFinite(t.from.lat) && isFinite(t.from.lng) && t.createdAt >= t0).map(t => ({ lat: +t.from.lat, lng: +t.from.lng }));
  },
};
window.Heat = Heat;
class MapView {
  constructor(el, { dark = false } = {}) {
    this.el = el; this.dark = dark; this.mk = {}; this.ln = {}; this.cc = {}; this.click = null; this.alive = true;
    this.data = { ln: {}, cc: {} };
    if (Maps.google) this.initG(); else if (Maps.mode === 'osm' && GStyle.raw) this.initM(); else if (Maps.mode === 'osm') this.initO(); else this.initS();
    let last = performance.now();
    const loop = t => { if (!this.alive) return; const dt = Math.min(.1, (t - last) / 1000); last = t; this.frame(dt); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  destroy() { this.alive = false; this.ro && this.ro.disconnect(); if (this.mm) { try { this.mm.remove(); } catch (e) { } this.mm = null; } if (this.lm) { const old = this.lm; this.lm = null; try { old.stop(); old.off(); } catch (e) { } this.lw && this.lw.remove(); } }
  onClick(cb) { this.click = cb; }
  zoomBy(d) {
    this.hold = now() + 10000;
    if (this.mm) this.mm.easeTo({ zoom: this.mm.getZoom() + d, duration: 250 });
    else if (this.lm) this.lm.setZoom(this.lm.getZoom() + d);
    else if (this.gm) this.gm.setZoom(this.gm.getZoom() + d);
    else if (this.vb) { const f = d > 0 ? .6 : 1.66, cx = this.vb.x + this.vb.w / 2, cy = this.vb.y + this.vb.h / 2; this.tv = { w: this.vb.w * f, h: this.vb.h * f, x: cx - this.vb.w * f / 2, y: cy - this.vb.h * f / 2 }; }
  }
  setSat(on) {
    MapPref.sat = on; if (this.satBtn) { this.satBtn.classList.toggle('on', on); }
    if (!this.mm) return;
    const mm = this.mm; this.mmReady = false;
    mm.setStyle(GStyle.build(this.dark, on), { diff: false });
    mm.once('style.load', () => { this.mmReady = true; for (const [id, d] of Object.entries(this.data.ln)) this.line(id, d.path, d.style); for (const [id, d] of Object.entries(this.data.cc)) this.circle(id, d.p, d.r, d.color); this.heatDraw(); });
  }
  addZoom() {
    if (this.mm) { const t = document.createElement('button'); t.className = 'satbtn' + (MapPref.sat ? ' on' : ''); t.setAttribute('aria-label', 'تبديل عرض الخريطة'); t.innerHTML = '<i></i>'; t.onclick = e => { e.stopPropagation(); this.setSat(!MapPref.sat); }; this.el.appendChild(t); this.satBtn = t; }
    const z = document.createElement('div'); z.className = 'zoombox'; z.innerHTML = '<button aria-label="تكبير">+</button><button aria-label="تصغير">−</button>'; const [a, b] = z.children; a.onclick = e => { e.stopPropagation(); this.zoomBy(1); }; b.onclick = e => { e.stopPropagation(); this.zoomBy(-1); }; this.el.appendChild(z); this.zb = z; }

  /* ----- Google ----- */
  initG() {
    this.gm = new google.maps.Map(this.el, { center: C0, zoom: 14, disableDefaultUI: true, clickableIcons: false, gestureHandling: 'greedy', styles: this.dark ? G_DARK : G_LIGHT, backgroundColor: this.dark ? '#1d1f22' : '#f2f2ef' });
    this.gm.addListener('click', e => this.click && this.click({ lat: e.latLng.lat(), lng: e.latLng.lng() }));
    this.gm.addListener('dragstart', () => { this.hold = now() + 8000; });
  }
  gIcon(m) {
    const k = m.kind;
    if (k === 'car' || k === 'carIdle') return { path: CAR_PATH, fillColor: k === 'car' ? '#222022' : '#f4f4f4', fillOpacity: 1, strokeColor: '#0b0b0b', strokeWeight: 1.6, scale: 1.25, rotation: m.cur.h || 0, anchor: new google.maps.Point(0, 0) };
    if (k === 'drop') return { path: PIN_PATH, fillColor: '#ff5a5a', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2, scale: 1.2, anchor: new google.maps.Point(0, 0) };
    if (k === 'pickup') return { path: PIN_PATH, fillColor: '#2ecc8f', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2, scale: 1.2, anchor: new google.maps.Point(0, 0) };
    return { path: google.maps.SymbolPath.CIRCLE, fillColor: k === 'me' ? '#111' : '#5b9dff', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 3, scale: 8 };
  }

  /* ----- خريطة بستايل Google (MapLibre + OpenFreeMap) ----- */
  initM() {
    this.el.classList.add('osm', 'gl', this.dark ? 'dark' : 'light');
    this.lw = document.createElement('div'); this.lw.style.cssText = 'position:absolute;inset:0'; this.el.appendChild(this.lw);
    const mm = this.mm = new maplibregl.Map({ container: this.lw, style: GStyle.build(this.dark, MapPref.sat), center: [C0.lng, C0.lat], zoom: 13.5, dragRotate: false, pitchWithRotate: false, attributionControl: false, fadeDuration: 150 });
    mm.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-right');
    mm.once('load', () => { const c = this.lw.querySelector('.maplibregl-ctrl-attrib'); if (c) c.classList.remove('maplibregl-compact-show'); });
    mm.touchZoomRotate.disableRotation();
    this.mmReady = false;
    mm.on('load', () => { this.mmReady = true; this.mmLoaded = true; for (const [id, d] of Object.entries(this.data.ln)) this.line(id, d.path, d.style); for (const [id, d] of Object.entries(this.data.cc)) this.circle(id, d.p, d.r, d.color); this.heatDraw(); });
    mm.on('click', e => this.click && this.click({ lat: e.lngLat.lat, lng: e.lngLat.lng }));
    mm.on('dragstart', () => { this.hold = now() + 8000; });
    mm.on('wheel', () => { this.hold = now() + 8000; });
    mm.on('touchstart', e => { if (e.originalEvent && e.originalEvent.touches && e.originalEvent.touches.length > 1) this.hold = now() + 8000; });
    // إذا ما حمّلت الخريطة خلال 12 ثانية ننتقل لخرائط OpenStreetMap العادية
    setTimeout(() => { if (this.alive && this.mm && !this.mmLoaded) { console.warn('Vector map failed, switching to OSM raster'); GStyle.failed = true; this.reinit(() => this.initO()); } }, 12000);
  }
  reinit(fn) {
    for (const k of Object.keys(this.mk)) this.del(k);
    try { this.mm && this.mm.remove(); } catch (e) { } this.mm = null; this.lw && this.lw.remove(); this.lw = null;
    this.el.className = this.el.className.replace(/\bosm\b|\bgl\b|\blight\b|\bdark\b/g, '').trim(); this.el.innerHTML = '';
    this.ln = {}; this.cc = {}; this.fk = null; fn();
    for (const [id, d] of Object.entries(this.data.ln)) this.line(id, d.path, d.style);
    for (const [id, d] of Object.entries(this.data.cc)) this.circle(id, d.p, d.r, d.color);
    this.hl = null; this.heatDraw();
  }
  mEl(kind, label) { const d = document.createElement('div'); d.className = 'mlk'; d.innerHTML = `<svg width="80" height="80" viewBox="-40 -40 80 80">${MapView.mkSvg(kind, label)}</svg>`; return d; }
  mLine(id, path, style) {
    const mm = this.mm, src = 'ln-' + id, coords = path.map(p => [p.lng, p.lat]);
    mm.addSource(src, { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: coords } } });
    if (style === 'route') {
      mm.addLayer({ id: src + '-a', type: 'line', source: src, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#0b0b0b', 'line-width': 8, 'line-opacity': .92 } });
      mm.addLayer({ id: src + '-b', type: 'line', source: src, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': 3.5, 'line-dasharray': [1, 1.6] } });
      this.ln[id] = { ml: [src + '-a', src + '-b'], src };
    } else {
      mm.addLayer({ id: src + '-a', type: 'line', source: src, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#5b6470', 'line-width': 4, 'line-opacity': .8 } });
      this.ln[id] = { ml: [src + '-a'], src };
    }
  }
  mCircle(id, p, rKm, color = '#ff5fa2') {
    const mm = this.mm, src = 'cc-' + id, pts = [];
    for (let i = 0; i <= 64; i++) { const a = i / 64 * Math.PI * 2; pts.push([p.lng + Math.sin(a) * rKm / (111.3 * Math.cos(p.lat * Math.PI / 180)), p.lat + Math.cos(a) * rKm / 110.5]); }
    mm.addSource(src, { type: 'geojson', data: { type: 'Feature', geometry: { type: 'Polygon', coordinates: [pts] } } });
    mm.addLayer({ id: src + '-f', type: 'fill', source: src, paint: { 'fill-color': color, 'fill-opacity': .13 } });
    mm.addLayer({ id: src + '-l', type: 'line', source: src, paint: { 'line-color': color, 'line-width': 2 } });
    this.cc[id] = { ml: [src + '-f', src + '-l'], src };
  }
  mRemove(o) { if (!this.mm) return; for (const l of o.ml) if (this.mm.getLayer(l)) this.mm.removeLayer(l); if (this.mm.getSource(o.src)) this.mm.removeSource(o.src); }

  /* ----- OpenStreetMap (Leaflet) ----- */
  initO() {
    this.el.classList.add('osm', this.dark ? 'dark' : 'light');
    this.lw = document.createElement('div'); this.lw.style.cssText = 'position:absolute;inset:0'; this.el.appendChild(this.lw);
    const lm = this.lm = L.map(this.lw, { zoomControl: false, attributionControl: true, zoomSnap: .25 }).setView([C0.lat, C0.lng], 14);
    lm.attributionControl.setPrefix(false); lm.attributionControl.setPosition('topright');
    const raster = () => {
      const tl = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(lm);
      let ok = 0, bad = 0;
      tl.on('tileload', () => ok++); tl.on('tileerror', () => { bad++; if (!ok && bad >= 4) this.osmFail(); });
      setTimeout(() => { if (this.alive && this.lm && !ok) this.osmFail(); }, 8000);
    };
    raster();
    lm.on('click', e => this.click && this.click({ lat: e.latlng.lat, lng: e.latlng.lng }));
    lm.on('dragstart', () => { this.hold = now() + 8000; });
    this.lw.addEventListener('wheel', () => { this.hold = now() + 8000; }, { passive: true });
    this.lw.addEventListener('touchstart', e => { if (e.touches.length > 1) this.hold = now() + 8000; }, { passive: true });
    this.ro = new ResizeObserver(() => this.lm && this.lm.invalidateSize()); this.ro.observe(this.el);
  }
  osmFail() {
    if (!this.lm) return; Maps.osmFailed = true; console.warn('OSM tiles unavailable, using drawn map');
    this.ro && this.ro.disconnect(); const old = this.lm; this.lm = null; try { old.stop(); old.off(); } catch (e) { } this.lw.remove(); this.lw = null; this.el.className = this.el.className.replace(/\bosm\b|\blight\b|\bdark\b/g, '').trim(); this.el.innerHTML = '';
    this.mk = {}; this.ln = {}; this.cc = {}; this.fk = null; this.initS();
    for (const [id, d] of Object.entries(this.data.ln)) this.line(id, d.path, d.style);
    for (const [id, d] of Object.entries(this.data.cc)) this.circle(id, d.p, d.r, d.color);
  }
  oIcon(kind, label) { return L.divIcon({ className: 'lmk', iconSize: [0, 0], html: `<svg width="80" height="80" viewBox="-40 -40 80 80">${MapView.mkSvg(kind, label)}</svg>` }); }

  /* ----- البديلة (SVG) ----- */
  initS() {
    this.el.innerHTML = ''; this.el.classList.add('smap', this.dark ? 'dark' : 'light');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('preserveAspectRatio', 'xMidYMid slice'); this.el.appendChild(svg); this.svg = svg;
    this.vb = { x: -2000, y: -2000, w: 4000, h: 4000 }; this.tv = { ...this.vb };
    svg.innerHTML = `${MapView.base()}<g class="zones"></g><g class="lines"></g><g class="mks"></g>`;
    this.gZ = $('.zones', svg); this.gL = $('.lines', svg); this.gM = $('.mks', svg);
    let drag = null, moved = false;
    svg.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, vb: { ...this.vb } }; moved = false; });
    svg.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 6) moved = true; if (!moved) return; const s = this.vb.w / this.el.clientWidth; this.vb.x = drag.vb.x - dx * s; this.vb.y = drag.vb.y - dy * s; this.tv = { ...this.vb }; this.hold = now() + 6000; });
    svg.addEventListener('pointerup', e => { const was = moved; drag = null; if (was || !this.click) return; const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(svg.getScreenCTM().inverse()); this.click(this.unproj(q.x, q.y)); });
    svg.addEventListener('wheel', e => { e.preventDefault(); const f = e.deltaY > 0 ? 1.15 : 0.87; const cx = this.vb.x + this.vb.w / 2, cy = this.vb.y + this.vb.h / 2; this.vb.w *= f; this.vb.h *= f; this.vb.x = cx - this.vb.w / 2; this.vb.y = cy - this.vb.h / 2; this.tv = { ...this.vb }; this.hold = now() + 6000; }, { passive: false });
  }
  static base() {
    if (MapView._b) return MapView._b;
    let s = 11, rnd = () => (s = s * 16807 % 2147483647) / 2147483647, h = '';
    h += '<rect x="-20000" y="-20000" width="40000" height="40000" class="m-bg"/>';
    for (let i = 0; i < 26; i++) { const x = -9000 + rnd() * 18000, y = -9000 + rnd() * 18000, w = 300 + rnd() * 700; h += `<rect x="${x}" y="${y}" width="${w}" height="${w * (.6 + rnd() * .6)}" rx="60" class="m-park"/>`; }
    const minor = []; for (let a = -9000; a <= 9000; a += 230) { const j = () => (rnd() - .5) * 120; minor.push(`M${a + j()} -9000 L${a + j() + 300} 9000`, `M-9000 ${a + j()} L9000 ${a + j() - 260}`); }
    h += `<path d="${minor.join('')}" class="m-r1"/>`;
    const major = []; for (let k = 0; k < 9; k++) { const ang = k / 9 * Math.PI; major.push(`M${Math.cos(ang) * -9500} ${Math.sin(ang) * -9500} Q${(rnd() - .5) * 1500} ${(rnd() - .5) * 1500} ${Math.cos(ang) * 9500} ${Math.sin(ang) * 9500}`); }
    [1600, 3600, 6200].forEach(r => major.push(`M${r} 0 A${r} ${r * .85} 0 1 1 ${-r} 0 A${r} ${r * .85} 0 1 1 ${r} 0`));
    h += `<path d="${major.join('')}" class="m-r2b"/><path d="${major.join('')}" class="m-r2"/>`;
    h += PLACES.map(p => { const q = MapView.proj(p); return `<g transform="translate(${q.x} ${q.y})" class="m-lbl"><circle r="22" class="m-dot"/><text y="-36" text-anchor="middle">${p.name}</text></g>`; }).join('');
    return MapView._b = h;
  }
  static proj(p) { return { x: (p.lng - C0.lng) * 111320 * Math.cos(C0.lat * Math.PI / 180), y: -(p.lat - C0.lat) * 110540 }; }
  unproj(x, y) { return { lat: C0.lat - y / 110540, lng: C0.lng + x / (111320 * Math.cos(C0.lat * Math.PI / 180)) }; }

  /* ----- واجهة موحدة ----- */
  set(id, pos, kind = 'me', label = '') {
    if (!pos) return this.del(id);
    let m = this.mk[id];
    if (!m) {
      m = this.mk[id] = { kind, cur: { ...pos, h: pos.h || 0 }, tgt: { ...pos } };
      if (this.gm) m.g = new google.maps.Marker({ map: this.gm, position: pos, icon: this.gIcon(m), title: label, zIndex: kind.startsWith('car') ? 5 : 3 });
      else if (this.mm) { m.e = this.mEl(kind, label); m.ml = new maplibregl.Marker({ element: m.e, anchor: 'center' }).setLngLat([pos.lng, pos.lat]).addTo(this.mm); m.s = m.e; m.e.style.zIndex = kind.startsWith('car') ? 5 : 3; }
      else if (this.lm) { m.o = L.marker([pos.lat, pos.lng], { icon: this.oIcon(kind, label), interactive: false, zIndexOffset: kind.startsWith('car') ? 500 : 300 }).addTo(this.lm); m.s = m.o.getElement(); }
      else { m.s = document.createElementNS('http://www.w3.org/2000/svg', 'g'); m.s.innerHTML = MapView.mkSvg(kind, label); this.gM.appendChild(m.s); }
    }
    if (m.kind !== kind) { m.kind = kind; if (m.g) m.g.setIcon(this.gIcon(m)); else if (m.ml) { m.e.innerHTML = this.mEl(kind, label).innerHTML; } else if (m.o) { m.o.setIcon(this.oIcon(kind, label)); m.s = m.o.getElement(); } else m.s.innerHTML = MapView.mkSvg(kind, label); }
    if (kind.startsWith('car') && Maps.mode === 'osm') return this.roadTo(m, pos);
    if (pos.h != null) m.tgt.h = pos.h;
    else if (hav(m.tgt, pos) > 0.003) m.tgt.h = bearing(m.tgt, pos);
    m.tgt.lat = pos.lat; m.tgt.lng = pos.lng;
    if (!kind.startsWith('car')) { m.cur = { ...m.tgt }; }
  }
  /* ===== تحريك السيارة على الشارع =====
     - كل موقع جديد: بنجيب مسار الشارع من مكان السيارة الحالي للموقع الجديد، والسيارة بتمشي عليه نقطة نقطة.
     - الاتجاه من اتجاه الشارع نفسه، فما بتلف السيارة عشوائي.
     - تحركات GPS الصغيرة (أقل من 12 متر) بنتجاهلها عشان السيارة ما ترجف وهي واقفة. */
  roadTo(m, pos) {
    const p = { lat: pos.lat, lng: pos.lng }, t = performance.now();
    m.gap = m.lastAt ? Math.min(5000, Math.max(900, t - m.lastAt)) : 1500; m.lastAt = t;
    const ref = m.end || m.cur;
    if (m.end && hav(ref, p) < 0.012) return; // رجفة GPS
    m.want = p;
    if (!m.busy) this.followNext(m);
  }
  async followNext(m) {
    const to = m.want; if (!to) return; m.want = null; m.busy = true;
    const from = { lat: m.cur.lat, lng: m.cur.lng }, straight = hav(from, to);
    m.raw = [...(m.raw || []).filter(q => hav(q, to) < 1.5), to].slice(-5);
    let path = null;
    // 1) مطابقة آخر 5 نقاط مع الشوارع، وبناخد الجزء اللي قدّام السيارة
    if (m.raw.length >= 2 && straight < 1.5) path = MapView.tail(await Geo.match(m.raw), from);
    // 2) أو مسار الشارع من مكان السيارة للنقطة الجديدة
    if (!path && straight < 3) path = await Geo.snap(m.raw.length === 1 ? to : from, to);
    // المسار غريب (لفّة طويلة بسبب شارع باتجاه واحد أو خطأ) -> خط مباشر قصير
    if (path && straight > 0.012 && pathKm(path) > straight * 2.5 + 0.08) path = null;
    if (!path) path = straight > 0.012 ? [from, to] : [to];
    if (!this.alive || !this.mk || !Object.values(this.mk).includes(m)) return;
    const startOnRoad = path[0];
    if (!m.track) { m.cur.lat = startOnRoad.lat; m.cur.lng = startOnRoad.lng; if (m.raw.length === 1) path = [startOnRoad]; } // أول ظهور: السيارة بتطلع على الشارع مباشرة
    else if (hav(from, startOnRoad) > 0.004) path = [from, ...path]; // نكمل من مكان السيارة بدون قفزة
    const km = pathKm(path);
    m.track = { path, km, t0: performance.now(), dur: km < 0.004 ? 400 : m.gap || 1500 };
    m.end = path[path.length - 1];
    m.busy = false;
    if (m.want) this.followNext(m);
  }
  // الجزء من المسار اللي بعد أقرب نقطة لمكان السيارة (null إذا السيارة مش على هالمسار)
  static tail(g, p) {
    if (!g || g.length < 2) return null;
    const cs = Math.cos(p.lat * Math.PI / 180); let best = null;
    for (let i = 1; i < g.length; i++) {
      const a = g[i - 1], b = g[i], x = (b.lng - a.lng) * cs, y = b.lat - a.lat, px = (p.lng - a.lng) * cs, py = p.lat - a.lat, L = x * x + y * y;
      const t = L ? Math.max(0, Math.min(1, (px * x + py * y) / L)) : 0, d = Math.hypot(px - t * x, py - t * y) * 111320;
      if (!best || d < best.d) best = { d, i, q: { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t } };
    }
    return best.d > 25 ? null : [best.q, ...g.slice(best.i)];
  }
  static mkSvg(k, label) {
    // مجسم السيارة (صورة من فوق) وبيلف حسب اتجاه الكابتن
    const car = () => `<g class="rot"><ellipse cx="1.8" cy="2.5" rx="13.5" ry="27" fill="#000" opacity=".16"/><image href="icons/car-top.png" x="-13" y="-28.5" width="26" height="57"/></g>`;
    if (k === 'car') return `<circle r="20" fill="#222022" opacity=".18"/>${car('#222022')}`;
    if (k === 'carIdle') return car('#f4f4f4');
    // أسهم الكباتن بلوحة الإدارة: أخضر متاح، برتقالي في رحلة
    if (k === 'carA' || k === 'carB') { const c = k === 'carA' ? '#1e8e3e' : '#f57c00'; return `<circle r="19" fill="#000" opacity=".18" cy="2"/><circle r="17" fill="${c}" stroke="#fff" stroke-width="3"/><g class="rot"><path d="M0,-9 L7.5,7.5 L0,3.5 L-7.5,7.5 Z" fill="#fff"/></g>`; }
    if (k === 'req') return `<circle r="20" fill="#a0522d" opacity=".25" class="pulse"/><circle r="12" fill="#a0522d" stroke="#fff" stroke-width="3"/><circle r="3.5" fill="#fff"/>`;
    if (k === 'pickup' || k === 'drop') return `<path d="${PIN_PATH}" fill="${k === 'pickup' ? '#2ecc8f' : '#ff5a5a'}" stroke="#fff" stroke-width="2"/><circle cy="-17" r="3.5" fill="#fff"/>${label ? `<text y="-34" text-anchor="middle" class="m-pl">${esc(label)}</text>` : ''}`;
    if (k === 'zone') return '';
    return `<circle r="22" fill="#1a73e8" opacity=".16"/><circle r="10" fill="#1a73e8" stroke="#fff" stroke-width="3.5"/>`;
  }
  del(id) { const m = this.mk[id]; if (!m) return; m.g ? m.g.setMap(null) : m.ml ? m.ml.remove() : m.o ? m.o.remove() : m.s.remove(); delete this.mk[id]; }
  keep(prefix, ids) { Object.keys(this.mk).filter(k => k.startsWith(prefix) && !ids.includes(k)).forEach(k => this.del(k)); }
  line(id, path, style = 'route') {
    this.unline(id); if (!path || path.length < 2) return;
    this.data.ln[id] = { path, style };
    if (this.mm) { if (this.mmReady) this.mLine(id, path, style); return; }
    if (this.lm) {
      const ll2 = path.map(p => [p.lat, p.lng]);
      this.ln[id] = style === 'route' ? [L.polyline(ll2, { color: '#0b0b0b', weight: 8, opacity: .9, interactive: false }).addTo(this.lm), L.polyline(ll2, { color: '#FFFFFF', weight: 4, dashArray: '1 10', lineCap: 'round', interactive: false }).addTo(this.lm)]
        : [L.polyline(ll2, { color: '#5b6470', weight: 4, opacity: .8, interactive: false }).addTo(this.lm)];
      return;
    }
    if (this.gm) {
      const segs = style === 'route' ? [new google.maps.Polyline({ map: this.gm, path, strokeColor: '#0b0b0b', strokeWeight: 7, strokeOpacity: .9 }), new google.maps.Polyline({ map: this.gm, path, strokeOpacity: 0, icons: [{ icon: { path: google.maps.SymbolPath.CIRCLE, fillColor: '#FFFFFF', fillOpacity: 1, strokeWeight: 0, scale: 2.6 }, offset: '0', repeat: '12px' }] })]
        : [new google.maps.Polyline({ map: this.gm, path, strokeColor: '#5b6470', strokeWeight: 4, strokeOpacity: .8, icons: [] })];
      this.ln[id] = segs;
    } else {
      const d = 'M' + path.map(p => { const q = MapView.proj(p); return q.x.toFixed(0) + ' ' + q.y.toFixed(0); }).join('L');
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.innerHTML = style === 'route' ? `<path d="${d}" class="m-rt1"/><path d="${d}" class="m-rt2"/>` : `<path d="${d}" class="m-rt3"/>`;
      this.gL.appendChild(g); this.ln[id] = g;
    }
  }
  unline(id) { delete this.data.ln[id]; const l = this.ln[id]; if (!l) return; if (l.ml) { this.mRemove(l); delete this.ln[id]; return; } Array.isArray(l) ? l.forEach(x => x.setMap ? x.setMap(null) : x.remove()) : l.remove(); delete this.ln[id]; }
  heat(pts) {
    pts = pts || []; const key = pts.map(p => p.lat.toFixed(4) + ',' + p.lng.toFixed(4)).join(';');
    if (key === this.hk) return; this.hk = key; this.data.heat = pts; this.heatDraw();
  }
  heatDraw() {
    const pts = this.data.heat || [];
    if (this.mm) {
      if (!this.mmReady) return; const mm = this.mm;
      const fc = { type: 'FeatureCollection', features: pts.map(p => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })) };
      if (mm.getSource('heat')) { mm.getSource('heat').setData(fc); return; }
      if (!pts.length) return;
      mm.addSource('heat', { type: 'geojson', data: fc });
      mm.addLayer({ id: 'heat', type: 'heatmap', source: 'heat', paint: {
        'heatmap-weight': 1,
        'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 10, .6, 16, 1.6],
        'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 10, 14, 13, 26, 16, 48],
        'heatmap-opacity': .78,
        'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(255,214,0,0)', .15, 'rgba(255,214,0,.45)', .4, 'rgba(255,170,0,.7)', .7, 'rgba(255,100,0,.85)', 1, 'rgba(225,30,30,.95)'] } });
      return;
    }
    if (this.lm) {
      if (this.hl) { this.hl.remove(); this.hl = null; } if (!pts.length) return;
      this.hl = L.layerGroup(pts.map(p => L.circle([p.lat, p.lng], { radius: 220, stroke: false, fillColor: '#ff6a00', fillOpacity: .16, interactive: false }))).addTo(this.lm);
      return;
    }
    if (this.gZ) {
      if (this.hl) { this.hl.remove(); this.hl = null; } if (!pts.length) return;
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'm-heat');
      g.innerHTML = pts.map(p => { const q = MapView.proj(p); return `<circle cx="${q.x.toFixed(0)}" cy="${q.y.toFixed(0)}" r="220"/>`; }).join('');
      this.gZ.appendChild(g); this.hl = g;
    }
  }
  circle(id, p, rKm, color = '#ff5fa2') {
    const c = this.cc[id]; if (c) { c.ml ? this.mRemove(c) : c.setMap ? c.setMap(null) : c.remove(); delete this.cc[id]; } delete this.data.cc[id]; if (!p) return; this.data.cc[id] = { p, r: rKm, color };
    if (this.mm) { if (this.mmReady) this.mCircle(id, p, rKm, color); return; }
    if (this.lm) { this.cc[id] = L.circle([p.lat, p.lng], { radius: rKm * 1000, color, weight: 1.5, fillOpacity: .15, interactive: false }).addTo(this.lm); return; }
    if (this.gm) this.cc[id] = new google.maps.Circle({ map: this.gm, center: p, radius: rKm * 1000, fillColor: color, fillOpacity: .15, strokeColor: color, strokeWeight: 1.5 });
    else { const q = MapView.proj(p); const e = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); e.setAttribute('cx', q.x); e.setAttribute('cy', q.y); e.setAttribute('r', rKm * 1000); e.setAttribute('class', 'm-zone'); e.style.fill = color + '26'; e.style.stroke = color; this.gZ.appendChild(e); this.cc[id] = e; }
  }
  fit(points, { bottom = 0, top = 115, minKm = 1.2 } = {}) {
    points = points.filter(Boolean); if (!points.length) return;
    if (this.hold && now() < this.hold) return;
    if (this.mm) {
      const fk = points.map(p => p.lat.toFixed(3) + ',' + p.lng.toFixed(3)).join(';') + '|' + Math.round(bottom / 40);
      if (fk === this.fk) return;
      if (this.mm.isMoving() && this.fitting) return; // نعيد المحاولة بالدورة التالية
      this.fk = fk;
      const lats = points.map(p => p.lat), lngs = points.map(p => p.lng);
      let s0 = Math.min(...lats), n0 = Math.max(...lats), w0 = Math.min(...lngs), e0 = Math.max(...lngs);
      const cy = (s0 + n0) / 2, cx = (w0 + e0) / 2, dLat = minKm / 2 / 110.5, dLng = minKm / 2 / (111.3 * Math.cos(cy * Math.PI / 180));
      s0 = Math.min(s0, cy - dLat); n0 = Math.max(n0, cy + dLat); w0 = Math.min(w0, cx - dLng); e0 = Math.max(e0, cx + dLng);
      const H = this.el.clientHeight || 600, pb = Math.min(bottom + 20, H - top - 120);
      this.fitting = true; this.mm.fitBounds([[w0, s0], [e0, n0]], { padding: { top, bottom: Math.max(20, pb), left: 40, right: 40 }, maxZoom: 16.5, duration: 700 });
      setTimeout(() => this.fitting = false, 800);
      return;
    }
    if (this.lm) {
      const fk = points.map(p => p.lat.toFixed(3) + ',' + p.lng.toFixed(3)).join(';') + '|' + Math.round(bottom / 40);
      if (fk === this.fk) return;
      if (this.lm._animatingZoom || this.lm._panAnim && this.lm._panAnim._inProgress) return; // نعيد المحاولة بالدورة التالية
      this.fk = fk;
      let b = L.latLngBounds(points.map(p => [p.lat, p.lng]));
      const c = b.getCenter(), dLat = minKm / 2 / 110.5, dLng = minKm / 2 / (111.3 * Math.cos(c.lat * Math.PI / 180));
      b = b.extend([c.lat - dLat, c.lng - dLng]).extend([c.lat + dLat, c.lng + dLng]);
      this.fitting = true; this.lm.fitBounds(b, { paddingTopLeft: [40, top], paddingBottomRight: [40, bottom + 20], maxZoom: 17, animate: true }); setTimeout(() => this.fitting = false, 600);
      return;
    }
    if (this.gm) {
      const fk = points.map(p => p.lat.toFixed(3) + ',' + p.lng.toFixed(3)).join(';') + '|' + Math.round(bottom / 40);
      if (fk === this.fk) return; this.fk = fk;
      if (points.length === 1) { this.gm.setZoom(15); this.gm.panTo(points[0]); this.gm.panBy(0, bottom / 2 - top / 2); return; }
      const b = new google.maps.LatLngBounds(); points.forEach(p => b.extend(p));
      this.gm.fitBounds(b, { top, bottom: bottom + 30, left: 50, right: 50 });
      return;
    }
    const P = points.map(p => MapView.proj(p));
    let x0 = Math.min(...P.map(p => p.x)), x1 = Math.max(...P.map(p => p.x)), y0 = Math.min(...P.map(p => p.y)), y1 = Math.max(...P.map(p => p.y));
    const m = minKm * 1000; if (x1 - x0 < m) { const c = (x0 + x1) / 2; x0 = c - m / 2; x1 = c + m / 2; } if (y1 - y0 < m) { const c = (y0 + y1) / 2; y0 = c - m / 2; y1 = c + m / 2; }
    const W = this.el.clientWidth || 360, H = this.el.clientHeight || 600, visH = Math.max(120, H - top - bottom);
    const s = Math.max((x1 - x0) / (W - 90), (y1 - y0) / (visH - 70));
    this.tv = { w: W * s, h: H * s, x: (x0 + x1) / 2 - W * s / 2, y: (y0 + y1) / 2 - (top + visH / 2) * s };
  }
  frame(dt) {
    for (const m of Object.values(this.mk)) {
      if (m.kind.startsWith('car') && m.track) {
        const tr = m.track, f = Math.min(1, (performance.now() - tr.t0) / tr.dur), p = along(tr.path, f);
        if (p) { m.cur.lat = p.lat; m.cur.lng = p.lng; if (tr.km > 0.004 && f < 1) m.tgt.h = p.h; }
        let dh = ((m.tgt.h || 0) - (m.cur.h || 0) + 540) % 360 - 180; m.cur.h = ((m.cur.h || 0) + dh * Math.min(1, dt * 6) + 360) % 360;
      } else if (m.kind.startsWith('car')) {
        const k = Math.min(1, dt * 3);
        m.cur.lat += (m.tgt.lat - m.cur.lat) * k; m.cur.lng += (m.tgt.lng - m.cur.lng) * k;
        let dh = ((m.tgt.h || 0) - (m.cur.h || 0) + 540) % 360 - 180; m.cur.h = ((m.cur.h || 0) + dh * Math.min(1, dt * 5) + 360) % 360;
      }
      if (m.g) { m.g.setPosition(m.cur); if (m.kind.startsWith('car')) m.g.setIcon(this.gIcon(m)); }
      if (m.ml) { m.ml.setLngLat([m.cur.lng, m.cur.lat]); const r = m.e.querySelector('.rot'); if (r) r.setAttribute('transform', `rotate(${(m.cur.h || 0).toFixed(1)})`); }
      if (m.o) { m.o.setLatLng([m.cur.lat, m.cur.lng]); const r = m.s && m.s.querySelector('.rot'); if (r) r.setAttribute('transform', `rotate(${(m.cur.h || 0).toFixed(1)})`); }
    }
    if (!this.svg) return;
    for (const k of ['x', 'y', 'w', 'h']) this.vb[k] += (this.tv[k] - this.vb[k]) * Math.min(1, dt * 4);
    this.svg.setAttribute('viewBox', `${this.vb.x.toFixed(1)} ${this.vb.y.toFixed(1)} ${this.vb.w.toFixed(1)} ${this.vb.h.toFixed(1)}`);
    const sc = this.vb.w / (this.el.clientWidth || 1);
    this.svg.style.setProperty('--sc', sc);
    for (const m of Object.values(this.mk)) { const q = MapView.proj(m.cur); m.s.setAttribute('transform', `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) scale(${sc.toFixed(3)})`); const r = m.s.querySelector('.rot'); if (r) r.setAttribute('transform', `rotate(${(m.cur.h || 0).toFixed(1)})`); }
  }
}
