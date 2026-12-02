"""Render fixed front, profile and three-quarter views for a Faceted reference check.

Usage: blender -b art/characters/faceted.blend --python art/characters/render_faceted_review.py -- /tmp/faceted-review
"""

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

scene = bpy.context.scene
scene.frame_set(0)
scene.render.engine = "CYCLES"
scene.cycles.samples = 64
scene.cycles.use_denoising = False
scene.cycles.device = "CPU"
scene.render.resolution_x = scene.render.resolution_y = 480
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "Standard"
scene.view_settings.exposure = -0.65
scene.world = bpy.data.worlds.new("Inspection studio")
scene.world.use_nodes = True
world = scene.world.node_tree.nodes["Background"]
world.inputs[0].default_value = (0.79, 0.78, 0.81, 1)
world.inputs[1].default_value = 0.55

up = Vector((0, 0, 1))
center = Vector((0, 0.006, 1.570))


def aim(obj, point, subject=center):
    obj.location = point
    obj.rotation_euler = (subject - point).to_track_quat("-Z", "Y").to_euler()


lens = bpy.data.cameras.new("Ortho head views")
lens.type = "ORTHO"
lens.ortho_scale = 0.91
camera = bpy.data.objects.new("Ortho head views", lens)
scene.collection.objects.link(camera)
scene.camera = camera
lights = []
for name, watts, size, color in [
    ("Key", 255, 3, (1, 0.96, 0.91)),
    ("Fill", 95, 3.5, (0.91, 0.94, 1)),
    ("Rim", 150, 3, (1, 0.98, 0.96)),
]:
    data = bpy.data.lights.new(name, "AREA")
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    data.energy, data.size, data.color = watts, size, color
    lights.append(obj)

outputs = Path(sys.argv[sys.argv.index("--") + 1])
outputs.mkdir(exist_ok=True, parents=True)
for name, angle in [
    ("front", 0),
    ("left", 90),
    ("back", 180),
    ("right", 270),
    ("three-quarter", -37),
]:
    a = math.radians(angle)
    ray = Vector((math.sin(a), -math.cos(a), 0))
    right = (-ray).cross(up)
    aim(camera, center + ray * 6)
    for light, (x, y, z) in zip(
        lights, [(-1.9, 2.5, 2.1), (2.0, 2.3, 0.7), (1.7, -2.4, 2.2)]
    ):
        aim(light, center + right * x + ray * y + up * z)
    scene.render.filepath = str(outputs / f"{name}.png")
    bpy.ops.render.render(write_still=True)
