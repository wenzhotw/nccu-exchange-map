import json, sys
from PIL import Image, ImageDraw
W = json.load(open('world.json'))
x0, y0, x1, y1 = W['meta']['bounds']
pad = 4
focus = sys.argv[1] if len(sys.argv) > 1 else None
if focus:
    c = [c for c in W['countries'] if c['id'] in focus.split(',')]
    x0 = min(k['bbox'][0] for k in c); y0 = min(k['bbox'][1] for k in c)
    x1 = max(k['bbox'][2] for k in c); y1 = max(k['bbox'][3] for k in c)
sc = (1800 if not focus else 1400) / (x1 - x0 + 2 * pad)
Wd, Ht = int((x1 - x0 + 2 * pad) * sc), int((y1 - y0 + 2 * pad) * sc)
im = Image.new('RGB', (Wd, Ht), (40, 120, 170))
d = ImageDraw.Draw(im)
def P(x, y): return ((x - x0 + pad) * sc, (y1 + pad - y) * sc)
for c in W['countries']:
    for r in c['rings']:
        pts = [P(r[i], r[i + 1]) for i in range(0, len(r), 2)]
        d.polygon(pts, fill=c['color'], outline=(240, 220, 160))
for t in W['trees']:
    x, y = P(t[0], t[1]); d.ellipse([x - 1.5, y - 1.5, x + 1.5, y + 1.5], fill=(30, 100, 40))
for m in W['mounts']:
    x, y = P(m[0], m[1]); r = m[2] * sc; d.polygon([(x - r, y + r * 0.5), (x + r, y + r * 0.5), (x, y - r)], fill=(140, 120, 100))
for s in W['schools']:
    x, y = P(s['x'], s['y']); r = 0.35 * sc
    d.rectangle([x - r, y - r, x + r, y + r], fill=(250, 250, 250), outline=(200, 40, 40))
for c in W['countries']:
    x, y = P(c['lm']['x'], c['lm']['y']); r = c['lm']['r'] * sc
    d.ellipse([x - r, y - r, x + r, y + r], outline=(255, 60, 60), width=2)
    lx, ly = P(*c['label']); d.text((lx, ly), c['id'], fill=(0, 0, 0))
h = W['home']; x, y = P(h['x'], h['y']); d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=(255, 0, 0))
im.save(f"/tmp/preview_{focus or 'world'}.png")
print(im.size)
