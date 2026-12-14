"""The Think step's icon (components/home/Stacks.tsx): the brain drawing from reference/items/, cut
out and given the same look as the other step icons (scripts/render-icons.mjs: rounded, softly lit
shapes, silver when the step is off and the brand blue when it is on).

The drawing is red ink on white. Its ink is closed into a solid brain with the gaps between the
folds kept as grooves; that becomes a height map, which is lit from the top left (diffuse and a
soft highlight) and coloured. Small sizes need bold shapes, so fine lines are merged.

Usage:
  python -I scripts/think-icon.py <brain image> public/process

Writes brain.webp (48 px, 1x) and brain@2x.webp (96 px), brain-active.webp and brain-active@2x.webp.
"""
import os, sys
import numpy as np
import cv2
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert("RGBA")).astype(np.float32) / 255
r, g, b, a = im[..., 0], im[..., 1], im[..., 2], im[..., 3]
# ink: red against white (or transparency)
ink = np.clip((r - g) * 1.6, 0, 1) * a
ys, xs = np.nonzero(ink > 0.2)
ink = ink[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]

# work on a square at 512 with room around the shape
N = 512
h, w = ink.shape
k = N * 0.84 / max(h, w)
ink = cv2.resize(ink, (round(w * k), round(h * k)), interpolation=cv2.INTER_AREA)
canvas = np.zeros((N, N), np.float32)
oy, ox = (N - ink.shape[0]) // 2, (N - ink.shape[1]) // 2
canvas[oy : oy + ink.shape[0], ox : ox + ink.shape[1]] = ink
ink = canvas

# the solid shape: the ink closed and its holes filled
solid = (ink > 0.25).astype(np.uint8)
solid = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31)))
ff = solid.copy()
mask = np.zeros((N + 2, N + 2), np.uint8)
cv2.floodFill(ff, mask, (0, 0), 1)
solid = solid | (1 - ff)
solid = cv2.morphologyEx(solid, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
# the folds: the ink, thickened so they survive at 48 px; the gaps between them become grooves
folds = cv2.dilate((ink > 0.3).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
folds = cv2.morphologyEx(folds, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
folds = folds & solid

# height: a rounded body (distance from the edge) with the folds raised above the grooves
dist = cv2.distanceTransform(solid, cv2.DIST_L2, 5)
body = np.sqrt(np.clip(dist / max(dist.max(), 1), 0, 1))
height = body * 0.75 + cv2.GaussianBlur(folds.astype(np.float32), (0, 0), 5) * 0.35
height = cv2.GaussianBlur(height, (0, 0), 2.5)

# light from the top left, a little in front
gy, gx = np.gradient(height * 60)
n = np.dstack([-gx, -gy, np.ones_like(height)])
n /= np.linalg.norm(n, axis=2, keepdims=True)
L = np.array([-0.45, -0.6, 0.66])
L /= np.linalg.norm(L)
diff = np.clip((n * L).sum(axis=2), 0, 1)
H = L + np.array([0, 0, 1.0])
H /= np.linalg.norm(H)
spec = np.clip((n * H).sum(axis=2), 0, 1) ** 28
shade = 0.35 + 0.65 * diff

alpha = cv2.GaussianBlur(solid.astype(np.float32), (0, 0), 1.0)


def colour(dark, mid, light, spec_amt):
    dark, mid, light = (np.array(c, np.float32) / 255 for c in (dark, mid, light))
    t = np.clip(shade, 0, 1)[..., None]
    rgb = np.where(t < 0.7, dark + (mid - dark) * (t / 0.7), mid + (light - mid) * ((t - 0.7) / 0.3))
    rgb = np.clip(rgb + spec[..., None] * spec_amt, 0, 1)
    return np.dstack([rgb, alpha])


looks = {
    "brain": colour((128, 129, 136), (196, 197, 202), (244, 244, 246), 0.35),
    "brain-active": colour((16, 30, 150), (31, 61, 255), (120, 140, 255), 0.45),
}
os.makedirs(out, exist_ok=True)
for name, rgba in looks.items():
    img = Image.fromarray((rgba * 255).astype(np.uint8), "RGBA")
    for size, suffix in ((48, ""), (96, "@2x")):
        dst = os.path.join(out, f"{name}{suffix}.webp")
        img.resize((size, size), Image.LANCZOS).save(dst, quality=90, method=6)
        print("wrote", dst, os.path.getsize(dst), "bytes")
