# Face evaluation (dev only)

Measures «زیباسازی» test results instead of judging them by eye alone (owner, 2026-11-09: "study and measure and find a formula to recover the face from a bad angle"). It runs on the developer's machine, on local test photos, and prints numbers. The app does not use it, and no photo or face data leaves the machine.

## Setup

```bash
bash scripts/face-eval/setup.sh
```

It installs a Python environment with MediaPipe 1.2.2 and three models into `~/.whoush-face` (about 380 MB in all; set `WHOUSH_FACE_DIR` to change it). Each model is checked against its recorded SHA-256:

| Model | Licence | Size | Use |
|---|---|---|---|
| MediaPipe Face Landmarker v1 | Apache-2.0 | 3.7 MB | 478 face points and the head pose |
| OpenCV Zoo YuNet (2023mar) | Apache-2.0 | 0.2 MB | finds the face for recognition |
| OpenCV Zoo SFace (2021dec) | Apache-2.0 | 38.7 MB | identity similarity |

InsightFace's recognition models were not used: their licence is non-commercial research only.

## Use

```bash
~/.whoush-face/venv/bin/python scripts/face-eval/face_eval.py SOURCE.jpg RESULT1.jpg [RESULT2.jpg ...] [--truth FRONTAL.jpg] [--keep DIR] [--json out.json]
```

For the source and each result it prints:

- **Head pose:** pitch, yaw and roll in degrees.
- **Proportions:** forehead, brows to eyes, eyes to the base of the nose, nose to mouth, mouth to chin, and the nose, mouth, cheek and jaw widths. All are in eye spacings, measured on the face's own 3D points turned to frontal, so a tilted head is compared fairly. The eye line comes from the eye corners: a downward gaze moves the irises.
- **Identity:** cosine similarity against the source turned level (eye line horizontal, face centred). A rolled, low-angle source scores even a good re-shoot unfairly low; levelling lifted the study selfie from 0.31 to 0.69 against the man's real frontal photo. A per-triangle 3D warp was tried and rejected: on a face seen from below it tears and folds.
- **With `--truth`:** identity against a real frontal photo of the person, for studies only.

## Reading the numbers

These come from the first study (2026-11-09), with details in `docs/evidence/DRIFT.md`:

- **Identity:** another person scores about 0.15, the same person 0.55 and up, and SFace's published same-person line is 0.363. The result the owner called "very bad drift" (fuller hair, polished skin, a slimmer look) scored lowest (0.68 against the levelled source, against 0.70–0.77 for the good results), but only by a few hundredths. Use identity as a guard against a different person and to rank versions, not as a fine drift alarm.
- **A low-angle selfie scored 0.31 against the same man's frontal photo:** a bad angle alone hides who someone is. A good re-shoot raised it to 0.76.

## Privacy

Face embeddings are biometric data. Keep this a dev tool on test photos with the people's consent. Never commit the photos: `test-reports/` and `.media/` are git-ignored. Using face recognition in the product needs the owner's privacy and legal decision first.
