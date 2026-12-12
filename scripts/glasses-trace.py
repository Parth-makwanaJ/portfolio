"""Traces the rims of my real glasses from the front-on photo (the upscaled bust before the frame
suppression, written by portrait-source.py --debug as upscaled.png), so the 3D frame in
components/hero/portrait-scene.ts has the exact shape and size of the pair on my face.

Usage:
  python -I scripts/glasses-trace.py <upscaled.png> <models dir> <out dir> [--ts components/hero/glasses-outline.ts]

For each lens it casts rays from the lens centre and finds, within a window around the expected
rim, the radius where the thin band of the rim responds most (a band-pass filter on brightness:
the clear acetate reads as a thin light or dark line against the skin). The radii are cleaned
with a median filter and fitted with a low-order Fourier series, which gives a smooth closed
outline. Outputs: outline.json (both lenses in pixels and in millimetres, the lens width taken as
the 52 mm on the frame's label), overlay.png (the outline drawn on the photo) and a zoom.
"""
import json, os, sys
import numpy as np
import cv2
from PIL import Image, ImageDraw

src, models, out = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out, exist_ok=True)
import mediapipe as mp
from mediapipe.tasks import python as mpp
from mediapipe.tasks.python import vision

img = Image.open(src).convert("RGB")
W, H = img.size
lm = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=mpp.BaseOptions(model_asset_path=os.path.join(models, "face_landmarker.task")), num_faces=1))
res = lm.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(np.asarray(img))))
P = np.array([[p.x * W, p.y * H] for p in res.face_landmarks[0]])
eye_r, eye_l = P[468:473].mean(0), P[473:478].mean(0)
pd = float(np.linalg.norm(eye_l - eye_r))
print(f"pd {pd:.1f}px")

gray = cv2.cvtColor(np.asarray(img), cv2.COLOR_RGB2GRAY).astype(np.float32)
# band-pass: the rim is a line about 0.02 pd wide
fine = cv2.GaussianBlur(gray, (0, 0), 0.006 * pd)
coarse = cv2.GaussianBlur(gray, (0, 0), 0.03 * pd)
resp = np.abs(fine - coarse)
resp = resp / np.percentile(resp, 99)

RIGHT = [33, 133, 159, 145, 160, 144, 158, 153]
LEFT = [263, 362, 386, 374, 387, 373, 385, 380]

def eye_box(ids):
    q = P[ids]
    return q[:, 0].min(), q[:, 1].min(), q[:, 0].max(), q[:, 1].max()

def prior_radius(theta, hw, hh, r):
    """distance from the centre to a rounded rectangle (hw, hh, corner r) along angle theta"""
    c, s = np.cos(theta), np.sin(theta)
    # intersect the ray with the rounded rect by stepping (cheap and exact enough)
    ts = np.linspace(0.3 * min(hw, hh), 1.4 * max(hw, hh), 400)
    x, y = np.abs(c) * ts, np.abs(s) * ts
    inside = (x <= hw - r) & (y <= hh) | (y <= hh - r) & (x <= hw) | ((x - (hw - r)) ** 2 + (y - (hh - r)) ** 2 <= r * r)
    idx = np.argmax(~inside)
    return ts[idx]

N = 360
thetas = np.linspace(0, 2 * np.pi, N, endpoint=False)
lenses = {}
for name, ids, side in (("right", RIGHT, -1), ("left", LEFT, 1)):
    x0, y0, x1, y1 = eye_box(ids)
    cx, cy = (x0 + x1) / 2 + side * 0.115 * pd, (y0 + y1) / 2 + 0.085 * pd
    hw, hh, rr = 0.42 * pd, 0.335 * pd, 0.1 * pd
    win = 0.08 * pd
    radii = np.zeros(N)
    conf = np.zeros(N)
    for i, th in enumerate(thetas):
        r0 = prior_radius(th, hw, hh, rr)
        rs = np.linspace(r0 - win, r0 + win, 60)
        xs = cx + rs * np.cos(th)
        ys = cy + rs * np.sin(th)
        vals = cv2.remap(resp, xs.astype(np.float32)[None], ys.astype(np.float32)[None], cv2.INTER_LINEAR)[0]
        # prefer the prior a little: a gentle penalty with distance from r0
        score = vals - 0.25 * ((rs - r0) / win) ** 2
        k = int(np.argmax(score))
        radii[i] = rs[k]
        conf[i] = vals[k]
    # clean: keep the confident hits, interpolate across the gaps (angles with no clear rim, such
    # as behind a reflection), median over neighbours, then a circular Gaussian smooth
    from scipy.ndimage import median_filter, gaussian_filter1d
    good = conf > max(0.35, np.percentile(conf, 35))
    ang_g = thetas[good]
    rad_g = radii[good]
    rf = np.interp(thetas, np.concatenate([ang_g - 2 * np.pi, ang_g, ang_g + 2 * np.pi]), np.concatenate([rad_g, rad_g, rad_g]))
    rf = median_filter(rf, size=15, mode="wrap")
    rf = gaussian_filter1d(rf, 6, mode="wrap")
    pts = np.stack([cx + rf * np.cos(thetas), cy + rf * np.sin(thetas)], 1)
    lenses[name] = {"centre": [cx, cy], "points": pts, "raw": np.stack([cx + radii * np.cos(thetas), cy + radii * np.sin(thetas)], 1), "conf": conf}
    print(name, "lens width px", round(pts[:, 0].max() - pts[:, 0].min(), 1), "height px", round(pts[:, 1].max() - pts[:, 1].min(), 1), "mean conf", round(float(conf.mean()), 3))

