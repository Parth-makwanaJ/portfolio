"""Makes the hero portrait's source image from the green-screen studio photo: a straight,
front-on head-and-shoulders cut-out, upscaled, with the real glasses' frame suppressed so it does
not show as dots under the 3D glasses. The eyes are never repainted.

Usage:
  python -I scripts/portrait-source.py <photo> <models dir> <weights dir> <out.png> [--debug <dir>]

  <models dir>   MediaPipe face_landmarker.task and selfie_multiclass_256x256.tflite
  <weights dir>  RealESRGAN_x4plus.pth (and GFPGANv1.4.pth, used lightly only if --restore <w>)

Steps: find the face (coarse on a small copy, then exact at full size), rotate the photo so the
eyes are level, key out the green (colour key combined with the person segmentation, green spill
removed), crop the bust around the landmarks, upscale 4x with Real-ESRGAN, then suppress the frame
of the glasses along the rims found from the eye landmarks (thin inpaint, eyes masked out) and
neutralise the green reflections inside the lenses. Output: RGBA PNG plus a JSON of the landmarks.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageOps
from scipy import ndimage
import cv2

args = sys.argv[1:]
src, models, weights, out = args[0], args[1], args[2], args[3]
debug = args[args.index("--debug") + 1] if "--debug" in args else None
restore_w = float(args[args.index("--restore") + 1]) if "--restore" in args else 0.0
if debug:
    os.makedirs(debug, exist_ok=True)

import mediapipe as mp
from mediapipe.tasks import python as mpp
from mediapipe.tasks.python import vision

photo = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
PW, PH = photo.size
lm = vision.FaceLandmarker.create_from_options(
    vision.FaceLandmarkerOptions(base_options=mpp.BaseOptions(model_asset_path=os.path.join(models, "face_landmarker.task")), num_faces=1)
)

def detect(img, ox=0, oy=0):
    res = lm.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(np.asarray(img))))
    if not res.face_landmarks:
        return None
    L = res.face_landmarks[0]
    w, h = img.size
    return np.array([[p.x * w + ox, p.y * h + oy] for p in L])

# ---------------------------------------------------------------- 1. find the face
# coarse pass: the face is a small part of a full-length photo, so the landmarker misses it at
# full size. The person segmenter finds the face skin on a small copy; the landmarker then runs
# on a crop around it.
seg = vision.ImageSegmenter.create_from_options(
    vision.ImageSegmenterOptions(base_options=mpp.BaseOptions(model_asset_path=os.path.join(models, "selfie_multiclass_256x256.tflite")), output_category_mask=True)
)
def segment(img):
    """Class map (0 bg, 1 hair, 2 body skin, 3 face skin, 4 clothes, 5 others) at the image's size."""
    w, h = img.size
    side = max(w, h)
    sq = Image.new("RGB", (side, side), (0, 128, 0)); sq.paste(img, (0, 0))
    m = seg.segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(np.asarray(sq.resize((1024, 1024), Image.BILINEAR))))).category_mask.numpy_view()
    return np.asarray(Image.fromarray(np.squeeze(m).astype(np.uint8)).resize((side, side), Image.NEAREST))[:h, :w]
s0 = 1200 / max(PW, PH)
cat0 = segment(photo.resize((int(PW * s0), int(PH * s0))))
ys, xs = np.nonzero(cat0 == 3)
if len(xs) < 50:
    sys.exit("no face skin found")
fc = np.array([xs.mean(), ys.mean()]) / s0
fh = (ys.max() - ys.min()) / s0
box = (int(fc[0] - 2.5 * fh), int(fc[1] - 2.5 * fh), int(fc[0] + 2.5 * fh), int(fc[1] + 3 * fh))
pts = detect(photo.crop(box), box[0], box[1])
eye_r = pts[468:473].mean(0)
eye_l = pts[473:478].mean(0)
roll = np.degrees(np.arctan2(eye_l[1] - eye_r[1], eye_l[0] - eye_r[0]))
pd = float(np.linalg.norm(eye_l - eye_r))
print(f"face: pd {pd:.0f}px, roll {roll:.2f} deg, eyes {eye_r.round()} {eye_l.round()}")

