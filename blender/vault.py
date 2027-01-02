"""The vault door: built once, then used by the chapter, the card clips and the live 3D header.

A soft square of ceramic and aluminium with nothing to grab: 24 pins slide outward in a round channel, and a glass core turns.
"""
import math

import bird
from kit import AMBER, box, copy_of, empty, enamel, frosted, glow, materials, pill, softbox, turned

BOLTS = 24
THROW = 0.3  # how far a pin slides
HOME = 1.06  # where a pin starts when it is drawn in
HINGE = 2.95
SQUARE = 4.2  # see kit.soft


def build(room=True):
    m = materials()
    frame = empty("Frame")
    frame.rotation_euler[0] = math.pi / 2  # parts are turned around Z; the vault faces -Y
    hinge = empty("Hinge", frame, (HINGE, 0, 0.1))
    door = empty("Door", hinge, (-HINGE, 0, -0.1))
    _frame(m, frame)
    _door(m, door)
    bolts, bands = _bolts(m, door)
    wheel, dial = _core(m, door)
    _hinge(m, hinge, door)
    if room:
        _room(m)
    return {"m": m, "frame": frame, "hinge": hinge, "door": door, "bolts": bolts, "bands": bands, "wheel": wheel, "dial": dial}


def around(count, offset=0.0):
    return [2 * math.pi * (i + offset) / count for i in range(count)]


def ring_of(thing, count, radius, height, parent, offset=0.0, face_out=False):
    """Copies of `thing` in a circle. The first one is moved, the rest share its mesh."""
    out = []
    for i, angle in enumerate(around(count, offset)):
        one = thing if i == 0 else copy_of(thing, f"{thing.name} {i}", parent)
        one.location = (radius * math.cos(angle), radius * math.sin(angle), height)
        one.rotation_euler = (0, math.pi / 2, angle) if face_out else (0, 0, angle)
        out.append(one)
    return out


def rounded(profile, power=SQUARE):
    return [(size, height, power) for size, height in profile]


def _frame(m, frame):
    turned("Reveal", rounded([(2.22, -1.15), (2.22, 0.0), (2.24, 0.05), (2.29, 0.08), (2.4, 0.08), (2.45, 0.05), (2.46, 0.0), (2.46, -0.06)]), m["aluminium"], frame, 0.0, 200)
    turned("Reveal light", rounded([(2.215, -0.34), (2.205, -0.34), (2.205, -0.3), (2.215, -0.3)]), m["light"], frame, 0.0, 200)


def _door(m, door):
    face = rounded([(2.15, -0.06), (2.17, -0.02), (2.17, 0.14), (2.155, 0.2), (2.11, 0.245), (2.04, 0.265)])
    face += [(1.75, 0.27, 2.3), (1.62, 0.27), (1.585, 0.262), (1.565, 0.24), (1.56, 0.2)]
    turned("Face", face, m["graphite"], door, 0.0, 200)
    turned("Channel", [(1.57, 0.2), (1.56, 0.085), (1.0, 0.085), (0.98, 0.2)], m["anodised"], door, 0.0, 200)
    turned("Layer light", rounded([(2.13, -0.16), (2.14, -0.15), (2.14, -0.07), (2.13, -0.06)]), m["bronze"], door, 0.0, 200)
    turned("Edge", rounded([(2.13, -0.16), (2.16, -0.18), (2.16, -0.44), (2.13, -0.47), (2.0, -0.48)]), m["aluminium"], door, 0.0, 200)
    turned("Plug", rounded([(2.0, -0.48), (1.98, -0.5), (1.98, -0.86), (1.94, -0.92), (1.86, -0.95), (0, -0.95)]), m["graphite"], door, 0.0, 200)
    turned("Back light", rounded([(1.5, -0.95), (1.5, -0.958), (1.53, -0.958), (1.53, -0.95)]), m["light"], door, 0.0, 200)
    turned("Back plate", rounded([(0, -1.0), (1.32, -1.0), (1.37, -0.985), (1.38, -0.95)]), m["aluminium"], door, 0.0, 200)
    bird.crest(door, 0.0205, -1.004, m["aluminium"], 0.02).rotation_euler[1] = math.pi  # it faces the room when the door is open


def _bolts(m, door):
    pins, bands = [], []
    pin = pill("Pin", 0.068, 0.52, m["polished"], steps=36)
    band = turned("Band", [(0.0685, 0.1), (0.0715, 0.105), (0.0715, 0.225), (0.0685, 0.23)], m["lamp"], pin, steps=36)
    for i, angle in enumerate(around(BOLTS, 0.5)):
        slot = empty(f"Slot {i}", door)
        slot.rotation_euler = (0, math.pi / 2, angle)
        # Turning Z outward puts the door's own Z along local -X.
        slot.location = (0, 0, 0.165)
        one = pin if i == 0 else copy_of(pin, f"Pin {i}")
        one.parent = slot
        one.location = (0, 0, HOME)
        bands.append(band if i == 0 else copy_of(band, f"Band {i}", one))
        pins.append(one)
    return pins, bands


