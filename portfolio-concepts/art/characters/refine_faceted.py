"""Build the reference-matched Faceted engineer in Blender 4.3.

Run from the Astro root with:
blender -b --factory-startup --python-exit-code 1 --python art/characters/refine_faceted.py
"""

import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_engineers import ANKLE, FPS, SHIN, TAU, THIGH, aim_leg, material, strides, viewport

ROOT = Path(__file__).resolve().parents[2]
HIP_Z = 0.747
WIDTH = 1.145
HEAD_PIVOT_Z = 1.308
HEAD_WIDTH = 0.83
HEAD_SCALE = 1.015
REAR_HEAD_DEPTH = 1.08
PALETTE = {
    'skin': 'A1664E', 'hair': '302D35', 'shirt': '9D91C8',
    'vest': 'F0AC32', 'pocket': 'E6A12C', 'pants': '333654', 'boot': 'E5A332',
    'sole': 'C38624', 'radio': 'FF8629', 'radio side': 'DD651E',
    'eye': 'FFF5E8', 'iris': '211C21', 'mouth': '45251E',
}

# Front edge starts at the left temple and sweeps around the back of the skull.
PROFILE = [
    (-1, -0.24), (-0.83, -0.73), (-0.51, -0.97), (0, -1),
    (0.51, -0.97), (0.83, -0.73), (1, -0.24), (0.97, 0.44),
    (0.62, 0.8), (0, 0.97), (-0.62, 0.8), (-0.97, 0.44),
]
CUT_CORNERS = [
    (-0.69, -1), (0.69, -1), (1, -0.62), (1, 0.62),
    (0.69, 1), (-0.69, 1), (-1, 0.62), (-1, -0.62),
]
HEAD = [
    (1.297, 0.175, 0.156, -0.014),
    (1.344, 0.211, 0.190, -0.006),
    (1.495, 0.275, 0.224, -0.005),
    (1.645, 0.283, 0.224, 0.002),
    (1.728, 0.262, 0.200, 0.012),
    (1.747, 0.184, 0.142, 0.031),
]

PIVOTS = {
    'Hips': ((0, 0, HIP_Z), None),
    'Chest': ((0, 0, HIP_Z), 'Hips'),
    'Head': ((0, -0.006, 1.308), 'Chest'),
}
for side, sign in [('L', -1), ('R', 1)]:
    PIVOTS.update({
        f'Shoulder_{side}': ((sign * 0.274, 0.004, 1.172), 'Chest'),
        f'Elbow_{side}': ((sign * 0.274, 0.004, 0.955), f'Shoulder_{side}'),
        f'Hip_{side}': ((sign * 0.132, 0, HIP_Z), 'Hips'),
        f'Knee_{side}': ((sign * 0.132, 0, HIP_Z - THIGH), f'Hip_{side}'),
        f'Ankle_{side}': ((sign * 0.132, 0, HIP_Z - THIGH - SHIN), f'Knee_{side}'),
    })


def create_rig():
    armature = bpy.data.armatures.new('Faceted skeleton')
    rig = bpy.data.objects.new('Faceted', armature)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (point, parent) in PIVOTS.items():
        bone = armature.edit_bones.new(name)
        head = Vector((point[0] * WIDTH, point[1], point[2]))
        bone.head = head
        bone.tail = head + Vector((0, 0.105, 0))
        if parent:
            bone.parent = armature.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    rig.show_in_front = True
    for bone in rig.pose.bones:
        bone.rotation_mode = 'XYZ'
    rig.select_set(False)
    return rig