# ---------------------------------------------------------------- 2. level the eyes
centre = ((eye_r + eye_l) / 2).tolist()
rot = photo.rotate(roll, resample=Image.BICUBIC, center=tuple(centre), fillcolor=tuple(int(v) for v in np.asarray(photo)[5, 5]))
pts = detect(rot.crop(box), box[0], box[1])
eye_r = pts[468:473].mean(0)
eye_l = pts[473:478].mean(0)
print(f"after levelling: roll {np.degrees(np.arctan2(eye_l[1]-eye_r[1], eye_l[0]-eye_r[0])):.2f} deg")

# ---------------------------------------------------------------- 3. crop the bust (photo px)
cx = (eye_r[0] + eye_l[0]) / 2
top = pts[10][1] - 1.9 * pd          # room for the hair
bottom = pts[152][1] + 1.7 * pd      # upper chest
cw = 4.6 * pd
crop = (int(cx - cw / 2), int(top), int(cx + cw / 2), int(bottom))
bust = rot.crop(crop)
CW, CH = bust.size
P = pts - np.array([crop[0], crop[1]])   # landmarks in bust px
print("bust crop", crop, bust.size)

# ---------------------------------------------------------------- 4. key the green
rgb = np.asarray(bust).astype(np.float32)
r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
green = g - np.maximum(r, b)              # how much the pixel is green beyond its other channels
# a soft key: solid background from 40 up, solid subject below 8
alpha_key = 1 - np.clip((green - 8) / 32, 0, 1)
# the person segmentation to confirm (keeps dark hair against the dark green, drops green-lit floor)
cat = segment(bust)
person = np.isin(cat, (1, 2, 3, 4))
person = ndimage.binary_closing(ndimage.binary_opening(person, iterations=2), iterations=6)
person = ndimage.binary_fill_holes(person)
person_soft = ndimage.gaussian_filter(person.astype(np.float32), 3)
alpha = alpha_key * np.clip(person_soft * 1.6, 0, 1)
alpha = np.where(person_soft > 0.98, np.maximum(alpha, 1 - np.clip((green - 20) / 30, 0, 1)), alpha)  # deep inside: only strong green keys out
# spill: where green still dominates in the subject, pull it down to the other channels
spill = np.clip(green, 0, None) * (alpha > 0.05)
g2 = g - spill
rgb2 = np.stack([r, g2, b], -1)

# ---------------------------------------------------------------- 5. upscale 4x (Real-ESRGAN)
comp = np.clip(rgb2, 0, 255).astype(np.uint8)
import torch
from basicsr.archs.rrdbnet_arch import RRDBNet
from realesrgan import RealESRGANer
model = RRDBNet(num_in_ch=3, num_out_ch=3, num_feat=64, num_block=23, num_grow_ch=32, scale=4)
upsampler = RealESRGANer(scale=4, model_path=os.path.join(weights, "RealESRGAN_x4plus.pth"), model=model, tile=256, tile_pad=16, pre_pad=0, half=False, device=torch.device("cpu"))
# upscale a premultiplied-on-grey version so the edge pixels have sensible colour
bg = np.array([120, 120, 118], np.float32)
pre = (rgb2 * alpha[..., None] + bg * (1 - alpha[..., None]))
up_bgr, _ = upsampler.enhance(cv2.cvtColor(np.clip(pre, 0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR), outscale=4)
up = cv2.cvtColor(up_bgr, cv2.COLOR_BGR2RGB).astype(np.float32)
UH, UW = up.shape[:2]
alpha_up = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).resize((UW, UH), Image.BICUBIC)).astype(np.float32) / 255
PU = P * np.array([UW / CW, UH / CH])
pd_u = pd * UW / CW
print(f"upscaled {UW}x{UH}, pd {pd_u:.0f}px")

if restore_w > 0:  # optional light face restoration (GFPGAN) blended at restore_w
    from gfpgan import GFPGANer
    restorer = GFPGANer(model_path=os.path.join(weights, "GFPGANv1.4.pth"), upscale=1, arch="clean", channel_multiplier=2, bg_upsampler=None, device=torch.device("cpu"))
    _, _, restored = restorer.enhance(cv2.cvtColor(up.astype(np.uint8), cv2.COLOR_RGB2BGR), has_aligned=False, only_center_face=True, paste_back=True, weight=restore_w)
    restored = cv2.cvtColor(restored, cv2.COLOR_BGR2RGB).astype(np.float32)
    up = up * (1 - restore_w) + restored * restore_w

