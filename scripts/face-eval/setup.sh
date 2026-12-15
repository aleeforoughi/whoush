#!/usr/bin/env bash
# Sets up the face-evaluation dev tool (scripts/face-eval/README.md): a Python environment with MediaPipe, and four models, each checked against its
# recorded SHA-256. Everything goes to $WHOUSH_FACE_DIR (default ~/.whoush-face), outside the repo. Dev only; nothing here is used by the app.
set -euo pipefail
DIR="${WHOUSH_FACE_DIR:-$HOME/.whoush-face}"
mkdir -p "$DIR/models"
[ -x "$DIR/venv/bin/python" ] || python3 -m venv "$DIR/venv"
"$DIR/venv/bin/pip" install -q --upgrade pip
"$DIR/venv/bin/pip" install -q "mediapipe==1.2.2"   # brings OpenCV and NumPy (about 340 MB in all)

fetch() { # url file sha256
  local out="$DIR/models/$2"
  if [ -f "$out" ] && [ "$(shasum -a 256 "$out" | cut -d' ' -f1)" = "$3" ]; then echo "ok $2"; return; fi
  curl -sSfL -o "$out.part" "$1"
  local got; got="$(shasum -a 256 "$out.part" | cut -d' ' -f1)"
  if [ "$got" != "$3" ]; then rm -f "$out.part"; echo "checksum mismatch for $2: $got" >&2; exit 1; fi
  mv "$out.part" "$out"; echo "fetched $2"
}
# Google MediaPipe Face Landmarker, version 1 (Apache-2.0; the same file as scripts/fetch-sam.mjs serves to the wand).
fetch https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task face_landmarker.task 64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff
# OpenCV Zoo YuNet face detector and SFace face recogniser (Apache-2.0). InsightFace models were not used: their licence is non-commercial.
fetch https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx face_detection_yunet_2023mar.onnx 8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4
fetch https://github.com/opencv/opencv_zoo/raw/main/models/face_recognition_sface/face_recognition_sface_2021dec.onnx face_recognition_sface_2021dec.onnx 0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79
# Google MediaPipe hair segmenter, version 1 (Apache-2.0 per its model card; selfie photos of one person): the hairline and hair cover in traits.py.
fetch https://storage.googleapis.com/mediapipe-models/image_segmenter/hair_segmenter/float32/1/hair_segmenter.tflite hair_segmenter.tflite 2628cf3ce5f695f604cbea2841e00befcaa3624bf80caf3664bef2656d59bf84
echo "ready: $DIR/venv/bin/python scripts/face-eval/face_eval.py SOURCE RESULT..."
