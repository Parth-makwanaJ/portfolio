"""Builds the hero portrait from a photograph: a stippled bust with real depth, plus the landmarks
the 3D glasses are anchored to, and the static still shown before WebGL starts.

Usage:
  python -I scripts/portrait.py <selfie.jpg> <models dir> <out dir> [--debug <dir>]

  <models dir> holds the MediaPipe models (not in git; download once):
    face_landmarker.task
      https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
    selfie_multiclass_256x256.tflite
      https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite
  Depth Anything V2 (small) is fetched from the Hugging Face hub by transformers on first run.

Writes to <out dir>:
  portrait.bin   points: per point x, y (uint16, map px * 16), z (uint8, depth), tone (uint8)
  portrait.json  count, map size, eye and nose-bridge landmarks (map px + depth), pupillary distance
  portrait-still.webp   a quick preview of the points; the page's still is rendered from the live
                        scene instead (scripts/render-still.mjs), so run that after this

Pipeline: MediaPipe multiclass segmentation keys the person (hair, face, body skin, clothes);
the hand and phone are dropped; the bust is cropped with the face centred and the far shoulder
mirrored from the near one where the hand covered it; Depth Anything V2 gives the depth;
a contrast-tuned greyscale is dithered (Floyd-Steinberg) into about 30k dots whose tone comes
from the local darkness. Needs Pillow, numpy, scipy, mediapipe, torch and transformers.
"""
import json, sys, os
import numpy as np
from PIL import Image, ImageOps, ImageDraw
from scipy import ndimage

src, models, outdir = sys.argv[1], sys.argv[2], sys.argv[3]
debug = sys.argv[sys.argv.index("--debug") + 1] if "--debug" in sys.argv else None
no_glasses = "--no-glasses" in sys.argv   # the still without the drawn glasses (for review)
TARGET = int(sys.argv[sys.argv.index("--target") + 1]) if "--target" in sys.argv else 32000   # point budget
SLOPE = float(sys.argv[sys.argv.index("--slope") + 1]) if "--slope" in sys.argv else 22.0    # tone curve slope: smaller = lighter skin, darker darks
os.makedirs(outdir, exist_ok=True)
if debug:
    os.makedirs(debug, exist_ok=True)

# ---------------------------------------------------------------- 1. the photo and its classes
photo = ImageOps.exif_transpose(Image.open(src))
# an RGBA cut-out (from scripts/portrait-source.py) brings its own mask: no segmentation, no
# hand removal, no mirrored shoulder
cutout = photo.mode == "RGBA" and np.asarray(photo)[..., 3].min() < 128
cut_alpha = np.asarray(photo)[..., 3].astype(np.float32) / 255 if cutout else None
photo = photo.convert("RGB")
PW, PH = photo.size

import mediapipe as mp
from mediapipe.tasks import python as mpp
from mediapipe.tasks.python import vision

seg = vision.ImageSegmenter.create_from_options(
    vision.ImageSegmenterOptions(
        base_options=mpp.BaseOptions(model_asset_path=os.path.join(models, "selfie_multiclass_256x256.tflite")),
        output_category_mask=True,
        output_confidence_masks=False,
    )
)
# the model works at 256 px; a square letterbox keeps the proportions
side = max(PW, PH)
sq = Image.new("RGB", (side, side), (128, 128, 128))
sq.paste(photo, (0, 0))
small = sq.resize((1024, 1024), Image.BILINEAR)
cat = seg.segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(np.asarray(small)))).category_mask.numpy_view()
cat = np.asarray(Image.fromarray(np.squeeze(cat).astype(np.uint8)).resize((side, side), Image.NEAREST))[:PH, :PW]
# classes: 0 background, 1 hair, 2 body skin, 3 face skin, 4 clothes, 5 others (accessories)
HAIR, BODY, FACE, CLOTH = 1, 2, 3, 4

# ---------------------------------------------------------------- 2. face landmarks (full photo)
lm = vision.FaceLandmarker.create_from_options(
    vision.FaceLandmarkerOptions(base_options=mpp.BaseOptions(model_asset_path=os.path.join(models, "face_landmarker.task")), num_faces=1, output_facial_transformation_matrixes=True)
)
res = lm.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(np.asarray(photo))))
L = res.face_landmarks[0]
P = lambda i: np.array([L[i].x * PW, L[i].y * PH])
# iris centres: 468-472 is the eye on the left of the image, 473-477 the one on the right
eye_r = np.mean([P(i) for i in range(468, 473)], axis=0)
eye_l = np.mean([P(i) for i in range(473, 478)], axis=0)
if eye_r[0] > eye_l[0]:
    eye_r, eye_l = eye_l, eye_r
