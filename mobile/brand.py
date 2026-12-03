"""شعار QCAR: يستخرج علامة Q+CAR من صورة الشعار ويعيد رسمها بدقة عالية وحواف ناعمة،
ثم يعطي دوال لتركيبها على أي خلفية ولون. المصدر: ride-app/icons/qcar-logo-source.png"""
import os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', 'ride-app', 'icons', 'qcar-logo-source.png')
LOGO_LIME = (225, 243, 9)   # لون خلفية الشعار الأصلي
INK = (17, 17, 17)
_MASK = None

def mark_mask(size=2048):
    """قناع العلامة (أبيض = العلامة) بحجم size، مأخوذ من الشعار ومكبّر بحواف حادة."""
    global _MASK
    if _MASK is None or _MASK.size[0] != size:
        im = Image.open(SRC).convert('L')
        big = im.resize((size, size), Image.LANCZOS)
        a = np.asarray(big).astype(np.float32)
        # العلامة غامقة والخلفية فاتحة: نحول لقناع وننعّم الحافة (بديل عن رسم متجه)
        t = np.clip((170 - a) / 60, 0, 1)
        t = t * t * (3 - 2 * t)
        _MASK = Image.fromarray((t * 255).astype(np.uint8), 'L')
    return _MASK

def compose(size, bg, fg, scale=1.0, transparent=False, round_=False):
    """الشعار على خلفية bg بلون fg. scale < 1 يصغّر العلامة (لمنطقة الأمان بالأيقونات)."""
    m = mark_mask(2048)
    inner = int(size * scale)
    mm = m.resize((inner, inner), Image.LANCZOS)
    canvas = Image.new('L', (size, size), 0); canvas.paste(mm, ((size - inner) // 2, (size - inner) // 2))
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0) if transparent else bg + (255,))
    if round_:
        from PIL import ImageDraw
        c = Image.new('L', (size, size), 0); ImageDraw.Draw(c).ellipse([0, 0, size - 1, size - 1], fill=255)
        out = Image.new('RGBA', (size, size), (0, 0, 0, 0)); out.paste(bg + (255,), (0, 0), c)
    out.paste(Image.new('RGBA', (size, size), fg + (255,)), (0, 0), canvas)
    return out

# ألوان كل تطبيق: الراكب = الشعار الأصلي، الكابتن = نفس الشعار معكوس (خلفية سوداء وعلامة ليمونية)
THEMES = {'rider': (LOGO_LIME, INK), 'captain': (INK, LOGO_LIME), 'admin': ((30, 30, 30), LOGO_LIME)}

if __name__ == '__main__':
    out = os.path.join(HERE, '..', 'ride-app', 'icons')
    for app, (bg, fg) in THEMES.items():
        for s in (192, 512): compose(s, bg, fg).convert('RGB').save(f'{out}/{app}-{s}.png')
        compose(512, bg, fg, scale=.78).convert('RGB').save(f'{out}/{app}-maskable-512.png')
        compose(180, bg, fg).convert('RGB').save(f'{out}/{app}-apple-180.png')
    compose(1024, LOGO_LIME, INK).convert('RGB').save(f'{out}/qcar-logo.png')          # الشعار الكامل
    compose(512, (0, 0, 0), INK, transparent=True).save(f'{out}/qcar-mark-black.png')  # العلامة لوحدها
    compose(512, (0, 0, 0), LOGO_LIME, transparent=True).save(f'{out}/qcar-mark-lime.png')
    print('web icons done')
