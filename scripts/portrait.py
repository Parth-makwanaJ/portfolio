"""Builds the hero portrait data from the photograph (public/portrait/*).
Usage: python -I scripts/portrait.py <Myself.png at 3968x4288> public/portrait
Outputs portrait-data.png (R = darkness, G = the glasses lenses, A = subject) and portrait-still.webp
(the same drawing as an image, shown before the WebGL scene starts). Needs Pillow and numpy."""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
src, outdir = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
box = (1200, 260, 2800, 1760)   # head and shoulders, 1600 x 1500
c = im.crop(box)
a = np.asarray(c).astype(np.float32)
H, W, _ = a.shape
lum = a.mean(-1)
ys, xs = np.mgrid[0:H, 0:W]
band = np.zeros((H, W), bool); band[:80, :] = True; band[:, :120] = True; band[:, -120:] = True
def feats(x, y):
    x = x / W; y = y / H
    return np.stack([np.ones_like(x), x, y, x*x, y*y, x*y, x**3, y**3, x*x*y, x*y*y], -1)
coef = np.linalg.lstsq(feats(xs[band], ys[band]), lum[band], rcond=None)[0]
bgfit = feats(xs, ys) @ coef
chroma = a.max(-1) - a.min(-1)
m = (lum - bgfit < -12) | (chroma > 18)
# clean: open/close with PIL filters, then fill enclosed holes by flood-filling the outside
mi = Image.fromarray((m * 255).astype(np.uint8))
mi = mi.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(5))
mi = mi.filter(ImageFilter.MaxFilter(7))
outside = mi.copy(); ImageDraw.floodfill(outside, (0, 0), 128)
arr = np.asarray(outside)
mask = (arr != 128)                      # everything not reached from the outside is subject
# drop the bottom edge: fade the last rows so the cut looks intentional
mask_f = mask.astype(np.float32)
fade = np.clip((H - ys) / 140.0, 0, 1)   # bottom 140px fade out
mask_f *= fade
# darkness relative to the fitted background (0 light .. 1 dark), on the subject only
dark = np.clip((bgfit - lum) / 110.0, 0, 1) ** 1.35
dark = np.where(mask, dark, 0)
# a mild floor so light skin still gets dots
dark = np.where(mask, np.maximum(dark, 0.18), 0)

# lens tint: two ellipses over the glasses
lens = Image.new('L', (W, H), 0); d = ImageDraw.Draw(lens)
for cx, cy in ((690, 374), (838, 374)):
    d.ellipse((cx-62, cy-40, cx+62, cy+40), fill=255)
lens_a = np.asarray(lens).astype(np.float32) / 255 * mask
dark = np.where(lens_a > 0.5, 0.75, dark)
out = np.stack([dark*255, lens_a*255, np.zeros_like(dark), mask_f*255], -1).astype(np.uint8)
data = Image.fromarray(out, 'RGBA').resize((400, 375), Image.LANCZOS)
data.save(f'{outdir}/portrait-data.png', optimize=True)
# overlay check
chk = c.copy().resize((800, 750)); ov = Image.fromarray((lens_a*255).astype(np.uint8)).resize((800,750))
chk.paste(Image.new('RGB', chk.size, (31,61,255)), (0,0), ov.point(lambda v: v//2))
chk.save(f'{outdir}/check-lens.png')
# still render: stipple on white, same sampling idea (grid with jitter, keep by darkness)
rng = np.random.default_rng(7)
S = 1000; sc = S / W
still = Image.new('RGB', (S, int(H*sc)), (255,255,255)); sd = ImageDraw.Draw(still)
step = 5.2
dsm = np.asarray(data.resize((W, H), Image.BILINEAR)).astype(np.float32)/255
for y in np.arange(2, H, step):
    for x in np.arange(2, W, step):
        xi, yi = int(x), int(y)
        md = dsm[yi, xi, 3]
        if md < 0.5: continue
        dk = dsm[yi, xi, 0]
        if rng.random() > dk*1.15: continue
        jx, jy = x + rng.uniform(-1.6,1.6), y + rng.uniform(-1.6,1.6)
        r = (0.9 + 1.7*dk) * sc * 2.2
        col = (31,61,255) if dsm[yi, xi, 1] > 0.5 else (20,20,20)
        sd.ellipse((jx*sc-r, jy*sc-r, jx*sc+r, jy*sc+r), fill=col)
still.save(f'{outdir}/portrait-still.webp', quality=82, method=6)
still.resize((500, int(H*sc)//2)).save(f'{outdir}/check-still.png')
print('mask area', mask.mean(), 'data size', data.size)