bridge = P(168)                                              # between the eyes, top of the nose
chin = P(152)
forehead = P(10)
face_cx = (eye_r[0] + eye_l[0]) / 2
pd = np.linalg.norm(eye_l - eye_r)                           # pupillary distance in photo px
# head pose from the face's transformation matrix (canonical face -> camera space)
from scipy.spatial.transform import Rotation
Rm = np.array(res.facial_transformation_matrixes[0])[:3, :3]
pitch, yaw, roll = Rotation.from_matrix(Rm).as_euler("xyz", degrees=True)
print(f"pose pitch {pitch:.1f} yaw {yaw:.1f} roll {roll:.1f}")
print(f"photo {PW}x{PH}  eyes {eye_r.round()} {eye_l.round()}  pd {pd:.0f}px  chin y {chin[1]:.0f}")

# ---------------------------------------------------------------- 3. the person mask, hand and phone removed
person = np.isin(cat, (HAIR, BODY, FACE, CLOTH)) if not cutout else cut_alpha > 0.5
# the hand holding the phone: body skin to the right of the face and below the eyes
xs_full = np.arange(PW)[None, :]
ys_full = np.arange(PH)[:, None]
hand = (cat == BODY) & (xs_full > face_cx + pd * 1.15) & (ys_full > bridge[1]) & (not cutout)
person &= ~hand
person = ndimage.binary_opening(person, iterations=3)
person = ndimage.binary_closing(person, iterations=6)
lab, n = ndimage.label(person)
if n > 1:  # keep the piece that holds the face
    keep = lab[int(bridge[1]), int(face_cx)]
    person = lab == keep
person = ndimage.binary_fill_holes(person)

# ---------------------------------------------------------------- 4. bust crop: face centred, shoulders mirrored
cw = pd * 4.4
top = forehead[1] - pd * 1.75
bottom = chin[1] + pd * 1.35
ch = bottom - top
x0 = face_cx - cw / 2
box = (int(round(x0)), int(round(top)), int(round(x0 + cw)), int(round(bottom)))
print("bust crop (photo px):", box, "ratio", round(cw / ch, 3))

def crop_pad(arr, box, fill):
    """Crops with padding outside the photo."""
    x0, y0, x1, y1 = box
    shape = (y1 - y0, x1 - x0) + arr.shape[2:]
    out = np.full(shape, fill, dtype=arr.dtype)
    sx0, sy0 = max(x0, 0), max(y0, 0)
    sx1, sy1 = min(x1, arr.shape[1]), min(y1, arr.shape[0])
    out[sy0 - y0 : sy1 - y0, sx0 - x0 : sx1 - x0] = arr[sy0:sy1, sx0:sx1]
    return out

rgb = crop_pad(np.asarray(photo), box, 0).copy()
m = crop_pad(person.astype(np.uint8), box, 0).astype(bool)
clsc = crop_pad(cat, box, 0)
CH, CW = m.shape
cx = int(round(face_cx - box[0]))
# below the chin, the side the hand covered is the mirror of the other side
chin_y = int(round(chin[1] - box[1]))
mirror_from = int(round(chin_y + pd * 0.35))
w = min(cx, CW - cx)
rows = slice(mirror_from, CH)
src_block = rgb[rows, cx - w : cx][:, ::-1]
src_mask = m[rows, cx - w : cx][:, ::-1]
if not cutout:
    need = src_mask & ~m[rows, cx : cx + w]
    rgb[rows, cx : cx + w][need] = src_block[need]
    m[rows, cx : cx + w] |= src_mask
    m = ndimage.binary_closing(m, iterations=4)
    m = ndimage.binary_fill_holes(m)

# soft fade at the bottom edge: the bust dissolves into scattered dots
ys = np.arange(CH)[:, None]
fade_start = chin_y + pd * 0.7
fade = np.clip((CH - 1 - ys) / max(CH - 1 - fade_start, 1), 0, 1) ** 0.9
alpha = (crop_pad(cut_alpha, box, 0.0) if cutout else m.astype(np.float32)) * fade

# ---------------------------------------------------------------- 5. depth (Depth Anything V2 small)
from transformers import pipeline as hf_pipeline

bg = np.array([150, 150, 150], np.uint8)
comp = np.where(m[..., None], rgb, bg[None, None, :]).astype(np.uint8)
dp = hf_pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf")
dm = np.asarray(dp(Image.fromarray(comp))["predicted_depth"]).astype(np.float32)
dm = np.asarray(Image.fromarray(dm).resize((CW, CH), Image.BILINEAR))
# relative inverse depth: larger = nearer. Normalise inside the person, 0 (far) .. 1 (near)
vals = dm[m]
lo, hi = np.percentile(vals, 2), np.percentile(vals, 99.5)
z = np.clip((dm - lo) / (hi - lo), 0, 1)
z = ndimage.gaussian_filter(z, 2.0)
z = np.where(m, z, 0)

