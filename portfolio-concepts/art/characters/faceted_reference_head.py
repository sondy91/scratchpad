"""Faceted head traced from the front and left panels of the turnaround sheet.

Front measurements use a center at x=235 and a chin at y=602.
Profile depth uses x=610 as its origin. One pixel is 0.00136 Blender units.
"""

import math

import bpy
import bmesh
from mathutils import Vector

PIXEL = 0.00136
CHIN = 1.307
CENTER_X = 235
CHIN_Y = 602
FRONT_FLAT = 24 * PIXEL
FRONT_SLOPE = 0.7
# Sheet y, front corner x, outside x, profile front, side and rear.
FACE_SECTIONS = [
    (602, 75, 125, 474, 582, 626),
    (470, 117, 137, 484, 615, 737),
    (412, 117, 128, 487.2, 615, 743),  # temple fits beneath the hair tabs
    (306, 117, 132, 493, 615, 754),
    (242, 103, 120, 508, 610, 742),
]


def point(x, y, side):
    return ((x - CENTER_X) * PIXEL, (side - 610) * PIXEL, CHIN + (CHIN_Y - y) * PIXEL)


def front_depth(z, x=0):
    """Exact depth of the facial panels, shared by their attached features."""
    sheet_y = CHIN_Y - (z - CHIN) / PIXEL
    depth = FACE_SECTIONS[-1][3]
    for lower, upper in zip(FACE_SECTIONS, FACE_SECTIONS[1:]):
        if sheet_y >= upper[0]:
            t = min(1, max(0, (lower[0] - sheet_y) / (lower[0] - upper[0])))
            depth = lower[3] + t * (upper[3] - lower[3])
            break
    return (depth - 610) * PIXEL + max(0, abs(x) - FRONT_FLAT) * FRONT_SLOPE


def create(character, name, vertices, faces, material, secondary=None):
    obj = character.mesh(name, vertices, faces, material, "Head")
    mesh = bmesh.new()
    mesh.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(mesh, faces=list(mesh.faces))
    mesh.to_mesh(obj.data)
    mesh.free()
    if secondary:
        for surface in secondary:
            obj.data.materials.append(character.materials[surface])
    return obj


def patch(character, name, outlines, surface, colors):
    """Join adjacent material bands without overlapping the white and iris."""
    vertices = []
    faces = []
    assignments = []
    for outline, material in zip(outlines, colors):
        if (
            sum(
                x * outline[(i + 1) % len(outline)][1]
                - outline[(i + 1) % len(outline)][0] * z
                for i, (x, z) in enumerate(outline)
            )
            < 0
        ):
            outline = list(reversed(outline))
        start = len(vertices)
        cx = sum(x for x, _ in outline) / len(outline)
        cz = sum(z for _, z in outline) / len(outline)
        vertices.extend((x, surface(x, z), z) for x, z in outline)
        vertices.append((cx, surface(cx, cz), cz))
        faces.extend(
            (start + i, start + (i + 1) % len(outline), start + len(outline))
            for i in range(len(outline))
        )
        assignments.extend([material] * len(outline))
    obj = create(character, name, vertices, faces, colors[0])
    materials = [colors[0]]
    for material in colors[1:]:
        if material not in materials:
            materials.append(material)
            obj.data.materials.append(character.materials[material])
    for face, material in zip(obj.data.polygons, assignments):
        face.material_index = materials.index(material)
    return obj


def face(character):
    # Cross-sections use front-plane, cheek edge, side and rear landmarks.
    # Each band ends at an anatomical landmark rather than an evenly spaced ring.
    vertices = []
    for row, (y, corner, outside, front, side, rear) in enumerate(FACE_SECTIONS):
        for index, (x, depth) in enumerate(
            [
                (-corner, front + (corner - 24) * FRONT_SLOPE),
                (-24, front),
                (24, front),
                (corner, front + (corner - 24) * FRONT_SLOPE),
                (outside, side),
                (outside * 0.74, rear),
                (-outside * 0.74, rear),
                (-outside, side),
            ]
        ):
            jaw_y = (602, 602, 602, 602, 577, 562, 562, 577)[index] if row == 0 else y
            vertices.append(point(CENTER_X + x, jaw_y, depth))
    faces = [tuple(reversed(range(8)))]
    for row in range(len(FACE_SECTIONS) - 1):
        for i in range(8):
            faces.append(
                (
                    row * 8 + i,
                    row * 8 + (i + 1) % 8,
                    (row + 1) * 8 + (i + 1) % 8,
                    (row + 1) * 8 + i,
                )
            )
    top = (len(FACE_SECTIONS) - 1) * 8
    faces.append(tuple(range(top, top + 8)))
    obj = create(
        character, "Reference face planes", vertices, faces, "skin", ("cheek shade",)
    )
    # Warm dark jaw side, kept as one broad surface.
    for i in (4, 8):
        obj.data.polygons[i].material_index = 1
    # Add a neck which meets the head and the existing collar.
    vertices = [
        point(CENTER_X + x, y, depth)
        for x, y, depth in [
            (-94, 669, 547),
            (94, 669, 547),
            (94, 669, 731),
            (-94, 669, 731),
            (-94, 550, 547),
            (94, 550, 547),
            (94, 540, 714),
            (-94, 540, 714),
        ]
    ]
    create(
        character,
        "Reference neck",
        vertices,
        [
            (0, 3, 2, 1),
            (4, 5, 6, 7),
            (0, 1, 5, 4),
            (1, 2, 6, 5),
            (2, 3, 7, 6),
            (3, 0, 4, 7),
        ],
        "skin",
    )


