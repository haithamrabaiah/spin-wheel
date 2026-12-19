"""تخصيص مشاريع Android و iOS لتطبيقي BOB CAR (الراكب والكابتن):
الأيقونات، شاشة البداية، أصوات الإشعارات (رنّة الكابتن)، الاسم، والصلاحيات.
التشغيل: python3 customize.py   (بعد npx cap add android/ios)"""
import os, re, json, wave, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import brand  # شعار BOB CAR الرسمي

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = '/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf'
LIME, BLACK, WHITE = (228, 255, 26), (0, 0, 0), (255, 255, 255)
APPS = {
    'rider':   {'name': 'BOB CAR',       'bg': brand.IVORY, 'fg': brand.CHARCOAL, 'label': ''},
    'captain': {'name': 'BOB CAR كابتن', 'bg': brand.CHARCOAL, 'fg': brand.IVORY, 'label': ''},
}

def font(sz): return ImageFont.truetype(FONT, int(sz))

def q_icon(size, bg, fg, label='', scale=1.0, transparent=False, round_=False):
    """أيقونة من شعار BOB CAR الرسمي (brand.py)."""
    return brand.compose(size, bg, fg, scale=scale, transparent=transparent, round_=round_)

def splash(w, h, cfg):
    im = Image.new('RGB', (w, h), brand.IVORY); s = int(min(w, h) * .34)
    ic = brand.compose(s, cfg['bg'], cfg['fg']).convert('RGB')
    m = Image.new('L', (s, s), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * .22), fill=255)
    im.paste(ic, ((w - s) // 2, (h - s) // 2), m); return im

def stat_icon(size):  # أيقونة الإشعار الصغيرة: علامة الشعار بيضاء على شفاف
    return brand.compose(size, (0, 0, 0), (255, 255, 255), scale=1.0, transparent=True, short=True)


# ---------- كود أصلي: العلامة المائية بشاشة التطبيقات المفتوحة + الأيقونة العائمة (أندرويد) ----------
MAIN_ACTIVITY = """package PKG;

import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ImageView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private View cover;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BubblePlugin.class);
        super.onCreate(savedInstanceState);
        wakeFor(getIntent());
    }

    // طلب رحلة جديد والتطبيق مسكّر: التطبيق بيفتح لحاله فوق شاشة القفل وبيضوّي الشاشة
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        wakeFor(intent);
    }

    private void wakeFor(Intent i) {
        if (i == null || !i.getBooleanExtra("bobOffer", false)) return;
        i.removeExtra("bobOffer");
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    private void unwake() {
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(false); setTurnScreenOn(false); }
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    // لما يطلع المستخدم من التطبيق: شعار BOB CAR يغطي الشاشة (هو اللي بيبين بقائمة التطبيقات المفتوحة)
    @Override
    public void onPause() {
        super.onPause();
        if (cover == null) {
            ImageView v = new ImageView(this);
            v.setImageResource(R.drawable.splash);
            v.setScaleType(ImageView.ScaleType.CENTER_CROP);
            v.setBackgroundColor(Color.WHITE);
            ((ViewGroup) getWindow().getDecorView()).addView(v, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            cover = v;
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        if (cover != null) {
            ((ViewGroup) getWindow().getDecorView()).removeView(cover);
            cover = null;
        }
        Bubble.hide(this);
    }

    // لما يروح على الشاشة الرئيسية: الأيقونة العائمة (إذا مفعّلة ومسموحة)
    @Override
    public void onStop() {
        super.onStop();
        unwake();
        Bubble.show(this);
    }

    @Override
    public void onDestroy() {
        Bubble.hide(this);
        super.onDestroy();
    }
}
"""

BUBBLE = """package PKG;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.ImageView;

/** أيقونة BOB CAR العائمة فوق الشاشة الرئيسية: دائرة بحلقة خضرا ونقطة حالة (متصل). كبسة بترجعك للتطبيق، وبتقدر تسحبها. */
public final class Bubble {
    private static View view;
    private static View dot;

    private Bubble() {}

    static boolean allowed(Context c) { return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(c); }

    private static SharedPreferences prefs(Context c) { return c.getApplicationContext().getSharedPreferences("bobcar", Context.MODE_PRIVATE); }

    static boolean enabled(Context c) { return prefs(c).getBoolean("bubble", false); }

    static void setEnabled(Context c, boolean on) {
        prefs(c).edit().putBoolean("bubble", on).apply();
        if (!on) hide(c);
    }

    /** النقطة الخضرا: الكابتن متصل، أو الراكب عنده رحلة شغّالة */
    static void setOnline(Context c, boolean on) {
        prefs(c).edit().putBoolean("online", on).apply();
        if (dot != null) dot.setVisibility(on ? View.VISIBLE : View.GONE);
    }

    private static GradientDrawable circle(int fill, int stroke, int width) {
        GradientDrawable g = new GradientDrawable();
        g.setShape(GradientDrawable.OVAL);
        g.setColor(fill);
        g.setStroke(width, stroke);
        return g;
    }

    static void show(Context ctx) {
        final Context c = ctx.getApplicationContext();
        if (view != null || !enabled(c) || !allowed(c)) return;
        final WindowManager wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
        if (wm == null) return;
        final DisplayMetrics dm = c.getResources().getDisplayMetrics();
        final float d = dm.density;
        final int size = (int) (54 * d), pad = (int) (6 * d);
        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        final WindowManager.LayoutParams lp = new WindowManager.LayoutParams(size, size, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT);
        lp.gravity = Gravity.TOP | Gravity.START;
        lp.x = pad;
        lp.y = (int) (dm.heightPixels * 0.62f);

        final FrameLayout box = new FrameLayout(c);
        ImageView iv = new ImageView(c);
        int ring = (int) (3 * d), inner = size - (int) (6 * d);
        iv.setImageResource(R.mipmap.ic_launcher_round);
        iv.setScaleType(ImageView.ScaleType.FIT_CENTER);
        iv.setBackground(circle(Color.WHITE, Color.parseColor("#0C5235"), ring));
        iv.setPadding(ring, ring, ring, ring);
        iv.setContentDescription("BOB CAR");
        FrameLayout.LayoutParams ip = new FrameLayout.LayoutParams(inner, inner, Gravity.CENTER);
        box.addView(iv, ip);
        dot = new View(c);
        dot.setBackground(circle(Color.parseColor("#22C55E"), Color.WHITE, (int) (2 * d)));
        int ds = (int) (14 * d);
        box.addView(dot, new FrameLayout.LayoutParams(ds, ds, Gravity.TOP | Gravity.START));
        dot.setVisibility(prefs(c).getBoolean("online", false) ? View.VISIBLE : View.GONE);
        if (Build.VERSION.SDK_INT >= 21) box.setElevation(6 * d);

        box.setOnTouchListener(new View.OnTouchListener() {
            int sx, sy; float tx, ty; boolean moved;
            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        sx = lp.x; sy = lp.y; tx = e.getRawX(); ty = e.getRawY(); moved = false;
                        v.setAlpha(0.85f);
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        int dx = (int) (e.getRawX() - tx), dy = (int) (e.getRawY() - ty);
                        if (Math.abs(dx) + Math.abs(dy) > 12 * d) moved = true;
                        lp.x = sx + dx; lp.y = sy + dy;
                        try { wm.updateViewLayout(v, lp); } catch (Exception ignored) {}
                        return true;
                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL:
                        v.setAlpha(1f);
                        if (!moved && e.getActionMasked() == MotionEvent.ACTION_UP) {
                            Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
                            if (open != null) {
                                open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
                                c.startActivity(open);
                            }
                        } else {
                            lp.x = lp.x + size / 2 < dm.widthPixels / 2 ? pad : dm.widthPixels - size - pad;
                            try { wm.updateViewLayout(v, lp); } catch (Exception ignored) {}
                        }
                        return true;
                    default:
                        return false;
                }
            }
        });
        try { wm.addView(box, lp); view = box; } catch (Exception e) { view = null; dot = null; }
    }

    /** طلب رحلة جديد: نضوّي الشاشة ونفتح التطبيق على الطلب (بيحتاج إذن «الظهور فوق التطبيقات») */
    @SuppressWarnings("deprecation")
    static boolean wake(Context ctx) {
        final Context c = ctx.getApplicationContext();
        try {
            PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
            if (pm != null) pm.newWakeLock(PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP | PowerManager.ON_AFTER_RELEASE, "bobcar:offer").acquire(10000);
        } catch (Exception ignored) {}
        final Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (open == null) return false;
        open.putExtra("bobOffer", true);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        new Handler(Looper.getMainLooper()).post(new Runnable() {
            @Override
            public void run() {
                // أندرويد 15 وأحدث: لازم يكون في نافذة عائمة ظاهرة عشان يسمح يفتح التطبيق من الخلفية، فبنحط نقطة شفافة صغيرة للحظة
                View pixel = null;
                final WindowManager wm = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
                if (view == null && allowed(c) && wm != null) {
                    try {
                        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
                        WindowManager.LayoutParams lp = new WindowManager.LayoutParams(1, 1, type,
                                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE, PixelFormat.TRANSLUCENT);
                        lp.gravity = Gravity.TOP | Gravity.START;
                        pixel = new View(c);
                        wm.addView(pixel, lp);
                    } catch (Exception e) { pixel = null; }
                }
                try { c.startActivity(open); } catch (Exception ignored) {}
                final View px = pixel;
                if (px != null) new Handler(Looper.getMainLooper()).postDelayed(new Runnable() {
                    @Override
                    public void run() { try { wm.removeView(px); } catch (Exception ignored) {} }
                }, 3000);
            }
        });
        return true;
    }

    static void hide(Context ctx) {
        if (view == null) return;
        WindowManager wm = (WindowManager) ctx.getApplicationContext().getSystemService(Context.WINDOW_SERVICE);
        try { if (wm != null) wm.removeView(view); } catch (Exception ignored) {}
        view = null; dot = null;
    }
}
"""

BUBBLE_PLUGIN = """package PKG;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** واجهة الأيقونة العائمة للتطبيق: Capacitor.Plugins.BobBubble */
@CapacitorPlugin(name = "BobBubble")
public class BubblePlugin extends Plugin {
    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        r.put("allowed", Bubble.allowed(getContext()));
        r.put("enabled", Bubble.enabled(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void request(PluginCall call) {
        if (!Bubble.allowed(getContext()) && Build.VERSION.SDK_INT >= 23) {
            Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        }
        call.resolve();
    }

    @PluginMethod
    public void wake(PluginCall call) {
        JSObject r = new JSObject();
        r.put("ok", Bubble.wake(getContext()));
        r.put("allowed", Bubble.allowed(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void setOnline(PluginCall call) {
        Bubble.setOnline(getContext(), Boolean.TRUE.equals(call.getBoolean("on", false)));
        call.resolve();
    }

    @PluginMethod
    public void setEnabled(PluginCall call) {
        Bubble.setEnabled(getContext(), Boolean.TRUE.equals(call.getBoolean("on", true)));
        call.resolve();
    }
}
"""

IOS_COVER = """
    // لما يطلع المستخدم من التطبيق: شعار BOB CAR يغطي الشاشة (هو اللي بيبين بقائمة التطبيقات المفتوحة)
    func sceneWillResignActive(_ scene: UIScene) {
        guard let w = window, w.viewWithTag(9911) == nil else { return }
        let cover = UIImageView(frame: w.bounds)
        cover.image = UIImage(named: "Splash")
        cover.contentMode = .scaleAspectFill
        cover.backgroundColor = .white
        cover.tag = 9911
        cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        w.addSubview(cover)
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        window?.viewWithTag(9911)?.removeFromSuperview()
    }
"""

# ---------- الأصوات ----------
SR = 44100
def wav(path, sig):
    sig = sig / max(1e-6, np.abs(sig).max()) * .98
    with wave.open(path, 'w') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((sig * 32767).astype(np.int16).tobytes())
def beep(buf, at, f, ln, kind, vol):
    st = int(at * SR); n = int((ln + .02) * SR); t = np.arange(n) / SR
    env = np.minimum(1, t / .01); tail = t > ln * .75; env[tail] *= np.exp(-(t[tail] - ln * .75) * 45)
    ph = 2 * np.pi * f * t
    w = np.sign(np.sin(ph)) * .8 if kind == 'square' else (2 / np.pi) * np.arcsin(np.sin(ph))
    buf[st:st + n] += (w * env * vol)[:len(buf) - st]
def ring_wav():  # رنّة الكابتن: عالية وحادة ومتكررة (~3 ثواني)
    b = np.zeros(int(3.1 * SR))
    for burst in range(2):
        for k in range(10): beep(b, burst * 1.5 + k * .11, 1046 if k % 2 else 1568, .1, 'square', .6)
    return b
def chime_wav():  # نغمة التحديثات والرسائل
    b = np.zeros(int(1.0 * SR))
    for i, f in enumerate([784, 988, 1175, 1568]): beep(b, i * .15, f, .2, 'triangle', .9); beep(b, i * .15, f * 2, .16, 'triangle', .2)
    return b

def write(p, s): os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'w').write(s)

for app, cfg in APPS.items():
    root = os.path.join(HERE, app)
    # ===================== Android =====================
    res = os.path.join(root, 'android/app/src/main/res')
    if os.path.isdir(res):
        for d, (L, F, S) in {'mdpi': (48, 108, 24), 'hdpi': (72, 162, 36), 'xhdpi': (96, 216, 48), 'xxhdpi': (144, 324, 72), 'xxxhdpi': (192, 432, 96)}.items():
            q_icon(L, cfg['bg'], cfg['fg'], cfg['label']).save(f'{res}/mipmap-{d}/ic_launcher.png')
            q_icon(L, cfg['bg'], cfg['fg'], cfg['label'], round_=True).save(f'{res}/mipmap-{d}/ic_launcher_round.png')
            q_icon(F, cfg['bg'], cfg['fg'], cfg['label'], scale=.6, transparent=True).save(f'{res}/mipmap-{d}/ic_launcher_foreground.png')
            os.makedirs(f'{res}/drawable-{d}', exist_ok=True); stat_icon(S).save(f'{res}/drawable-{d}/ic_stat_q.png')
        write(f'{res}/values/ic_launcher_background.xml', f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#{"%02X%02X%02X" % cfg["bg"]}</color>\n</resources>\n')
        for p in glob.glob(f'{res}/drawable*/splash.png'):
            w, h = Image.open(p).size; splash(w, h, cfg).save(p)
        os.makedirs(f'{res}/raw', exist_ok=True); wav(f'{res}/raw/ring.wav', ring_wav()); wav(f'{res}/raw/chime.wav', chime_wav())
        strings = f'''<?xml version='1.0' encoding='utf-8'?>
<resources>
    <string name="app_name">{cfg['name']}</string>
    <string name="title_activity_main">{cfg['name']}</string>
    <string name="package_name">com.bobcar.{app}</string>
    <string name="custom_url_scheme">com.bobcar.{app}</string>
    <string name="capacitor_background_geolocation_notification_channel_name">الاتصال بالخلفية</string>
    <string name="capacitor_background_geolocation_notification_icon">drawable/ic_stat_q</string>
    <string name="capacitor_background_geolocation_notification_color">#0C5235</string>
</resources>
'''
        write(f'{res}/values/strings.xml', strings)
        man = os.path.join(root, 'android/app/src/main/AndroidManifest.xml'); s = open(man).read()
        perms = ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'VIBRATE', 'POST_NOTIFICATIONS']
        if app == 'captain': perms += ['FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_LOCATION', 'WAKE_LOCK', 'CAMERA']
        for pm in perms:
            line = f'    <uses-permission android:name="android.permission.{pm}" />'
            if line not in s: s = s.replace('    <uses-permission android:name="android.permission.INTERNET" />', '    <uses-permission android:name="android.permission.INTERNET" />\n' + line)
        open(man, 'w').write(s)
    # ===================== iOS =====================
    ios = os.path.join(root, 'ios/App/App')
    if os.path.isdir(ios):
        ic = q_icon(1024, cfg['bg'], cfg['fg'], cfg['label']).convert('RGB')  # بدون شفافية (شرط Apple)
        ic.save(f'{ios}/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
        for p in glob.glob(f'{ios}/Assets.xcassets/Splash.imageset/*.png'):
            w, h = Image.open(p).size; splash(w, h, cfg).save(p)
        wav(f'{ios}/ring.wav', ring_wav()); wav(f'{ios}/chime.wav', chime_wav())
        # إضافة ملفات الصوت لمشروع Xcode (Resources)
        pbx = os.path.join(root, 'ios/App/App.xcodeproj/project.pbxproj'); s = open(pbx).read()
        for i, fn in enumerate(['ring.wav', 'chime.wav']):
            if f'/* {fn} */' in s: continue
            ref, bf = f'A0C0FFEE00000000000000{i:02d}', f'A0C0FFEE00000000000001{i:02d}'
            s = s.replace('/* Begin PBXBuildFile section */', f'/* Begin PBXBuildFile section */\n\t\t{bf} /* {fn} in Resources */ = {{isa = PBXBuildFile; fileRef = {ref} /* {fn} */; }};')
            s = s.replace('/* Begin PBXFileReference section */', f'/* Begin PBXFileReference section */\n\t\t{ref} /* {fn} */ = {{isa = PBXFileReference; lastKnownFileType = audio.wav; path = {fn}; sourceTree = "<group>"; }};')
            s = s.replace('\t\t\t\t50B271D01FEDC1A000F3C39B /* public */,', f'\t\t\t\t50B271D01FEDC1A000F3C39B /* public */,\n\t\t\t\t{ref} /* {fn} */,')
            s = s.replace('\t\t\t\t50B271D11FEDC1A000F3C39B /* public in Resources */,', f'\t\t\t\t50B271D11FEDC1A000F3C39B /* public in Resources */,\n\t\t\t\t{bf} /* {fn} in Resources */,')
        open(pbx, 'w').write(s)
        # Info.plist: الاسم والصلاحيات
        pl = os.path.join(ios, 'Info.plist'); s = open(pl).read()
        def setkey(s, key, val):
            if f'<key>{key}</key>' in s: return re.sub(rf'<key>{key}</key>\s*<(string|array)>.*?</\1>', f'<key>{key}</key>\n\t{val}', s, flags=re.S)
            return s.replace('</dict>\n</plist>', f'\t<key>{key}</key>\n\t{val}\n</dict>\n</plist>')
        s = setkey(s, 'CFBundleDisplayName', f'<string>{cfg["name"]}</string>')
        s = setkey(s, 'NSLocationWhenInUseUsageDescription', '<string>نستخدم موقعك لتحديد نقطة الانطلاق وإظهار السيارة على الخريطة</string>' if app == 'rider' else '<string>نستخدم موقعك حتى يشوفك الركاب وتوصلك الطلبات القريبة</string>')
        if app == 'captain':
            s = setkey(s, 'NSLocationAlwaysAndWhenInUseUsageDescription', '<string>حتى توصلك طلبات الرحلات وانت متصل حتى لو الشاشة مقفولة</string>')
            s = setkey(s, 'UIBackgroundModes', '<array>\n\t\t<string>location</string>\n\t</array>')
            s = setkey(s, 'NSCameraUsageDescription', '<string>لتصوير الهوية وأوراق السيارة عند التسجيل</string>')
            s = setkey(s, 'NSPhotoLibraryUsageDescription', '<string>لاختيار صور الهوية وأوراق السيارة عند التسجيل</string>')
        open(pl, 'w').write(s)

    # ===================== العلامة المائية والأيقونة العائمة =====================
    jdir = os.path.join(root, f'android/app/src/main/java/com/bobcar/{app}')
    if os.path.isdir(jdir):
        write(f'{jdir}/MainActivity.java', MAIN_ACTIVITY.replace('PKG', f'com.bobcar.{app}'))
        write(f'{jdir}/Bubble.java', BUBBLE.replace('PKG', f'com.bobcar.{app}'))
        write(f'{jdir}/BubblePlugin.java', BUBBLE_PLUGIN.replace('PKG', f'com.bobcar.{app}'))
        man = os.path.join(root, 'android/app/src/main/AndroidManifest.xml'); s2 = open(man).read()
        line = '    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />'
        if line not in s2: s2 = s2.replace('    <uses-permission android:name="android.permission.INTERNET" />', '    <uses-permission android:name="android.permission.INTERNET" />\n' + line)
        open(man, 'w').write(s2)
    sd = os.path.join(root, 'ios/App/App/SceneDelegate.swift')
    if os.path.isfile(sd):
        s2 = open(sd).read()
        if 'sceneWillResignActive' not in s2:
            s2 = s2.rstrip()[:-1].rstrip() + '\n' + IOS_COVER + '}\n'
            open(sd, 'w').write(s2)
    print('customized', app)
