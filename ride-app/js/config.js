/* ضع مفتاح Google Maps JavaScript API هنا (أو أدخله من لوحة الإدارة ← إعدادات الأجرة).
   فعّل في Google Cloud: Maps JavaScript API و Directions API و Places API و Geocoding API،
   وقيّد المفتاح على نطاق موقعك. بدون مفتاح تعمل خريطة بديلة مرسومة. */
window.QCAR_CONFIG = {
  googleMapsKey: '',
  // سيرفر BOB CAR (Firebase، الخطة المجانية). هالقيم عامة وبتنحط جوا التطبيق، والحماية من قواعد Firestore.
  firebase: {
    apiKey: 'AIzaSyC8EwxKyiuzDixcGp7pJjmcv5gVEiJf3n8',
    authDomain: 'bobcar-83f04.firebaseapp.com',
    projectId: 'bobcar-83f04',
    storageBucket: 'bobcar-83f04.firebasestorage.app',
    messagingSenderId: '226322629771',
    appId: '1:226322629771:web:08146c2f10e6d60190408e',
  },
};
