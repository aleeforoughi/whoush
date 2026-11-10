# Drift awareness

**Status:** added 2026-11-08 at the owner's request ("Whoush shouldn't guess what it doesn't know"). Code: `lib/drift.ts`, with the check in `lib/orchestrator.ts`.

**What each photo shows:** the photo check at upload (the same vision call as the safety check and Beautify) records it for the main person:
- framing: face, head and shoulders, half body or full body;
- head angle: front, three-quarter, profile or back;
- whether the teeth show;
- whether the eyes are open.

The server keeps this with its record of the photo.

**What a request needs:** its words decide it.
- Another head angle: «نیم‌رخ», «از بغل», «سه‌رخ», «از پشت», "side view".
- The whole body: «تمام‌قد», «زوم‌اوت», «ایستاده», «راه میره», "full body", "walking".
- A smile with teeth: «بخنده», «لبخند», "smile", "teeth".
- Open eyes: when every photo has them closed and Whoush makes a new picture of the person. An edit keeps the photo's own eyes. A request that keeps them closed asks nothing.

**The check:** when nothing covers a need, Whoush asks once, before any planning.
- **What the user sees:** a friendly line saying what it can't know from these photos, the existing photo-request card with exactly the photos it needs, and «همین‌طوری بساز» for its best guess.
- **No second ask:** sending photos with «ادامه», or skipping, goes on without asking again.
- **Saved characters:** their angles count as coverage.
- **Exempt:** brush edits and «زیباسازی» are exempt, since they keep to what is visible.

**Tests:** `tests/drift.test.ts`. Not yet run live.

## Measuring a face across angles (dev study, 2026-11-09)

**Why:** the owner gave a low-angle selfie and a frontal photo of the same man, "to study and measure and find a formula to recover the face from a bad angle". The frontal photo is only for study; tests use the single bad photo. The tool is `scripts/face-eval/` (dev only, Apache-2.0 models, nothing in the app).

**What a low angle does:** in eye spacings, measured on the face's own 3D landmarks turned to frontal (MediaPipe Face Landmarker; head pose pitch −23°, yaw −17°, roll −13°):
- The widths survive. Mouth 0.83 against 0.84 in the frontal photo, cheeks 2.25 against 2.19, jaw 1.91 against 1.80.
- The vertical spacing mostly comes back once the head is turned to frontal. Eyes to nose 0.71 against 0.74, nose to mouth 0.37 against 0.36, mouth to chin 0.76 against 0.77.
- What the camera hid stays off: the forehead (0.38 against 0.50) and the nose width (0.59 against 0.69).
- The eye line must come from the eye corners. A downward gaze moves the irises, not the corners.

**Warping before the model does not help:**
- A 2D warp to frontal proportions fixed the spacing, but not the nose seen from below or the lowered eyelids.
- A per-triangle 3D warp tears and folds on a face seen from below.
- The plain re-shoot was best. The restored camera step on the raw photo came out frontal (pitch 1°, yaw −4°), within 6% of the frontal photo on every proportion, and scored 0.76 identity against it.

**Identity (OpenCV SFace, cosine; same person above 0.363):**
- The low-angle selfie itself scored only 0.31 against the same man's frontal photo; levelled, it scored 0.69.
- Against the levelled source, the good results scored 0.70–0.77. The result the owner called "very bad drift" (fuller hair, polished skin, a slimmer look) scored 0.68, the lowest but by a thin margin. Another person scored 0.14–0.16.
- So identity is a guard against a different person and a ranking signal, not a fine drift alarm.
- Face embeddings are biometric data: product use needs the owner's privacy and legal decision first.


## Trait drift through the package (dev study, 2026-11-09)

The recogniser barely notices "the same person, but polished", so `scripts/face-eval/traits.py` measures the four traits the owner saw drift, each result against the step-1 re-shoot (already at eye level). It uses Google's MediaPipe hair segmenter (Apache-2.0 per its model card) for hair, the 3D landmarks for widths, band-pass contrast for skin, and thin bright low-colour strands for grey beard hairs. Same man's selfie, step 1 → final:

| Run | Front hair cover | Fine skin texture | Grey beard strands | Cheek/jaw half-widths | Identity vs levelled source |
|---|---|---|---|---|---|
| Liked run (2026-11-08) | +7% | −32% | −8% | within ±4% | 0.74 |
| Owner's "very bad drift" run | +28% | −42% | −16% | within ±2% | 0.68 |
| Original sent into steps 2–3, shoulders-only pose | +14% | −30% | −25% | within ±3% | 0.71 |

With the original sent along, hair and skin drift fell to about half and to the liked run's level, and no hand was added. Step 2 alone kept the beard (−8%); the darkening came in step 3, whose first try came back unchanged and whose retry (the JSON shape, "every fix visible") darkened it. One run per condition, so these are directions, not thresholds.

## Pose step: eyes, hands and the retry (dev study, 2026-11-10)

The owner's test photo: a close selfie of a woman, platinum bob, red lips, one hand at her hair. Nano Banana Pro, the three-step package, scored with `scripts/face-eval/` (identity against the levelled source; iris colour as mean Lab a/b of the iris ring).

| | Run 1 (before the iris lock) | Run 2 (iris lock) |
|---|---|---|
| Pose picked; hand | collar, her own hand moved to the strap | shoulders, hand kept where it was |
| Iris a/b, original R +6/+4, L +3/+5 | step 3: **+13/+7, +11/+9** (eyes turned brown) | step 3: +5/+1, +4/+1 (kept) |
| Identity step 1 / 2 / 3 | 0.96 / 0.91 / 0.90 | 0.95 / 0.84 / 0.81 |
| Fine skin texture, step 1 to 3 | −27% | −31% |
| Step 3 | first try | unchanged once, then the JSON retry: **red lipstick turned nude, skin shiny** |

- The hands rule held both times: no new hand, and a visible hand was used or kept.
- Both pose-step retries seen so far drifted on something the brief keeps (the man's grey beard, 2026-11-09; her lip colour here): the retry asks for every fix to be clearly visible, and with only a subtle pose to change the model changes other things.
- The pose step smooths skin on its own (−16% to −19% from step 2 to 3) although skin is not one of its parts.
One run per setup: a direction, not proof.
