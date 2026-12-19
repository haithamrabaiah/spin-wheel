# BOB CAR: تطبيقات Android و iPhone

تطبيقين أصليين مبنيين بـ [Capacitor](https://capacitorjs.com) من نفس كود `ride-app`:

| المجلد | التطبيق | المعرّف |
|---|---|---|
| `rider/` | **BOB CAR** (الركاب) | `com.bobcar.rider` |
| `captain/` | **BOB CAR كابتن** (الكباتن) | `com.bobcar.captain` |

## شو بيضيف التطبيق الأصلي
- **رنّة طلب الرحلة عند الكابتن** عبر قناة إشعارات خاصة (`ride_requests`) بصوت `ring.wav` عالي، وبتتكرر كل 4 ثواني لحد ما يقبل أو يرفض، حتى لو التطبيق بالخلفية.
- **الكابتن متصل بالخلفية**: لما يكون «متصل» بيشتغل إشعار ثابت «BOB CAR كابتن: أنت متصل» وبيضل الموقع يتحدث والتطبيق شغال حتى لو الشاشة مقفولة (Android foreground service / iOS background location).
- إشعارات الجهاز للتحديثات والرسائل وإشعارات الإدارة بصوت `chime.wav`.
- أيقونات وشاشة بداية لكل تطبيق، وصلاحيات الموقع والإشعارات.

## البناء
تلقائياً: كل push بيبني ملفات APK عبر GitHub Actions (`.github/workflows/mobile.yml`) وبتنزلها من تبويب **Actions** ← آخر تشغيل ← **Artifacts**.

يدوياً:
```bash
cd mobile && npm install
npm run sync:captain            # أو sync:rider
cd captain/android && ./gradlew assembleDebug     # Android Studio / Android SDK
cd captain && npx cap open ios                    # iPhone: يحتاج Mac و Xcode
```
بعد أي تعديل على `ride-app` شغّل `npm run sync:rider` و `npm run sync:captain`.
لإعادة توليد الأيقونات والأصوات: `python3 customize.py`.

## للنشر على المتاجر
- **Google Play**: حساب مطوّر (رسوم لمرة واحدة) + توقيع APK/AAB بمفتاح خاص.
- **App Store**: حساب Apple Developer (اشتراك سنوي) + Mac مع Xcode للتوقيع والرفع.
- حتى تشتغل الطلبات بين جوالات مختلفة ولما التطبيق مسكّر تماماً، لازم خادم (مثل Firebase) و Push Notifications.
