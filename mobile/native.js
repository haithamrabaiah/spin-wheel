/* ===== طبقة التطبيق الأصلي (Android / iPhone) عبر Capacitor =====
   - إشعارات الجهاز الحقيقية بقنوات صوت خاصة (رنّة طلب الرحلة عالية ومتكررة)
   - تشغيل الكابتن بالخلفية وهو متصل (إشعار ثابت + موقع GPS)
   تشتغل فقط داخل التطبيق الأصلي، وبالمتصفح ما بتعمل شي */
const Native = {
  on: !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()),
  active: true, ready: false, RING_ID: 7001, watcher: null, overlayOk: null,
  get LN() { return Capacitor.Plugins.LocalNotifications; },
  get BG() { return Capacitor.Plugins.BackgroundGeolocation; },
  idOf(key) { let h = 0; for (const c of String(key)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h % 2000000000) + 10000; },
  async init() {
    if (!this.on || this.ready) return; this.ready = true;
    document.documentElement.classList.add('native');
    try {
      if (APP !== 'captain' || LS.get('qcar.perm.captain')) await this.LN.requestPermissions();
      if (Capacitor.getPlatform() === 'android') {
        await this.LN.createChannel({ id: 'ride_requests', name: 'طلبات الرحلات', description: 'رنّة عالية لطلب رحلة جديد', importance: 5, visibility: 1, sound: 'ring.wav', vibration: true, lights: true, lightColor: '#0C5235' });
        await this.LN.createChannel({ id: 'trip_updates', name: 'تحديثات الرحلة والرسائل', description: 'قبول الطلب، وصول الكابتن، الرسائل', importance: 4, visibility: 1, sound: 'chime.wav', vibration: true });
        await this.LN.createChannel({ id: 'admin', name: 'إشعارات BOB CAR', description: 'عروض وتنبيهات من الإدارة', importance: 4, visibility: 1, sound: 'chime.wav', vibration: true });
      }
    } catch (e) { console.warn('notifications', e); }
    try { Capacitor.Plugins.App.addListener('appStateChange', s => { this.active = s.isActive; if (s.isActive) { this.cancelRing(); this.cancelCaptainReminders(); this.checkOverlay(); } else this.scheduleCaptainReminders(); }); } catch (e) { }
    this.checkOverlay();
    this.cancelCaptainReminders(); setTimeout(() => this.syncMarketing(), 3000);
  },
  /* الأيقونة العائمة (أندرويد): بتطلع فوق الشاشة الرئيسية لما تطلع من التطبيق */
  canBubble() { return this.on && Capacitor.getPlatform() === 'android' && !!Capacitor.Plugins.BobBubble; },
  async bubbleStatus() { try { return await Capacitor.Plugins.BobBubble.status(); } catch (e) { return { allowed: false, enabled: false }; } },
  async bubbleSet(on) { try { await Capacitor.Plugins.BobBubble.setEnabled({ on }); if (on && !(await this.bubbleStatus()).allowed) await Capacitor.Plugins.BobBubble.request(); } catch (e) { } },
  bubbleOnline(on) { if (!this.canBubble() || this._bon === on) return; this._bon = on; Capacitor.Plugins.BobBubble.setOnline({ on }).catch(() => { }); },
  /* فتح التطبيق لحاله على طلب الرحلة (أندرويد): بيحتاج إذن «الظهور فوق التطبيقات الأخرى» */
  async checkOverlay() { if (!this.canBubble() || APP !== 'captain') return; const ok = !!(await this.bubbleStatus()).allowed; if (ok !== this.overlayOk) { this.overlayOk = ok; try { App.mod && App.mod.refresh && App.mod.refresh(); } catch (e) { } } },
  async askOverlay() { try { await Capacitor.Plugins.BobBubble.request(); } catch (e) { } },
  wake() { if (!this.canBubble() || APP !== 'captain') return; Capacitor.Plugins.BobBubble.wake().catch(() => { }); },
  async askNotif() { try { const r = await this.LN.requestPermissions(); return r.display; } catch (e) { return 'denied'; } },
  /* إشعار جهاز حقيقي: دائماً للرنّة، ولغيرها لما يكون التطبيق بالخلفية */
  notify(e) {
    if (!this.on) return;
    if (e.kind === 'ring') return this.startRing(e);
    if (this.active) return; // البانر داخل التطبيق كافي
    const ch = e.kind === 'admin' ? 'admin' : 'trip_updates';
    this.LN.schedule({ notifications: [{ id: this.idOf(e.key), title: e.title, body: e.body, channelId: ch, sound: 'chime.wav', smallIcon: 'ic_stat_q', iconColor: '#0C5235', autoCancel: true }] }).catch(() => { });
  },
  /* رنّة طلب الرحلة: نعيد نشر نفس الإشعار كل 4 ثواني حتى ترن الرنّة مرة ثانية، لحد ما يقبل أو يرفض */
  ringOn: false,
  startRing(e) {
    this.ringE = e; if (this.ringOn) return; this.ringOn = true;
    const post = () => this.LN.schedule({ notifications: [{ id: this.RING_ID, title: e.title, body: e.body, channelId: 'ride_requests', sound: 'ring.wav', smallIcon: 'ic_stat_q', iconColor: '#0C5235', ongoing: true, autoCancel: true }] }).catch(() => { });
    if (!this.active) { post(); this.wake(); }
    this.ringIv = setInterval(() => { if (!this.active) post(); }, 4000);
  },
  cancelRing() { this.LN && this.LN.cancel({ notifications: [{ id: this.RING_ID }] }).catch(() => { }); },
  stopRing() { if (!this.on || !this.ringOn) return; this.ringOn = false; clearInterval(this.ringIv); this.cancelRing(); },
  /* تذكير الكابتن: إذا كان نشطاً وطلع من التطبيق، نجدول تذكيرات من نظام الجوال (بتوصل حتى لو التطبيق مسكّر) */
  REM_IDS: [8001, 8002, 8003, 8004, 8005, 8006, 8007, 8008],
  async scheduleCaptainReminders() {
    const a = AUTO_N(), me = App.me && App.me(); if (!this.on || APP !== 'captain' || !a.capRemind || !me || !me.online || me.status !== 'active') return this.cancelCaptainReminders();
    const every = Math.max(5, a.capEvery || 15) * 60000, t0 = Date.now();
    await this.LN.schedule({ notifications: this.REM_IDS.map((id, i) => ({ id, title: 'BOB CAR', body: 'يرجى فتح تطبيق BOB CAR لاستقبال الطلبات.', channelId: 'admin', sound: 'chime.wav', smallIcon: 'ic_stat_q', iconColor: '#0C5235', schedule: { at: new Date(t0 + every * (i + 1)), allowWhileIdle: true } })) }).catch(() => { });
  },
  cancelCaptainReminders() { if (this.on) this.LN.cancel({ notifications: this.REM_IDS.map(id => ({ id })) }).catch(() => { }); },
  /* حملة الركاب التسويقية: إشعار يومي بالأوقات اللي بتحددها الإدارة */
  MKT_IDS: [9001, 9002, 9003],
  async syncMarketing() {
    if (!this.on || APP !== 'rider') return;
    await this.LN.cancel({ notifications: this.MKT_IDS.map(id => ({ id })) }).catch(() => { });
    const a = AUTO_N(), me = App.me && App.me(); if (!a.riderMkt || !me || me.mktOptIn === false) return;
    const mine = DB.data.trips.filter(t => t.riderId === me.id && t.status === 'completed');
    if (a.mktTarget === 'new' && mine.length) return;
    if (a.mktTarget === 'inactive' && mine.some(t => (t.endAt || t.createdAt) > Date.now() - 7 * DAY)) return;
    const times = String(a.mktTimes || '18:00').split(',').slice(0, 3);
    await this.LN.schedule({ notifications: times.map((tm, i) => { const [h, m] = tm.split(':').map(Number); return { id: this.MKT_IDS[i], title: a.mktTitle, body: a.mktBody, channelId: 'admin', sound: 'chime.wav', smallIcon: 'ic_stat_q', iconColor: '#0C5235', schedule: { on: { hour: h, minute: m }, allowWhileIdle: true } }; }) }).catch(() => { });
  },
  /* الكابتن متصل: خدمة بالخلفية + موقع GPS (حتى لو الشاشة مقفولة) */
  async captainOnline(on) {
    if (!this.on || !this.BG) return;
    try {
      if (on && !this.watcher) {
        this.watcher = await this.BG.addWatcher({ backgroundTitle: 'BOB CAR كابتن: أنت متصل', backgroundMessage: 'بتستقبل طلبات الرحلات الآن', requestPermissions: true, stale: false, distanceFilter: 15 }, (loc, err) => {
          if (err) { if (err.code === 'NOT_AUTHORIZED') toast('اسمح للتطبيق باستخدام الموقع دائماً حتى تستقبل الطلبات', 'bad'); return; }
          if (!loc) return; const p = { lat: loc.latitude, lng: loc.longitude }; if (loc.bearing != null) p.h = loc.bearing; App.gps = p;
          DB.tx(db => { const u = db.users.find(x => x.id === App.uid); if (u) { u.loc = p; u.lastSeen = now(); } });
        });
      } else if (!on && this.watcher) { await this.BG.removeWatcher({ id: this.watcher }); this.watcher = null; this.cancelCaptainReminders(); }
    } catch (e) { console.warn('background', e); }
  },
};
window.Native = Native; // حتى باقي ملفات التطبيق تشوفه (window.Native)
if (Native.on) {
  // ربط مع نظام الإشعارات الموجود بالتطبيق
  const show = Notify.show.bind(Notify), stop = Notify.stopRing.bind(Notify);
  Notify.show = e => { show(e); Native.notify(e); };
  Notify.stopRing = () => { stop(); Native.stopRing(); };
  Notify.enable = async () => { await Native.init(); toast('تم تفعيل الإشعارات', 'ok'); };
  document.addEventListener('DOMContentLoaded', () => Native.init());
  // متابعة حالة "متصل" عند الكابتن لتشغيل الخدمة بالخلفية
  setInterval(() => { const me = App.me && App.me(); if (APP === 'captain') Native.captainOnline(!!(me && me.online)); }, 2000);
}
