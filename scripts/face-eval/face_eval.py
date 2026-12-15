#!/usr/bin/env python3
"""
Face evaluation for «زیباسازی» tests (owner, 2026-11-09: "study and measure and find a formula to recover the face from a bad angle"). DEV ONLY:
it reads local test photos and prints numbers; nothing here runs in the app, and no photo or face data leaves the machine.

For a source photo and one or more results it prints:
- head pose (pitch, yaw, roll, degrees) from MediaPipe Face Landmarker;
- face proportions in eye spacings, measured on the face's own 3D landmarks turned to frontal (so a tilted head is compared fairly);
- identity similarity (OpenCV SFace, cosine; its published same-person line is 0.363) against the source turned level (eye line horizontal):
  a rolled, low-angle source scores even a good re-shoot unfairly low, and levelling brings it close to a real frontal photo;
- with --truth, the same against a real frontal photo of the person (for studies only; the app never has one).

What the scores mean (live study, docs/evidence/DRIFT.md): another person scores about 0.15, the same person 0.55 and up; the owner's "very bad
drift" result scored lowest against a real frontal photo, but only by a few hundredths, so use identity as a guard and a ranking signal, not a fine drift alarm.

Setup: scripts/face-eval/setup.sh. Run: ~/.whoush-face/venv/bin/python scripts/face-eval/face_eval.py SOURCE RESULT... [--truth PHOTO] [--keep DIR]
"""
import argparse, json, math, os, sys, warnings
warnings.filterwarnings("ignore")  # NumPy 2 on macOS Accelerate prints spurious matmul warnings; the values are finite.
os.environ.setdefault("GLOG_minloglevel", "2")
import numpy as np, cv2, mediapipe as mp
from mediapipe.tasks.python import vision, BaseOptions

HOME = os.environ.get("WHOUSH_FACE_DIR", os.path.expanduser("~/.whoush-face"))
MODELS = os.path.join(HOME, "models")
SAME_PERSON = 0.363

# MediaPipe face mesh indices.
EYE_R, EYE_L = (33, 133), (362, 263)            # eye corners: a downward gaze moves the irises, not the corners
FOREHEAD, CHIN, SUBNASALE = 10, 152, 2
BROW_R, BROW_L, LIP_U, LIP_D = 105, 334, 13, 14
WIDTHS = {"nose": (64, 294), "mouth": (61, 291), "cheeks": (234, 454), "jaw": (172, 397)}

_landmarker = None
def landmarker():
    global _landmarker
    if _landmarker is None:
        _landmarker = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=os.path.join(MODELS, "face_landmarker.task")),
            output_facial_transformation_matrixes=True, num_faces=1))
    return _landmarker

def face_3d(path):
    """478 landmarks (pixels, with relative depth) and the head pose, or None when no face is found."""
    img = mp.Image.create_from_file(path); W, H = img.width, img.height
    r = landmarker().detect(img)
    if not r.face_landmarks: return None
    P = np.array([[l.x * W, l.y * H, l.z * W] for l in r.face_landmarks[0]])
    M = np.array(r.facial_transformation_matrixes[0]); R = M[:3, :3] / np.linalg.norm(M[:3, 0])
    pose = {"pitch": math.degrees(math.atan2(R[2, 1], R[2, 2])), "yaw": math.degrees(math.asin(-R[2, 0])), "roll": math.degrees(math.atan2(R[1, 0], R[0, 0]))}
    return {"size": (W, H), "P": P, "pose": pose}

def frontal(P):
    """The landmarks in the face's own frontal plane (x right, y toward the forehead), in eye spacings, and the eye spacing in pixels."""
    eR, eL = P[list(EYE_R)].mean(0), P[list(EYE_L)].mean(0); c = (eR + eL) / 2
    X = eL - eR; X /= np.linalg.norm(X)
    up = P[FOREHEAD] - P[CHIN]; Y = up - np.dot(up, X) * X; Y /= np.linalg.norm(Y)
    F = np.stack([(P - c) @ X, (P - c) @ Y], 1)
    ipd = np.linalg.norm(F[list(EYE_L)].mean(0) - F[list(EYE_R)].mean(0))
    return F / ipd, float(np.linalg.norm((eL - eR)[:2]))

