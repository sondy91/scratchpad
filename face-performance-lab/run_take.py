"""Turn a phone recording into an animated Blender scene."""

import argparse
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory


PROJECT = Path(__file__).resolve().parent
MAC_BLENDER = Path("/Applications/Blender.app/Contents/MacOS/Blender")


def run_step(label, command):
    print(label, flush=True)
    try:
        subprocess.run(command, check=True)
    except subprocess.CalledProcessError as exc:
        raise RuntimeError(f"{label} failed (exit code {exc.returncode}).") from exc


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video", type=Path, help="Path to the original recording")
    parser.add_argument("--output-dir", type=Path, help="New directory for the JSON and Blender scene")
    parser.add_argument("--blender", help="Blender executable or full path to it")
    args = parser.parse_args()

    video = args.video.resolve()
    if not video.is_file():
        parser.error(f"Video file not found: {video}")
    output = (
        args.output_dir or PROJECT / "output" / video.stem
    ).absolute()
    if output.exists() or output.is_symlink():
        parser.error(f"{output} already exists. Choose a new --output-dir for this take.")
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        parser.error("FFmpeg is required. Install it and make sure ffmpeg is on your PATH.")
    blender = shutil.which(args.blender or str(MAC_BLENDER))
    if args.blender is None and not blender:
        blender = shutil.which("blender")
    if not blender:
        parser.error("Blender was not found. Pass --blender with the path to its executable.")
    model = PROJECT / "assets" / "face_landmarker.task"
    if not model.is_file():
        parser.error("Missing face_landmarker.task. Follow the one-time setup in README.md.")

    try:
        output.parent.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(prefix=".take-", dir=output.parent) as temp:
            staging = Path(temp)
            normalized = staging / "normalized.mp4"
            results = staging / "results"
            results.mkdir()
            weights = results / "capture.json"
            scene = results / "performance.blend"
            run_step("Preparing the video", [
                ffmpeg, "-nostdin", "-hide_banner", "-loglevel", "error", "-i", str(video),
                "-map", "0:v:0", "-an", "-vf", "fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2",
                "-c:v", "libx264", "-preset", "fast", "-pix_fmt", "yuv420p", str(normalized),
            ])
            run_step("Tracking facial expressions", [
                sys.executable, str(PROJECT / "capture.py"), str(normalized), str(weights),
                "--model", str(model),
            ])
            run_step("Baking Blender keyframes", [
                blender, "--background", "--factory-startup", "--python-exit-code", "1",
                "--python", str(PROJECT / "animate.py"), "--", "--capture", str(weights),
                "--output", str(scene),
            ])
            if not scene.is_file():
                raise RuntimeError("Blender finished without writing the scene.")
            results.rename(output)
    except (OSError, RuntimeError) as exc:
        parser.exit(1, f"Take failed: {exc}\n")

    print(f"Open {output / scene.name} in Blender.")


if __name__ == "__main__":
    main()