# the frame is symmetric: average the two lenses mirrored about the bridge for the 3D model, and
# keep each lens as traced for the overlay
bx = P[168][0]
mirrored_left = lenses["left"]["points"].copy()
mirrored_left[:, 0] = 2 * bx - mirrored_left[:, 0]
# align by angle: the mirrored left outline runs the other way round; re-sample both by angle from their centres
def by_angle(pts, c):
    ang = np.arctan2(pts[:, 1] - c[1], pts[:, 0] - c[0])
    order = np.argsort(ang)
    ang, pts = ang[order], pts[order]
    rad = np.linalg.norm(pts - c, axis=1)
    return np.interp(thetas, np.concatenate([ang - 2 * np.pi, ang, ang + 2 * np.pi]), np.concatenate([rad, rad, rad]))
cr = np.array(lenses["right"]["centre"])
cl = np.array([2 * bx - lenses["left"]["centre"][0], lenses["left"]["centre"][1]])
rad_r = by_angle(lenses["right"]["points"], cr)
rad_l = by_angle(mirrored_left, cl)
c_avg = (cr + cl) / 2
rad = (rad_r + rad_l) / 2
sym = np.stack([c_avg[0] + rad * np.cos(thetas), c_avg[1] + rad * np.sin(thetas)], 1)
lens_w_px = sym[:, 0].max() - sym[:, 0].min()
mm = 52.0 / lens_w_px  # the label on the frame: 52 mm lens
bridge_px = (2 * bx - sym[:, 0].max()) - sym[:, 0].max()  # gap between the two inner rims (symmetric)
print(f"symmetric lens {lens_w_px * mm:.1f} x {(sym[:, 1].max() - sym[:, 1].min()) * mm:.1f} mm, bridge gap {bridge_px * mm:.1f} mm, pd {pd * mm:.1f} mm")

# outline in mm, origin at the bridge centre between the lenses at the lens centre height, y up
origin = np.array([bx, c_avg[1]])
right_mm = (sym - origin) * mm * np.array([1, -1])
data = {
    "mm_per_px": mm, "pd_px": pd, "pd_mm": pd * mm, "bridge_px": [float(bx), float(P[168][1])],
    "lens_centre_px": c_avg.tolist(), "eye_r_px": eye_r.tolist(), "eye_l_px": eye_l.tolist(),
    "right_lens_mm": np.round(right_mm, 2).tolist(),  # the right lens (image left); the left is its mirror
    "right_traced_px": np.round(lenses["right"]["points"], 1).tolist(),
    "left_traced_px": np.round(lenses["left"]["points"], 1).tolist(),
    "lens_width_mm": 52.0, "lens_height_mm": float((sym[:, 1].max() - sym[:, 1].min()) * mm), "bridge_gap_mm": float(bridge_px * mm),
    "lens_centre_offset_mm": [float((c_avg[0] - bx) * mm), 0.0],
}
json.dump(data, open(os.path.join(out, "outline.json"), "w"), indent=1)

# overlay: the traced outlines (magenta) and the symmetric model (blue) on the photo
ov = img.copy()
d = ImageDraw.Draw(ov)
for name in ("right", "left"):
    d.line([tuple(p) for p in lenses[name]["points"]] + [tuple(lenses[name]["points"][0])], fill=(255, 0, 180), width=3)
for s in (1, -1):
    pts = sym.copy()
    if s == -1:
        pts[:, 0] = 2 * bx - pts[:, 0]
    d.line([tuple(p) for p in pts] + [tuple(pts[0])], fill=(40, 90, 255), width=2)
x0, y0, x1, y1 = eye_box(RIGHT + LEFT)
pad = int(0.45 * pd)
box = (int(x0 - pad), int(y0 - pad), int(x1 + pad), int(y1 + pad * 1.4))
ov.crop(box).save(os.path.join(out, "overlay.png"))
img.crop(box).save(os.path.join(out, "photo-crop.png"))
# the raw ray hits, for checking the fit
raw = img.crop(box).copy()
dr = ImageDraw.Draw(raw)
for name in ("right", "left"):
    for (x, y), c in zip(lenses[name]["raw"], lenses[name]["conf"]):
        dr.ellipse([x - box[0] - 2, y - box[1] - 2, x - box[0] + 2, y - box[1] + 2], fill=(255, int(255 * min(1, c)), 0))
raw.save(os.path.join(out, "raw-hits.png"))
print("wrote", out)

# the outline for the 3D frame (components/hero/portrait-scene.ts builds the rims from it)
if "--ts" in sys.argv:
    ts = sys.argv[sys.argv.index("--ts") + 1]
    step = 5  # 72 points round the lens
    pts_mm = np.round(right_mm[::step], 2)
    lines = ["/**", " * The outline of my glasses' right lens (the left is its mirror), traced from the front-on photo by",
             " * scripts/glasses-trace.py: the centre line of the rim, in millimetres, x from the middle of the",
             " * bridge, y from the lens centre (up is positive). Generated: do not edit by hand.", " */",
             "export const GLASSES = {",
             f"  /** pupillary distance in these millimetres (52 mm lens width from the frame's label) */",
             f"  pdMm: {pd * mm:.2f},",
             f"  /** the lens centre line sits this many pupillary distances below the nose-bridge landmark (168) */",
             f"  centreBelowBridgePd: {(c_avg[1] - P[168][1]) / pd:.4f},",
             f"  lensWidthMm: 52,",
             f"  lensHeightMm: {(sym[:, 1].max() - sym[:, 1].min()) * mm:.2f},",
             f"  bridgeGapMm: {bridge_px * mm:.2f},",
             "  right: [" + ", ".join(f"[{x}, {y}]" for x, y in pts_mm) + "] as [number, number][],",
             "};", ""]
    open(ts, "w", encoding="utf-8").write("\n".join(lines))
    print("wrote", ts)