class Character:
    def __init__(self):
        self.rig = create_rig()
        self.materials = {key: material(key, color, 0.47 if key == 'radio' else 0.61)
                          for key, color in PALETTE.items()}
        hair_shader = self.materials['hair'].node_tree.nodes.get('Principled BSDF')
        hair_shader.inputs['Specular IOR Level'].default_value = 0.22
        hair_shader.inputs['Roughness'].default_value = 0.78

    def mesh(self, name, vertices, faces, color, weights):
        data = bpy.data.meshes.new(name)
        if weights == 'Head':
            vertices = [
                (x * HEAD_WIDTH, y * (REAR_HEAD_DEPTH if y > 0 else 1), HEAD_PIVOT_Z + (z - HEAD_PIVOT_Z) * HEAD_SCALE)
                for x, y, z in vertices
            ]
        else:
            vertices = [(x * WIDTH, y, z) for x, y, z in vertices]
        data.from_pydata(vertices, [], faces)
        data.update()
        obj = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(obj)
        data.materials.append(self.materials[color])
        obj.parent = self.rig
        modifier = obj.modifiers.new('Faceted skeleton', 'ARMATURE')
        modifier.object = self.rig
        if isinstance(weights, str):
            obj.vertex_groups.new(name=weights).add(list(range(len(vertices))), 1, 'REPLACE')
        else:
            groups = {bone: obj.vertex_groups.new(name=bone) for bone in sorted({name for row in weights for name in row})}
            for index, assignments in enumerate(weights):
                for bone, amount in assignments.items():
                    groups[bone].add([index], amount, 'REPLACE')
        return obj

    def rings(self, name, rows, color, bone, profile=PROFILE, skin=None):
        vertices = [(x + u * width, y + v * depth, z) for z, width, depth, x, y in rows for u, v in profile]
        weights = [entry for entry in skin for _ in profile] if skin else bone
        return self.mesh(name, vertices, ring_faces(len(rows), len(profile)), color, weights)

    def block(self, name, point, size, color, bone, bevel=0.008, angle=0.0):
        bpy.ops.mesh.primitive_cube_add()
        obj = bpy.context.object
        obj.name = name
        obj.dimensions = size
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        if bevel:
            modifier = obj.modifiers.new('Edge chamfer', 'BEVEL')
            modifier.width = bevel
            modifier.segments = 1
            bpy.ops.object.modifier_apply(modifier=modifier.name)
        obj.location = point
        obj.rotation_euler.z = angle
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=False)
        obj.data.materials.append(self.materials[color])
        for vertex in obj.data.vertices:
            vertex.co.x *= WIDTH
        obj.parent = self.rig
        modifier = obj.modifiers.new('Faceted skeleton', 'ARMATURE')
        modifier.object = self.rig
        obj.vertex_groups.new(name=bone).add(list(range(len(obj.data.vertices))), 1, 'REPLACE')
        obj.select_set(False)

    def face_patch(self, name, outline, color, offset):
        mid_x = sum(x for x, _ in outline) / len(outline)
        mid_z = sum(z for _, z in outline) / len(outline)
        verts = [(x, front(x, z) - offset, z) for x, z in [*outline, (mid_x, mid_z)]]
        faces = [(len(outline), k, (k + 1) % len(outline)) for k in range(len(outline))]
        # The glTF exporter preserves winding. Face the camera along negative Y.
        if sum(x * outline[(k+1) % len(outline)][1] - outline[(k+1) % len(outline)][0] * z
               for k, (x, z) in enumerate(outline)) < 0:
            faces = [tuple(reversed(face)) for face in faces]
        return self.mesh(name, verts, faces, color, 'Head')


def ring_faces(rows, sides):
    faces = [tuple(reversed(range(sides)))]
    for row in range(rows - 1):
        for i in range(sides):
            j = (i + 1) % sides
            faces.append((row*sides+i, row*sides+j, (row+1)*sides+j, (row+1)*sides+i))
    faces.append(tuple(range((rows-1)*sides, rows*sides)))
    return faces


def interpolate(z, sections, field):
    for first, second in zip(sections, sections[1:]):
        if z <= second[0]:
            progress = max(0, (z - first[0]) / (second[0] - first[0]))
            return first[field] + (second[field] - first[field]) * progress
    return sections[-1][field]


def front(x, z):
    width, depth, center = (interpolate(z, HEAD, index) for index in (1, 2, 3))
    u = x / width
    edge = sorted(PROFILE[:7])
    for (left, a), (right, b) in zip(edge, edge[1:]):
        if u <= right:
            mix = max(0, (u-left)/(right-left))
            return center + depth * (a*(1-mix) + b*mix)
    return center + depth * edge[-1][1]


