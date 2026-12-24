"""Short seamless loops for the cards.

blender -b -P clips.py -- <name|all> <out dir> <first> <last> <step> <percent>
"""
import math
import pathlib
import random
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import bpy  # noqa: E402
import kit  # noqa: E402
import vault  # noqa: E402

LENGTH = 96  # frames in a loop, at 24 a second
SIZE = (1080, 1080)


def there_and_back(frame, go, stay, back, end):
    """0 to 1 between `go` and `stay`, 1 to 0 between `back` and `end`."""
    return kit.span(frame, go, stay) - kit.span(frame, back, end)


def studio(power=1.0):
    kit.softbox("Key", (-3.5, -4, 5), (0, 0, 0), (3, 3), 420 * power, (0.96, 1, 0.98))
    kit.softbox("Rim", (4.8, 1.2, 2.6), (0, 0, 0.8), (0.7, 4), 130 * power, (0.72, 1.0, 0.88))
    kit.softbox("Strip", (0, -1.5, 5.5), (0, 0, 0), (6, 0.5), 230 * power)


def ground(color=(0.012, 0.034, 0.025), roughness=0.36):
    """A floor that curves up into the wall behind it, so there is no horizon."""
    bend, reach = 5.0, 5.0
    line = [(-30.0, 0.0), (reach, 0.0)]
    line += [(reach + bend * math.sin(a * math.pi / 32), bend * (1 - math.cos(a * math.pi / 32))) for a in range(1, 17)]
    line.append((reach + bend, 40.0))
    points = [(x, y, z) for y, z in line for x in (-40.0, 40.0)]
    faces = [(i, i + 1, i + 3, i + 2) for i in range(0, len(points) - 2, 2)]
    mesh = bpy.data.meshes.new("Ground")
    mesh.from_pydata(points, [], faces)
    kit._finish("Ground", mesh, kit.stone("Ground", color, roughness))


def coin_mesh(m, name="Coin"):
    """A plain steel coin. Every one is the same, which is the point."""
    root = kit.turned(name, [(0, 0), (0.94, 0), (1.0, 0.03), (1.0, 0.17), (0.94, 0.2), (0.86, 0.2), (0.84, 0.17), (0.5, 0.17), (0.48, 0.185), (0, 0.185)], m["turned"], bevel=0.006)
    for y in (-0.13, 0.13):
        kit.box("Bar", (0.5, 0.12, 0.03), m["emerald"], (0, y, 0.19), root, 0.012)
    edge = kit.box("Reed", (0.02, 0.018, 0.13), m["steel"], parent=root)
    vault.ring_of(edge, 90, 1.0, 0.1, root)
    return root


def tree_copy(root, name):
    twin = kit.copy_of(root, name)
    for child in root.children:
        kit.copy_of(child, f"{name} {child.name}", twin)
    return twin


# Clips ---------------------------------------------------------------------


def dial():
    """A combination lock turning one way, then the other."""
    parts = vault.build(room=False)
    vault.lights()

    def pose(frame):
        t = 2 * math.pi * frame / LENGTH
        yield parts["dial"], "rotation_euler", 2, 1.9 * math.sin(t)
        yield parts["wheel"], "rotation_euler", 2, -0.22 * math.sin(t + 0.6)
        for i, bolt in enumerate(parts["bolts"]):
            late = i * 0.4
            yield bolt, "location", 2, 1.12 + vault.THROW * there_and_back(frame, 14 + late, 28 + late, 58 + late, 72 + late)

    kit.bake(1, LENGTH, pose)
    cam = kit.camera(62, 3.2)
    kit.shoot(cam, 1, (-2.7, -5.6, 1.5), (-0.35, 0, 0.12), (-0.1, -0.9, 0.05))


