#!/usr/bin/env python3
"""
Trait drift for «زیباسازی» tests (DEV ONLY; local photos, numbers printed, nothing leaves the machine).

The face recogniser barely notices "the same man, but polished": the owner's "very bad drift" result (fuller hair on a receding hairline, smoother
skin, a slimmer face, a darker grey beard) scored within a few hundredths of the good ones. This measures those four traits on their own, each
result against the ACCEPTED MASTER (the step-1 re-shoot, already at eye level), so the angle never counts as drift:

- hair: brow-to-hairline height at the centre and above each outer eye corner (the temples), in eye spacings, and how much hair covers the front
  of the head, from Google's hair segmenter. A fuller, lower hairline is smaller; fuller hair covers more.
- face width: cheek and jaw half-widths from the face's midline on each side, on the 3D landmarks turned frontal, in eye spacings.
- skin texture: fine and medium band-pass contrast on both cheeks and the forehead, after dividing out the low-frequency light. Polished skin drops.
- beard grey: the share of bright, colourless strands among the hair-like pixels of the chin and jaw. A darkened grey beard drops.

Only compare photos at a similar pose (the master and later steps are all frontal) and expression. A face too small to read is reported as such.
Run: ~/.whoush-face/venv/bin/python scripts/face-eval/traits.py MASTER RESULT... [--json out]
"""
import argparse, json, math, os, sys, warnings
warnings.filterwarnings("ignore")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from face_eval import face_3d, frontal, EYE_R, EYE_L, FOREHEAD, MODELS
import mediapipe as mp
from mediapipe.tasks.python import vision, BaseOptions

MIDLINE = 168                                   # between the eyes, on the nose bridge
CHEEK_SIDE, JAW_SIDE = (234, 454), (172, 397)   # right, left
CHEEK_PATCH, FOREHEAD_PATCH = (50, 280), 151
BROW_TOP_R, BROW_TOP_L = [70, 63, 105], [300, 293, 334]   # the upper edge of each brow, outer half
# The chin and jaw below the lower lip: the lower lip's outer edge, then the jawline back round.
BEARD = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172]
MIN_IPD = 60                                     # eye spacing in pixels below which strands and pores cannot be read

def levelled(path, face):
    """The photo turned so the eye line is level (native scale: strands and pores need every pixel), its landmarks, and the eye spacing in pixels."""
    img = cv2.imread(path); P = face["P"][:, :2]
    eR, eL = P[list(EYE_R)].mean(0), P[list(EYE_L)].mean(0)
    ang = math.degrees(math.atan2(eL[1] - eR[1], eL[0] - eR[0]))
    c = (eR + eL) / 2; M = cv2.getRotationMatrix2D((float(c[0]), float(c[1])), ang, 1.0)
    out = cv2.warpAffine(img, M, (img.shape[1], img.shape[0]), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    Q = np.hstack([P, np.ones((len(P), 1))]) @ M.T
    return out, Q, float(np.linalg.norm(eL - eR))

_hair = None
def hair_mask(img):
    """Hair confidence (0..1) per pixel from Google's MediaPipe hair segmenter (Apache-2.0; selfie photos of one person, per its model card)."""
    global _hair
    if _hair is None:
        _hair = vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(
            base_options=BaseOptions(model_asset_path=os.path.join(MODELS, "hair_segmenter.tflite")), output_confidence_masks=True))
    rgb = np.ascontiguousarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
    return _hair.segment(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)).confidence_masks[1].numpy_view().reshape(img.shape[:2]).copy()

def hairline(img, Q, ipd, debug=None):
    """From the hair segmenter, in eye spacings: the brow-to-hairline height at the centre and above each outer eye corner (the temples; a fuller,
    lower hairline is smaller), and how much hair covers the front of the head (the band from the brows' outer ends inward, up to 2.2 eye
    spacings above the brows; the mean hair confidence, so sparse hair counts for less). Each column starts above its own brow."""
    H = hair_mask(img); brow_y = (Q[105, 1] + Q[334, 1]) / 2; half = max(2, int(ipd * 0.03)); run = max(3, int(ipd * 0.03))
    out = {}
    for name, x, start in (("centre", Q[FOREHEAD, 0], brow_y), ("temple R", Q[EYE_R[0], 0], Q[BROW_TOP_R, 1].min()), ("temple L", Q[EYE_L[1], 0], Q[BROW_TOP_L, 1].min())):
        x = int(x); y0 = int(start - ipd * 0.08); on = 0; top = None
        for y in range(y0, max(0, int(brow_y - ipd * 2.5)), -1):
            on = on + 1 if H[y, max(0, x - half):x + half + 1].mean() > 0.5 else 0
            if on >= run: top = y + run; break
        out[name] = None if top is None else (brow_y - top) / ipd
        if debug is not None: debug.append((x, y0, top))
    x0, x1 = int(Q[EYE_R[0], 0]), int(Q[EYE_L[1], 0]); y0, y1 = max(0, int(brow_y - 2.2 * ipd)), int(brow_y - 0.2 * ipd)
    out["front cover"] = float(H[y0:y1, x0:x1].mean())
    return out

