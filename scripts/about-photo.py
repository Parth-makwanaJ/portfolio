"""Builds the About page photo as a sticker: the subject cut out of the studio background, on a
brand-colour card with a thick white sticker outline, a black card border, the 2px hard offset
shadow and rounded corners. Nothing about the face, body or skin is changed: cut-out and
compositing only.
Usage: python -I scripts/about-photo.py <Myself.png at 3968x4288> public/images/about
Writes about-parth(.webp|.avif) at 1216 x 1516 and about-parth-608 at half size. Needs Pillow (with AVIF) and numpy.
The cut-out is the same method as scripts/portrait.py."""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter

src, outdir = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB')
box = (1000, 150, 3000, 2650)           # head to chest, 2000 x 2500 (4:5)
c = im.crop(box)
a = np.asarray(c).astype(np.float32)
H, W, _ = a.shape

# ---- cut-out: fit the grey studio background from the border band, key what differs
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
mi = Image.fromarray((m * 255).astype(np.uint8))
mi = mi.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.MinFilter(5))
mi = mi.filter(ImageFilter.MaxFilter(7))
outside = mi.copy(); ImageDraw.floodfill(outside, (0, 0), 128)
mask = Image.fromarray(((np.asarray(outside) != 128) * 255).astype(np.uint8))
mask = mask.filter(ImageFilter.GaussianBlur(1.2))   # a soft 1px edge, no halo

# ---- compose at output size
OW, OH = 1200, 1500
sc = OW / W
subject = c.resize((OW, OH), Image.LANCZOS)
mask_s = mask.resize((OW, OH), Image.LANCZOS)
BLUE = (31, 61, 255); WHITE = (255, 255, 255); INK = (20, 20, 20)
R = 72            # card corner radius (24px at the page's 400px column width, scaled 3x)
BORDER = 4        # card border (1.5px scaled)
SHADOW = 6        # the hard offset shadow (2px at the page's column width, scaled 3x)
OUTLINE = 34      # the white sticker outline around the silhouette
PAD = 10

canvas = Image.new('RGBA', (OW + SHADOW + PAD, OH + SHADOW + PAD), (0, 0, 0, 0))
card = (PAD, PAD, PAD + OW, PAD + OH)
# shadow, then border, then the blue field
d = ImageDraw.Draw(canvas)
d.rounded_rectangle((card[0] + SHADOW, card[1] + SHADOW, card[2] + SHADOW, card[3] + SHADOW), R, fill=INK + (255,))
d.rounded_rectangle(card, R, fill=INK + (255,))
d.rounded_rectangle((card[0] + BORDER, card[1] + BORDER, card[2] - BORDER, card[3] - BORDER), R - BORDER, fill=BLUE + (255,))

# the sticker outline: the mask dilated, in white, clipped to the card
outline = mask_s.filter(ImageFilter.MaxFilter(OUTLINE * 2 + 1)).filter(ImageFilter.GaussianBlur(0.8))
clip = Image.new('L', (OW, OH), 0)
ImageDraw.Draw(clip).rounded_rectangle((BORDER, BORDER, OW - BORDER, OH - BORDER), R - BORDER, fill=255)
layer = Image.new('RGBA', (OW, OH), WHITE + (255,))
layer.putalpha(Image.fromarray(np.minimum(np.asarray(outline), np.asarray(clip)).astype(np.uint8)))
canvas.alpha_composite(layer, (PAD, PAD))
# the subject, clipped to the card
layer = subject.convert('RGBA')
layer.putalpha(Image.fromarray(np.minimum(np.asarray(mask_s), np.asarray(clip)).astype(np.uint8)))
canvas.alpha_composite(layer, (PAD, PAD))

out = canvas
out.save(f'{outdir}/about-parth.webp', quality=86, method=6)
out.save(f'{outdir}/about-parth.avif', quality=62, speed=4)
half = out.resize((out.width // 2, out.height // 2), Image.LANCZOS)   # for phones and 1x screens
half.save(f'{outdir}/about-parth-608.webp', quality=86, method=6)
half.save(f'{outdir}/about-parth-608.avif', quality=62, speed=4)
print('size', out.size, 'and', half.size)