def glass():
    """A frosted case with coins inside: you can tell something is there, not how much."""
    m = kit.metals()
    ground()
    studio(1.1)
    pane = kit.frosted("Pane", roughness=0.17)
    for x, y, size in ((0, -1.3, (2.6, 0.08, 2.1)), (0, 1.3, (2.6, 0.08, 2.1)), (-1.3, 0, (0.08, 2.6, 2.1)), (1.3, 0, (0.08, 2.6, 2.1))):
        kit.box("Glass", size, pane, (x, y, 1.27), bevel=0.012)
    kit.box("Base", (2.96, 2.96, 0.22), m["graphite"], (0, 0, 0.11), bevel=0.03)
    kit.box("Lid", (2.96, 2.96, 0.16), m["plate"], (0, 0, 2.4), bevel=0.03)
    kit.box("Slot", (1.32, 0.24, 0.012), m["graphite"], (0, 0, 2.482))
    for x in (-1.38, 1.38):
        for y in (-1.38, 1.38):
            kit.box("Post", (0.15, 0.15, 2.2), m["polished"], (x, y, 1.27), bevel=0.03)
    knob = kit.turned("Lock", [(0, 0), (0.3, 0), (0.3, 0.06), (0.2, 0.08), (0.2, 0.2), (0, 0.2)], m["turned"], bevel=0.008)
    knob.location, knob.rotation_euler = (0, -1.36, 1.27), (math.pi / 2, 0, 0)
    kit.box("Lock mark", (0.14, 0.02, 0.01), m["emerald"], (0.1, 0, 0.205), knob)
    inner = bpy.data.lights.new("Inner", "AREA")
    inner.size, inner.energy, inner.color = 2.0, 60, (0.7, 1.0, 0.85)
    lamp = bpy.data.objects.new("Inner", inner)
    bpy.context.scene.collection.objects.link(lamp)
    lamp.location = (0, 0, 2.28)
    first = coin_mesh(m)
    dropping = [first, tree_copy(first, "Coin 1"), tree_copy(first, "Coin 2")]
    for coin in dropping:
        coin.scale = (0.6, 0.6, 0.6)
        coin.rotation_euler = (math.pi / 2, 0, 0)

    def pose(frame):
        for i, coin in enumerate(dropping):
            t = ((frame - 1) / LENGTH + i / 3) % 1
            # Hangs above the slot, slips in, and sinks out of sight through the base.
            yield coin, "location", 2, 5.2 - 1.5 * kit.smoother(t / 0.35) - 4.9 * kit.smoother((t - 0.3) / 0.7)
            yield coin, "location", 1, 0.06

    kit.bake(1, LENGTH + 1, pose)
    cam = kit.camera(60, 4)
    kit.shoot(cam, 1, (-3.4, -8.0, 3.5), (0, 0, 1.55), (0, -1.3, 1.3))


def scale():
    """A balance with two sealed weights. It settles level, and nobody opened them."""
    m = kit.metals()
    ground()
    studio()
    kit.turned("Foot", [(0, 0), (1.15, 0), (1.15, 0.1), (1.05, 0.18), (0.4, 0.24), (0.16, 0.34), (0.11, 0.5), (0.1, 2.5), (0, 2.5)], m["turned"], bevel=0.01)
    kit.turned("Foot ring", [(0.8, 0.205), (0.8, 0.222), (0.88, 0.215), (0.88, 0.196)], m["emerald"])
    beam = kit.empty("Beam", at=(0, 0, 2.62))
    kit.box("Bar", (3.7, 0.09, 0.14), m["plate"], (0, 0, 0), beam, 0.03)
    hub = kit.turned("Pivot", [(0, -0.16), (0.2, -0.16), (0.2, 0.16), (0, 0.16)], m["polished"], beam, 0.02)
    hub.rotation_euler[0] = math.pi / 2
    kit.box("Needle", (0.022, 0.03, 0.95), m["emerald"], (0, -0.15, -0.5), beam)
    pans = []
    for side in (-1, 1):
        pan = kit.empty(f"Pan {side}")
        for a in vault.around(3, 0.25):
            wire = kit.rod("Wire", 0.011, 1.42, m["polished"], pan, sides=12)
            reach = (0.62 * math.cos(a), 0.62 * math.sin(a), -1.32)
            wire.rotation_mode = "QUATERNION"
            wire.rotation_quaternion = kit.Vector(reach).to_track_quat("Z", "Y")
        kit.turned("Dish", [(0, -1.4), (0.5, -1.38), (0.7, -1.3), (0.72, -1.3), (0.52, -1.42), (0, -1.45)], m["steel"], pan)
        weight = kit.turned("Weight", [(0, -1.38), (0.38, -1.38), (0.42, -1.34), (0.42, -0.72), (0.38, -0.66), (0.12, -0.64), (0.1, -0.56), (0.17, -0.5), (0.17, -0.42), (0.12, -0.38), (0, -0.38)], m["turned"], pan, 0.012)
        kit.turned("Seal", [(0.424, -1.1), (0.432, -1.1), (0.432, -0.96), (0.424, -0.96)], m["emerald"], weight)
        pans.append((side, pan))

    def pose(frame):
        t = (frame - 1) / LENGTH
        # A push at the start of each loop that dies away before it comes round again.
        tilt = 0.17 * math.sin(t * 2 * math.pi * 3) * (math.sin(math.pi * t) ** 0.8) * (1 - t) ** 1.5 * 2.1
        yield beam, "rotation_euler", 1, tilt
        for side, pan in pans:
            yield pan, "location", 0, side * 1.78 * math.cos(tilt)
            yield pan, "location", 2, 2.62 - side * 1.78 * math.sin(tilt)

    kit.bake(1, LENGTH + 1, pose)
    cam = kit.camera(58, 4.5)
    kit.shoot(cam, 1, (-2.7, -8.1, 2.6), (0, 0, 1.5), (0, -0.3, 1.5))


