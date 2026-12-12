"""
My glasses from the clean front-view cutout (reference/glasses/, gitignored): writes the web
pictures and the traced outline the 3D frame is built from.

  python -I scripts/glasses-cutout.py "reference/glasses/Crystal Clear Cutout Glasses.png"

Outputs:
  public/images/glasses/glasses-front.webp and glasses-front@2x.webp: the cutout, trimmed,
    transparent (the flying pair, the landing icon, the header mark, the footer P).
  components/hero/glasses-outline.ts: the silhouette and the two lens holes in millimetres
    (52 mm lens width from the frame's label; x from the middle between the lenses, y from the
    lens-centre height, up positive), and the picture's rectangle in the same millimetres, so
    the scene can lay the picture over the front of the extruded frame exactly.
"""
import sys, json
from pathlib import Path
import numpy as np, cv2
from PIL import Image

src = Path(sys.argv[1])
im = Image.open(src).convert("RGBA")
a = np.asarray(im)
alpha = a[..., 3]
ys, xs = np.nonzero(alpha > 8)
pad = 4
x0, y0, x1, y1 = max(0, xs.min() - pad), max(0, ys.min() - pad), min(im.width, xs.max() + pad + 1), min(im.height, ys.max() + pad + 1)
crop = im.crop((x0, y0, x1, y1))
out = Path("public/images/glasses")
out.mkdir(parents=True, exist_ok=True)
for name, w in (("glasses-front.webp", 480), ("glasses-front@2x.webp", 960)):
    r = crop.resize((w, round(w * crop.height / crop.width)), Image.LANCZOS)
    r.save(out / name, quality=90, method=6)
    print(name, r.size, (out / name).stat().st_size, "bytes")

# contours on the crop: the silhouette and its two holes (the lenses)
ac = np.asarray(crop)[..., 3]
mask = (ac > 100).astype(np.uint8) * 255
cs, hier = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
hier = hier[0]
outer_i = max(range(len(cs)), key=lambda i: cv2.contourArea(cs[i]) if hier[i][3] == -1 else -1)
holes = sorted([i for i in range(len(cs)) if hier[i][3] == outer_i], key=lambda i: -cv2.contourArea(cs[i]))[:2]
holes.sort(key=lambda i: cv2.boundingRect(cs[i])[0])  # left in the picture first (my right lens)
boxes = [cv2.boundingRect(cs[i]) for i in holes]
lens_w = np.mean([b[2] for b in boxes])
mm = 52.0 / lens_w
cx = (boxes[0][0] + boxes[0][2] + boxes[1][0]) / 2  # the middle of the bridge gap
cy = np.mean([b[1] + b[3] / 2 for b in boxes])  # the lens-centre height

def simplify(c, eps_px):
    c = cv2.approxPolyDP(c, eps_px, True).reshape(-1, 2).astype(float)
    return [[round((x - cx) * mm, 2), round((cy - y) * mm, 2)] for x, y in c]

outer = simplify(cs[outer_i], 1.5)
hole_pts = [simplify(cs[i], 1.2) for i in holes]
rect = {"x": round(-cx * mm, 2), "y": round(cy * mm, 2), "w": round(crop.width * mm, 2), "h": round(crop.height * mm, 2)}
print("mm/px %.4f  lens widths px %s  frame %.1f x %.1f mm  outer %d pts, holes %s pts" % (mm, [b[2] for b in boxes], crop.width * mm, crop.height * mm, len(outer), [len(h) for h in hole_pts]))

ts = f'''/**
 * My glasses, traced from the clean front-view cutout by scripts/glasses-cutout.py: the frame's
 * silhouette and its two lens holes in millimetres (52 mm lens width), x from the middle of the
 * bridge gap, y from the lens-centre height (up is positive); and the picture's rectangle
 * (public/images/glasses/glasses-front*.webp) in the same millimetres: its top-left corner and
 * size, so the picture can be laid over the front of the frame. Generated: do not edit by hand.
 */
export const GLASSES = {{
  /** pupillary distance in these millimetres (from the face photo: 90.9 px at 52 mm lenses) */
  pdMm: 57.75,
  /** the lens centre line sits this many pupillary distances below the nose-bridge landmark (168) */
  centreBelowBridgePd: 0.1605,
  lensWidthMm: 52,
  picture: {{ x: {rect["x"]}, y: {rect["y"]}, w: {rect["w"]}, h: {rect["h"]}, px: [{crop.width}, {crop.height}] as [number, number] }},
  outer: {json.dumps(outer)} as [number, number][],
  holes: {json.dumps(hole_pts)} as [number, number][][],
}};
'''
Path("components/hero/glasses-outline.ts").write_text(ts, encoding="utf-8")
print("wrote components/hero/glasses-outline.ts")
