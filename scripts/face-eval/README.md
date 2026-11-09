# Face evaluation (dev only)

Measures «زیباسازی» test results instead of judging them by eye alone (owner, 2026-11-09: "study and measure and find a formula to recover the face from a bad angle"). It runs on the developer's machine, on local test photos, and prints numbers. The app does not use it, and no photo or face data leaves the machine.

## Setup

```bash
bash scripts/face-eval/setup.sh
```

It installs a Python environment with MediaPipe 1.2.2 and four models into `~/.whoush-face` (about 380 MB in all; set `WHOUSH_FACE_DIR` to change it). Each model is checked against its recorded SHA-256:

| Model | Licence | Size | Use |
|---|---|---|---|
| MediaPipe Face Landmarker v1 | Apache-2.0 | 3.7 MB | 478 face points and the head pose |
| OpenCV Zoo YuNet (2023mar) | Apache-2.0 | 0.2 MB | finds the face for recognition |
| OpenCV Zoo SFace (2021dec) | Apache-2.0 | 38.7 MB | identity similarity |
| MediaPipe hair segmenter v1 | Apache-2.0 (model card) | 0.8 MB | hairline and hair cover (traits.py) |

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

## Trait drift

```bash
~/.whoush-face/venv/bin/python scripts/face-eval/traits.py MASTER.jpg RESULT1.jpg [RESULT2.jpg ...] [--json out.json]
```

The recogniser barely notices "the same person, but polished". This measures the four traits the owner saw drift, each result against the **accepted master**: the step-1 re-shoot, already at eye level, so the angle change never counts as drift.

- **Hair:** brow-to-hairline height at the centre and above each outer eye corner (the temples), and how much hair covers the front of the head, from the hair segmenter. Fuller hair covers more.
- **Face width:** cheek and jaw half-widths from the face's midline on each side, on the 3D landmarks turned frontal.
- **Skin texture:** fine and medium band-pass contrast on both cheeks and the forehead, with the light's slow falloff divided out. Polished skin drops.
- **Grey beard:** thin strands brighter than the beard around them and less coloured than the person's own cheek skin. Warm light tints grey hair, so a fixed colour threshold fails. A darkened grey beard drops.

Compare photos at a similar pose and expression: a master that is still turned moves the temple readings.

First readings (2026-11-09, step 1 → final; one pair each, so no thresholds yet):

| | Liked run | "Very bad drift" run | Test A |
|---|---|---|---|
| Front hair cover | +7% | **+28%** | −1% |
| Fine skin texture | −32% | **−42%** | −5% |
| Grey beard strands | −8% | **−16%** | **−37%** (the darker chin seen) |
| Cheek and jaw half-widths | within ±4% | within ±4% | +1 to +5% |

The "slimmer" look of the drift run was not the face's shape; it came with the fuller, taller hair.

## Reading the numbers

These come from the first study (2026-11-09), with details in `docs/evidence/DRIFT.md`:

- **Identity:** another person scores about 0.15, the same person 0.55 and up, and SFace's published same-person line is 0.363. The result the owner called "very bad drift" (fuller hair, polished skin, a slimmer look) scored lowest (0.68 against the levelled source, against 0.70–0.77 for the good results), but only by a few hundredths. Use identity as a guard against a different person and to rank versions, not as a fine drift alarm.
- **A low-angle selfie scored 0.31 against the same man's frontal photo:** a bad angle alone hides who someone is. A good re-shoot raised it to 0.76.

## Privacy

Face embeddings are biometric data. Keep this a dev tool on test photos with the people's consent. Never commit the photos: `test-reports/` and `.media/` are git-ignored. Using face recognition in the product needs the owner's privacy and legal decision first.