def coins():
    """One coin after another drops on the pile, and they are all the same."""
    m = kit.metals()
    ground()
    studio()
    first = coin_mesh(m)
    rng = random.Random(9)
    piles = [(-1.15, 0.5, 5), (1.0, 0.75, 7), (0.0, -0.85, 3)]
    falling = []
    number = 0
    for x, y, height in piles:
        for level in range(height + 1):
            coin = first if number == 0 else tree_copy(first, f"Coin {number}")
            number += 1
            coin.location = (x + rng.uniform(-0.035, 0.035), y + rng.uniform(-0.035, 0.035), level * 0.205)
            coin.rotation_euler[2] = rng.uniform(-0.5, 0.2)
            if level == height:
                falling.append((coin, level * 0.205))

    def pose(frame):
        for i, (coin, rest) in enumerate(falling):
            start = 6 + i * 15
            fall = min(1.0, max(0.0, (frame - start) / 13)) ** 2
            bounce = 0.05 * abs(math.sin(math.pi * max(0.0, frame - start - 13) / 5)) * math.exp(-max(0.0, frame - start - 13) / 4)
            leave = max(0.0, (frame - 76 - i * 2) / 14) ** 2
            yield coin, "location", 2, rest + 4.2 * (1 - fall) + (bounce if fall == 1 else 0) + 4.2 * min(1, leave)
            yield coin, "rotation_euler", 0, 0.5 * (1 - fall) + 0.3 * min(1, leave)

    kit.bake(1, LENGTH, pose)
    cam = kit.camera(58, 3.5)
    kit.shoot(cam, 1, (-2.6, -6.4, 4.0), (0, 0, 0.62), (0, -1.4, 0.6))


def slot():
    """Coins roll into the same slot one after another."""
    m = kit.metals()
    studio(1.1)
    plate = kit.box("Plate", (24, 0.3, 24), m["plate"], (0, 0.45, 1.2), bevel=0.02)
    plate.rotation_euler[1] = 0
    escutcheon = kit.turned("Escutcheon", [(0, 0), (1.62, 0), (1.62, 0.1), (1.52, 0.16), (1.4, 0.16), (1.36, 0.1), (0, 0.1)], m["turned"], bevel=0.012)
    escutcheon.location, escutcheon.rotation_euler = (0, 0.3, 1.2), (math.pi / 2, 0, 0)
    kit.turned("Escutcheon ring", [(1.22, 0.1), (1.22, 0.112), (1.28, 0.112), (1.28, 0.1)], m["emerald"], escutcheon)
    vault.ring_of(vault._screw(m, "Screw", 0.06, escutcheon), 8, 1.46, 0.16, escutcheon, 0.5)
    kit.box("Lips", (0.42, 0.34, 1.62), m["polished"], (0, 0.08, 1.2), bevel=0.06)
    kit.box("Mouth", (0.17, 0.02, 1.36), kit.glow("Mouth", (0.0, 0.0, 0.0), 0), (0, -0.095, 1.2))
    first = coin_mesh(m)
    rolling = [first, tree_copy(first, "Coin 1")]
    for coin in rolling:
        coin.scale = (0.62, 0.62, 0.62)
        coin.rotation_mode = "ZYX"
    hole = kit.box("Hider", (0.18, 3, 1.4), m["graphite"], (0, 1.6, 1.2))
    hole.hide_render = True

    def pose(frame):
        for i, coin in enumerate(rolling):
            t = ((frame - 1 + i * LENGTH / 2) % LENGTH) / LENGTH
            slide = kit.smoother(min(1, t / 0.62))
            yield coin, "location", 0, 0.062
            yield coin, "location", 1, -4.6 + 5.6 * slide
            yield coin, "location", 2, 1.2
            yield coin, "rotation_euler", 1, -math.pi / 2
            yield coin, "rotation_euler", 0, 0.0
            yield coin, "rotation_euler", 2, 0.0

    kit.bake(1, LENGTH, pose)
    cam = kit.camera(52, 4)
    kit.shoot(cam, 1, (-3.7, -5.3, 2.3), (0, -0.35, 1.12), (0, -0.5, 1.2))


