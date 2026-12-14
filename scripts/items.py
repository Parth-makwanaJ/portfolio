"""Cuts the background out of photos of things for the play board, adds a soft shadow and writes
WebP files at 1x and 2x. Each photo needs a plain, evenly lit background (white, black, a sheet of
paper); a photo that already has transparency keeps it.

Usage:
  python -I scripts/items.py <out dir> <photo>=<name> [<photo>=<name> ...] [--size 96]

  python -I scripts/items.py public/items "reference/items/images (2).jfif=cap" \
      reference/items/262565_0_cMTz4dVUv.webp=headphones "reference/items/images (3).jfif=macbook"

Each photo becomes <out>/<name>.webp (size x size) and <out>/<name>@2x.webp: square, transparent,
the object scaled so its longer side is the same share of the square for every item (so they look
the same size on the board), centred, with a soft shadow under it. Then list them in
content/site.ts (playItems, image "/items/<name>.webp"). Needs Pillow, numpy and OpenCV (GrabCut,
seeded by the border, so no model download).
"""
import os, sys
import numpy as np
import cv2
from PIL import Image, ImageOps, ImageFilter

args = [a for a in sys.argv[1:]]
size = 96
if "--size" in args:
    i = args.index("--size")
    size = int(args[i + 1])
    del args[i : i + 2]
out, jobs = args[0], args[1:]
os.makedirs(out, exist_ok=True)
try:
    import pillow_heif
    pillow_heif.register_heif_opener()
except ImportError:
    pass

FILL = 0.8  # the object's longer side, as a share of the square


def cut_out(im):
    """RGBA with the background removed."""
    if im.mode in ("RGBA", "LA", "P"):
        rgba = im.convert("RGBA")
        a = np.asarray(rgba.getchannel("A"))
        if (a < 16).mean() > 0.05:  # already cut out
            return rgba
    rgb = im.convert("RGB")
    s = 1200 / max(rgb.size)
    if s < 1:
        rgb = rgb.resize((int(rgb.width * s), int(rgb.height * s)), Image.LANCZOS)
    bgr = cv2.cvtColor(np.asarray(rgb), cv2.COLOR_RGB2BGR)
    h, w = bgr.shape[:2]
    # GrabCut: everything is "probably foreground" except a border, which is background
    mask = np.full((h, w), cv2.GC_PR_FGD, np.uint8)
    b = max(2, int(min(h, w) * 0.03))
    mask[:b, :] = mask[-b:, :] = mask[:, :b] = mask[:, -b:] = cv2.GC_BGD
    # pixels very close to the border's own colour are probably background too
    border = np.concatenate([bgr[:b].reshape(-1, 3), bgr[-b:].reshape(-1, 3), bgr[:, :b].reshape(-1, 3), bgr[:, -b:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    near = np.linalg.norm(bgr.astype(np.float32) - bg, axis=2) < 10
    mask[near & (mask == cv2.GC_PR_FGD)] = cv2.GC_PR_BGD
    bgd = np.zeros((1, 65), np.float64)
    fgd = np.zeros((1, 65), np.float64)
    cv2.grabCut(bgr, mask, None, bgd, fgd, 8, cv2.GC_INIT_WITH_MASK)
    alpha = np.where((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD), 255, 0).astype(np.uint8)
    alpha = cv2.morphologyEx(alpha, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    # keep the largest piece (drops specks of background)
    n, labels, stats, _ = cv2.connectedComponentsWithStats((alpha > 127).astype(np.uint8))
    if n > 1:
        keep = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
        alpha = np.where(labels == keep, alpha, 0).astype(np.uint8)
    # fill holes inside the object
    filled = alpha.copy()
    ff = np.zeros((h + 2, w + 2), np.uint8)
    cv2.floodFill(filled, ff, (0, 0), 255)
    alpha = alpha | cv2.bitwise_not(filled)
    alpha = cv2.GaussianBlur(alpha, (0, 0), 1.0)
    return Image.fromarray(np.dstack([np.asarray(rgb), alpha]), "RGBA")


def compose(cut, side):
    """The object on a transparent square with a soft shadow under it."""
    a = np.asarray(cut.getchannel("A"))
    ys, xs = np.nonzero(a > 20)
    cut = cut.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    big = side * 4  # work large, scale down once
    k = big * FILL / max(cut.size)
    cut = cut.resize((max(1, round(cut.width * k)), max(1, round(cut.height * k))), Image.LANCZOS)
    canvas = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    ox, oy = (big - cut.width) // 2, (big - cut.height) // 2 - int(big * 0.03)
    sh = Image.new("RGBA", cut.size, (20, 20, 30, 0))
    sh.putalpha(cut.getchannel("A").point(lambda v: int(v * 0.32)))
    shadow = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    shadow.paste(sh, (ox, oy + int(big * 0.045)), sh)
    shadow = shadow.filter(ImageFilter.GaussianBlur(big * 0.025))
    canvas.alpha_composite(shadow)
    canvas.alpha_composite(cut, (ox, oy))
    return canvas


for job in jobs:
    path, name = job.rsplit("=", 1)
    im = ImageOps.exif_transpose(Image.open(path))
    cut = cut_out(im)
    big = compose(cut, size)
    for scale, suffix in ((1, ""), (2, "@2x")):
        dst = os.path.join(out, f"{name}{suffix}.webp")
        big.resize((size * scale, size * scale), Image.LANCZOS).save(dst, quality=88, method=6)
        print("wrote", dst, os.path.getsize(dst), "bytes")