def ears(character):
    # The normal faces forward and outward, so both the front and profile show
    # the broad, flat ear. A short extruded rim supplies thickness.
    outline = [
        (-0.82, 0.34),
        (-0.43, 0.92),
        (0.39, 0.88),
        (1, 0.28),
        (0.72, -0.64),
        (-0.06, -1),
        (-0.78, -0.62),
    ]
    for sign in (-1, 1):
        center = Vector((sign * 0.225, 0.083, CHIN + (602 - 437) * PIXEL))
        tangent = Vector((sign * 0.048, 0.080, 0))
        normal = tangent.cross(Vector((0, 0, 1))) * sign
        normal.normalize()
        up = Vector((0, 0, 0.092))
        perimeter = [center + tangent * u + up * v for u, v in outline]
        rim = [p + normal * 0.002 for p in perimeter]
        front = [center + (p - center) * 0.95 + normal * 0.007 for p in perimeter]
        vertices = [tuple(p - normal * 0.005) for p in perimeter] + [
            tuple(p) for p in rim + front
        ]
        n = len(perimeter)
        faces = [tuple(reversed(range(n))), tuple(range(2 * n, 3 * n))]
        for row in range(2):
            faces.extend(
                (
                    row * n + i,
                    row * n + (i + 1) % n,
                    (row + 1) * n + (i + 1) % n,
                    (row + 1) * n + i,
                )
                for i in range(n)
            )
        create(character, f"Reference ear {sign}", vertices, faces, "skin")


def ellipse(cx, cy, rx, ry, count=32):
    return [
        (
            cx + rx * math.cos(i * math.tau / count),
            cy + ry * math.sin(i * math.tau / count),
        )
        for i in range(count)
    ]


def eye(character, sheet_x, sign):
    # Front image x=169 and x=303. The pupils converge gently toward center.
    cx = (sheet_x - CENTER_X) * PIXEL
    cz = CHIN + (602 - 390) * PIXEL
    rx, rz = 30 * PIXEL, 31 * PIXEL
    pupil_x = cx - sign * 10.5 * PIXEL
    eye_surface = (
        lambda x, z: front_depth(z, x)
        - 0.002
        - 0.004 * math.sqrt(max(0, 1 - ((x - cx) / rx) ** 2 - ((z - cz) / rz) ** 2))
    )
    outer = ellipse(cx, cz, rx, rz)
    inner = ellipse(pupil_x, cz, 18 * PIXEL, 27 * PIXEL)
    # A matched ring avoids the stitching artifacts from overlaid iris decals.
    vertices = [(x, eye_surface(x, z), z) for x, z in outer + inner + [(pupil_x, cz)]]
    n = len(outer)
    faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    faces.extend((n + i, n + (i + 1) % n, 2 * n) for i in range(n))
    obj = create(character, f"Reference eye {sign}", vertices, faces, "eye", ("iris",))
    for polygon in list(obj.data.polygons)[n:]:
        polygon.material_index = 1
        polygon.use_smooth = True
    for polygon in list(obj.data.polygons)[:n]:
        polygon.use_smooth = True
    patch(
        character,
        f"Reference eye highlight {sign}",
        [ellipse(pupil_x - 7 * PIXEL, cz + 18 * PIXEL, 3.2 * PIXEL, 4.2 * PIXEL)],
        lambda x, z: eye_surface(x, z) - 0.0015,
        ["eye"],
    )

    # Thick front-facing brows follow the exact trapezoids in the sheet.
    brow = [(116, 306), (213, 325), (210, 352), (117, 338)]
    if sign > 0:
        brow = [(470 - x, y) for x, y in brow]
    contour = [((x - CENTER_X) * PIXEL, CHIN + (602 - y) * PIXEL) for x, y in brow]
    if sign > 0:
        contour = list(reversed(contour))
    midx = sum(x for x, z in contour) / 4
    midz = sum(z for x, z in contour) / 4
    inset = [(midx + (x - midx) * 0.95, midz + (z - midz) * 0.86) for x, z in contour]
    vertices = [
        (x, front_depth(z, x) - d, z)
        for poly, d in ((contour, 0.0015), (inset, 0.011))
        for x, z in poly
    ]
    faces = [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)] + [
        (4, 5, 6, 7)
    ]
    create(character, f"Reference brow {sign}", vertices, faces, "hair")