def _core(m, door):
    """The ring that turns to lock, and the glass inside it."""
    wheel = empty("Wheel", door, (0, 0, 0.13))
    turned("Ring", [(1.0, 0), (1.0, 0.24), (0.985, 0.285), (0.95, 0.305), (0.82, 0.29), (0.79, 0.275), (0.775, 0.24), (0.775, 0.1)], m["turned"], wheel, 0.0, 200)
    mark = box("Mark", (0.1, 0.022, 0.012), m["light"], (0.885, 0, 0.3), wheel, 0.004)
    notch = box("Notch", (0.055, 0.007, 0.004), m["anodised"], parent=wheel)
    for one in ring_of(notch, 72, 0.9, 0.2985, wheel)[:1]:
        one.location[2] = 0.27  # under the light mark
    mark.rotation_euler[1] = 0.115
    dial = empty("Dial", door, (0, 0, 0.13))
    lens = [(0.775 * math.cos(a), 0.12 + 0.1 * math.sin(a)) for a in [math.pi / 2 * i / 16 for i in range(17)]]
    turned("Lens", lens[:-1] + [(0, 0.22)], m["glass"], dial, 0.0, 120)
    _arc("Arc", 0.6, 0.5, 5.28, 0.014, 0.12 + 0.1 * math.sqrt(1 - (0.6 / 0.775) ** 2) + 0.002, m["light"], dial)
    bird.crest(dial, 0.0092, 0.216, m["graphite"], 0.02, m["light"], glow("Crest rose", (1.0, 0.6, 0.24), 1.3))
    return wheel, dial


def _arc(name, radius, start, sweep, width, height, material, parent):
    """A thin line of light lying on the glass."""
    import bpy

    steps = max(8, round(sweep * 14))
    points = []
    for i in range(steps + 1):
        angle = start + sweep * i / steps
        for edge in (radius - width / 2, radius + width / 2):
            points.append((edge * math.cos(angle), edge * math.sin(angle), height))
    faces = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(steps)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(points, [], faces)
    mesh.materials.append(material)
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    thing.parent = parent
    return thing


def _hinge(m, hinge, door):
    post = pill("Post", 0.13, 2.5, m["aluminium"], hinge, (0, 1.25, 0), 64)
    post.rotation_euler[0] = math.pi / 2
    for y in (-0.8, 0.8):
        box("Arm", (0.98, 0.34, 0.1), m["aluminium"], (HINGE - 0.42, y, 0.1), door, 0.045)


def _room(m):
    wall = enamel("Wall", (0.48, 0.6, 0.94), 0.6)
    face = turned("Wall face", rounded([(2.46, 0.0), (15, 0.0)]), wall, None, 0.0, 200)
    face.rotation_euler[0] = math.pi / 2
    box("Floor", (34, 16, 0.2), enamel("Floor", (0.48, 0.59, 0.92), 0.14), (0, -7.9, -3.1))
    # Behind the door: a bright tunnel with the fund on its shelves.
    depth = 9.0
    inside = enamel("Inside", (0.74, 0.8, 0.92), 0.4)
    tunnel = turned("Tunnel", rounded([(2.6, -1.0), (2.6, -1.0 - depth), (0, -1.0 - depth)]), inside, None, 0.0, 200)
    tunnel.rotation_euler[0] = math.pi / 2
    rib = turned("Rib", rounded([(2.6, 0), (2.5, 0), (2.5, 0.05), (2.6, 0.05)]), glow("Rib", (0.9, 0.95, 1.0), 5), None, 0.0, 200)
    rib.rotation_euler[0] = math.pi / 2
    for i in range(6):
        one = rib if i == 0 else copy_of(rib, f"Rib {i}")
        one.location[1] = 1.7 + i * 1.6
    end = turned("End", rounded([(0, 0), (0.95, 0)]), glow("End", (0.55, 0.72, 1.0), 2.4))
    end.rotation_euler[0], end.location[1] = math.pi / 2, depth + 0.95
    bar = box("Block", (0.52, 0.5, 0.24), frosted("Block", (0.86, 0.6, 0.28), 0.16), bevel=0.07)
    first = True
    for side in (-1, 1):
        for row in range(5):
            box("Shelf", (0.72, depth - 1, 0.035), m["aluminium"], (side * 2.05, depth / 2 + 1, -1.52 + row * 0.62), None, 0.012)
            for column in range(12):
                one = bar if first else copy_of(bar, "Block")
                first = False
                one.location = (side * 2.0, 1.75 + column * 0.68, -1.375 + row * 0.62)


def lights():
    softbox("Key", (-5, -7, 6), (0, 0, 0.2), (2.6, 2.6), 1500, (1.0, 0.97, 0.93))
    softbox("Side", (-7, -2.6, 0.5), (0, 0, 0), (0.9, 6), 330, (0.7, 0.82, 1.0))
    softbox("Edge", (7, -4.5, 1.5), (0.5, 0, 0), (0.9, 6), 300, (1.0, 0.96, 0.92))
    softbox("Top strip", (0, -3.6, 5.4), (0, 0, 0), (7, 0.6), 300)


def lit(band, amount):
    """What to key so that a pin's band glows by `amount`, from 0 to 1."""
    return band, "color", 0, amount


__all__ = ["AMBER", "BOLTS", "HOME", "THROW", "around", "build", "lights", "lit", "ring_of"]