def widths(face):
    F, _ = frontal(face["P"]); m = F[MIDLINE, 0]
    return {"cheek R": m - F[CHEEK_SIDE[0], 0], "cheek L": F[CHEEK_SIDE[1], 0] - m, "jaw R": m - F[JAW_SIDE[0], 0], "jaw L": F[JAW_SIDE[1], 0] - m}

def texture(img, Q, ipd):
    """Fine and medium band-pass contrast on the cheeks and forehead, each patch scaled to the same size per eye spacing (so a larger face is
    not read as rougher) and divided by its blurred self (so light falloff is not read as texture)."""
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32) + 1
    s = 160.0 / ipd; side = int(0.32 * ipd)
    vals = {"fine": [], "medium": []}
    for i in (*CHEEK_PATCH, FOREHEAD_PATCH):
        x, y = int(Q[i, 0]), int(Q[i, 1])
        p = g[max(0, y - side // 2):y + side // 2, max(0, x - side // 2):x + side // 2]
        if p.size < 64: continue
        p = cv2.resize(p, None, fx=s, fy=s, interpolation=cv2.INTER_CUBIC if s > 1 else cv2.INTER_AREA)
        base = cv2.GaussianBlur(p, (0, 0), 8); rel = p / base
        b1, b2, b4 = (cv2.GaussianBlur(rel, (0, 0), k) for k in (0.8, 2, 4))
        vals["fine"].append(float((b1 - b2).std())); vals["medium"].append(float((b2 - b4).std()))
    return {k: float(np.mean(v)) * 1000 if v else None for k, v in vals.items()}

def beard(img, Q, ipd):
    """Grey strands in the chin and jaw: thin lines brighter than the beard around them (a white top-hat at strand width) and less coloured than this
    face's own cheek skin (warm light tints grey hair, so a fixed colour line fails). Reported as the share of the beard area they cover, and the
    share of hair-like (darker than the cheeks) pixels. Shine on skin is broad, not strand-thin, and clipped pixels are left out."""
    mask = np.zeros(img.shape[:2], np.uint8); cv2.fillPoly(mask, [Q[BEARD].astype(np.int32)], 255); inside = mask > 0
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32); L = lab[..., 0]; chroma = np.hypot(lab[..., 1] - 128, lab[..., 2] - 128)
    r = max(2, int(ipd * 0.012)); cheek = np.zeros_like(mask)
    for i in CHEEK_PATCH: cv2.circle(cheek, (int(Q[i, 0]), int(Q[i, 1])), max(3, int(ipd * 0.1)), 255, -1)
    skin_c, skin_L = float(np.median(chroma[cheek > 0])), float(np.median(L[cheek > 0]))
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))
    tophat = cv2.morphologyEx(L, cv2.MORPH_TOPHAT, k)
    grey = inside & (tophat > 18) & (chroma < skin_c * 0.85) & (L < 245)
    hair = inside & (L < skin_L * 0.7)
    area = max(1, int(inside.sum()))
    return {"grey strands": grey.sum() / area, "dark hair area": hair.sum() / area}

def traits(path):
    face = face_3d(path)
    if face is None: return None
    img, Q, ipd = levelled(path, face)
    t = {"ipd px": ipd, **{"hairline " + k: v for k, v in hairline(img, Q, ipd).items()}, **widths(face)}
    if ipd >= MIN_IPD:
        t.update({"skin " + k: v for k, v in texture(img, Q, ipd).items()}); t.update({"beard " + k: v for k, v in beard(img, Q, ipd).items()})
    return t

def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("master"); ap.add_argument("results", nargs="+"); ap.add_argument("--json")
    a = ap.parse_args()
    rows = [(p, traits(p)) for p in [a.master] + a.results]
    if rows[0][1] is None: sys.exit("no face in the master")
    keys = [k for k in rows[0][1] if k != "ipd px"]
    print("%-24s" % "trait" + "".join("%16s" % os.path.basename(p)[:15] for p, _ in rows))
    for k in keys:
        line = "%-24s" % k
        for i, (_, t) in enumerate(rows):
            v = t.get(k) if t else None; m = rows[0][1].get(k)
            if v is None: line += "%16s" % "–"; continue
            line += "%16s" % ("%.3f" % v if i == 0 or not m else "%.3f (%+.0f%%)" % (v, 100 * (v - m) / abs(m)))
        print(line)
    print("eye spacing (px): " + ", ".join("%.0f" % t["ipd px"] if t else "no face" for _, t in rows) + "; below %d px, skin and beard are not read" % MIN_IPD)
    if a.json: json.dump([{"photo": p, "traits": t} for p, t in rows], open(a.json, "w"), indent=1, default=float)

if __name__ == "__main__":
    main()
