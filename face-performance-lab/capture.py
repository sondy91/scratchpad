"""Extract facial expression weights and head rotation from a fixed-rate video."""

import argparse
import json
import math
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np


def nearest_rotation(matrix):
    """Remove scale and shear from the face transform."""
    left, _, right = np.linalg.svd(matrix)
    if np.linalg.det(left @ right) < 0:
        left[:, -1] *= -1
    return left @ right


def capture(video_path, model_path, smoothing):
    video = cv2.VideoCapture(str(video_path))
    try:
        if not video.isOpened():
            raise ValueError(f"Cannot open {video_path}. Try an H.264 MP4 export.")
        if hasattr(cv2, "CAP_PROP_ORIENTATION_AUTO"):
            video.set(cv2.CAP_PROP_ORIENTATION_AUTO, 1)
        fps = video.get(cv2.CAP_PROP_FPS)
        if not math.isfinite(fps) or not 1 <= fps <= 1000:
            raise ValueError("Cannot read a valid frame rate. Export a fixed-rate MP4.")

        options = mp.tasks.vision.FaceLandmarkerOptions(
            base_options=mp.tasks.BaseOptions(model_asset_path=str(model_path)),
            running_mode=mp.tasks.vision.RunningMode.VIDEO,
            num_faces=1,
            output_face_blendshapes=True,
            output_facial_transformation_matrixes=True,
        )
        frames = []
        head_rotations = []
        smoothed = {}
        neutral_rotation = None
        smoothed_rotation = None
        with mp.tasks.vision.FaceLandmarker.create_from_options(options) as detector:
            while True:
                ok, pixels = video.read()
                if not ok:
                    break
                time_ms = round(len(frames) * 1000 / fps)
                rgb = cv2.cvtColor(pixels, cv2.COLOR_BGR2RGB)
                image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
                result = detector.detect_for_video(image, time_ms)
                if not result.face_blendshapes:
                    frames.append(None)
                    head_rotations.append(None)
                    smoothed = {}
                    smoothed_rotation = None
                    continue
                weights = {}
                for category in result.face_blendshapes[0]:
                    name, score = category.category_name, category.score
                    if name and not name.startswith("_"):
                        weights[name] = round(
                            smoothing * smoothed.get(name, score) + (1 - smoothing) * score,
                            5,
                        )
                frames.append(weights)
                smoothed = weights

                if not result.facial_transformation_matrixes:
                    head_rotations.append(None)
                    smoothed_rotation = None
                    continue

                matrix = result.facial_transformation_matrixes[0]
                rotation = nearest_rotation(matrix[:3, :3])
                if neutral_rotation is None:
                    neutral_rotation = rotation
                relative = rotation @ neutral_rotation.T
                if smoothed_rotation is not None and smoothing:
                    relative = nearest_rotation(
                        smoothing * smoothed_rotation + (1 - smoothing) * relative
                    )
                smoothed_rotation = relative
                # Store axis times angle in radians, in MediaPipe's camera axes.
                rotation_vector, _ = cv2.Rodrigues(relative)
                head_rotations.append(rotation_vector.ravel().round(6).tolist())
    finally:
        video.release()

    if not any(frames):
        raise ValueError("No face was tracked. Try a well-lit, front-facing close-up.")
    return {"version": 1, "fps": fps, "frames": frames, "head_rotations": head_rotations}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--model", type=Path, default=Path("assets/face_landmarker.task"))
    parser.add_argument("--smoothing", type=float, default=0.25, help="Previous frame weight (0–0.95)")
    args = parser.parse_args()
    if not 0 <= args.smoothing <= 0.95:
        parser.error("--smoothing must be between 0 and 0.95")
    if not args.model.is_file():
        parser.error(f"Missing model file {args.model}. See the download command in README.md.")
    if args.output.suffix.lower() != ".json" or args.output.resolve() in {
        args.video.resolve(), args.model.resolve()
    }:
        parser.error("Choose a separate .json output file.")
    try:
        result = capture(args.video, args.model, args.smoothing)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        with args.output.open("w", encoding="utf-8") as handle:
            json.dump(result, handle, separators=(",", ":"), allow_nan=False)
            handle.write("\n")
    except (OSError, RuntimeError, ValueError, cv2.error) as exc:
        parser.exit(1, f"Capture failed: {exc}\n")
    total = len(result["frames"])
    tracked = sum(bool(frame) for frame in result["frames"])
    print(f"Tracked {tracked}/{total} frames at {result['fps']:.3f} fps → {args.output}")


if __name__ == "__main__":
    main()
