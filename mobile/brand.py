"""شعار BOB CAR: كلمة BOB بخط عريض و CAR تحتها، بألوان الهوية (فحمي وعاجي).
يرسم القناع بدقة عالية ثم يركّبه على أي خلفية ولون."""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
CHARCOAL = (45, 45, 45)     # #2D2D2D
IVORY = (248, 245, 242)     # #F8F5F2
SERIF = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
SANS = '/usr/share/fonts/opentype/inter/Inter-Bold.otf'
_MASKS = {}

def _fit(draw, text, path, max_w, max_h):
    sz = 10
    while True:
        f = ImageFont.truetype(path, sz + 4); b = draw.textbbox((0, 0), text, font=f)
        if b[2] - b[0] > max_w or b[3] - b[1] > max_h: break
        sz += 4
    return ImageFont.truetype(path, sz)

def mark_mask(size=2048, short=False):
    """قناع الشعار (أبيض = الكتابة). short=True: حرف B لوحده (للأيقونات الصغيرة جداً)."""
    key = (size, short)
    if key not in _MASKS:
        m = Image.new('L', (size, size), 0); d = ImageDraw.Draw(m)
        if short:
            f = _fit(d, 'B', SERIF, size * .62, size * .62); b = d.textbbox((0, 0), 'B', font=f)
            d.text(((size - (b[2] - b[0])) / 2 - b[0], (size - (b[3] - b[1])) / 2 - b[1]), 'B', font=f, fill=255)
        else:
            f1 = _fit(d, 'BOB', SERIF, size * .70, size * .34); b1 = d.textbbox((0, 0), 'BOB', font=f1)
            f2 = ImageFont.truetype(SANS, int((b1[3] - b1[1]) * .34))
            sp = int(size * .035); w2 = sum(d.textbbox((0, 0), ch, font=f2)[2] - d.textbbox((0, 0), ch, font=f2)[0] for ch in 'CAR') + sp * 2
            b2 = d.textbbox((0, 0), 'CAR', font=f2); h1, h2 = b1[3] - b1[1], b2[3] - b2[1]; gap = int(size * .045)
            y1 = (size - (h1 + gap + h2)) / 2
            d.text(((size - (b1[2] - b1[0])) / 2 - b1[0], y1 - b1[1]), 'BOB', font=f1, fill=255)
            x = (size - w2) / 2; y2 = y1 + h1 + gap
            for ch in 'CAR':
                bb = d.textbbox((0, 0), ch, font=f2); d.text((x - bb[0], y2 - b2[1]), ch, font=f2, fill=255); x += bb[2] - bb[0] + sp
        _MASKS[key] = m
    return _MASKS[key]

def compose(size, bg, fg, scale=1.0, transparent=False, round_=False, short=False):
    """الشعار على خلفية bg بلون fg. scale < 1 يصغّر الشعار (لمنطقة الأمان بالأيقونات)."""
    m = mark_mask(2048, short)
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

# ألوان كل تطبيق: الراكب فحمي وكتابة عاجية، الكابتن عكسه، الإدارة فحمي أغمق
THEMES = {'rider': (CHARCOAL, IVORY), 'captain': (IVORY, CHARCOAL), 'admin': ((30, 30, 30), IVORY)}

if __name__ == '__main__':
    out = os.path.join(HERE, '..', 'ride-app', 'icons')
    for app, (bg, fg) in THEMES.items():
        for s in (192, 512): compose(s, bg, fg).convert('RGB').save(f'{out}/{app}-{s}.png')
        compose(512, bg, fg, scale=.78).convert('RGB').save(f'{out}/{app}-maskable-512.png')
        compose(180, bg, fg).convert('RGB').save(f'{out}/{app}-apple-180.png')
    compose(1024, CHARCOAL, IVORY).convert('RGB').save(f'{out}/qcar-logo.png')          # الشعار الكامل
    print('web icons done')
