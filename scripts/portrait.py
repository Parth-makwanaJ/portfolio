"""Builds the hero portrait data from the photograph (public/portrait/*).
Usage: python -I scripts/portrait.py <Myself.png at 3968x4288> public/portrait
Outputs portrait-data.png (R = tone 0 light .. 1 dark, G = the glasses frame, B = the silhouette
edge, A = subject) and portrait-still.webp (the same drawing as an image, shown before the WebGL
scene starts). Needs Pillow and numpy."""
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
mask_img = Image.fromarray((mask * 255).astype(np.uint8))
# silhouette edge: the band just inside the outline, kept crisp by the scene
inner = np.asarray(mask_img.filter(ImageFilter.MinFilter(13))) > 128
edge = mask & ~inner
# drop the bottom edge: fade the last rows so the cut looks intentional
mask_f = mask.astype(np.float32)
fade = np.clip((H - ys) / 140.0, 0, 1)   # bottom 140px fade out
mask_f *= fade
edge &= ys < H - 150                     # the cut at the bottom is not an edge of the figure

# tone: absolute brightness of the photo, 0 light .. 1 dark. The hair and beard end up near 1,
# the skin near 0.2, the t-shirt around 0.5 before it is lightened below.
lum_s = np.asarray(Image.fromarray(lum.astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))).astype(np.float32)
tone = np.clip((175.0 - lum_s) / 150.0, 0, 1) ** 1.1
# the t-shirt is the biggest dark area; lighten it most so the face is the darkest thing.
shirt = np.clip((ys - 700) / 120.0, 0, 1)        # 0 above the collar, 1 from y=820 down
tone = tone * (1 - 0.5 * shirt)
tone = np.where(mask, np.maximum(tone, 0.08), 0)

# glasses: a clean frame outline (no lens tint). Two rounded ellipses and the bridge.
frame = Image.new('L', (W, H), 0); d = ImageDraw.Draw(frame)
LENS = ((690, 374), (838, 374)); RX, RY, T = 64, 42, 9
for cx, cy in LENS:
    d.ellipse((cx-RX, cy-RY, cx+RX, cy+RY), outline=255, width=T)
d.line((LENS[0][0]+RX-2, 368, LENS[1][0]-RX+2, 368), fill=255, width=T)
frame_a = (np.asarray(frame) > 128) & mask

out = np.stack([tone*255, frame_a*255, edge*255, mask_f*255], -1).astype(np.uint8)
data = Image.fromarray(out, 'RGBA').resize((400, 375), Image.LANCZOS)
data.save(f'{outdir}/portrait-data.png', optimize=True)

# still render: stipple on white with the same rules as the scene (see portrait-scene.ts):
# keep probability, size and grey follow the tone; the edge and the frame are always drawn in ink.
rng = np.random.default_rng(7)
S = 1000; sc = S / W
still = Image.new('RGB', (S, int(H*sc)), (255,255,255)); sd = ImageDraw.Draw(still)
dsm = np.asarray(data.resize((W, H), Image.BILINEAR)).astype(np.float32)/255
INK = np.array((20, 20, 20)); LIGHT = np.array((176, 176, 170))
step = 5.2; DENSITY = 0.66
def keep_prob(t, special):
    return 1.0 if special else DENSITY * (0.22 + 0.78 * t)
for y in np.arange(2, H, step):
    for x in np.arange(2, W, step):
        xi, yi = int(x), int(y)
        if dsm[yi, xi, 3] < 0.5: continue
        t = dsm[yi, xi, 0]
        special = dsm[yi, xi, 1] > 0.5 or dsm[yi, xi, 2] > 0.5
        if rng.random() > keep_prob(t, special): continue
        jx, jy = x + rng.uniform(-1.6,1.6), y + rng.uniform(-1.6,1.6)
        tt = 1.0 if special else t
        r = (0.75 + 1.05*tt) * sc * 2.2
        col = tuple(int(v) for v in (LIGHT + (INK - LIGHT) * tt ** 0.8))
        sd.ellipse((jx*sc-r, jy*sc-r, jx*sc+r, jy*sc+r), fill=col)
still.save(f'{outdir}/portrait-still.webp', quality=82, method=6)
print('mask area', mask.mean(), 'data size', data.size, 'edge px', int(edge.sum()), 'frame px', int(frame_a.sum()))