def ellipse(x, z, w, h, tint=0):
    return [(x + w*math.cos(a*TAU/20), z + h*math.sin(a*TAU/20) + tint*math.cos(a*TAU/20)) for a in range(20)]


def head(character):
    character.rings('Face planes', [(z, w, d, 0, y) for z, w, d, y in HEAD], 'skin', 'Head')
    character.rings('Neck', [(1.215, 0.112, 0.102, 0, 0.007), (1.357, 0.120, 0.108, 0, 0.010)], 'skin', 'Head')

    # The cap uses a single continuous, asymmetrical hairline around the brow, temples and back.
    hairline = (1.530, 1.540, 1.734, 1.752, 1.750, 1.641, 1.548, 1.484, 1.426, 1.384, 1.427, 1.478)
    vertices = [(u*(0.302 if z < 1.70 else 0.277), v*(0.219 if v > 0.6 else 0.245 if z < 1.70 else 0.225), z)
                for (u,v), z in zip(PROFILE, hairline)]
    vertices += [(u*0.300, 0.019 + v*0.245, 1.789 + 0.029*u - 0.019*v) for u,v in PROFILE]
    vertices += [(u*0.254 + 0.016, 0.037 + v*0.208, 1.827 + 0.061*u - 0.033*v) for u,v in PROFILE]
    vertices += [(u*0.082 + 0.141, 0.042 + v*0.121, 1.866 + 0.036*u - 0.041*v) for u,v in PROFILE]
    character.mesh('Swept hair cap', vertices, ring_faces(4, len(PROFILE)), 'hair', 'Head')

    for sign in (-1, 1):
        character.rings(f'Ear {sign}', [
            (1.414, 0.062, 0.057, sign*0.259, 0.038), (1.451, 0.079, 0.077, sign*0.269, 0.042),
            (1.540, 0.080, 0.072, sign*0.267, 0.057), (1.584, 0.043, 0.042, sign*0.252, 0.061),
        ], 'skin', 'Head')
        eye_x = sign * 0.112
        eye_z = 1.592
        character.face_patch(f'Eye white {sign}', ellipse(eye_x, eye_z, 0.049, 0.052, sign*0.003), 'eye', 0.006)
        iris_x = eye_x + 0.014
        character.face_patch(f'Iris {sign}', ellipse(iris_x, eye_z, 0.030, 0.048), 'iris', 0.009)
        character.face_patch(f'Eye shine {sign}', ellipse(iris_x - 0.011, eye_z + 0.024, 0.009, 0.011), 'eye', 0.012)
        inner, outer = sign*0.058, sign*0.177
        character.face_patch(f'Brow {sign}', [(inner,1.662), (outer,1.677), (outer,1.714), (inner,1.698)], 'hair', 0.013)

    a = (0, front(0, 1.664)-0.005, 1.664)
    l = (-0.040, front(-0.04, 1.490)-0.009, 1.490)
    r = (0.040, front(0.04, 1.492)-0.009, 1.492)
    t = (0.006, -0.297, 1.503)
    b = (0, -0.269, 1.479)
    character.mesh('Angular nose', [a,l,t,r,b], [(0,1,2),(0,2,3),(1,4,2),(2,4,3),(0,3,4,1)], 'skin', 'Head')

    outline = [(-0.089,1.451),(-0.041,1.438),(0.004,1.432),(0.053,1.438),(0.090,1.455),
               (0.066,1.422),(0.023,1.406),(-0.026,1.408),(-0.068,1.424)]
    character.face_patch('Smile', outline, 'mouth', 0.007)
    character.face_patch('Teeth', [(-0.074,1.446),(-0.039,1.433),(0.004,1.428),(0.050,1.434),(0.077,1.448),
                                    (0.059,1.424),(0.023,1.416),(-0.025,1.418),(-0.054,1.426)], 'eye', 0.010)


