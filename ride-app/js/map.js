/* ===== الخرائط: Google Maps عند توفر المفتاح، وخريطة بديلة مرسومة بدونه ===== */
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

const ll = p => ({ lat: typeof p.lat === 'function' ? p.lat() : p.lat, lng: typeof p.lng === 'function' ? p.lng() : p.lng });
const Geo = {
  cache: {}, lib: {},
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
        const j = await Geo.get(`https://router.project-osrm.org/route/v1/driving/${a.lng.toFixed(6)},${a.lat.toFixed(6)};${b.lng.toFixed(6)},${b.lat.toFixed(6)}?overview=full&geometries=geojson`);
        const rt = j.routes && j.routes[0];
        if (rt) r = { path: rt.geometry.coordinates.map(c => ({ lat: c[1], lng: c[0] })), km: rt.distance / 1000, mins: Math.max(1, Math.round(rt.duration / 60)) };
      } catch (e) { console.warn('OSRM:', e.message); }
    }
    if (!r) { const path = [a, { lat: a.lat, lng: b.lng }, b]; const km = pathKm(path); r = { path, km, mins: etaMin(km) }; }
    r.km = r3(r.km); this.cache[k] = r; return r;
  },
  async search(q) {
    q = q.trim(); const local = PLACES.filter(p => !q || p.name.includes(q)).map(p => ({ ...p }));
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
        const j = await Geo.get(`https://nominatim.openstreetmap.org/reverse?lat=${p.lat.toFixed(6)}&lon=${p.lng.toFixed(6)}&format=jsonv2&zoom=17&accept-language=ar`);
        const a = j.address || {}; const n = [j.name || a.road || a.pedestrian, a.neighbourhood || a.suburb || a.quarter || a.city || a.town || a.village].filter(Boolean);
        if (n.length) return [...new Set(n)].join('، ');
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

class MapView {
  constructor(el, { dark = false } = {}) {
    this.el = el; this.dark = dark; this.mk = {}; this.ln = {}; this.cc = {}; this.click = null; this.alive = true;
    this.data = { ln: {}, cc: {} };
    if (Maps.google) this.initG(); else if (Maps.mode === 'osm') this.initO(); else this.initS();
    let last = performance.now();
    const loop = t => { if (!this.alive) return; const dt = Math.min(.1, (t - last) / 1000); last = t; this.frame(dt); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  destroy() { this.alive = false; this.ro && this.ro.disconnect(); if (this.lm) { const old = this.lm; this.lm = null; try { old.stop(); old.off(); } catch (e) { } this.lw && this.lw.remove(); } }
  onClick(cb) { this.click = cb; }

  /* ----- Google ----- */
  initG() {
    this.gm = new google.maps.Map(this.el, { center: C0, zoom: 14, disableDefaultUI: true, clickableIcons: false, gestureHandling: 'greedy', styles: this.dark ? G_DARK : G_LIGHT, backgroundColor: this.dark ? '#1d1f22' : '#f2f2ef' });
    this.gm.addListener('click', e => this.click && this.click({ lat: e.latLng.lat(), lng: e.latLng.lng() }));
    this.gm.addListener('dragstart', () => { this.hold = now() + 8000; });
  }
  gIcon(m) {
    const k = m.kind;
    if (k === 'car' || k === 'carIdle') return { path: CAR_PATH, fillColor: k === 'car' ? '#e4ff1a' : '#f4f4f4', fillOpacity: 1, strokeColor: '#0b0b0b', strokeWeight: 1.6, scale: 1.25, rotation: m.cur.h || 0, anchor: new google.maps.Point(0, 0) };
    if (k === 'drop') return { path: PIN_PATH, fillColor: '#ff5a5a', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2, scale: 1.2, anchor: new google.maps.Point(0, 0) };
    if (k === 'pickup') return { path: PIN_PATH, fillColor: '#2ecc8f', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2, scale: 1.2, anchor: new google.maps.Point(0, 0) };
    return { path: google.maps.SymbolPath.CIRCLE, fillColor: k === 'me' ? '#111' : '#5b9dff', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 3, scale: 8 };
  }

  /* ----- OpenStreetMap (Leaflet) ----- */
  initO() {
    this.el.classList.add('osm', this.dark ? 'dark' : 'light');
    this.lw = document.createElement('div'); this.lw.style.cssText = 'position:absolute;inset:0'; this.el.appendChild(this.lw);
    const lm = this.lm = L.map(this.lw, { zoomControl: false, attributionControl: true, zoomSnap: .25 }).setView([C0.lat, C0.lng], 14);
    lm.attributionControl.setPrefix(false); lm.attributionControl.setPosition('topright');
    const tl = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(lm);
    let ok = 0, bad = 0;
    tl.on('tileload', () => ok++); tl.on('tileerror', () => { bad++; if (!ok && bad >= 4) this.osmFail(); });
    setTimeout(() => { if (this.alive && this.lm && !ok) this.osmFail(); }, 8000);
    lm.on('click', e => this.click && this.click({ lat: e.latlng.lat, lng: e.latlng.lng }));
    lm.on('dragstart zoomstart', e => { if (e.type === 'dragstart' || !this.fitting) this.hold = now() + 8000; });
    this.ro = new ResizeObserver(() => this.lm && this.lm.invalidateSize()); this.ro.observe(this.el);
  }
  osmFail() {
    if (!this.lm) return; Maps.osmFailed = true; console.warn('OSM tiles unavailable, using drawn map');
    this.ro && this.ro.disconnect(); const old = this.lm; this.lm = null; try { old.stop(); old.off(); } catch (e) { } this.lw.remove(); this.lw = null; this.el.className = this.el.className.replace(/\bosm\b|\blight\b|\bdark\b/g, '').trim(); this.el.innerHTML = '';
    this.mk = {}; this.ln = {}; this.cc = {}; this.fk = null; this.initS();
    for (const [id, d] of Object.entries(this.data.ln)) this.line(id, d.path, d.style);
    for (const [id, d] of Object.entries(this.data.cc)) this.circle(id, d.p, d.r);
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
      else if (this.lm) { m.o = L.marker([pos.lat, pos.lng], { icon: this.oIcon(kind, label), interactive: false, zIndexOffset: kind.startsWith('car') ? 500 : 300 }).addTo(this.lm); m.s = m.o.getElement(); }
      else { m.s = document.createElementNS('http://www.w3.org/2000/svg', 'g'); m.s.innerHTML = MapView.mkSvg(kind, label); this.gM.appendChild(m.s); }
    }
    if (m.kind !== kind) { m.kind = kind; if (m.g) m.g.setIcon(this.gIcon(m)); else if (m.o) { m.o.setIcon(this.oIcon(kind, label)); m.s = m.o.getElement(); } else m.s.innerHTML = MapView.mkSvg(kind, label); }
    if (pos.h != null) m.tgt.h = pos.h;
    else if (hav(m.tgt, pos) > 0.003) m.tgt.h = bearing(m.tgt, pos);
    m.tgt.lat = pos.lat; m.tgt.lng = pos.lng;
    if (!kind.startsWith('car')) { m.cur = { ...m.tgt }; }
  }
  static mkSvg(k, label) {
    const car = c => `<g class="rot"><path d="${CAR_PATH}" fill="${c}" stroke="#0b0b0b" stroke-width="1.6"/><rect x="-5" y="-6" width="10" height="5" rx="1.5" fill="#0b0b0b" opacity=".55"/></g>`;
    if (k === 'car') return `<circle r="20" fill="#e4ff1a" opacity=".22"/>${car('#e4ff1a')}`;
    if (k === 'carIdle') return car('#f4f4f4');
    if (k === 'pickup' || k === 'drop') return `<path d="${PIN_PATH}" fill="${k === 'pickup' ? '#2ecc8f' : '#ff5a5a'}" stroke="#fff" stroke-width="2"/><circle cy="-17" r="3.5" fill="#fff"/>${label ? `<text y="-34" text-anchor="middle" class="m-pl">${esc(label)}</text>` : ''}`;
    if (k === 'zone') return '';
    return `<circle r="16" fill="${k === 'me' ? '#111' : '#5b9dff'}" opacity=".15"/><circle r="8" fill="${k === 'me' ? '#111' : '#5b9dff'}" stroke="#fff" stroke-width="3"/>`;
  }
  del(id) { const m = this.mk[id]; if (!m) return; m.g ? m.g.setMap(null) : m.o ? m.o.remove() : m.s.remove(); delete this.mk[id]; }
  keep(prefix, ids) { Object.keys(this.mk).filter(k => k.startsWith(prefix) && !ids.includes(k)).forEach(k => this.del(k)); }
  line(id, path, style = 'route') {
    this.unline(id); if (!path || path.length < 2) return;
    this.data.ln[id] = { path, style };
    if (this.lm) {
      const ll2 = path.map(p => [p.lat, p.lng]);
      this.ln[id] = style === 'route' ? [L.polyline(ll2, { color: '#0b0b0b', weight: 8, opacity: .9, interactive: false }).addTo(this.lm), L.polyline(ll2, { color: '#e4ff1a', weight: 4, dashArray: '1 10', lineCap: 'round', interactive: false }).addTo(this.lm)]
        : [L.polyline(ll2, { color: '#5b6470', weight: 4, opacity: .8, interactive: false }).addTo(this.lm)];
      return;
    }
    if (this.gm) {
      const segs = style === 'route' ? [new google.maps.Polyline({ map: this.gm, path, strokeColor: '#0b0b0b', strokeWeight: 7, strokeOpacity: .9 }), new google.maps.Polyline({ map: this.gm, path, strokeOpacity: 0, icons: [{ icon: { path: google.maps.SymbolPath.CIRCLE, fillColor: '#e4ff1a', fillOpacity: 1, strokeWeight: 0, scale: 2.6 }, offset: '0', repeat: '12px' }] })]
        : [new google.maps.Polyline({ map: this.gm, path, strokeColor: '#5b6470', strokeWeight: 4, strokeOpacity: .8, icons: [] })];
      this.ln[id] = segs;
    } else {
      const d = 'M' + path.map(p => { const q = MapView.proj(p); return q.x.toFixed(0) + ' ' + q.y.toFixed(0); }).join('L');
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.innerHTML = style === 'route' ? `<path d="${d}" class="m-rt1"/><path d="${d}" class="m-rt2"/>` : `<path d="${d}" class="m-rt3"/>`;
      this.gL.appendChild(g); this.ln[id] = g;
    }
  }
  unline(id) { delete this.data.ln[id]; const l = this.ln[id]; if (!l) return; Array.isArray(l) ? l.forEach(x => x.setMap ? x.setMap(null) : x.remove()) : l.remove(); delete this.ln[id]; }
  circle(id, p, rKm) {
    const c = this.cc[id]; if (c) { c.setMap ? c.setMap(null) : c.remove(); delete this.cc[id]; } delete this.data.cc[id]; if (!p) return; this.data.cc[id] = { p, r: rKm };
    if (this.lm) { this.cc[id] = L.circle([p.lat, p.lng], { radius: rKm * 1000, color: '#ff5fa2', weight: 1.5, fillOpacity: .15, interactive: false }).addTo(this.lm); return; }
    if (this.gm) this.cc[id] = new google.maps.Circle({ map: this.gm, center: p, radius: rKm * 1000, fillColor: '#ff5fa2', fillOpacity: .15, strokeColor: '#ff5fa2', strokeWeight: 1.5 });
    else { const q = MapView.proj(p); const e = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); e.setAttribute('cx', q.x); e.setAttribute('cy', q.y); e.setAttribute('r', rKm * 1000); e.setAttribute('class', 'm-zone'); this.gZ.appendChild(e); this.cc[id] = e; }
  }
  fit(points, { bottom = 0, top = 80, minKm = 1.2 } = {}) {
    points = points.filter(Boolean); if (!points.length) return;
    if (this.hold && now() < this.hold) return;
    if (this.lm) {
      const fk = points.map(p => p.lat.toFixed(3) + ',' + p.lng.toFixed(3)).join(';') + '|' + Math.round(bottom / 40);
      if (fk === this.fk) return; this.fk = fk;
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
      if (m.kind.startsWith('car')) {
        const k = Math.min(1, dt * 3);
        m.cur.lat += (m.tgt.lat - m.cur.lat) * k; m.cur.lng += (m.tgt.lng - m.cur.lng) * k;
        let dh = ((m.tgt.h || 0) - (m.cur.h || 0) + 540) % 360 - 180; m.cur.h = ((m.cur.h || 0) + dh * Math.min(1, dt * 5) + 360) % 360;
      }
      if (m.g) { m.g.setPosition(m.cur); if (m.kind.startsWith('car')) m.g.setIcon(this.gIcon(m)); }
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
