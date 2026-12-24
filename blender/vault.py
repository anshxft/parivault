"""The vault door: built once, then used by the chapter, the card clips and the live 3D header."""
import math

from kit import box, copy_of, empty, glow, metals, rod, softbox, stone, torus, turned

BOLTS = 24
THROW = 0.3  # how far a bolt slides
HINGE = 2.95


def build(room=True):
    m = metals()
    frame = empty("Frame")
    frame.rotation_euler[0] = math.pi / 2  # parts are turned around Z; the vault faces -Y
    hinge = empty("Hinge", frame, (HINGE, 0, 0.25))
    door = empty("Door", hinge, (-HINGE, 0, -0.25))
    _frame(m, frame)
    _door(m, door)
    bolts = _bolts(m, door)
    wheel, dial = _wheel(m, door)
    _hinge(m, frame, hinge, door)
    if room:
        _room(m)
    return {"m": m, "frame": frame, "hinge": hinge, "door": door, "bolts": bolts, "wheel": wheel, "dial": dial}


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


def _frame(m, frame):
    turned("Collar", [(2.24, -1.1), (2.24, 0.02), (2.3, 0.16), (2.78, 0.16), (2.86, 0.08), (2.86, -0.2)], m["graphite_turned"], frame, 0.012)
    turned("Collar lip", [(2.225, -0.02), (2.225, 0.2), (2.3, 0.2), (2.3, -0.02)], m["polished"], frame, 0.008)
    receiver = box("Receiver", (0.3, 0.27, 0.24), m["steel"], parent=frame, bevel=0.03)
    ring_of(receiver, BOLTS, 2.52, 0.27, frame, 0.5)
    screw = _screw(m, "Collar screw", 0.05, frame)
    ring_of(screw, BOLTS, 2.55, 0.16, frame)


def _screw(m, name, radius, parent):
    """A cap screw with a six-sided socket."""
    socket = 0.55 * radius
    head = turned(name, [(0, 0.012), (socket, 0.012), (socket, radius * 0.9), (radius * 0.85, radius * 0.9), (radius, radius * 0.7), (radius, 0)], m["polished"], parent, steps=30)
    return head


def _door(m, door):
    body = [(0, -0.95), (1.72, -0.95), (1.72, -0.62), (1.86, -0.6), (1.86, -0.3), (2.0, -0.28), (2.0, 0.0), (2.19, 0.02), (2.19, 0.24), (2.13, 0.3), (1.86, 0.3), (1.82, 0.24), (1.14, 0.24), (1.1, 0.34), (0, 0.34)]
    turned("Body", body, m["turned"], door, 0.014)
    turned("Back plate", [(0, -1.0), (1.5, -1.0), (1.55, -0.96), (1.55, -0.94)], m["graphite_turned"], door, 0.01)
    back = _screw(m, "Back screw", 0.07, door)
    for one in ring_of(back, 16, 1.36, -1.0, door):
        one.rotation_euler = (math.pi, 0, one.rotation_euler[2])
    turned("Back ring", [(1.02, -1.0), (1.02, -1.02), (1.12, -1.02), (1.12, -1.0)], m["emerald"], door)
    turned("Back boss", [(0, -1.12), (0.42, -1.12), (0.46, -1.08), (0.46, -1.0)], m["turned"], door, 0.01)
    turned("Race", [(1.17, 0.242), (1.8, 0.242)], m["graphite_turned"], door)
    turned("Emerald ring", [(1.0, 0.34), (1.0, 0.352), (1.07, 0.352), (1.07, 0.34)], m["emerald"], door)
    turned("Hub", [(0.94, 0.34), (0.94, 0.42), (0.9, 0.46), (0.3, 0.5), (0, 0.5)], m["turned"], door, 0.01)
    screw = _screw(m, "Rim screw", 0.055, door)
    ring_of(screw, 48, 1.995, 0.3, door, 0.25)
    tick = box("Tick", (0.05, 0.008, 0.004), m["graphite"], parent=door)
    for i, one in enumerate(ring_of(tick, 100, 0.84, 0.466, door)):
        if i % 10 == 0:
            one.scale[0] = 1.9


def _bolts(m, door):
    guide = box("Guide", (0.2, 0.25, 0.2), m["steel"], parent=door, bevel=0.028)
    ring_of(guide, BOLTS, 1.68, 0.33, door, 0.5)
    inner = box("Inner guide", (0.13, 0.2, 0.17), m["graphite"], parent=door, bevel=0.02)
    ring_of(inner, BOLTS, 1.24, 0.32, door, 0.5)
    slots = []
    bolt = turned("Bolt", [(0, 0), (0.05, 0), (0.062, 0.012), (0.062, 0.93), (0.045, 0.96), (0, 0.96)], m["polished"], steps=40)
    collar = turned("Bolt collar", [(0.062, 0.2), (0.088, 0.2), (0.088, 0.29), (0.062, 0.29)], m["emerald"], bolt, steps=40)
    for i, angle in enumerate(around(BOLTS, 0.5)):
        slot = empty(f"Slot {i}", door)
        slot.rotation_euler = (0, math.pi / 2, angle)
        # Turning Z outward puts the door's own Z along local -X.
        slot.location = (0, 0, 0.36)
        one = bolt if i == 0 else copy_of(bolt, f"Bolt {i}")
        one.parent = slot
        one.location = (0, 0, 1.12)
        if i:
            copy_of(collar, f"Bolt collar {i}", one)
        slots.append(one)
    return slots