def vest_panel(character, sign):
    # Match the wide lapel slope and keep the V of the shirt visible above the closure.
    front = [(0.004,-0.207,0.781), (0.228,-0.182,0.788), (0.286,-0.190,1.151),
             (0.199,-0.158,1.250), (0.115,-0.187,1.231), (0.004,-0.232,1.104)]
    back = [(x*0.96, 0.144 if z < 1.2 else 0.096, z) for x,y,z in front]
    polygon = [(sign*x,y,z) for x,y,z in front + back]
    sides = len(front)
    faces = [(0,1,2,5), (2,3,4,5), tuple(reversed(range(sides,sides*2)))]
    faces += [(k,sides+k,sides+(k+1)%sides,(k+1)%sides) for k in range(sides)]
    if sign < 0:
        faces = [tuple(reversed(face)) for face in faces]
    character.mesh(f'Gold vest front {sign}', polygon, faces, 'vest', 'Chest')
    character.block(f'Vest pocket {sign}', (sign*0.112, -0.210, 0.961), (0.155,0.058,0.179), 'pocket', 'Chest', 0.013, sign*0.14)


def body(character):
    character.rings('Lavender shirt', [
        (0.770,0.198,0.147,0,0), (0.899,0.227,0.177,0,0), (1.179,0.270,0.179,0,0.002), (1.239,0.205,0.124,0,0.003),
    ], 'shirt', 'Chest')
    character.rings('Cropped trousers waist', [
        (0.655,0.207,0.122,0,0.008), (0.712,0.248,0.152,0,0), (0.803,0.238,0.160,0,0),
    ], 'pants', 'Hips', CUT_CORNERS)
    for sign in (-1, 1):
        vest_panel(character, sign)
    character.block('Radio rim', (0.212,-0.167,1.230), (0.134,0.088,0.136), 'radio side', 'Chest', 0.013, 0.13)
    character.block('Radio face', (0.215,-0.205,1.236), (0.117,0.029,0.116), 'radio', 'Chest', 0.008, 0.13)


def limbs(character):
    for side, sign in [('L',-1),('R',1)]:
        shoulder, elbow, hip, knee, ankle = (f'{joint}_{side}' for joint in ('Shoulder','Elbow','Hip','Knee','Ankle'))
        arm_x = sign * 0.274
        arm = [(0.761,0.082,0.077,arm_x,0.015), (0.868,0.091,0.092,arm_x,0.012),
               (0.940,0.093,0.092,arm_x,0.008), (0.975,0.099,0.092,arm_x,0.006),
               (1.126,0.102,0.101,arm_x-0.006*sign,0.005), (1.211,0.066,0.074,arm_x-0.023*sign,0.008)]
        character.rings(f'Continuous sleeve {side}', arm, 'shirt', None, CUT_CORNERS, skin=[
            {elbow:1}, {elbow:1}, {elbow:0.72,shoulder:0.28},
            {elbow:0.28,shoulder:0.72}, {shoulder:1}, {shoulder:1},
        ])
        # A single widened mitten profile leaves a visible thumb notch from the front.
        character.rings(f'Hand {side}', [
            (0.547,0.046,0.058,arm_x,-0.013), (0.586,0.088,0.085,arm_x,0),
            (0.662,0.112,0.098,arm_x,0.012), (0.742,0.087,0.077,arm_x,0.017),
            (0.780,0.071,0.066,arm_x,0.013),
        ], 'skin', elbow, CUT_CORNERS)
        character.rings(f'Thumb {side}', [
            (0.638,0.021,0.032,arm_x-sign*0.055,-0.068), (0.671,0.043,0.056,arm_x-sign*0.065,-0.071),
            (0.715,0.046,0.039,arm_x-sign*0.067,-0.052), (0.755,0.027,0.031,arm_x-sign*0.057,-0.027),
        ], 'skin', elbow, CUT_CORNERS)

        leg_x = sign*0.132
        character.rings(f'Continuous trouser leg {side}', [
            (0.157,0.121,0.114,leg_x,0), (0.294,0.125,0.122,leg_x,0),
            (0.388,0.121,0.124,leg_x,-0.003), (0.456,0.118,0.123,leg_x,-0.006),
            (0.625,0.129,0.132,leg_x,-0.004), (0.742,0.124,0.135,leg_x,0.002),
        ], 'pants', None, CUT_CORNERS, skin=[
            {knee:1}, {knee:1}, {knee:0.78,hip:0.22},
            {knee:0.22,hip:0.78}, {hip:1}, {hip:0.7,'Hips':0.3},
        ])
        boot_profile = [(-1,-0.61),(-0.70,-1),(0.67,-1),(1,-0.67),
                        (0.93,0.67),(0.65,0.89),(-0.64,0.89),(-0.93,0.59)]
        character.rings(f'Boot sole {side}', [
            (0.004,0.140,0.181,leg_x,-0.050), (0.021,0.144,0.184,leg_x,-0.054),
            (0.029,0.139,0.178,leg_x,-0.049),
        ], 'sole', ankle, boot_profile)
        character.rings(f'Wedge boot {side}', [
            (0.025,0.139,0.177,leg_x,-0.049), (0.069,0.143,0.170,leg_x,-0.045),
            (0.147,0.116,0.121,leg_x,0.002), (0.185,0.112,0.095,leg_x,0.015),
        ], 'boot', ankle, boot_profile)


