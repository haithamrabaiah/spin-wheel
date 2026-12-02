/* ===== طبقة التطبيق الأصلي (Android / iPhone) عبر Capacitor =====
   - إشعارات الجهاز الحقيقية بقنوات صوت خاصة (رنّة طلب الرحلة عالية ومتكررة)
   - تشغيل الكابتن بالخلفية وهو متصل (إشعار ثابت + موقع GPS)
   تشتغل فقط داخل التطبيق الأصلي، وبالمتصفح ما بتعمل شي */
const Native = {
  on: !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()),
  active: true, ready: false, RING_ID: 7001, watcher: null,
  get LN() { return Capacitor.Plugins.LocalNotifications; },
  get BG() { return Capacitor.Plugins.BackgroundGeolocation; },
  idOf(key) { let h = 0; for (const c of String(key)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h % 2000000000) + 10000; },
  async init() {
    if (!this.on || this.ready) return; this.ready = true;
    document.documentElement.classList.add('native');
    try {
      await this.LN.requestPermissions();
      if (Capacitor.getPlatform() === 'android') {
        await this.LN.createChannel({ id: 'ride_requests', name: 'طلبات الرحلات', description: 'رنّة عالية لطلب رحلة جديد', importance: 5, visibility: 1, sound: 'ring.wav', vibration: true, lights: true, lightColor: '#E4FF1A' });
        await this.LN.createChannel({ id: 'trip_updates', name: 'تحديثات الرحلة والرسائل', description: 'قبول الطلب، وصول الكابتن، الرسائل', importance: 4, visibility: 1, sound: 'chime.wav', vibration: true });
        await this.LN.createChannel({ id: 'admin', name: 'إشعارات QCAR', description: 'عروض وتنبيهات من الإدارة', importance: 4, visibility: 1, sound: 'chime.wav', vibration: true });
      }
    } catch (e) { console.warn('notifications', e); }
    try { Capacitor.Plugins.App.addListener('appStateChange', s => { this.active = s.isActive; if (s.isActive) this.cancelRing(); }); } catch (e) { }
  },
  /* إشعار جهاز حقيقي: دائماً للرنّة، ولغيرها لما يكون التطبيق بالخلفية */
  notify(e) {
    if (!this.on) return;
    if (e.kind === 'ring') return this.startRing(e);
    if (this.active) return; // البانر داخل التطبيق كافي
    const ch = e.kind === 'admin' ? 'admin' : 'trip_updates';
    this.LN.schedule({ notifications: [{ id: this.idOf(e.key), title: e.title, body: e.body, channelId: ch, sound: 'chime.wav', smallIcon: 'ic_stat_q', iconColor: '#E4FF1A', autoCancel: true }] }).catch(() => { });
  },
  /* رنّة طلب الرحلة: نعيد نشر نفس الإشعار كل 4 ثواني حتى ترن الرنّة مرة ثانية، لحد ما يقبل أو يرفض */
  ringOn: false,
  startRing(e) {
    this.ringE = e; if (this.ringOn) return; this.ringOn = true;
    const post = () => this.LN.schedule({ notifications: [{ id: this.RING_ID, title: e.title, body: e.body, channelId: 'ride_requests', sound: 'ring.wav', smallIcon: 'ic_stat_q', iconColor: '#E4FF1A', ongoing: true, autoCancel: true }] }).catch(() => { });
    if (!this.active) post();
    this.ringIv = setInterval(() => { if (!this.active) post(); }, 4000);
  },
  cancelRing() { this.LN && this.LN.cancel({ notifications: [{ id: this.RING_ID }] }).catch(() => { }); },
  stopRing() { if (!this.on || !this.ringOn) return; this.ringOn = false; clearInterval(this.ringIv); this.cancelRing(); },
  /* الكابتن متصل: خدمة بالخلفية + موقع GPS (حتى لو الشاشة مقفولة) */
  async captainOnline(on) {
    if (!this.on || !this.BG) return;
    try {
      if (on && !this.watcher) {
        this.watcher = await this.BG.addWatcher({ backgroundTitle: 'QCAR كابتن: أنت متصل', backgroundMessage: 'بتستقبل طلبات الرحلات الآن', requestPermissions: true, stale: false, distanceFilter: 15 }, (loc, err) => {
          if (err) { if (err.code === 'NOT_AUTHORIZED') toast('اسمح للتطبيق باستخدام الموقع دائماً حتى تستقبل الطلبات', 'bad'); return; }
          if (!loc) return; const p = { lat: loc.latitude, lng: loc.longitude }; if (loc.bearing != null) p.h = loc.bearing; App.gps = p;
          DB.tx(db => { const u = db.users.find(x => x.id === App.uid); if (u) { u.loc = p; u.lastSeen = now(); } });
        });
      } else if (!on && this.watcher) { await this.BG.removeWatcher({ id: this.watcher }); this.watcher = null; }
    } catch (e) { console.warn('background', e); }
  },
};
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
