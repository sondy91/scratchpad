"""Build the two engineers and export their in-place motion clips.

From the Astro root: blender -b --factory-startup --python art/characters/build_engineers.py
"""

import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

PROJECT = Path(__file__).resolve().parents[2]
FPS = 24
THIGH = 0.325
SHIN = 0.335
ANKLE = 0.095
TAU = math.tau


def linear_channel(value):
    return value / 12.92 if value < 0.04045 else ((value + 0.055) / 1.055) ** 2.4


def material(name, hex_color, roughness=0.58):
    color = tuple(linear_channel(int(hex_color[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1,)
    result = bpy.data.materials.new(name)
    result.diffuse_color = color
    result.use_nodes = True
    shader = result.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = color
    shader.inputs['Roughness'].default_value = roughness
    return result


def mount(obj, name, parent, offset):
    obj.name = name
    obj.parent = parent
    obj.location = offset
    return obj


def joint(name, parent=None, offset=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.empty_display_size = 0.05
    return mount(obj, name, parent, offset)


def finish(obj, name, parent, offset, surface, smooth=False):
    mount(obj, name, parent, offset)
    obj.data.materials.append(surface)
    if smooth:
        for polygon in obj.data.polygons:
            polygon.use_smooth = True
    return obj


def orb(name, parent, offset, radii, surface, angular=False):
    if angular:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1)
    else:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10)
    obj = bpy.context.object
    obj.scale = radii
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(obj, name, parent, offset, surface, not angular)


def block(name, parent, offset, size, surface, bevel=0.0, segments=1):
    bpy.ops.mesh.primitive_cube_add()
    obj = bpy.context.object
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        modifier = obj.modifiers.new('Molded edges', 'BEVEL')
        modifier.width = bevel
        modifier.segments = segments
        modifier.harden_normals = segments > 1
        bpy.ops.object.modifier_apply(modifier=modifier.name)
        if segments > 1:
            normals = obj.modifiers.new('Broad surfaces', 'WEIGHTED_NORMAL')
            bpy.ops.object.modifier_apply(modifier=normals.name)
    return finish(obj, name, parent, offset, surface, segments > 1)


def loft(name, parent, offset, rings, surface, sides=8):
    """Build a profile from cross-sections: (height, x radius, y radius, y offset)."""
    vertices = []
    for z, width, depth, y in rings:
        for i in range(sides):
            angle = TAU * (i + 0.5) / sides
            vertices.append((width * math.cos(angle), y + depth * math.sin(angle), z))
    faces = [tuple(reversed(range(sides)))]
    for row in range(len(rings) - 1):
        for i in range(sides):
            j = (i + 1) % sides
            faces.append((row * sides + i, row * sides + j, (row + 1) * sides + j, (row + 1) * sides + i))
    faces.append(tuple(range((len(rings) - 1) * sides, len(rings) * sides)))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return finish(obj, name, parent, offset, surface)


def smile(parent, y, height, surface):
    curve = bpy.data.curves.new('Smile path', 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 6
    curve.bevel_depth = 0.012
    curve.bevel_resolution = 1
    path = curve.splines.new('BEZIER')
    path.bezier_points.add(2)
    for point, location in zip(path.bezier_points, [(-0.066, y + 0.013, height), (0, y, height - 0.023), (0.066, y + 0.013, height)]):
        point.co = location
        point.handle_left_type = 'AUTO'
        point.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new('Smile', curve)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.data.materials.append(surface)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target='MESH')


def upper_body(chest, head, palette, angular):
    skin, hair, vest, shirt, pants, boot, radio, dark, white = palette
    if angular:
        loft('Vest', chest, (0, 0, 0), [(0.04, 0.26, 0.178, 0), (0.15, 0.29, 0.19, 0), (0.43, 0.31, 0.177, 0), (0.53, 0.23, 0.13, 0)], vest)
        block('Collar', chest, (0, -0.136, 0.47), (0.25, 0.065, 0.13), shirt, 0.025)
        loft('Face', head, (0, 0, 0), [(0.015, 0.18, 0.169, 0), (0.085, 0.255, 0.226, 0), (0.27, 0.276, 0.242, 0), (0.42, 0.248, 0.218, 0.014), (0.48, 0.18, 0.168, 0.024)], skin)
        loft('Swept hair', head, (0, 0, 0), [(0.305, 0.278, 0.207, 0.072), (0.465, 0.28, 0.238, 0.027), (0.553, 0.226, 0.22, -0.006), (0.582, 0.132, 0.14, 0.010)], hair)
        for sign in (-1, 1):
            piece = block('Temple hair', head, (sign * 0.228, -0.119, 0.366), (0.071, 0.14, 0.136), hair, 0.022)
            piece.rotation_euler.y = sign * 0.14
    else:
        orb('Vest', chest, (0, 0, 0.282), (0.296, 0.183, 0.273), vest)
        orb('Collar', chest, (0, -0.084, 0.482), (0.135, 0.115, 0.075), shirt)
        orb('Face', head, (0, 0, 0.257), (0.254, 0.233, 0.258), skin)
        orb('Hair cap', head, (0, 0.061, 0.344), (0.267, 0.21, 0.232), hair)
        orb('Hair sweep', head, (-0.078, -0.103, 0.454), (0.197, 0.151, 0.097), hair)
        orb('Hair puff', head, (-0.16, 0.157, 0.318), (0.182, 0.168, 0.182), hair)

    for sign in (-1, 1):
        block('Vest pocket', chest, (sign * 0.124, -0.167, 0.223), (0.145, 0.063, 0.128), vest, 0.014 if angular else 0.026, 1 if angular else 3)
        orb('Ear', head, (sign * 0.25, 0.002, 0.222), (0.066, 0.052, 0.087), skin, angular)
        eye = orb('Eye white', head, (sign * 0.097, -0.218, 0.281), (0.063, 0.018, 0.072), white)
        eye.rotation_euler.z = sign * 0.28
        iris = orb('Eye iris', head, (sign * 0.097 + 0.009, -0.235, 0.282), (0.031, 0.014, 0.049), dark)
        iris.rotation_euler.z = sign * 0.28
        orb('Eye catchlight', head, (sign * 0.097 + 0.016, -0.248, 0.302), (0.011, 0.005, 0.013), white)
        brow = block('Eyebrow', head, (sign * 0.099, -0.214, 0.365), (0.102, 0.029, 0.031), hair, 0.011, 1 if angular else 2)
        brow.rotation_euler.y = sign * 0.13
    orb('Nose', head, (0, -0.241, 0.233), (0.042, 0.047, 0.048), skin, angular)
    smile(head, -0.217, 0.168, dark)
    block('Orange radio', chest, (0.219, -0.142, 0.437), (0.121, 0.082, 0.141), radio, 0.014, 2)
    block('Antenna', chest, (0.251, -0.121, 0.515), (0.023, 0.024, 0.049), dark, 0.006, 2)


def build_rig(name, angular, palette):
    skin, hair, vest, shirt, pants, boot, radio, dark, white = palette
    root = joint(name)
    hips = joint('Hips', root, (0, 0, 0.697))
    chest = joint('Chest', hips)
    head = joint('Head', chest, (0, 0, 0.541))
    if angular:
        block('Hip garment', hips, (0, 0, 0.027), (0.389, 0.294, 0.187), pants, 0.034)
    else:
        orb('Hip garment', hips, (0, 0, 0.035), (0.207, 0.152, 0.104), pants)
    orb('Neck', chest, (0, -0.004, 0.526), (0.076, 0.078, 0.084), skin, angular)
    upper_body(chest, head, palette, angular)
    chains = []
    for sign, side in ((-1, 'L'), (1, 'R')):
        shoulder = joint(f'Shoulder_{side}', chest, (sign * 0.292, 0, 0.435))
        elbow = joint(f'Elbow_{side}', shoulder, (0, 0, -0.241))
        hip = joint(f'Hip_{side}', hips, (sign * 0.132, 0, 0))
        knee = joint(f'Knee_{side}', hip, (0, 0, -THIGH))
        ankle = joint(f'Ankle_{side}', knee, (0, 0, -SHIN))
        chains.append((shoulder, elbow, hip, knee, ankle))

        if angular:
            loft('Sleeve', shoulder, (0, 0, 0), [(-0.261, 0.075, 0.077, 0), (-0.132, 0.095, 0.091, 0), (0.012, 0.10, 0.087, 0), (0.048, 0.073, 0.069, 0)], shirt)
            block('Forearm', elbow, (0, 0, -0.074), (0.139, 0.148, 0.201), shirt, 0.019)
            block('Thigh', hip, (0, 0, -0.148), (0.211, 0.245, 0.336), pants, 0.022)
            block('Shin', knee, (0, 0, -0.152), (0.177, 0.208, 0.342), pants, 0.021)
            loft('Wedge boot', ankle, (0, -0.062, 0), [(-0.093, 0.122, 0.179, -0.024), (-0.064, 0.129, 0.187, -0.023), (0.04, 0.107, 0.129, 0.015), (0.087, 0.084, 0.092, 0.037)], boot)
        else:
            orb('Sleeve', shoulder, (0, 0, -0.117), (0.105, 0.111, 0.164), shirt)
            orb('Forearm', elbow, (0, 0, -0.082), (0.084, 0.094, 0.145), shirt)
            orb('Thigh', hip, (0, 0, -0.144), (0.121, 0.133, 0.200), pants)
            orb('Shin', knee, (0, 0, -0.152), (0.101, 0.109, 0.194), pants)
            block('Rounded boot', ankle, (0, -0.062, -0.007), (0.246, 0.342, 0.174), boot, 0.073, 4)
        orb('Mitten', elbow, (0, -0.012, -0.193), (0.082, 0.091, 0.093), skin, angular)
        orb('Thumb', elbow, (-sign * 0.050, -0.049, -0.169), (0.043, 0.050, 0.051), skin, angular)
    return hips, chest, head, chains


def strides(phase, stance, reach, lift):
    if phase < stance:
        fraction = phase / stance
        return reach * (2 * fraction - 1), ANKLE, 0.0
    fraction = (phase - stance) / (1 - stance)
    eased = fraction ** 2 * (3 - 2 * fraction)
    arch = math.sin(math.pi * fraction)
    return reach * (1 - 2 * eased), ANKLE + lift * arch, 0.28 * arch * math.cos(math.pi * fraction)


def aim_leg(y, height):
    length = min(math.hypot(y, height), THIGH + SHIN - 0.001)
    center = math.atan2(y, height)
    knee_forward = math.acos(min(1, (THIGH ** 2 + length ** 2 - SHIN ** 2) / (2 * THIGH * length)))
    thigh = center - knee_forward
    shin = math.atan2(y - THIGH * math.sin(thigh), height - THIGH * math.cos(thigh))
    return thigh, shin


def pose(rig, phase, gait):
    hips, chest, head, chains = rig
    idle = gait == 'Idle'
    run = gait == 'Run'
    beat = TAU * phase
    base = 0.738 if idle else 0.642 if run else 0.702
    bob = 0.006 * math.sin(beat) if idle else -(0.028 if run else 0.010) * math.cos(2 * beat)
    hips.location.z = base + bob
    hips.location.y = 0
    chest.rotation_euler = (0.18 if run else 0.058 if not idle else 0.016, 0.012 * math.sin(beat), (0.10 if run else 0.048) * math.sin(beat) if not idle else 0)
    head.rotation_euler = (-chest.rotation_euler.x * 0.65, 0, -chest.rotation_euler.z * 0.55)
    for i, (shoulder, elbow, hip, knee, ankle) in enumerate(chains):
        sign = -1 if i == 0 else 1
        step = (phase + i * 0.5) % 1.0
        foot_y, foot_z, pitch = (0, ANKLE, 0) if idle else strides(step, 0.39 if run else 0.58, 0.315 if run else 0.215, 0.236 if run else 0.105)
        thigh, shin = aim_leg(foot_y, hips.location.z - foot_z)
        hip.rotation_euler.x = thigh
        knee.rotation_euler.x = shin - thigh
        ankle.rotation_euler.x = pitch - shin
        swing = math.cos(TAU * step)
        shoulder.rotation_euler = (0.10 if idle else (0.61 if run else 0.29) * swing, -sign * (0.105 if run else 0.13), 0.035 * sign)
        elbow.rotation_euler.x = -0.22 if idle else (-1.15 + 0.16 * swing if run else -0.37 + 0.14 * swing)


def animate(rig):
    hips, chest, head, chains = rig
    joints = [hips, chest, head, *(node for chain in chains for node in chain)]
    for label, frames in [('Idle', 48), ('Walk', 26), ('Run', 18)]:
        for obj in joints:
            obj.animation_data_create()
            obj.animation_data.action = None
        for frame in range(frames + 1):
            pose(rig, frame / frames, label)
            hips.keyframe_insert(data_path='location', frame=frame)
            for obj in joints[1:]:
                obj.keyframe_insert(data_path='rotation_euler', frame=frame)
        for obj in joints:
            data = obj.animation_data
            action = data.action
            action.name = f'{label} / {obj.name}'
            # A matching name on each object groups its channels into one glTF clip.
            track = data.nla_tracks.new()
            track.name = label
            track.strips.new(label, 0, action)
            data.action = None
    # Blender opens posed in Idle. All three tracks remain available in the NLA editor.
    for obj in joints:
        for track in obj.animation_data.nla_tracks:
            track.mute = track.name != 'Idle'
    bpy.context.scene.frame_set(0)
    return joints


def viewport():
    target = Vector((0, 0, 0.92))
    view = (Vector((3.9, -8.0, 2.4)) - target).to_track_quat('Z', 'Y')
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == 'VIEW_3D':
                space = area.spaces.active
                space.region_3d.view_location = target
                space.region_3d.view_rotation = view
                space.region_3d.view_distance = 3.45
                space.shading.color_type = 'MATERIAL'
                space.overlay.show_extras = False


def build(name, angular, colors):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.frame_start = 0
    scene.frame_end = 48
    bpy.context.preferences.filepaths.save_version = 0
    names = ('Skin', 'Hair', 'Vest', 'Sleeves', 'Trousers', 'Boots', 'Radio', 'Ink', 'Eye white')
    palette = tuple(material(key, color, 0.63 if angular else 0.46) for key, color in zip(names, colors))
    rig = build_rig(name, angular, palette)
    joints = animate(rig)
    viewport()
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(PROJECT / 'art' / 'characters' / f'{name.lower()}.blend'), compress=True)
    for obj in joints:
        for track in obj.animation_data.nla_tracks:
            track.mute = False
    bpy.ops.export_scene.gltf(
        filepath=str(PROJECT / 'public' / 'characters' / f'{name.lower()}.glb'),
        export_format='GLB',
        export_animations=True,
        export_animation_mode='NLA_TRACKS',
        export_optimize_animation_keep_anim_object=True,
    )


if __name__ == "__main__":
    sys.dont_write_bytecode = True
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from refine_faceted import main as build_faceted

    build_faceted()
    build('Vinyl', False, ('B9754A', '302329', '289E94', 'F0DDBA', 'F0DDBA', '3B4B9B', 'FF7E2D', '281D26', 'FFF5E3'))