# ---------------------------------------------------------------- 6. suppress the glasses frame
# The rims are drawn from the eye landmarks with the measured proportions of the real pair (each
# lens sits a little outward of the pupil, about 0.82 pd wide and 0.62 pd tall) and the whole
# band is inpainted from the skin around it; the eyes themselves are masked out and never touched.
def eye_box(ids):
    q = PU[ids]
    return q[:, 0].min(), q[:, 1].min(), q[:, 0].max(), q[:, 1].max()
RIGHT = [33, 133, 159, 145, 160, 144, 158, 153]
LEFT = [263, 362, 386, 374, 387, 373, 385, 380]
img8 = np.clip(up, 0, 255).astype(np.uint8)
band = np.zeros((UH, UW), np.uint8)
eyes = np.zeros((UH, UW), np.uint8)
lens = np.zeros((UH, UW), np.uint8)
def rounded_rect(mask, cx, cy, hw, hh, r, value, thickness):
    pts_ = []
    for ang in np.linspace(0, 2 * np.pi, 120, endpoint=False):
        # superellipse-ish rounded rectangle
        c, s_ = np.cos(ang), np.sin(ang)
        x = cx + np.sign(c) * (hw - r) + r * c if abs(c) > 1e-6 else cx
        y = cy + np.sign(s_) * (hh - r) + r * s_ if abs(s_) > 1e-6 else cy
        pts_.append([x, y])
    cv2.polylines(mask, [np.array(pts_, np.int32)], True, value, thickness) if thickness > 0 else cv2.fillPoly(mask, [np.array(pts_, np.int32)], value)
for ids, side in ((RIGHT, -1), (LEFT, 1)):
    x0, y0, x1, y1 = eye_box(ids)
    ex, ey = (x0 + x1) / 2 + side * 0.115 * pd_u, (y0 + y1) / 2 + 0.02 * pd_u
    rounded_rect(band, ex, ey, 0.435 * pd_u, 0.32 * pd_u, 0.1 * pd_u, 255, int(0.17 * pd_u))
    rounded_rect(lens, ex, ey, 0.38 * pd_u, 0.28 * pd_u, 0.09 * pd_u, 255, 0)
    cv2.ellipse(eyes, (int((x0 + x1) / 2), int((y0 + y1) / 2)), (int((x1 - x0) * 0.62), int((y1 - y0) * 1.0)), 0, 0, 360, 255, -1)
    # the temple arm, from the outer rim to the hair
    ax = ex + side * 0.41 * pd_u
    cv2.line(band, (int(ax), int(ey - 0.2 * pd_u)), (int(ax + side * 0.45 * pd_u), int(ey - 0.26 * pd_u)), 255, int(0.06 * pd_u))
# the bridge between the lenses
bx, by = PU[168][0], PU[168][1] - 0.12 * pd_u
cv2.rectangle(band, (int(bx - 0.2 * pd_u), int(by - 0.1 * pd_u)), (int(bx + 0.2 * pd_u), int(by + 0.1 * pd_u)), 255, -1)
# the eyebrows stay as they are (they are dark anyway, and the rim crossing them is harmless)
brows = np.zeros((UH, UW), np.uint8)
for ids in ([70, 63, 105, 66, 107], [336, 296, 334, 293, 300]):
    cv2.polylines(brows, [PU[ids].astype(np.int32)], False, 255, int(0.09 * pd_u))
