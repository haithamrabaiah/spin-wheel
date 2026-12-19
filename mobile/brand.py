"""شعار Q CAR الرسمي (من صورة الشعار اللي بعتها صاحب التطبيق): حرف Q وجنبه CAR.
الألوان: الأصفر الفسفوري #E8FB54 والفحمي #222022. القناع محفوظ بـ qcar-mask.png."""
import os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
LIME = (232, 251, 84)       # #E8FB54
CHARCOAL = (34, 32, 34)     # #222022
IVORY = LIME                # (اسم قديم: لون الخلفية الفاتح)
_MASKS = {}

def mark_mask(size=2048, short=False):
    """قناع الشعار (أبيض = الشعار). short=True: حرف Q لوحده (للأيقونات الصغيرة جداً)."""
    key = (size, short)
    if key not in _MASKS:
        m = Image.open(os.path.join(HERE, 'qcar-mask-q.png' if short else 'qcar-mask.png')).convert('L')
        _MASKS[key] = m if m.size == (size, size) else m.resize((size, size), Image.LANCZOS)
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

# ألوان كل تطبيق: الراكب أصفر والشعار فحمي (زي الشعار الأصلي)، الكابتن والإدارة عكسه
THEMES = {'rider': (LIME, CHARCOAL), 'captain': (CHARCOAL, LIME), 'admin': (CHARCOAL, LIME)}

if __name__ == '__main__':
    out = os.path.join(HERE, '..', 'ride-app', 'icons')
    for app, (bg, fg) in THEMES.items():
        for s in (192, 512): compose(s, bg, fg).convert('RGB').save(f'{out}/{app}-{s}.png')
        compose(512, bg, fg, scale=.78).convert('RGB').save(f'{out}/{app}-maskable-512.png')
        compose(180, bg, fg).convert('RGB').save(f'{out}/{app}-apple-180.png')
    compose(1024, LIME, CHARCOAL).convert('RGB').save(f'{out}/qcar-logo.png')          # الشعار الكامل
    print('web icons done')