def pose(rig, phase, gait):
    b = rig.pose.bones
    idle = gait == 'Idle'
    run = gait == 'Run'
    beat = TAU * phase
    height = (0.748 + 0.002*math.sin(beat)) if idle else ((0.644 if run else 0.699) - (0.027 if run else 0.010)*math.cos(2*beat))
    b['Hips'].location = (0, 0, height-HIP_Z)
    tip = 0.145 if run else 0.050 if not idle else 0.0
    yaw = (0.080 if run else 0.043)*math.sin(beat) if not idle else 0
    b['Chest'].rotation_euler = (tip, 0.012*math.sin(beat), yaw)
    b['Head'].rotation_euler = (-tip*0.62, 0, -yaw*0.58)
    for i, (side, sign) in enumerate([('L',-1),('R',1)]):
        step = (phase + i*0.5) % 1
        y, z, pitch = (0, ANKLE, 0) if idle else strides(step, 0.39 if run else 0.58, 0.309 if run else 0.210, 0.215 if run else 0.103)
        thigh, shin = aim_leg(y, height-z)
        splay = -sign*0.189 if idle else 0.0
        b[f'Hip_{side}'].rotation_euler = (thigh, splay, 0)
        b[f'Knee_{side}'].rotation_euler = (shin-thigh, 0, 0)
        b[f'Ankle_{side}'].rotation_euler = (pitch-shin, -splay, -sign*0.06 if idle else 0.0)
        swing = math.cos(TAU*step)
        b[f'Shoulder_{side}'].rotation_euler = (
            0.04 if idle else (0.56 if run else 0.29)*swing,
            -sign*(0.39 if idle else 0.119), 0.02*sign)
        b[f'Elbow_{side}'].rotation_euler = (-0.075 if idle else (-1.1 if run else -0.36)+0.15*swing, -sign*0.07 if idle else 0, 0)


def add_clips(rig):
    state = rig.animation_data_create()
    for name, length in [('Idle',48),('Walk',26),('Run',18)]:
        action = bpy.data.actions.new(name)
        action.use_fake_user = True
        state.action = action
        for frame in range(length + 1):
            pose(rig, frame/length, name)
            for bone in rig.pose.bones:
                bone.keyframe_insert('rotation_euler', frame=frame, group=bone.name)
                if bone.name == 'Hips':
                    bone.keyframe_insert('location', frame=frame, group=bone.name)
        track = state.nla_tracks.new()
        track.name = name
        track.strips.new(name, 0, action)
        state.action = None
        track.mute = name != 'Idle'
    bpy.context.scene.frame_set(0)
    return state


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.frame_start = 0
    scene.frame_end = 48
    bpy.context.preferences.filepaths.save_version = 0
    character = Character()
    body(character)
    limbs(character)
    head(character)
    animation = add_clips(character.rig)
    viewport()
    bpy.context.view_layer.objects.active = character.rig
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'art/characters/faceted.blend'), compress=True)
    for track in animation.nla_tracks:
        track.mute = False
    bpy.ops.export_scene.gltf(
        filepath=str(ROOT / 'public/characters/faceted.glb'),
        export_format='GLB',
        export_animations=True,
        export_animation_mode='NLA_TRACKS',
    )


if __name__ == '__main__':
    main()