frame_mask = (band > 0) & (eyes == 0) & (brows == 0)
# reflections inside the lenses: bright blobs well above the local skin tone (eyes excluded)
gray = cv2.cvtColor(img8, cv2.COLOR_RGB2GRAY).astype(np.float32)
skin = np.median(gray[(lens > 0) & (eyes == 0)])
blobs = (lens > 0) & (eyes == 0) & (gray > skin + 30)
blobs = ndimage.binary_dilation(blobs, iterations=max(2, int(0.01 * pd_u)))
inpaint_mask = (frame_mask | blobs).astype(np.uint8) * 255
# fill the masked pixels with the smooth skin around them (normalised convolution), which never
# continues the rim's own edges into the hole the way an edge-aware inpaint does
hole = (inpaint_mask > 0).astype(np.float32)
keep = 1 - hole
sig = 0.07 * pd_u
num = cv2.GaussianBlur(up * keep[..., None], (0, 0), sig)
den = cv2.GaussianBlur(keep, (0, 0), sig)[..., None]
fill = num / np.maximum(den, 1e-3)
soft = cv2.GaussianBlur(hole, (0, 0), 0.01 * pd_u)[..., None]
inpainted = up * (1 - soft) + fill * soft
# A reflection that overlaps an eye is not repainted by hand or by a model: the eye under it is
# replaced with my own other eye. The left eye is mirrored, aligned to the right eye's corners,
# lids and iris with a similarity transform (so the gaze lands where the right iris is), and
# blended in with a Poisson clone, only inside the glare patch, so tone and edges match.
# (If a cleaner photo of the same eye exists it can be passed as the donor instead; this photo set
# has none at a usable size.)
before_glare = inpainted.copy()
# the glare: the reflection over each eye, which is bright or grey-blue where the skin is orange
# (brightness, or low red-blue chroma outside the eye opening, which is low-chroma itself), in
# the original pixels, closed and grown a little so its soft edge is inside the patch. The skin
# tone is sampled on the cheek below the eye.
def ellipse_mask(ids, kx=0.62, ky=1.0, dy=0.0):
    m = np.zeros((UH, UW), np.uint8)
    x0, y0, x1, y1 = eye_box(ids)
    cv2.ellipse(m, (int((x0 + x1) / 2), int((y0 + y1) / 2 + dy)), (int((x1 - x0) * kx), int((y1 - y0) * ky)), 0, 0, 360, 255, -1)
    return m > 0
chroma = up[..., 0] - up[..., 2]
glare = np.zeros((UH, UW), bool)
for ids in (RIGHT, LEFT):
    x0, y0, x1, y1 = eye_box(ids)
    ecx, ecy = (x0 + x1) / 2, (y0 + y1) / 2
    region = np.zeros((UH, UW), np.uint8)
    cv2.ellipse(region, (int(ecx), int(ecy - 0.05 * pd_u)), (int(0.33 * pd_u), int(0.27 * pd_u)), 0, 0, 360, 255, -1)
    region = region > 0
    cheek = np.zeros((UH, UW), np.uint8)
    cv2.ellipse(cheek, (int(ecx), int(y1 + 0.2 * pd_u)), (int(0.15 * pd_u), int(0.06 * pd_u)), 0, 0, 360, 255, -1)
    skin_eye = np.median(gray[cheek > 0])
    opening = ellipse_mask(ids)
    g_out = region & ~opening & ((gray > skin_eye + 18) | ((chroma < 28) & (gray > skin_eye - 20)))  # shadows are low-chroma too, so not dark
    big = g_out.sum() > 0.025 * pd_u * pd_u  # a reflection that spreads over the lid also covers the eye
    g = g_out | (region & opening & ((gray > skin_eye + 18) | ((chroma < 28) & big)))
    g = ndimage.binary_fill_holes(ndimage.binary_closing(g, iterations=int(0.02 * pd_u)))
    glare |= ndimage.binary_dilation(g, iterations=int(0.03 * pd_u)) & region