def proportions(F):
    v = lambda i: -F[i, 1]  # below the eye line
    mouth, brow = (v(LIP_U) + v(LIP_D)) / 2, (v(BROW_R) + v(BROW_L)) / 2
    out = {"forehead": brow - v(FOREHEAD), "brow-eye": -brow, "eye-nose": v(SUBNASALE), "nose-mouth": mouth - v(SUBNASALE), "mouth-chin": v(CHIN) - mouth}
    out.update({k + " width": abs(F[a, 0] - F[b, 0]) for k, (a, b) in WIDTHS.items()})
    return out

def level(path, face, out_path):
    """The photo turned so the eye line is level and the face centred (a similarity transform fitted on the face's frontal landmarks).
    Levelling alone lifted a low-angle selfie's identity score against the same man's frontal photo from 0.31 to about 0.69 (the recogniser's
    alignment struggles with a rolled face). A per-triangle mesh warp was tried and rejected: on a face seen from below it tears and folds,
    since a flat warp cannot unfold what the camera never saw."""
    img = cv2.imread(path); H, W = img.shape[:2]
    F, ipd = frontal(face["P"]); src = face["P"][:, :2].astype(np.float32)
    dst = np.stack([W / 2 + F[:, 0] * ipd, H * 0.43 - F[:, 1] * ipd], 1).astype(np.float32)
    A, _ = cv2.estimateAffinePartial2D(src, dst)
    cv2.imwrite(out_path, cv2.warpAffine(img, A, (W, H), borderMode=cv2.BORDER_REPLICATE), [cv2.IMWRITE_JPEG_QUALITY, 92])
    return out_path

_rec = None
def identity_feature(path):
    """SFace feature of the most confident face (a large false box can appear on a bare chest), or None."""
    global _rec
    if _rec is None: _rec = cv2.FaceRecognizerSF.create(os.path.join(MODELS, "face_recognition_sface_2021dec.onnx"), "")
    img = cv2.imread(path); h, w = img.shape[:2]; s = min(1.0, 1280 / max(h, w)); img = cv2.resize(img, (int(w * s), int(h * s))); h, w = img.shape[:2]
    det = cv2.FaceDetectorYN.create(os.path.join(MODELS, "face_detection_yunet_2023mar.onnx"), "", (w, h), 0.6)
    _, faces = det.detect(img)
    if faces is None: return None
    return _rec.feature(_rec.alignCrop(img, max(faces, key=lambda f: f[14])))

def similarity(a, b):
    return None if a is None or b is None else float(_rec.match(a, b, cv2.FaceRecognizerSF_FR_COSINE))

def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("source"); ap.add_argument("results", nargs="+")
    ap.add_argument("--truth", help="a real frontal photo of the same person (studies only)")
    ap.add_argument("--keep", help="folder to keep the levelled source in (default: a temporary file)")
    ap.add_argument("--json", help="also write the numbers to this file")
    a = ap.parse_args()
    import tempfile
    src = face_3d(a.source)
    if src is None: sys.exit("no face in the source photo")
    ref_path = level(a.source, src, os.path.join(a.keep or tempfile.mkdtemp(), "levelled-source.jpg"))
    ref, truth = identity_feature(ref_path), identity_feature(a.truth) if a.truth else None
    rows = []
    for path in [a.source] + ([a.truth] if a.truth else []) + a.results:
        f = face_3d(path); feat = identity_feature(path)
        row = {"photo": path, "pose": f and f["pose"], "proportions": f and proportions(frontal(f["P"])[0]),
               "identity_vs_levelled_source": similarity(ref, feat), "identity_vs_truth": similarity(truth, feat) if truth is not None else None}
        rows.append(row)
    keys = list(rows[0]["proportions"].keys())
    print("%-28s %18s  %s  %8s %8s" % ("photo", "pitch/yaw/roll", " ".join("%10s" % k[:10] for k in keys), "id(src)", "id(true)"))
    for r in rows:
        p = r["pose"]; pr = r["proportions"] or {}
        fmt = lambda v: "     –  " if v is None else "%8.3f" % v
        print("%-28s %18s  %s  %s %s" % (os.path.basename(r["photo"])[:28], "no face" if not p else "%5.0f %5.0f %5.0f" % (p["pitch"], p["yaw"], p["roll"]),
              " ".join("%10.2f" % pr[k] if k in pr else "%10s" % "–" for k in keys), fmt(r["identity_vs_levelled_source"]), fmt(r["identity_vs_truth"])))
    print("identity: cosine, same person above %.3f; another person scores about 0.15" % SAME_PERSON)
    if a.json: json.dump(rows, open(a.json, "w"), indent=1, default=float)

if __name__ == "__main__":
    main()
