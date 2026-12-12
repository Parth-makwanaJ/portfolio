"""Cuts the background out of photos of things for the play board, adds a soft shadow and writes
WebP files. Photograph each thing on a plain, evenly lit background (a sheet of paper is fine).

Usage:
  python -I scripts/items.py reference/items public/items [--size 480]

Each <name>.jpg|.jpeg|.png|.heic in the input folder becomes public/items/<name>.webp (square,
transparent, the object centred with a little room around it and a soft shadow under it). Then
list them in content/site.ts (playItems, image "/items/<name>.webp"). Needs Pillow, numpy and
OpenCV (GrabCut, seeded by the border, so no model download).
"""
import os, sys
import numpy as np
import cv2
from PIL import Image, ImageOps, ImageFilter

src, out = sys.argv[1], sys.argv[2]
size = int(sys.argv[sys.argv.index("--size") + 1]) if "--size" in sys.argv else 480
os.makedirs(out, exist_ok=True)
try:
    import pillow_heif
    pillow_heif.register_heif_opener()
except ImportError:
    pass

for name in sorted(os.listdir(src)):
    stem, ext = os.path.splitext(name)
    if ext.lower() not in (".jpg", ".jpeg", ".png", ".heic", ".webp"):
        continue
    im = ImageOps.exif_transpose(Image.open(os.path.join(src, name))).convert("RGB")
    s = 1200 / max(im.size)
    if s < 1:
        im = im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS)
    bgr = cv2.cvtColor(np.asarray(im), cv2.COLOR_RGB2BGR)
    h, w = bgr.shape[:2]
    # GrabCut: everything is "probably foreground" except a border, which is background
    mask = np.full((h, w), cv2.GC_PR_FGD, np.uint8)
    b = int(min(h, w) * 0.04)
    mask[:b, :] = mask[-b:, :] = mask[:, :b] = mask[:, -b:] = cv2.GC_BGD
    bgd = np.zeros((1, 65), np.float64)
    fgd = np.zeros((1, 65), np.float64)
    cv2.grabCut(bgr, mask, None, bgd, fgd, 6, cv2.GC_INIT_WITH_MASK)
    alpha = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    alpha = cv2.morphologyEx(alpha, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    alpha = cv2.GaussianBlur(alpha, (0, 0), 1.2)
    ys, xs = np.nonzero(alpha > 20)
    if len(xs) == 0:
        print("skipped (nothing found):", name)
        continue
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    cut = Image.fromarray(np.dstack([np.asarray(im), alpha]), "RGBA").crop((x0, y0, x1 + 1, y1 + 1))
    # square canvas with room for the shadow
    side = int(max(cut.size) * 1.3)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    ox, oy = (side - cut.width) // 2, (side - cut.height) // 2 - int(side * 0.03)
    shadow = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    sh = Image.new("RGBA", cut.size, (0, 0, 0, 0))
    sh.putalpha(cut.getchannel("A").point(lambda v: int(v * 0.35)))
    shadow.paste(sh, (ox, oy + int(side * 0.05)), sh)
    shadow = shadow.filter(ImageFilter.GaussianBlur(side * 0.03))
    canvas.alpha_composite(shadow)
    canvas.alpha_composite(cut, (ox, oy))
    canvas = canvas.resize((size, size), Image.LANCZOS)
    canvas.save(os.path.join(out, f"{stem}.webp"), quality=86, method=6)
    print("wrote", os.path.join(out, f"{stem}.webp"))