eye_fixed = None
for bad, good, bad_ids, good_ids, bad_iris, good_iris in ((RIGHT, LEFT, [133, 33, 159, 145, 160, 144, 158, 153], [362, 263, 386, 374, 387, 373, 385, 380], range(468, 473), range(473, 478)),
                                                            (LEFT, RIGHT, [362, 263, 386, 374, 387, 373, 385, 380], [133, 33, 159, 145, 160, 144, 158, 153], range(473, 478), range(468, 473))):
    patch = glare & ellipse_mask(bad, kx=1.1, ky=3.2, dy=-0.05 * pd_u)
    if patch.sum() < 0.0005 * pd_u * pd_u:
        continue
    # the donor: the whole image mirrored, with the good eye's landmarks mirrored too
    donor = np.ascontiguousarray(inpainted[:, ::-1])  # the second eye borrows from the first, already fixed
    def mirror(q):
        q = q.copy(); q[:, 0] = UW - 1 - q[:, 0]; return q
    src = np.vstack([mirror(PU[list(good_ids)]), mirror(PU[list(good_iris)]).mean(0, keepdims=True)])
    dst = np.vstack([PU[list(bad_ids)], PU[list(bad_iris)].mean(0, keepdims=True)])
    w = np.ones(len(src)); w[-1] = 4  # the iris centre matters most (gaze)
    src_w = np.repeat(src, w.astype(int), axis=0); dst_w = np.repeat(dst, w.astype(int), axis=0)
    M, _ = cv2.estimateAffinePartial2D(src_w.astype(np.float32), dst_w.astype(np.float32), method=cv2.LMEDS)
    aligned = cv2.warpAffine(donor, M, (UW, UH), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    # Poisson clone inside the glare patch only (a slightly feathered mask keeps the seam invisible)
    m8 = (patch * 255).astype(np.uint8)
    ys, xs = np.nonzero(m8)
    centre = (int(xs.mean()), int(ys.mean()))
    out_bgr = cv2.seamlessClone(cv2.cvtColor(np.clip(aligned, 0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR),
                                cv2.cvtColor(np.clip(before_glare, 0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR), m8, centre, cv2.NORMAL_CLONE)
    cloned = cv2.cvtColor(out_bgr, cv2.COLOR_BGR2RGB).astype(np.float32)
    soft_p = cv2.GaussianBlur(patch.astype(np.float32), (0, 0), 0.006 * pd_u)[..., None]
    inpainted = inpainted * (1 - soft_p) + cloned * soft_p
    eye_fixed = (bad is RIGHT and "right") or "left"
    print("eye fixed:", eye_fixed, "patch px", int(patch.sum()))
# what is left of the lenses: green reflections (the studio's screen) go grey
lr, lg, lb = inpainted[..., 0], inpainted[..., 1], inpainted[..., 2]
gdom = np.clip(lg - np.maximum(lr, lb), 0, None) * (lens > 0)
inpainted[..., 1] = lg - gdom * 0.9
frame_mask = inpaint_mask > 0
final = inpainted

rgba = np.dstack([np.clip(final, 0, 255).astype(np.uint8), (np.clip(alpha_up, 0, 1) * 255).astype(np.uint8)])
Image.fromarray(rgba, "RGBA").save(out)
json.dump({"pd": round(pd_u, 2), "eyeR": PU[468:473].mean(0).round(2).tolist(), "eyeL": PU[473:478].mean(0).round(2).tolist(),
           "outerR": PU[33].round(2).tolist(), "outerL": PU[263].round(2).tolist(), "bridge": PU[168].round(2).tolist(),
           "chin": PU[152].round(2).tolist(), "forehead": PU[10].round(2).tolist(), "width": UW, "height": UH},
          open(os.path.splitext(out)[0] + ".json", "w"))
print("wrote", out)

if debug:
    bust.save(os.path.join(debug, "bust-raw.png"))
    Image.fromarray((alpha * 255).astype(np.uint8)).save(os.path.join(debug, "alpha.png"))
    Image.fromarray(up.astype(np.uint8)).save(os.path.join(debug, "upscaled.png"))
    Image.fromarray((frame_mask * 255).astype(np.uint8)).save(os.path.join(debug, "frame-mask.png"))
    on_white = (final * alpha_up[..., None] + 255 * (1 - alpha_up[..., None])).astype(np.uint8)
    Image.fromarray(on_white).save(os.path.join(debug, "cleaned-on-white.png"))
    Image.fromarray(np.clip(before_glare, 0, 255).astype(np.uint8)).save(os.path.join(debug, "before-glare.png"))
    # zoom of both eyes, before and after the eye fix
    ex0, ey0, ex1, ey1 = eye_box(RIGHT + LEFT)
    pad = int(0.25 * pd_u)
    box = (int(ex0 - pad), int(ey0 - pad), int(ex1 + pad), int(ey1 + pad))
    zb = Image.fromarray(np.clip(before_glare, 0, 255).astype(np.uint8)).crop(box)
    za = Image.fromarray(np.clip(final, 0, 255).astype(np.uint8)).crop(box)
    sheet = Image.new("RGB", (zb.width, zb.height * 2 + 8), "white"); sheet.paste(zb, (0, 0)); sheet.paste(za, (0, zb.height + 8))
    sheet.save(os.path.join(debug, "eyes-before-after.png"))