def drawers(columns=3, rows=4):
    """A wall of deposit boxes. Every drawer comes out by the same length."""
    m = kit.metals()
    kit.box("Back", (40, 0.2, 30), m["graphite"], (0, 0.6, 0))
    kit.softbox("Key", (-4, -6, 4.5), (0, 0, 0), (3, 3), 620, (0.96, 1, 0.98))
    kit.softbox("Rim", (5, -2.5, 1), (0, 0, 0), (0.6, 6), 150, (0.72, 1.0, 0.88))
    kit.softbox("Top", (-1, -2.6, 5), (0, 0, 0), (6, 0.6), 170)
    front = kit.box("Front", (1.42, 0.1, 0.72), m["plate"], bevel=0.03)
    carcass = kit.box("Carcass", (1.3, 1.5, 0.6), m["graphite"], (0, 0.8, 0), front, 0.02)
    bar = kit.box("Ingot", (0.86, 0.8, 0.2), m["polished"], (0, 0.6, 0.3), front, 0.05)
    kit.box("Ingot band", (0.875, 0.12, 0.205), m["emerald"], (0, 0.6, 0.3), front, 0.05)
    handle = kit.box("Handle", (0.52, 0.05, 0.05), m["polished"], (0, -0.15, -0.14), front, 0.02)
    for x in (-0.22, 0.22):
        kit.box("Leg", (0.05, 0.12, 0.05), m["polished"], (x, -0.09, -0.14), front, 0.012)
    lock = kit.turned("Lock", [(0, 0), (0.09, 0), (0.09, 0.03), (0.07, 0.045), (0, 0.045)], m["turned"], front, 0.004, 40)
    lock.location, lock.rotation_euler = (0, -0.05, 0.13), (math.pi / 2, 0, 0)
    kit.box("Key", (0.012, 0.012, 0.05), m["graphite"], (0, -0.097, 0.13), front)
    boxes = []
    number = 0
    for column in range(-columns, columns + 1):
        for row in range(-rows, rows + 1):
            one = front if number == 0 else tree_copy(front, f"Front {number}")
            number += 1
            one.location = (column * 1.5, 0, row * 0.8)
            boxes.append((one, column, row))
    picked = [(-1, 1), (0, 0), (1, 1), (0, 2), (-1, -1), (1, -1), (0, -2)]

    def pose(frame):
        for one, column, row in boxes:
            if (column, row) in picked:
                late = picked.index((column, row)) * 3.2
                yield one, "location", 1, -0.95 * there_and_back(frame, 5 + late, 25 + late, 58 + late * 0.6, 78 + late * 0.6)

    kit.bake(1, LENGTH, pose)
    cam = kit.camera(50, 4.5)
    kit.shoot(cam, 1, (-3.7, -6.5, 3.3), (0, -0.2, 0.1), (0, -0.7, 0.2))


def bolts():
    """One bolt after another slides home. They are identical, so none says whose it is."""
    parts = vault.build(room=False)
    vault.lights()

    def pose(frame):
        for i, bolt in enumerate(parts["bolts"]):
            late = ((i - 5) % vault.BOLTS) * 4.5 if 5 <= i <= 13 else 0
            yield bolt, "location", 2, 1.12 + vault.THROW * there_and_back(frame, 4 + late, 14 + late, 66 + late * 0.4, 78 + late * 0.4)

    kit.bake(1, LENGTH, pose)
    cam = kit.camera(58, 3.2)
    kit.shoot(cam, 1, (-4.3, -4.6, 2.5), (-1.55, 0, 0.75), (-1.75, -0.45, 0.8))