def _wheel(m, door):
    wheel = empty("Wheel", door, (0, 0, 0.5))
    turned("Shaft", [(0.2, 0), (0.2, 0.2), (0.26, 0.24), (0.26, 0.42), (0.2, 0.46), (0, 0.46)], m["steel"], wheel, 0.012)
    torus("Rim", 0.74, 0.056, m["polished"], wheel).location[2] = 0.33
    for i, angle in enumerate(around(5, 0.25)):
        spoke = turned(f"Spoke {i}", [(0.045, 0.2), (0.034, 0.5), (0.034, 0.86), (0.05, 0.9), (0.058, 1.0), (0.05, 1.1), (0.0, 1.13)], m["polished"], wheel, steps=32)
        spoke.location = (0, 0, 0.33)
        spoke.rotation_euler = (0, math.pi / 2, angle)
    dial = empty("Dial", door, (0, 0, 0.96))
    ridges = []
    for i in range(120):
        radius = 0.165 if i % 2 else 0.155
        ridges.append(radius)
    knob = turned("Knob", [(0.19, 0), (0.19, 0.03), (0.16, 0.04), (0.16, 0.13), (0.145, 0.15), (0, 0.15)], m["graphite_turned"], dial, 0.006)
    grip = box("Grip", (0.012, 0.012, 0.085), m["graphite"], parent=dial)
    ring_of(grip, 40, 0.16, 0.085, dial)
    box("Pointer", (0.09, 0.014, 0.006), m["emerald"], (0.085, 0, 0.152), dial)
    return wheel, dial


def _hinge(m, frame, hinge, door):
    post = turned("Post", [(0, -1.5), (0.17, -1.5), (0.17, 1.5), (0, 1.5)], m["polished"], hinge, 0.02, 64)
    post.rotation_euler[0] = math.pi / 2
    for y in (-1.25, 1.25, 0.0):
        knuckle = turned("Knuckle", [(0, -0.2), (0.25, -0.2), (0.27, -0.17), (0.27, 0.17), (0.25, 0.2), (0, 0.2)], m["graphite"], frame if y else hinge, 0.01, 64)
        knuckle.rotation_euler[0] = math.pi / 2
        knuckle.location = (HINGE, y, 0.25) if y else (0, 0, 0)
    for y in (-0.62, 0.62):
        turned_sleeve = turned("Sleeve", [(0, -0.24), (0.24, -0.24), (0.24, 0.24), (0, 0.24)], m["steel"], hinge, 0.02, 64)
        turned_sleeve.rotation_euler[0] = math.pi / 2
        turned_sleeve.location[1] = y
        box("Arm", (1.15, 0.3, 0.16), m["steel"], (HINGE - 0.55, y, 0.36), door, 0.04)


def _room(m):
    wall = stone("Wall", (0.034, 0.041, 0.038))
    face = turned("Wall face", [(2.8, 0.0), (14, 0.0)], wall)
    face.rotation_euler[0] = math.pi / 2
    box("Floor", (30, 14, 0.2), stone("Floor", (0.03, 0.036, 0.034), 0.22), (0, -6.9, -3.35))
    # Behind the door: a lit corridor of deposit boxes.
    depth = 9.0
    inside = stone("Inside", (0.16, 0.18, 0.175), 0.5)
    box("Inside floor", (6, depth + 0.3, 0.1), stone("Inside floor", (0.05, 0.06, 0.057), 0.12), (0, depth / 2 + 0.85, -2.02))
    box("Inside roof", (6, depth, 0.1), inside, (0, depth / 2 + 1, 2.2))
    box("Inside end", (6, 0.1, 5), m["graphite"], (0, depth + 1, 0))
    strip = glow("Strip", (0.86, 1.0, 0.94), 9)
    for x in (-0.95, 0.95):
        box("Light strip", (0.09, depth - 0.6, 0.03), strip, (x, depth / 2 + 1, 2.13))
    box("End light", (1.5, 0.02, 2.2), glow("End glow", (0.8, 1.0, 0.92), 2.2), (0, depth + 0.92, 0))
    box("End door", (1.36, 0.02, 2.06), m["graphite"], (0, depth + 0.9, 0))
    front = box("Box front", (0.06, 0.62, 0.36), m["plate"], bevel=0.018)
    lock = turned("Box lock", [(0, 0.03), (0.045, 0.03), (0.055, 0.02), (0.055, 0)], m["polished"], steps=24)
    first = True
    for side in (-1, 1):
        for row in range(11):
            for column in range(12):
                at = (side * 2.02, 1.5 + column * 0.68, -1.76 + row * 0.4)
                one, key = (front, lock) if first else (copy_of(front, "Box front"), copy_of(lock, "Box lock"))
                first = False
                one.location = at
                key.location = (at[0] - side * 0.03, at[1] + 0.2, at[2])
                key.rotation_euler = (0, -side * math.pi / 2, 0)
        box("Box carcass", (0.1, depth, 5), m["graphite"], (side * 2.07, depth / 2 + 1, 0))


def lights():
    softbox("Key", (-4.5, -7, 5.5), (0, 0, 0.2), (3.5, 3.5), 620, (0.95, 1.0, 0.98))
    softbox("Rim left", (-6.5, -2.2, 0.5), (0, 0, 0), (0.7, 6), 420, (0.75, 1.0, 0.9))
    softbox("Rim right", (7, -4.5, 1.5), (0.5, 0, 0), (0.8, 6), 260, (1.0, 0.98, 0.94))
    softbox("Top strip", (0, -3.4, 5.4), (0, 0, 0), (7, 0.5), 300)
    softbox("Spill", (0, 1.4, 1.7), (0, -4, -3), (2.4, 0.6), 160, (0.85, 1.0, 0.94))
