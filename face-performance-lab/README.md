# Face Performance Lab

Record a short facial performance and use it to animate a character in Blender. MediaPipe estimates expression weights from a single face in a video. Blender uses those weights to move **shape keys**, which are sculpted variations of a mesh, such as a closed eyelid or a smile. The resulting animation has editable keyframes.

The starter robot follows head turns, nods, tilts, blinks, brow raises, smiles, a pucker and a jaw-open pose. Eye gaze, audio, head translation and automatic rigging of a static model are outside this prototype.

## Try the robot first

Install [Blender 4.3 or newer](https://www.blender.org/download/). In Terminal, open this project folder and run these commands. To try the built-in performance, Blender is the only install you need.

```sh
BLENDER="/Applications/Blender.app/Contents/MacOS/Blender"
"$BLENDER" --background --factory-startup --python-exit-code 1 \
  --python animate.py -- --demo --output output/demo.blend
open output/demo.blend
```

Press **Space** over the 3D viewport to play. Scrub to frame **12** for a head turn, **22** for a surprised expression or **48** for a wink and tilt. Select **Head Pivot** in the Outliner to edit the rotation keyframes, or select the mouth or an eye and look under **Object Data Properties → Shape Keys** to see which expression controls move. The scene has a camera and studio lights for rendering.

On Linux, use `blender` in place of `"$BLENDER"` and open the generated file from Blender.

## Animate it with your own video

Install [Python 3.12](https://www.python.org/downloads/macos/). The pinned [MediaPipe](https://pypi.org/project/mediapipe/0.10.21/#files) and [OpenCV](https://pypi.org/project/opencv-contrib-python/4.11.0.86/#files) wheels support Apple silicon and Intel Macs on macOS 13 or later. Use the Blender build supported by your version of macOS.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt

mkdir -p assets footage
curl -fL 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task' \
  -o assets/face_landmarker.task
```

### Run a take from your Pixel

Install [FFmpeg](https://ffmpeg.org/download.html) and make sure `ffmpeg` is on your PATH. If you already use Homebrew, run `brew install ffmpeg`. Record a 5–10 second close-up in the regular Camera app at 1080p and 30 fps, with even light and one person in view. Start with a relaxed face, then try blinking, smiling, raising your eyebrows and opening your jaw. Copy the recording to your Mac. The following example assumes you saved it as `footage/first-take.mp4`.

```sh
./.venv/bin/python run_take.py footage/first-take.mp4
open output/first-take/performance.blend
```

The command converts the recording to a temporary 30 fps MP4, tracks your expressions and head rotation, and bakes the robot's animation. Look straight at the camera briefly at the start. The first tracked head pose becomes the neutral orientation for the take. The command saves `capture.json` and `performance.blend` together under `output/first-take/`. The original clip stays intact, and you can use `--output-dir output/second-pass` to save another result. If Blender is installed outside the usual Applications folder, pass `--blender` with the path to its executable.

### Run each step separately

For manual control, start with a constant-frame-rate MP4 at `footage/take.mp4`. Run these commands from this folder with the virtual environment active.

```sh
BLENDER="/Applications/Blender.app/Contents/MacOS/Blender"
python capture.py footage/take.mp4 output/take.json
"$BLENDER" --background --factory-startup --python-exit-code 1 \
  --python animate.py -- --capture output/take.json --output output/take.blend
open output/take.blend
```

The capture command reports how many frames contained a tracked face. The animation starts neutral if the face appears late and holds the last tracked expression and rotation through gaps. Use `--smoothing 0` on `capture.py` to disable temporal smoothing or a higher value than the default `0.25` to reduce jitter. After installation and the model download, both steps run locally. Put footage and capture JSON in the ignored `footage/` and `output/` folders to keep them out of Git.

## Apply the take to your own character

Open a `.blend` that contains a character with relative facial shape keys already authored. The meshes you map must have unanimated, undriven shape keys. In a separate JSON file, map Blender object names to their shape key names and MediaPipe channel names. Here is a mapping for a mesh called `Character Head`.

```json
{
  "Character Head": {
    "Jaw Drop": "jawOpen",
    "Smile.L": "mouthSmileLeft",
    "Smile.R": "mouthSmileRight",
    "Blink.L": "eyeBlinkLeft",
    "Blink.R": "eyeBlinkRight"
  }
}
```

Save that as `mapping.json` and edit the object and shape key names to match your scene. Copy the channel names from your capture JSON as needed. Multiple meshes can be mapped in the same file. If you used `run_take.py`, replace `output/take.json` below with the path to the `capture.json` it generated.

```sh
"$BLENDER" --background --factory-startup --python-exit-code 1 \
  --python animate.py -- --capture output/take.json \
  --rig "character.blend" --mapping mapping.json --output output/character-take.blend
```

The new scene uses the capture frame rate and has one keyframe per mapped channel per video frame. Custom mappings bake expressions. The built-in robot also bakes head rotation when it's present in the capture. You can edit the curves in Blender's Graph Editor. If you have a plain mesh, [author relative shape keys](https://docs.blender.org/manual/en/5.3/animation/shape_keys/workflow.html) before mapping it.

## Why this workflow

- **MediaPipe Face Landmarker** estimates expression weights from ordinary video. Blender's relative shape keys make it possible to inspect how each expression moves the target model. [Google AI Edge Face Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker?tab=Python) · [MediaPipe package files](https://pypi.org/project/mediapipe/0.10.21/#files) · [Blender shape keys](https://docs.blender.org/manual/en/5.3/animation/shape_keys/workflow.html)
- **NVIDIA Audio2Face-3D** generates facial animation from speech. Its local NVIDIA GPU requirements make the documented deployment a different fit from this Mac video workflow. [Audio2Face-3D documentation](https://docs.nvidia.com/nim/digital-human/a2f-3d/latest/) · [NVIDIA hardware requirements](https://docs.nvidia.com/ace/animation-pipeline/latest/includes/hardware-requirements-a2f-ag-ue.html)
- **Unreal Engine MetaHuman Animator** has a mono-video capture workflow for MetaHumans, plus real-time mono-video input on macOS. Check Epic's hardware and per-feature requirements if you want to work in Unreal. [Mono-video capture](https://dev.epicgames.com/documentation/metahuman/metahuman-animation-from-mono-video-capture-in-unreal-engine) · [Hardware and platform requirements](https://dev.epicgames.com/documentation/metahuman/metahuman-hardware-requirements-in-unreal-engine)
