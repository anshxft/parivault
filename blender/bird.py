"""The logo as a solid: the head and the breast of a kingfisher. The outline is the one in web/src/ui/Mark.tsx, on the same field."""
import math

import bmesh
import bpy
import kit

MIDDLE = (38, 55)
EYE = (49, 30, 4.6)
FINE = kit.DETAIL == 1  # the door the browser draws gets fewer corners


def arc(start, end, radius, steps=48 if FINE else 20):
    """The short way round from one point to the other, clockwise on the screen, as `A r r 0 0 1` in an SVG path."""
    (x1, y1), (x2, y2) = start, end
    half = math.dist(start, end) / 2
    rise = math.sqrt(max(radius**2 - half**2, 0))
    cx = (x1 + x2) / 2 - (y2 - y1) / (2 * half) * rise
    cy = (y1 + y2) / 2 + (x2 - x1) / (2 * half) * rise
    a, b = math.atan2(y1 - cy, x1 - cx), math.atan2(y2 - cy, x2 - cx)
    b += 2 * math.pi if b < a else 0
    return [(cx + radius * math.cos(a + (b - a) * i / steps), cy + radius * math.sin(a + (b - a) * i / steps)) for i in range(steps + 1)]


HEAD = [(4, 34), *arc((34, 24), (72, 34), 20), *arc((72, 34), (34, 72), 38)[1:], (34, 44), (30, 40)]
BREAST = [*arc((72, 40), (34, 78), 44), (52, 96), (72, 76)]


def shrunk(outline, by):
    """The outline moved inwards, for what stands inside the glass."""
    out, n = [], len(outline)
    for i, (x, y) in enumerate(outline):
        (ax, ay), (bx, by_) = outline[i - 1], outline[(i + 1) % n]
        u, v = (x - ax, y - ay), (bx - x, by_ - y)
        lu, lv = math.hypot(*u) or 1, math.hypot(*v) or 1
        nx, ny = -(u[1] / lu + v[1] / lv), u[0] / lu + v[0] / lv
        size = math.hypot(nx, ny) or 1
        turn = max(size / 2, 0.45)  # a sharp corner moves further, but not without end
        out.append((x + nx / size * by / turn, y + ny / size * by / turn))
    return out


def rounded(outline, reach, steps=6 if FINE else 2):
    """The outline with its sharp corners taken off, as glass is cut."""
    out, n = [], len(outline)
    for i, (x, y) in enumerate(outline):
        (ax, ay), (bx, by) = outline[i - 1], outline[(i + 1) % n]
        la, lb = math.dist((x, y), (ax, ay)), math.dist((x, y), (bx, by))
        turn = abs(math.remainder(math.atan2(by - y, bx - x) - math.atan2(y - ay, x - ax), math.tau))
        if turn < math.radians(20):
            out.append((x, y))
            continue
        da, db = min(reach, la * 0.45), min(reach, lb * 0.45)
        start, end = (x + (ax - x) / la * da, y + (ay - y) / la * da), (x + (bx - x) / lb * db, y + (by - y) / lb * db)
        for k in range(steps + 1):
            s = k / steps
            out.append(tuple((1 - s) ** 2 * p + 2 * s * (1 - s) * q + s**2 * r for p, q, r in zip(start, (x, y), end)))
    return out


def plate(name, outline, thick, scale, material, parent=None, bevel=0.0, segments=4):
    """An outline cut from a plate that lies on x and y, with its top towards +z."""
    shape = bmesh.new()
    face = shape.faces.new([shape.verts.new(((x - MIDDLE[0]) * scale, (MIDDLE[1] - y) * scale, -thick / 2)) for x, y in outline])
    top = bmesh.ops.extrude_face_region(shape, geom=[face])
    bmesh.ops.translate(shape, vec=(0, 0, thick), verts=[one for one in top["geom"] if isinstance(one, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(shape, faces=shape.faces[:])
    mesh = bpy.data.meshes.new(name)
    shape.to_mesh(mesh)
    shape.free()
    thing = kit._finish(name, mesh, material, parent, bevel if FINE else 0)
    if thing.modifiers:
        thing.modifiers["Bevel"].segments = segments
    return thing


def eye(thick, scale, material, parent=None):
    """The eye goes right through, so that it is seen from both sides."""
    root = kit.rod("Eye", EYE[2] * scale, thick, material, parent, 0.02 if FINE else 0, 48 if FINE else 20)
    root.location = ((EYE[0] - MIDDLE[0]) * scale, (MIDDLE[1] - EYE[1]) * scale, -thick / 2)
    return root


def crest(parent, scale, height, ground, thick=0.05, dark=None, breast=None):
    """The logo, flat, let into something. The eye is a piece of the ground that shows through."""
    root = kit.empty("Crest", parent, (0, 0, height))
    paint = {"Head": dark or kit.enamel("Crest dark", (0.008, 0.009, 0.011), 0.28), "Breast": breast or kit.enamel("Crest pink", (0.33, 0.185, 0.062), 0.28)}
    for part, outline in (("Head", HEAD), ("Breast", BREAST)):
        plate(part, rounded(outline, 1.4), thick, scale, paint[part], root, thick * 0.16, 2)
    eye(thick + 0.006, scale, ground, root)
    return root