def nose(character):
    # Four visible planes bounded by the front trace and a 442px profile tip.
    vertices = [
        point(230, 344, 489),
        point(240, 344, 489),
        point(208, 446, 442),
        point(267, 446, 442),
        point(230, 462, 480),
        point(242, 462, 480),
    ]
    obj = create(
        character,
        "Reference four-plane nose",
        vertices,
        [(0, 2, 3, 1), (2, 0, 4), (1, 3, 5), (3, 2, 4, 5), (4, 0, 1, 5)],
        "skin",
        ("nose shade", "bridge shade"),
    )
    obj.data.polygons[3].material_index = 1
    obj.data.polygons[1].material_index = 2


def smile(character):
    width = 61 * PIXEL
    cz = CHIN + (602 - 475) * PIXEL
    steps = 24
    vertices = []
    for i in range(steps + 1):
        u = 2 * i / steps - 1
        x = u * width
        top = cz - 13 * PIXEL * (1 - u * u)
        arch = max(0, 1 - u * u) ** 0.65
        for border in (0, 3, 19, 23):
            z = top - border * PIXEL * arch
            vertices.append((x, front_depth(z, x) - 0.0015 - 0.003 * arch, z))
    faces = []
    colors = []
    for i in range(steps):
        for row in range(3):
            a = i * 4 + row
            faces.append((a, a + 1, a + 5, a + 4))
            colors.append(int(row == 1))
    obj = create(character, "Reference smile", vertices, faces, "mouth", ("eye",))
    for polygon, color in zip(obj.data.polygons, colors):
        polygon.material_index = color


def hair(character):
    # Hand-traced front contour, with the 499–812px profile controlling the back.
    # These vertices describe a wedge and temple tabs, not stacked rounded rings.
    raw = [
        (101, 412, 590),  # 0 left temple tip
        (99, 245, 588),  # 1 temple upper
        (133, 245, 493),  # 2 forehead corner
        (253, 270, 482),  # 3 front center dip
        (347, 242, 493),  # 4 opposite forehead corner
        (363, 242, 588),  # 5
        (362, 412, 590),  # 6 right temple tip
        (389, 284, 630),  # 7 right outside
        (235, 238, 610),  # 8 hidden underside support
        (366, 140, 499),  # 9 top crest
        (112, 187, 510),  # 10 top left shoulder
        (60, 278, 640),  # 11 left outside
        (74, 376, 663),  # 12 near ear top
        (127, 478, 780),  # 13 rear lower left
        (142, 562, 714),  # 14 nape left
        (328, 562, 714),  # 15 nape right
        (344, 478, 780),  # 16 rear lower right
        (375, 284, 812),  # 17 rear widest right
        (333, 196, 713),  # 18 rear crown right
        (138, 204, 713),  # 19 rear crown left
        (94, 284, 812),  # 20 rear widest left
        (100, 412, 615),  # 21 flat left temple bottom
        (86, 378, 637),  # 22 left ear notch
        (363, 412, 615),  # 23 flat right temple bottom
        (375, 378, 637),  # 24 right ear notch
    ]
    vertices = [point(*v) for v in raw]
    # Keep the large side facets planar. Project only their hidden depth axis
    # in the profile view; the small front adjustments are under six sheet pixels.
    for anchors, indices in [((7, 15, 17), (24, 23, 6, 16)), ((7, 17, 18), (5,))]:
        a, b, c = (Vector(vertices[i]) for i in anchors)
        normal = (b - a).cross(c - a)
        for i in indices:
            _, y, z = vertices[i]
            x = a.x - (normal.y * (y - a.y) + normal.z * (z - a.z)) / normal.x
            vertices[i] = (x, y, z)
    faces = [
        (1, 2, 10, 11, 12, 22),  # broad near side plane
        (2, 3, 9),  # broad sweep, with a shallow ridge at the dip
        (3, 4, 9),
        (2, 9, 10),  # upper wedge triangle
        (4, 5, 9),  # front overhang ends at the raised temple root
        (10, 9, 18, 19),  # top crown plane
        (11, 10, 19, 20),
        (5, 7, 17, 18),  # broad crown flank from the side reference
        (19, 18, 17, 20),
        (20, 17, 16, 13),
        (13, 16, 15, 14),
        (12, 11, 20, 13, 14),
        (7, 24, 23, 6, 15, 16, 17),
        (0, 1, 22, 21),  # flat-bottomed temple tabs
        (5, 6, 23, 24),
        (9, 5, 18),
        (5, 24, 7),
    ]
    # Close the cap above the forehead. A single nonplanar polygon here can be
    # triangulated through the forehead and appear as hanging dark fragments.
    inside = 8
    boundary = (0, 21, 22, 12, 14, 15, 6, 5, 4, 3, 2, 1)
    faces.extend(
        (a, boundary[(i + 1) % len(boundary)], inside) for i, a in enumerate(boundary)
    )
    obj = create(character, "Reference swept hair", vertices, faces, "hair")
    # Deliberate broad color planes match the graphic lighting of the illustration.
    obj.data.materials.append(character.materials["hair top"])
    for index in (3, 5, 6, 7, 15):
        obj.data.polygons[index].material_index = 1


def build_head(character):
    face(character)
    ears(character)
    eye(character, 169, -1)
    eye(character, 303, 1)
    nose(character)
    smile(character)
    hair(character)
