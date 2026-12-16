/* ===== محرك الرحلات: التوزيع على الكباتن، محاكاة الحركة، إنهاء وإلغاء ===== */
const Engine = {
  pending: {},
  tick() {
    const me = App.me(); if (!me) return;
    const t = now(); let dirty = false;
    DB.reload();
    const d = DB.data;
    // نبض الكابتن البشري
    if (me.role === 'captain' && me.online) { const u = U(me.id); if (!u.lastSeen || t - u.lastSeen > 4000) { u.lastSeen = t; dirty = true; } }
    // الرصيد خلص وهو نشط (وما عنده رحلة): بيصير غير نشط
    if (me.role === 'captain' && me.online && !capCanWork(U(me.id)) && !busy(me.id)) { const u = U(me.id); u.online = false; const ss = (u.sessions || [])[(u.sessions || []).length - 1]; if (ss && !ss.end) ss.end = t; dirty = true; toast(NO_BAL, 'bad'); }
    if (me.role === 'captain') { const u = U(me.id), on = d.trips.some(x => x.captainId === me.id && ACTIVE.includes(x.status)); if (u && !!u.onTrip !== on) { u.onTrip = on; dirty = true; } }
    for (const trip of d.trips) {
      if (!ACTIVE.includes(trip.status)) continue;
      const cap = U(trip.captainId);
      // التوزيع وحركة الكباتن الآليين يتولاها تبويب الراكب صاحب الطلب
      if (trip.ownerTab === App.tab) {
        if (trip.status === 'searching') dirty = this.dispatch(trip, t) || dirty;
        else if (cap && cap.bot) dirty = this.driveBot(trip, cap, t) || dirty;
      }
      // الكابتن البشري يحرك سيارته (محاكاة GPS)
      if (me.role === 'captain' && trip.captainId === me.id && cap) dirty = this.driveHuman(trip, cap, t) || dirty;
    }
    if (dirty) DB.save();
  },
  dispatch(trip, t) {
    const s = S();
    if (t - trip.createdAt > 60000) { this.cancelIn(DB.data, trip, 'system', 'لا يوجد كباتن متاحون حالياً'); return true; }
    const o = trip.offer;
    if (o && t < o.exp) {
      const c = U(o.cid);
      if (c && c.bot && t >= o.at) { this.acceptIn(DB.data, trip, c); return true; }
      return false;
    }
    if (o) { trip.declined = [...(trip.declined || []), o.cid]; trip.rejN = (trip.rejN || 0) + 1; trip.offer = null; }
    const cands = DB.data.users.filter(u => isOnline(u) && !busy(u.id) && !(trip.declined || []).includes(u.id) && u.loc && hav(u.loc, trip.from) <= (u.radiusKm ?? s.radiusKm) && (u.bot || capCanWork(u)))
      .sort((a, b) => (!!a.bot - !!b.bot) || hav(a.loc, trip.from) - hav(b.loc, trip.from));
    const c = cands[0];
    if (!c) { if (trip.declined?.length) trip.declined = []; return !!o; }
    trip.offer = { cid: c.id, at: t + 2500 + Math.random() * 2500, exp: t + (c.bot ? 9000 : 20000) };
    trip.offerN = (trip.offerN || 0) + 1;
    return true;
  },
  acceptIn(db, trip, cap) {
    trip.captainId = cap.id; trip.status = 'accepted'; trip.acceptedAt = now(); trip.offer = null; trip.leg = null;
    trip.capLoc = { ...cap.loc };
  },
  async plan(trip, cap, target, key) {
    if (this.pending[key]) return; this.pending[key] = 1;
    const r = await Geo.route(cap.loc, target);
    DB.tx(db => { const tr = db.trips.find(x => x.id === trip.id); if (!tr || tr.legKey !== key) return; tr.leg = { path: r.path, start: now(), dur: Math.min(30000, Math.max(8000, r.km * 4500)), km: r.km }; });
    delete this.pending[key];
  },
  move(trip, cap, t) {
    if (!trip.leg) return false;
    const f = (t - trip.leg.start) / trip.leg.dur, p = along(trip.leg.path, f);
    cap.loc = { lat: p.lat, lng: p.lng, h: p.h }; trip.capLoc = cap.loc; trip.capLocAt = t; trip.capDemo = true;
    if (trip.status === 'ongoing') trip.kmDone = r3(trip.leg.km * Math.min(1, f));
    return f >= 1;
  },
  driveBot(trip, cap, t) {
    if (trip.status === 'accepted') {
      const key = trip.id + ':p'; if (trip.legKey !== key) { trip.legKey = key; trip.leg = null; this.plan(trip, cap, trip.from, key); return true; }
      if (this.move(trip, cap, t)) { trip.status = 'arrived'; trip.arrivedAt = t; trip.leg = null; }
      return true;
    }
    if (trip.status === 'arrived') { if (t - trip.arrivedAt > 6000) { trip.status = 'ongoing'; trip.startAt = t; return true; } return false; }
    if (trip.status === 'ongoing') {
      const target = trip.to || trip.autoTo || (trip.autoTo = { ...jitter(trip.from, 3), name: '' });
      const key = trip.id + ':d'; if (trip.legKey !== key) { trip.legKey = key; trip.leg = null; this.plan(trip, cap, target, key); return true; }
      if (this.move(trip, cap, t)) { this.completeIn(DB.data, trip, target); }
      return true;
    }
    return false;
  },
  driveHuman(trip, cap, t) {
    return false; // الكابتن الحقيقي: موقعه من GPS الجوال فقط، بدون أي محاكاة
    if (trip.status === 'accepted') {
      const key = trip.id + ':p'; if (trip.legKey !== key) { trip.legKey = key; trip.leg = null; this.plan(trip, cap, trip.from, key); return true; }
      if (trip.leg && (t - trip.leg.start) / trip.leg.dur < 1.05) { this.move(trip, cap, t); return true; }
    }
    if (trip.status === 'ongoing') {
      const target = trip.to || trip.autoTo || (trip.autoTo = { ...jitter(trip.from, 3), name: '' });
      const key = trip.id + ':d'; if (trip.legKey !== key) { trip.legKey = key; trip.leg = null; this.plan(trip, cap, target, key); return true; }
      if (trip.leg && (t - trip.leg.start) / trip.leg.dur < 1.05) { this.move(trip, cap, t); return true; }
    }
    return false;
  },
  completeIn(db, trip, endP) {
    if (!trip || trip.status === 'completed' || trip.settled) return; // حماية من الاحتساب مرتين
    const s = db.settings, t = now();
    const end = trip.to || { ...endP, name: endP.name || 'نقطة النزول' };
    const km = trip.to ? (trip.est?.km || roadKm(trip.from, trip.to)) : Math.max(trip.kmDone || 0, roadKm(trip.from, end));
    const promo = trip.promoId ? db.promos.find(p => p.id === trip.promoId) : null;
    const rider = db.users.find(u => u.id === trip.riderId), cap = db.users.find(u => u.id === trip.captainId);
    const mins = trip.startAt ? Math.max(0, (t - trip.startAt) / 60000) : (trip.est?.mins || 0); // مدة الرحلة الفعلية
    const fare = calcFare({ km, mins, from: trip.from, promo, rider });
    if (rider && rider.refBy && !rider.refPaid && typeof payReferral === 'function') payReferral(db, rider);
    // walletUsed/total على مستوى الرحلة، وlastTrip على الحسابين: السيرفر بيتأكد إنه أي حركة مصاري مربوطة برحلة انتهت بنفس اللحظة
    trip.fare = fare; trip.walletUsed = fare.wallet || 0; trip.total = fare.total; trip.km = r3(km); trip.status = 'completed';
    if (rider) rider.lastTrip = trip.id; if (cap) cap.lastTrip = trip.id; trip.endAt = t; trip.leg = null; trip.rated = false; trip.settled = true;
    if (!trip.to) trip.to = { name: 'رحلة بدون وجهة • نقطة النزول', lat: end.lat, lng: end.lng, open: true };
    // العمولة: داخلية للإدارة فقط
    const rate = s.commission ?? 0.07, comm = r2(fare.total * rate);
    trip.commissionRate = rate; trip.commission = comm; trip.captainNet = r2(fare.total - comm); trip.cashDue = fare.cash;
    // 0.25 من محفظة الراكب لمحفظة الكابتن
    if (fare.wallet > 0 && rider) { rider.wallet = r2((rider.wallet || 0) - fare.wallet); addTx(db, rider.id, -fare.wallet, 'خصم رحلة من محفظة BOB CAR'); }
    if (cap) {
      if (fare.wallet > 0) { cap.wallet = r2((cap.wallet || 0) + fare.wallet); addTx(db, cap.id, fare.wallet, 'من محفظة الراكب'); }
      cap.wallet = r2((cap.wallet || 0) - comm); db.tx.unshift({ id: uid(), userId: cap.id, amount: -comm, note: 'عمولة BOB CAR', by: 'system', at: now(), internal: true, tripId: trip.id });
      cap.trips = (cap.trips || 0) + 1;
    }
    if (rider) rider.points = (rider.points || 0) + Math.floor(fare.total * s.pointsPerJod);
    if (promo) { promo.used = (promo.used || 0) + 1; promo.usedBy = [...(promo.usedBy || []), trip.riderId]; }
  },
  cancelIn(db, trip, by, note = '') {
    const s = db.settings, rider = db.users.find(u => u.id === trip.riderId), cap = db.users.find(u => u.id === trip.captainId);
    const fare = { ...(trip.est || calcFare({})), cancelFee: 0 };
    if (false && by === 'rider') { // بدون رسوم إلغاء على الراكب
      fare.cancelFee = s.riderCancelFee; rider.wallet = r3((rider.wallet || 0) - fare.cancelFee); addTx(db, rider.id, -fare.cancelFee, 'رسوم إلغاء رحلة');
      if (cap) { const net = r3(fare.cancelFee * (1 - s.commission)); cap.wallet = r3((cap.wallet || 0) + net); addTx(db, cap.id, net, 'تعويض إلغاء من الراكب'); }
    }
    if (by === 'captain' && cap && s.captainCancelFee > 0) { cap.wallet = r3((cap.wallet || 0) - s.captainCancelFee); addTx(db, cap.id, -s.captainCancelFee, 'رسوم إلغاء الكابتن'); cap.cancels = (cap.cancels || 0) + 1; }
    fare.total = fare.cancelFee; trip.fare = fare; trip.status = 'cancelled'; trip.cancelledBy = by; trip.cancelNote = note; trip.endAt = now(); trip.leg = null; trip.offer = null; trip.km = trip.km || 0; trip.rated = true;
  },
};