# ---------------------------------------------------------------- 6. tone and stipple
lum = (0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]).astype(np.float32)
MW = 400                      # the stipple works at this many map pixels across
MH = int(round(MW * CH / CW))
def to_map(a, resample=Image.BILINEAR):
    return np.asarray(Image.fromarray(a).resize((MW, MH), resample)).astype(np.float32)
lum_m = to_map(lum.astype(np.uint8))
alpha_m = to_map((alpha * 255).astype(np.uint8)) / 255
z_m = to_map((z * 255).astype(np.uint8)) / 255
cls_m = np.asarray(Image.fromarray(clsc.astype(np.uint8)).resize((MW, MH), Image.NEAREST))
mask_m = alpha_m > 0.02

# contrast curve: ink density 0 (white) .. 1 (black). A soft S-curve centred on the skin, so the
# hair, beard and brows go nearly solid, the skin keeps its shading, the highlights go sparse.
# local contrast first (a mild CLAHE), so a flat studio-lit face still has shading to engrave
import cv2
lum_m = cv2.createCLAHE(clipLimit=1.6, tileGridSize=(6, 6)).apply(np.clip(lum_m, 0, 255).astype(np.uint8)).astype(np.float32)
# an unsharp mask so eyes, nose and mouth edges stay crisp
blur = ndimage.gaussian_filter(lum_m, 3.0)
detail = np.clip((blur - lum_m) / 45, -0.5, 0.5)
noise = np.random.default_rng(7).normal(0, 0.035, lum_m.shape).astype(np.float32)
def ink_at(c):
    """Ink density for a tone curve centred on luminance c: dark stays solid, light goes sparse."""
    k = 1 / (1 + np.exp((lum_m - c) / SLOPE))
    k = np.clip(k + detail + noise, 0, 1)
    return np.where(mask_m, np.clip(k, 0.03, 1) * alpha_m, 0)
# calibrate the curve's centre to the point budget: the dither places about sum(ink) dots
lo_c, hi_c = 10.0, 230.0
for _ in range(40):
    c = (lo_c + hi_c) / 2
    if ink_at(c)[mask_m].sum() > TARGET: hi_c = c
    else: lo_c = c
ink = ink_at(c)
print(f"tone centre {c:.0f}, expected dots {ink.sum():.0f}")
# Floyd-Steinberg on the ink density: 1 = place a dot
H, W = ink.shape
err = ink.astype(np.float64).copy()
dots = np.zeros((H, W), bool)
for y in range(H):
    row = err[y]
    nxt = err[y + 1] if y + 1 < H else None
    for x in range(W):
        old = row[x]
        new = 1.0 if old >= 0.5 else 0.0
        if new:
            dots[y, x] = True
        e = old - new
        if x + 1 < W:
            row[x + 1] += e * 7 / 16
        if nxt is not None:
            if x > 0:
                nxt[x - 1] += e * 3 / 16
            nxt[x] += e * 5 / 16
            if x + 1 < W:
                nxt[x + 1] += e * 1 / 16
dots &= mask_m
ys_, xs_ = np.nonzero(dots)
count = len(xs_)
# tone of each dot: local darkness (for size and opacity), 0 light .. 1 dark
tone_map = ndimage.gaussian_filter(np.where(mask_m, ink / np.maximum(alpha_m, 1e-3), 0), 1.2)
tone = np.clip(tone_map[ys_, xs_], 0, 1)
print(f"map {MW}x{MH}  dots {count}")

# ---------------------------------------------------------------- 7. write the points and the landmarks
rng = np.random.default_rng(3)
jitter = rng.uniform(-0.5, 0.5, (count, 2))
px = np.clip((xs_ + 0.5 + jitter[:, 0]) * 16, 0, 65535).astype("<u2")   # map px * 16 (sub-pixel)
py = np.clip((ys_ + 0.5 + jitter[:, 1]) * 16, 0, 65535).astype("<u2")
pz = (z_m[ys_, xs_] * 255).astype(np.uint8)
pt = (tone * 255).astype(np.uint8)
rec = np.zeros(count, dtype=[("x", "<u2"), ("y", "<u2"), ("z", "u1"), ("t", "u1")])
rec["x"], rec["y"], rec["z"], rec["t"] = px, py, pz, pt
with open(os.path.join(outdir, "portrait.bin"), "wb") as f:
    f.write(rec.tobytes())

def to_map_pt(p):
    """photo px -> map px (+ depth there)."""
    mx = (p[0] - box[0]) * MW / CW
    my = (p[1] - box[1]) * MH / CH
    return [round(float(mx), 2), round(float(my), 2), round(float(z_m[int(np.clip(my, 0, MH - 1)), int(np.clip(mx, 0, MW - 1))]), 3)]

