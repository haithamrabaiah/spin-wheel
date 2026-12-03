"""تخصيص مشاريع Android و iOS لتطبيقي QCAR (الراكب والكابتن):
الأيقونات، شاشة البداية، أصوات الإشعارات (رنّة الكابتن)، الاسم، والصلاحيات.
التشغيل: python3 customize.py   (بعد npx cap add android/ios)"""
import os, re, json, wave, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = '/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf'
LIME, BLACK, WHITE = (228, 255, 26), (0, 0, 0), (255, 255, 255)
APPS = {
    'rider':   {'name': 'QCAR',       'bg': LIME,  'fg': BLACK, 'label': 'CAR'},
    'captain': {'name': 'QCAR كابتن', 'bg': BLACK, 'fg': LIME,  'label': 'CAPTAIN'},
}

def font(sz): return ImageFont.truetype(FONT, int(sz))

def q_icon(size, bg, fg, label, scale=1.0, transparent=False, round_=False):
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0) if transparent else bg + (255,))
    if round_:
        m = Image.new('L', (size, size), 0); ImageDraw.Draw(m).ellipse([0, 0, size - 1, size - 1], fill=255)
        im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); im.paste(bg + (255,), (0, 0), m)
    d = ImageDraw.Draw(im); f = font(size * .6 * scale)
    bb = d.textbbox((0, 0), 'Q', font=f); w, h = bb[2] - bb[0], bb[3] - bb[1]
    d.text(((size - w) / 2 - bb[0], (size - h) / 2 - bb[1] - size * .04 * scale), 'Q', font=f, fill=fg)
    if label:
        f2 = font(size * .12 * scale); bb = d.textbbox((0, 0), label, font=f2)
        d.text(((size - (bb[2] - bb[0])) / 2 - bb[0], size / 2 + size * .27 * scale), label, font=f2, fill=fg)
    return im

def splash(w, h, cfg):
    im = Image.new('RGB', (w, h), BLACK); s = min(w, h) * .32
    ic = q_icon(int(s), cfg['bg'], cfg['fg'], cfg['label']).convert('RGB')
    m = Image.new('L', ic.size, 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, ic.size[0] - 1, ic.size[1] - 1], radius=int(s * .22), fill=255)
    im.paste(ic, ((w - ic.size[0]) // 2, (h - ic.size[1]) // 2), m); return im

def stat_icon(size):  # أيقونة الإشعار الصغيرة: أبيض على شفاف
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im); f = font(size * .95)
    bb = d.textbbox((0, 0), 'Q', font=f); d.text(((size - (bb[2] - bb[0])) / 2 - bb[0], (size - (bb[3] - bb[1])) / 2 - bb[1] - size * .05), 'Q', font=f, fill=WHITE + (255,))
    return im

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
            q_icon(F, cfg['bg'], cfg['fg'], cfg['label'], scale=.62, transparent=True).save(f'{res}/mipmap-{d}/ic_launcher_foreground.png')
            os.makedirs(f'{res}/drawable-{d}', exist_ok=True); stat_icon(S).save(f'{res}/drawable-{d}/ic_stat_q.png')
        write(f'{res}/values/ic_launcher_background.xml', f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#{"%02X%02X%02X" % cfg["bg"]}</color>\n</resources>\n')
        for p in glob.glob(f'{res}/drawable*/splash.png'):
            w, h = Image.open(p).size; splash(w, h, cfg).save(p)
        os.makedirs(f'{res}/raw', exist_ok=True); wav(f'{res}/raw/ring.wav', ring_wav()); wav(f'{res}/raw/chime.wav', chime_wav())
        strings = f'''<?xml version='1.0' encoding='utf-8'?>
<resources>
    <string name="app_name">{cfg['name']}</string>
    <string name="title_activity_main">{cfg['name']}</string>
    <string name="package_name">com.qcar.{app}</string>
    <string name="custom_url_scheme">com.qcar.{app}</string>
    <string name="capacitor_background_geolocation_notification_channel_name">الاتصال بالخلفية</string>
    <string name="capacitor_background_geolocation_notification_icon">drawable/ic_stat_q</string>
    <string name="capacitor_background_geolocation_notification_color">#E4FF1A</string>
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
    print('customized', app)
