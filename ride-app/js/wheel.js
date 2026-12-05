/* ===== دولاب الحظ: جوائز مقابل نقاط الولاء =====
   النتيجة بتنحدد قبل ما يلف الدولاب (Wheel.draw) داخل معاملة واحدة على البيانات:
   فحص الحملة والرصيد والمخزون ← خصم النقاط ← إنقاص المخزون ← تسجيل المحاولة.
   ملاحظة: بدون خادم، هالمنطق بيشتغل على الجهاز. عند ربط Firebase بننقل draw() لدالة على الخادم. */
const PRIZE_TYPES = {
  phone: ['هاتف ذكي', 'physical'], watch: ['ساعة ذكية', 'physical'], earbuds: ['سماعات لاسلكية', 'physical'], voucher: ['قسيمة شراء', 'physical'], surprise: ['جائزة مفاجأة', 'physical'],
  wallet: ['رصيد محفظة', 'auto'], points: ['نقاط إضافية', 'auto'], freeRide: ['رحلة مجانية', 'code'], discount: ['خصم على رحلة', 'code'],
};
const Wheel = {
  defaults() {
    const p = (name, type, value, weight, stock) => ({ id: uid(), name, type, value, weight, stock, active: true });
    return { enabled: true, cost: 1000, start: null, end: null, spins: [], audit: [], prizes: [
      p('هاتف ذكي', 'phone', 0, 0.5, 1), p('ساعة ذكية', 'watch', 0, 1, 3), p('سماعات لاسلكية', 'earbuds', 0, 2, 5), p('رصيد 2 د.أ', 'wallet', 2, 18, 200),
      p('رحلة مجانية', 'freeRide', 100, 12, 100), p('خصم 50%', 'discount', 50, 24, 300), p('500 نقطة', 'points', 500, 30, 500), p('قسيمة شراء 10 د.أ', 'voucher', 10, 3, 10), p('جائزة مفاجأة', 'surprise', 0, 4, 20)] };
  },
  data() { if (!DB.data.wheel) DB.tx(db => { db.wheel = db.wheel || this.defaults(); }); return DB.data.wheel; },
  live(w = this.data()) { const t = now(); if (!w.enabled) return 'الدولاب متوقف حالياً'; if (w.start && t < w.start) return 'الحملة لسا ما بلشت'; if (w.end && t > w.end) return 'انتهت الحملة'; if (!w.prizes.some(p => p.active && p.stock > 0 && p.weight > 0)) return 'ما في جوائز متاحة حالياً'; return ''; },
  pool(w) { return w.prizes.filter(p => p.active && p.stock > 0 && p.weight > 0); },
  chance(w, p) { const tot = this.pool(w).reduce((a, x) => a + x.weight, 0); return p.active && p.stock > 0 && tot ? p.weight / tot : 0; },
  rand() { const a = new Uint32Array(1); (window.crypto || window.msCrypto).getRandomValues(a); return a[0] / 4294967296; },
  /* السحب: مرة وحدة لكل طلب (reqId) حتى لو انضغط الزر مرتين */
  draw(userId, reqId) {
    let out = null;
    DB.tx(db => {
      const w = db.wheel = db.wheel || this.defaults();
      const dup = w.spins.find(s => s.reqId === reqId); if (dup) { out = { spin: dup, dup: true }; return; }
      const u = db.users.find(x => x.id === userId); const why = !u || u.role !== 'rider' || u.status !== 'active' ? 'الحساب غير صالح' : this.live(w) || ((u.points || 0) < w.cost ? `تحتاج ${w.cost} نقطة` : '');
      if (why) { out = { err: why }; return; }
      const pool = this.pool(w), tot = pool.reduce((a, p) => a + p.weight, 0); let r = this.rand() * tot, prize = pool[pool.length - 1];
      for (const p of pool) { if ((r -= p.weight) < 0) { prize = p; break; } }
      const before = u.points; u.points -= w.cost; prize.stock -= 1;
      const kind = PRIZE_TYPES[prize.type]?.[1] || 'physical'; let status = 'pending', note = 'سيتم التواصل معك لتسليم الجائزة';
      if (prize.type === 'wallet') { u.wallet = r2((u.wallet || 0) + prize.value); addTx(db, u.id, prize.value, 'جائزة دولاب الحظ'); status = 'auto'; note = 'أضيف الرصيد لمحفظتك'; }
      if (prize.type === 'points') { u.points += prize.value; status = 'auto'; note = 'أضيفت النقاط لرصيدك'; }
      let code = null;
      if (kind === 'code') { code = 'W' + Math.random().toString(36).slice(2, 7).toUpperCase(); db.promos.unshift({ id: uid(), code, type: 'percent', value: prize.type === 'freeRide' ? 100 : prize.value, maxUses: 1, used: 0, usedBy: [], userId: u.id, active: true, expires: now() + 30 * DAY, createdAt: now(), wheel: true }); status = 'auto'; note = 'بيتطبق تلقائياً على رحلتك القادمة (صالح 30 يوم)'; }
      const spin = { id: uid(), reqId, userId: u.id, prizeId: prize.id, prizeName: prize.name, type: prize.type, value: prize.value, code, cost: w.cost, at: now(), status, note };
      w.spins.unshift(spin); w.audit.unshift({ at: now(), userId: u.id, act: 'spin', pointsBefore: before, pointsAfter: u.points, prizeId: prize.id, stockAfter: prize.stock, spinId: spin.id });
      notify(db, u.id, 'مبروك! 🎉', `ربحت ${prize.name} من دولاب الحظ`);
      out = { spin };
    });
    return out;
  },
  /* رسم الدولاب SVG */
  /* الدولاب: الأقسام رسم SVG، والأسماء نص HTML (حتى يطلع العربي صح) وكله بيلف مع بعض */
  svg(w, size = 300) {
    const P = w.prizes.filter(p => p.active), n = Math.max(P.length, 1), R = size / 2, r = R - 8, cols = ['#F8F5F2', '#2D2D2D'];
    let segs = '', labels = '';
    P.forEach((p, i) => {
      const a0 = (i / n) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2, mid = (i + .5) / n * 360;
      segs += `<path d="M0 0 L${Math.cos(a0) * r} ${Math.sin(a0) * r} A${r} ${r} 0 ${n === 1 ? 1 : 0} 1 ${Math.cos(a1) * r} ${Math.sin(a1) * r} Z" fill="${p.stock > 0 ? cols[i % 2] : '#bdbdbd'}" stroke="#111" stroke-width="2"/>`;
      labels += `<span class="whl" style="color:${i % 2 && p.stock > 0 ? '#F8F5F2' : '#2D2D2D'};transform:translate(-50%,-50%) rotate(${mid}deg) translateY(${-r * .655}px) rotate(${mid < 180 ? -90 : 90}deg)">${esc(p.name)}</span>`;
    });
    const rim = [...Array(24)].map((_, i) => `<circle cx="${Math.cos(i / 24 * 6.283) * (R - 4)}" cy="${Math.sin(i / 24 * 6.283) * (R - 4)}" r="3" fill="#F8F5F2"/>`).join('');
    return `<div class="whrot" id="whrot" style="width:${size}px;height:${size}px"><svg viewBox="${-R} ${-R} ${size} ${size}" width="${size}" height="${size}">${segs}<circle r="${R - 4}" fill="none" stroke="#111" stroke-width="8"/>${rim}</svg>${labels}</div>`;
  },
  terms(w) { return `<ul class="terms"><li>كل محاولة بتكلف <b class="num">${w.cost}</b> نقطة، وبتنخصم مرة وحدة بس.</li><li>نتيجة الدولاب بتنحدد قبل الدوران حسب احتمالات ومخزون الجوائز، وحركة الدولاب للعرض فقط.</li><li>الجوائز حسب المخزون المتوفر، والجائزة الخلصانة ما بتطلع.</li><li>الرصيد والنقاط بينضافوا فوراً، وأكواد الخصم والرحلة المجانية بتتطبق تلقائياً على رحلتك القادمة خلال 30 يوم.</li><li>الجوائز العينية (هاتف، ساعة، سماعات، قسائم) بتتسلم بعد تواصل فريق BOB CAR معك على رقمك المسجّل.</li><li>${w.start || w.end ? `مدة الحملة: ${w.start ? arShort(w.start) : 'من الآن'} ← ${w.end ? arShort(w.end) : 'حتى إشعار آخر'}.` : 'الحملة مستمرة حتى إشعار آخر.'}</li><li>بيحق لـ BOB CAR إيقاف الحملة أو تعديل الجوائز، وأي محاولة تلاعب بتلغي الجائزة.</li></ul>`; },
};
