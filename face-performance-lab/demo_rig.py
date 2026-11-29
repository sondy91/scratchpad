"""Build a small original robot with editable facial shape keys and a head pivot."""

import bpy
from mathutils import Vector


def material(name, color, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = mat.diffuse_color
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = 0.34
    return mat


def sphere(name, location, scale, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    for polygon in obj.data.polygons:
        polygon.use_smooth = True
    return obj


def shape(obj, name, transform):
    if not obj.data.shape_keys:
        obj.shape_key_add(name="Basis")
    key = obj.shape_key_add(name=name)
    for point in key.data:
        point.co = transform(*point.co)


def look_at(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat("-Z", "Y").to_euler()


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    teal = material("Glazed teal", (0.035, 0.48, 0.43), 0.25)
    dark = material("Dark glass", (0.012, 0.029, 0.062), 0.25)
    ivory = material("Warm ivory", (0.85, 0.91, 0.78))
    orange = material("Tangerine", (0.97, 0.35, 0.075), 0.12)
    backdrop = material("Midnight blue", (0.044, 0.076, 0.14))

    sphere("Housing", (0, 0, 1.53), (1.32, 0.86, 1.03), teal)
    sphere("Visor", (0, -0.63, 1.53), (1.09, 0.32, 0.78), dark)
    sphere("Antenna", (0.39, 0, 2.55), (0.055, 0.055, 0.24), dark)
    sphere("Antenna tip", (0.39, 0, 2.79), (0.13, 0.13, 0.13), orange)

    targets = {}
    for sign, side in ((1, "Left"), (-1, "Right")):
        sphere(f"Ear {side}", (sign * 1.25, 0.01, 1.57), (0.23, 0.30, 0.35), orange)
        eye = sphere(f"Eye {side}", (sign * 0.41, -0.93, 1.63), (0.18, 0.069, 0.22), ivory)
        brow = sphere(f"Brow {side}", (sign * 0.40, -0.883, 1.99), (0.22, 0.06, 0.048), orange)
        blink = f"eyeBlink{side}"
        shape(eye, blink, lambda x, y, z: (x, y, 0.08 * z - 0.14))
        shape(brow, f"browOuterUp{side}", lambda x, y, z: (x, y + 0.35, z + 2.1))
        shape(brow, "browInnerUp", lambda x, y, z: (x, y + 0.45, z + 0.95 - sign * x * 0.65))
        targets[eye.name] = {blink: blink}
        targets[brow.name] = {f"browOuterUp{side}": f"browOuterUp{side}", "browInnerUp": "browInnerUp"}

    mouth = sphere("Mouth", (0, -0.93, 1.24), (0.31, 0.07, 0.042), orange)
    shape(mouth, "jawOpen", lambda x, y, z: (0.76 * x, y, 4.4 * z - 1.55))
    shape(mouth, "mouthPucker", lambda x, y, z: (0.43 * x, y, 2.25 * z))
    for sign, side in ((1, "Left"), (-1, "Right")):
        shape(mouth, f"mouthSmile{side}", lambda x, y, z: (
            x + sign * 0.21 * max(0, sign * x),
            y + 0.45 * max(0, sign * x) ** 2,
            z + 3.5 * max(0, sign * x) ** 2,
        ))
    targets[mouth.name] = {name: name for name in (
        "jawOpen", "mouthPucker", "mouthSmileLeft", "mouthSmileRight"
    )}

    head_parts = list(bpy.context.scene.objects)
    head = bpy.data.objects.new("Head Pivot", None)
    bpy.context.collection.objects.link(head)
    head.location = (0, 0, 0.86)
    head.empty_display_type = "SPHERE"
    head.empty_display_size = 0.18
    head.rotation_mode = "QUATERNION"
    for part in head_parts:
        part.parent = head
        part.location -= head.location

    sphere("Pedestal", (0, 0.06, 0.34), (0.78, 0.57, 0.28), teal)
    sphere("Neck", (0, 0.05, 0.59), (0.37, 0.34, 0.25), dark)

    bpy.ops.mesh.primitive_plane_add(size=200)
    bpy.context.object.name = "Studio floor"
    bpy.context.object.data.materials.append(backdrop)
    bpy.ops.object.camera_add(location=(0.15, -8.5, 2.50))
    camera = bpy.context.object
    look_at(camera, (0, 0, 1.42))
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 3.55

    for name, loc, energy, size, color in (
        ("Key", (-3, -4, 6), 450, 4, (1, 0.88, 0.72)),
        ("Fill", (3, -3, 3), 240, 3, (0.62, 0.83, 1)),
        ("Rim", (1.5, 2, 4), 600, 3, (0.32, 0.83, 1)),
    ):
        bpy.ops.object.light_add(type="AREA", location=loc)
        lamp = bpy.context.object
        lamp.name = name
        lamp.data.energy = energy
        lamp.data.shape = "DISK"
        lamp.data.size = size
        lamp.data.color = color
        look_at(lamp, (0, 0, 1.35))

    scene = bpy.context.scene
    scene.camera = camera
    scene.world = bpy.data.worlds.new("Studio ambient")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get("Background").inputs["Strength"].default_value = 0.25
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = False
    scene.render.resolution_x = 640
    scene.render.resolution_y = 640
    scene.render.resolution_percentage = 100
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type == "VIEW_3D":
                area.spaces.active.region_3d.view_perspective = "CAMERA"
                area.spaces.active.shading.color_type = "MATERIAL"
    bpy.ops.object.select_all(action="DESELECT")
    mouth.select_set(True)
    bpy.context.view_layer.objects.active = mouth
    return targets, head