meta = {
    "count": int(count),
    "width": MW,
    "height": MH,
    "scale": 16,
    "eyeR": to_map_pt(eye_r),
    "eyeL": to_map_pt(eye_l),
    "bridge": to_map_pt(bridge),
    "chin": to_map_pt(chin),
    "pd": round(float(pd * MW / CW), 2),
    "roll": round(float(np.degrees(np.arctan2(eye_l[1] - eye_r[1], eye_l[0] - eye_r[0]))), 2),
    "pose": [round(float(pitch), 2), round(float(yaw), 2), round(float(roll), 2)],
}
json.dump(meta, open(os.path.join(outdir, "portrait.json"), "w"), separators=(",", ":"))
print("landmarks (map px):", meta["eyeR"], meta["eyeL"], meta["bridge"], "pd", meta["pd"])

# ---------------------------------------------------------------- 8. the still: dots and glasses on white
S = 800
sc = S / MW
still = Image.new("RGB", (S, int(round(MH * sc))), (255, 255, 255))
d = ImageDraw.Draw(still)
INK = np.array((20, 20, 20)); LIGHT = np.array((140, 140, 136))
for i in range(count):
    x = (px[i] / 16) * sc
    y = (py[i] / 16) * sc
    t = tone[i]
    r = (0.55 + 0.9 * t) * sc * 0.62
    col = tuple(int(v) for v in (LIGHT + (INK - LIGHT) * (0.35 + 0.65 * t)))
    d.ellipse((x - r, y - r, x + r, y + r), fill=col)
# glasses: the same proportions the 3D model uses (52-18-145, scaled to the pupillary distance)
mm = meta["pd"] * sc / 63.0           # px per mm
lens_w, lens_h, rim = 52 * mm, 44 * mm, 2.2 * mm
ex = [(meta["eyeR"][0] * sc, meta["eyeR"][1] * sc), (meta["eyeL"][0] * sc, meta["eyeL"][1] * sc)]
cy = (ex[0][1] + ex[1][1]) / 2 - 1.5 * mm
layer = Image.new("RGBA", still.size, (0, 0, 0, 0))
ld = ImageDraw.Draw(layer)
for x, _ in ex:
    l = x - lens_w / 2; t_ = cy - lens_h / 2
    ld.rounded_rectangle((l, t_, l + lens_w, t_ + lens_h), radius=11 * mm, fill=(31, 61, 255, 30), outline=(190, 190, 186, 230), width=max(2, int(rim)))
    ld.rounded_rectangle((l + rim, t_ + rim, l + lens_w - rim, t_ + lens_h - rim), radius=9 * mm, outline=(255, 255, 255, 160), width=1)
# keyhole bridge
bx0 = ex[0][0] + lens_w / 2; bx1 = ex[1][0] - lens_w / 2
ld.arc((bx0 - 2 * mm, cy - lens_h / 2 - 1 * mm, bx1 + 2 * mm, cy - lens_h / 2 + 9 * mm), 180, 360, fill=(190, 190, 186, 230), width=max(2, int(rim)))
mx, my = (ex[0][0] + ex[1][0]) / 2, cy
layer = layer.rotate(-meta["roll"], resample=Image.BICUBIC, center=(mx, my))
still = still if no_glasses else Image.alpha_composite(still.convert("RGBA"), layer).convert("RGB")
still.save(os.path.join(outdir, "portrait-still.webp"), quality=80, method=6)

if debug:
    Image.fromarray(comp).save(os.path.join(debug, "crop.png"))
    Image.fromarray((alpha * 255).astype(np.uint8)).save(os.path.join(debug, "alpha.png"))
    Image.fromarray((z * 255).astype(np.uint8)).save(os.path.join(debug, "depth.png"))
    Image.fromarray((ink * 255).astype(np.uint8)).save(os.path.join(debug, "ink.png"))
    pal = np.array([[0, 0, 0], [255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0], [255, 0, 255]], np.uint8)
    Image.fromarray(pal[np.clip(clsc, 0, 5)]).save(os.path.join(debug, "classes.png"))
    chk = photo.copy(); cd = ImageDraw.Draw(chk)
    cd.rectangle(box, outline=(255, 0, 0), width=8)
    for p in (eye_r, eye_l, bridge, chin, forehead):
        cd.ellipse((p[0] - 12, p[1] - 12, p[0] + 12, p[1] + 12), fill=(0, 255, 0))
    chk.resize((PW // 4, PH // 4)).save(os.path.join(debug, "crop-on-photo.jpg"), quality=85)
    print("debug images in", debug)
print("done:", count, "points,", os.path.getsize(os.path.join(outdir, "portrait.bin")), "bytes")