def clock():
    """The time lock on the back of a vault door: three movements, and nobody can hurry them."""
    m = kit.metals()
    kit.box("Wall", (24, 0.3, 24), m["graphite"], (0, 0.75, 0))
    kit.softbox("Key", (-3.5, -6, 4.5), (0, 0, 0), (3, 3), 520, (0.96, 1, 0.98))
    kit.softbox("Rim", (5, -2, 1), (0, 0, 0), (0.6, 5), 150, (0.72, 1.0, 0.88))
    kit.softbox("Top", (0, -2.2, 5), (0, 0, 0), (6, 0.6), 200)
    kit.softbox("Low", (-2.5, -5, -2.2), (0, 0, -0.7), (4, 0.8), 130)
    kit.box("Case", (5.0, 0.7, 2.9), m["plate"], (0, 0.25, 0), bevel=0.07)
    kit.box("Tray", (4.6, 0.1, 2.5), m["graphite"], (0, -0.12, 0), bevel=0.03)
    dial_white = kit.enamel("Dial", (0.7, 0.75, 0.72), 0.35)
    ink = kit.enamel("Ink", (0.01, 0.014, 0.012), 0.4)
    hands, gears = [], []
    for i, x in enumerate((-1.45, 0, 1.45)):
        face = kit.empty(f"Face {i}", at=(x, -0.17, 0.32))
        face.rotation_euler[0] = math.pi / 2
        kit.turned("Bezel", [(0.6, 0), (0.6, 0.16), (0.64, 0.2), (0.7, 0.18), (0.72, 0.1), (0.72, 0)], m["polished"], face, 0.008)
        kit.turned("Plate", [(0, 0), (0, 0.06), (0.61, 0.06), (0.61, 0)][::-1], dial_white, face)
        vault.ring_of(kit.box("Minute", (0.05, 0.009, 0.006), ink, parent=face), 60, 0.54, 0.062, face)
        vault.ring_of(kit.box("Hour", (0.11, 0.026, 0.008), ink, parent=face), 12, 0.51, 0.063, face)
        hand = kit.empty(f"Hand {i}", face, (0, 0, 0.085))
        kit.box("Pointer", (0.56, 0.03, 0.012), m["emerald"], (0.17, 0, 0), hand, 0.004)
        kit.turned("Cap", [(0, 0.05), (0.05, 0.05), (0.07, 0.03), (0.07, -0.02)], m["polished"], hand, steps=40)
        hands.append(hand)
        axle = kit.empty(f"Axle {i}", at=(x, -0.18, -0.74))
        axle.rotation_euler[0] = math.pi / 2
        gear = kit.empty(f"Gear {i}", axle)  # turns inside the axle, so it stays flat
        kit.turned("Rim", [(0.24, 0), (0.24, 0.06), (0.33, 0.06), (0.33, 0)], m["steel"], gear, 0.006)
        kit.turned("Hub", [(0.0, 0.1), (0.07, 0.1), (0.07, 0)], m["polished"], gear, steps=40)
        vault.ring_of(kit.box("Tooth", (0.07, 0.045, 0.06), m["steel"], parent=gear), 25, 0.35, 0.03, gear)
        for one in vault.ring_of(kit.box("Spoke", (0.2, 0.045, 0.04), m["steel"], parent=gear), 5, 0.15, 0.03, gear):
            one.name = "Spoke"
        gears.append(gear)
    for x in (-2.3, 2.3):
        for z in (-1.25, 1.25):
            screw = vault._screw(m, "Case screw", 0.07, None)
            screw.location, screw.rotation_euler = (x, -0.1, z), (math.pi / 2, 0, 0)

    def pose(frame):
        t = (frame - 1) / LENGTH
        for i, (hand, gear) in enumerate(zip(hands, gears)):
            yield hand, "rotation_euler", 2, math.pi / 2 - 2 * math.pi * t - i * 0.7
            yield gear, "rotation_euler", 2, 2 * math.pi / 5 * t * (1 if i % 2 else -1)

    kit.bake(1, LENGTH + 1, pose)
    cam = kit.camera(56, 4)
    kit.shoot(cam, 1, (-2.6, -6.4, 1.7), (-0.15, 0, -0.03), (0, -0.3, 0.2))


CLIPS = {"dial": dial, "glass": glass, "scale": scale, "coins": coins, "slot": slot, "drawers": drawers, "bolts": bolts, "clock": clock}

if __name__ == "__main__":
    name, out, first, last, step, percent = sys.argv[sys.argv.index("--") + 1 :]
    for clip in CLIPS if name == "all" else [name]:
        scene = kit.reset()
        kit.quality(scene, *SIZE, samples=64)
        scene.render.resolution_percentage = int(percent)
        CLIPS[clip]()
        scene.frame_start, scene.frame_end, scene.frame_step = int(first), int(last), int(step)
        scene.render.image_settings.file_format = "PNG"
        scene.render.filepath = str(pathlib.Path(out).resolve() / clip / "####")
        bpy.ops.render.render(animation=True)
