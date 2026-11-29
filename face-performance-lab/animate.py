"""Bake captured expressions and head motion onto a Blender rig."""

import argparse
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Quaternion, Vector


def sample_performance():
    poses = {
        1: {},
        12: {"browInnerUp": 0.8, "browOuterUpLeft": 0.35, "browOuterUpRight": 0.35},
        22: {"jawOpen": 0.95, "browInnerUp": 0.9, "browOuterUpLeft": 0.6, "browOuterUpRight": 0.6},
        34: {"mouthPucker": 0.8},
        42: {"mouthSmileLeft": 0.85, "mouthSmileRight": 0.85},
        48: {"mouthSmileLeft": 0.85, "mouthSmileRight": 0.85, "eyeBlinkRight": 1},
        51: {"mouthSmileLeft": 0.85, "mouthSmileRight": 0.85},
        63: {"eyeBlinkLeft": 1, "eyeBlinkRight": 1},
        68: {},
        76: {},
    }
    head_poses = {
        12: (0, 18, 0),
        22: (12, 0, 0),
        34: (-10, -16, 0),
        42: (0, 0, 10),
        48: (0, 0, 10),
    }
    neutral = (0, 0, 0)
    frames = [{} for _ in range(max(poses))]
    head_rotations = [None] * len(frames)
    pose_sequence = list(poses.items())
    for (start, first), (end, last) in zip(pose_sequence, pose_sequence[1:]):
        first_head = head_poses.get(start, neutral)
        last_head = head_poses.get(end, neutral)
        for frame in range(start, end + 1):
            blend = (frame - start) / (end - start)
            frames[frame - 1] = {
                name: (1 - blend) * first.get(name, 0) + blend * last.get(name, 0)
                for name in first.keys() | last.keys()
            }
            head_rotations[frame - 1] = [
                math.radians((1 - blend) * a + blend * b) for a, b in zip(first_head, last_head)
            ]
    return {"version": 1, "fps": 24, "frames": frames, "head_rotations": head_rotations}


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def bake(performance, targets, sample, head=None):
    if not isinstance(performance, dict) or performance.get("version") != 1:
        raise ValueError("Expected a version 1 capture from capture.py.")
    fps = performance.get("fps")
    frames = performance.get("frames")
    if not isinstance(fps, (int, float)) or not math.isfinite(fps) or not 1 <= fps <= 1000:
        raise ValueError("Capture must have an FPS between 1 and 1000.")
    if not isinstance(frames, list) or not frames or not all(
        frame is None or isinstance(frame, dict) for frame in frames
    ):
        raise ValueError("Capture must contain a non-empty list of frames.")

    head_rotations = performance.get("head_rotations") if head is not None else None
    if head_rotations is not None:
        if not isinstance(head_rotations, list) or len(head_rotations) != len(frames) or not all(
            rotation is None or (
                isinstance(rotation, list)
                and len(rotation) == 3
                and all(isinstance(value, (int, float)) and math.isfinite(value) for value in rotation)
            )
            for rotation in head_rotations
        ):
            raise ValueError("Capture must contain one head rotation or null per frame.")
        if not any(rotation is not None for rotation in head_rotations):
            head_rotations = None

    sources = set()
    for frame in frames:
        if frame is None:
            continue
        for name, weight in frame.items():
            if not isinstance(weight, (int, float)) or not math.isfinite(weight):
                raise ValueError(f"Invalid weight for {name!r}.")
            sources.add(name)

    if not isinstance(targets, dict) or not targets:
        raise ValueError("The mapping must list at least one Blender mesh.")
    channels = []
    scene = bpy.context.scene
    for mesh_name, mapping in targets.items():
        obj = scene.objects.get(mesh_name)
        if obj is None or obj.type != "MESH" or obj.data.shape_keys is None:
            raise ValueError(f"Mesh {mesh_name!r} must be in the active scene and have shape keys.")
        keys = obj.data.shape_keys
        if not keys.use_relative:
            raise ValueError(f"Mesh {mesh_name!r} must use relative shape keys.")
        if keys.animation_data and (
            keys.animation_data.action or keys.animation_data.nla_tracks or keys.animation_data.drivers
        ):
            raise ValueError(f"Use a rig with unanimated, undriven shape keys on {mesh_name!r}.")
        if not isinstance(mapping, dict) or not mapping:
            raise ValueError(f"Mesh {mesh_name!r} must map at least one shape key.")
        for target_name, source in mapping.items():
            key = keys.key_blocks.get(target_name)
            if key is None or key == keys.reference_key:
                raise ValueError(f"{mesh_name!r} has no animatable shape key {target_name!r}.")
            if not isinstance(source, str) or (source not in sources and not sample):
                raise ValueError(f"Capture has no expression channel {source!r}.")
            if any(existing_key == key for existing_key, _ in channels):
                raise ValueError(f"Shape key {target_name!r} was mapped twice on a shared mesh.")
            channels.append((key, source))

    scene.render.fps = round(fps)
    scene.render.fps_base = scene.render.fps / fps
    scene.frame_start = 1
    scene.frame_end = len(frames)
    weights = {}
    head_rotation = Quaternion()
    preferences = bpy.context.preferences.edit
    previous_interpolation = preferences.keyframe_new_interpolation_type
    preferences.keyframe_new_interpolation_type = "LINEAR"
    try:
        for frame_number, frame in enumerate(frames, 1):
            # Hold the last tracked pose through gaps. Start neutral before the first detection.
            if frame is not None:
                weights = frame
            for key, source in channels:
                key.value = min(1.0, max(0.0, weights.get(source, 0.0)))
                if not key.keyframe_insert(data_path="value", frame=frame_number):
                    raise RuntimeError(f"Could not keyframe {key.name!r} at frame {frame_number}.")
            if head_rotations is not None:
                rotation_vector = head_rotations[frame_number - 1]
                if rotation_vector is not None:
                    x, y, z = rotation_vector
                    # MediaPipe is Y-up, Z toward camera. The Blender rig faces -Y with Z up.
                    axis = Vector((x, -z, y))
                    rotation = Quaternion(axis, axis.length) if axis.length else Quaternion()
                    if rotation.dot(head_rotation) < 0:
                        rotation.negate()
                    head_rotation = rotation
                head.rotation_quaternion = head_rotation
                if not head.keyframe_insert(data_path="rotation_quaternion", frame=frame_number):
                    raise RuntimeError(f"Could not keyframe head rotation at frame {frame_number}.")
    finally:
        preferences.keyframe_new_interpolation_type = previous_interpolation
    scene.frame_set(1)
    return len(channels)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--demo", action="store_true", help="Use a hand-authored sample performance")
    source.add_argument("--capture", type=Path, help="Use JSON from capture.py")
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--rig", type=Path, help="Existing .blend file")
    parser.add_argument("--mapping", type=Path, help="Mapping file for --rig")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    if bool(args.rig) != bool(args.mapping):
        parser.error("--rig and --mapping must be supplied together.")
    if args.output.suffix.lower() != ".blend" or (
        args.rig and args.output.resolve() == args.rig.resolve()
    ):
        parser.error("--output must be a separate .blend file.")

    try:
        performance = sample_performance() if args.demo else read_json(args.capture)
        head = None
        if args.rig:
            bpy.ops.wm.open_mainfile(filepath=str(args.rig.resolve()))
            targets = read_json(args.mapping)
        else:
            sys.path.insert(0, str(Path(__file__).resolve().parent))
            from demo_rig import build

            targets, head = build()
        count = bake(performance, targets, args.demo, head)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(args.output.resolve()))
        print(f"Baked {count} shape keys across {len(performance['frames'])} frames → {args.output}")
    except (OSError, ValueError, RuntimeError) as exc:
        raise SystemExit(f"Animation failed: {exc}") from exc


if __name__ == "__main__":
    main()
