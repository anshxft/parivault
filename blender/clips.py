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
    kit.softbox("Key", (-4, -4.5, 5.5), (0, 0, 0.4), (2.2, 2.2), 800 * power, (1, 0.97, 0.93))
    kit.softbox("Rim", (4.8, 1.2, 2.6), (0, 0, 0.8), (0.8, 4), 190 * power, (0.7, 0.82, 1.0))
    kit.softbox("Strip", (0, -1.5, 5.5), (0, 0, 0), (6, 0.5), 190 * power)


def ground(color=(0.3, 0.45, 0.88), roughness=0.5):
    """A floor that curves up into the wall behind it, so there is no horizon."""
    bend, reach = 5.0, 5.0
    line = [(-30.0, 0.0), (reach, 0.0)]
    line += [(reach + bend * math.sin(a * math.pi / 32), bend * (1 - math.cos(a * math.pi / 32))) for a in range(1, 17)]
    line.append((reach + bend, 40.0))
    points = [(x, y, z) for y, z in line for x in (-40.0, 40.0)]
    faces = [(i, i + 1, i + 3, i + 2) for i in range(0, len(points) - 2, 2)]
    mesh = bpy.data.meshes.new("Ground")
    mesh.from_pydata(points, [], faces)
    kit._finish("Ground", mesh, kit.enamel("Ground", color, roughness))


def wall(at=0.45):
    """The same sky blue, standing up."""
    kit.box("Wall", (40, 0.2, 40), kit.enamel("Wall", (0.3, 0.45, 0.88), 0.5), (0, at, 0))


def coin_mesh(m, name="Coin"):
    """A plain metal disc with an equals sign let into it. Every one is the same, which is the point."""
    root = kit.turned(name, [(0, 0), (0.93, 0), (0.98, 0.02), (1.0, 0.06), (1.0, 0.14), (0.98, 0.18), (0.93, 0.2), (0.85, 0.2), (0.82, 0.185), (0.8, 0.165), (0, 0.165)], m["turned"], steps=200)
    for y in (-0.17, 0.17):
        kit.box("Bar", (0.74, 0.17, 0.05), m["blue"], (0, y, 0.16), root, 0.02)
    return root


def tree_copy(root, name):
    twin = kit.copy_of(root, name)
    for child in root.children:
        kit.copy_of(child, f"{name} {child.name}", twin)
    return twin


# Clips ---------------------------------------------------------------------


def moving_door(bolt_time):
    """The door on its wall, with each pin and its light following `bolt_time(frame, i)` from 0 to 1."""
    parts = vault.build()
    vault.lights()

    def pose(frame):
        for i, (pin, band) in enumerate(zip(parts["bolts"], parts["bands"])):
            home = bolt_time(frame, i)
            yield pin, "location", 2, vault.HOME + vault.THROW * home
            yield vault.lit(band, home)

    return parts, pose


def dial():
    """The core makes half a turn while the pins go home, and turns back."""
    parts, pins = moving_door(lambda frame, i: there_and_back(frame, 14 + i * 0.4, 28 + i * 0.4, 58 + i * 0.4, 72 + i * 0.4))

    def pose(frame):
        yield from pins(frame)
        turn = there_and_back(frame, 8, 44, 54, 92)
        yield parts["dial"], "rotation_euler", 2, math.pi * turn
        yield parts["wheel"], "rotation_euler", 2, -math.pi / 2 * turn

    kit.bake(1, LENGTH, pose)
    cam = kit.camera(56, 3.2)
    kit.shoot(cam, 1, (-3.2, -5.6, 1.9), (-0.25, 0, 0.05), (-0.1, -0.4, 0.05))


def glass():
    """A frosted case with coins inside: you can tell something is there, not how much."""
    m = kit.materials()
    ground()
    studio(1.1)
    case = kit.turned("Case", vault.rounded([(1.3, 0.2), (1.32, 0.24), (1.32, 2.3), (1.3, 2.34), (1.24, 2.34), (1.24, 0.2)]), kit.frosted("Pane", (0.62, 0.77, 1.0), 0.19), steps=200)
    case.location[2] = 0.02
    kit.turned("Base", vault.rounded([(0, 0), (1.4, 0), (1.46, 0.05), (1.46, 0.2), (1.41, 0.25), (0, 0.25)]), m["navy"], steps=200)
    kit.turned("Base light", vault.rounded([(1.462, 0.11), (1.466, 0.11), (1.466, 0.135), (1.462, 0.135)]), m["light"], steps=200)
    kit.turned("Lid", vault.rounded([(0, 2.34), (1.4, 2.34), (1.44, 2.38), (1.44, 2.5), (1.39, 2.55), (0, 2.55)]), m["aluminium"], steps=200)
    kit.box("Slot", (1.32, 0.2, 0.012), m["anodised"], (0, 0, 2.55), bevel=0.004)
    inner = bpy.data.lights.new("Inner", "AREA")
    inner.size, inner.energy, inner.color = 2.0, 90, (0.6, 0.76, 1.0)
    lamp = bpy.data.objects.new("Inner", inner)
    bpy.context.scene.collection.objects.link(lamp)
    lamp.location = (0, 0, 2.3)
    first = coin_mesh(m)
    dropping = [first, tree_copy(first, "Coin 1"), tree_copy(first, "Coin 2")]
    for coin in dropping:
        coin.scale = (0.6, 0.6, 0.6)
        coin.rotation_euler = (math.pi / 2, 0, 0)

    def pose(frame):
        for i, coin in enumerate(dropping):
            t = ((frame - 1) / LENGTH + i / 3) % 1
            # Hangs above the slot, slips in, and sinks out of sight through the base.
            yield coin, "location", 2, 5.3 - 1.5 * kit.smoother(t / 0.35) - 4.9 * kit.smoother((t - 0.3) / 0.7)
            yield coin, "location", 1, 0.06

    kit.bake(1, LENGTH + 1, pose)
    cam = kit.camera(60, 4)
    kit.shoot(cam, 1, (-3.6, -8.0, 3.6), (0, 0, 1.6), (0, -1.3, 1.3))


def scale():
    """Two sealed columns press against each other through one channel and come to rest level. Nobody opened them."""
    m = kit.materials()
    ground()
    studio()
    kit.turned("Foot", vault.rounded([(0, 0), (1.9, 0), (1.96, 0.05), (1.96, 0.26), (1.9, 0.32), (0, 0.32)]), m["navy"], steps=200).scale[1] = 0.62
    glow = kit.box("Channel", (1.9, 0.05, 0.02), m["light"], (0, -0.72, 0.32), bevel=0.006)
    glow.name = "Channel"
    rods = []
    block = kit.frosted("Column", (0.1, 0.3, 1.0), 0.2)
    for side in (-1, 1):
        x = side * 0.95
        for size, height in ((0.66, 0.32),):
            socket = kit.turned("Socket", [(size, 0), (size, 0.22), (size - 0.03, 0.26), (size - 0.08, 0.26), (size - 0.1, 0.22), (size - 0.1, 0)], m["aluminium"], steps=160)
            socket.location = (x, 0, height)
        column = kit.turned("Column", [(0, -1.2), (0.52, -1.2), (0.52, 1.52), (0.5, 1.55), (0, 1.55)], block, steps=120)
        cap = kit.turned("Cap", [(0, 0.2), (0.5, 0.2), (0.54, 0.17), (0.56, 0.12), (0.56, 0.0), (0, 0.0)], m["turned"], column, steps=160)
        cap.location[2] = 1.55
        for y in (-0.095, 0.095):
            kit.box("Mark", (0.42, 0.1, 0.02), m["blue"], (0, y, 0.2), cap, 0.008)
        rods.append((side, x, column))

    def pose(frame):
        t = (frame - 1) / LENGTH
        # A push at the start of each loop that dies away before it comes round again.
        tilt = 0.9 * math.sin(t * 2 * math.pi * 3) * (math.sin(math.pi * t) ** 0.8) * (1 - t) ** 1.5 * 1.3
        for side, x, column in rods:
            yield column, "location", 0, x
            yield column, "location", 2, 0.85 + side * tilt * 0.62

    kit.bake(1, LENGTH + 1, pose)
    cam = kit.camera(58, 4.5)
    kit.shoot(cam, 1, (-3.0, -8.0, 3.6), (0, 0, 1.3), (0, -0.5, 1.4))


def coins():
    """One coin after another drops on the pile, and they are all the same."""
    m = kit.materials()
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
            coin.location = (x + rng.uniform(-0.03, 0.03), y + rng.uniform(-0.03, 0.03), level * 0.205)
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
    m = kit.materials()
    studio(1.1)
    wall()
    plate = kit.turned("Plate", vault.rounded([(0, 0), (1.72, 0), (1.72, 0.1), (1.68, 0.17), (1.6, 0.2), (0, 0.2)]), m["navy"], steps=200)
    plate.location, plate.rotation_euler = (0, 0.35, 1.2), (math.pi / 2, 0, 0)
    kit.turned("Rim", vault.rounded([(1.72, 0), (1.84, 0), (1.86, 0.02), (1.86, 0.09), (1.82, 0.13), (1.75, 0.13), (1.72, 0.1)]), m["aluminium"], plate, steps=200)
    lips = kit.pill("Lips", 0.27, 1.9, m["polished"], None, (0, 0.13, 0.25))
    lips.scale[1] = 0.55
    kit.box("Light", (0.2, 0.02, 1.44), m["light"], (0, -0.012, 1.2), bevel=0.008)
    kit.box("Mouth", (0.17, 0.02, 1.4), kit.glow("Mouth", (0.0, 0.0, 0.0), 0), (0, -0.022, 1.2))
    first = coin_mesh(m)
    rolling = [first, tree_copy(first, "Coin 1")]
    for coin in rolling:
        coin.scale = (0.62, 0.62, 0.62)
        coin.rotation_mode = "ZYX"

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
    kit.shoot(cam, 1, (-3.7, -5.3, 2.3), (-0.35, -0.35, 1.16), (0, -0.5, 1.2))


def drawers(columns=4, rows=5):
    """A wall of deposit boxes without handles. Every one comes out by the same length."""
    m = kit.materials()
    kit.box("Back", (40, 0.2, 30), m["anodised"], (0, 0.6, 0))
    kit.softbox("Key", (-4, -6, 4.5), (0, 0, 0), (2.4, 2.4), 1000, (1, 0.97, 0.93))
    kit.softbox("Rim", (5, -2.5, 1), (0, 0, 0), (0.6, 6), 190, (0.7, 0.82, 1.0))
    kit.softbox("Top", (-1, -2.6, 5), (0, 0, 0), (6, 0.6), 200)
    front = kit.box("Front", (1.44, 0.14, 0.74), kit.enamel("Front", (0.36, 0.5, 0.88), 0.38), bevel=0.055)
    kit.box("Carcass", (1.3, 1.5, 0.6), m["navy"], (0, 0.8, 0), front, 0.03)
    kit.box("Block", (0.86, 0.8, 0.2), m["blue"], (0, 0.6, 0.34), front, 0.07)
    kit.box("Light", (0.34, 0.012, 0.022), m["light"], (0, -0.068, -0.2), front, 0.005)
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
    """One pin after another slides home and lights up. They are identical, so none says whose it is."""

    def home(frame, i):
        late = ((i - 5) % vault.BOLTS) * 4.5 if 5 <= i <= 13 else 0
        return there_and_back(frame, 4 + late, 14 + late, 66 + late * 0.4, 78 + late * 0.4)

    _, pose = moving_door(home)
    kit.bake(1, LENGTH, pose)
    cam = kit.camera(58, 3.2)
    kit.shoot(cam, 1, (-4.1, -4.3, 2.3), (-1.2, 0, 0.55), (-1.4, -0.3, 0.6))


def clock():
    """The wait before the totals open: sixty lamps that come on one by one, and nobody can hurry them."""
    m = kit.materials()
    wall(0.5)
    kit.softbox("Key", (-3.8, -6, 4.8), (0, 0, 0), (2.2, 2.2), 900, (1, 0.97, 0.93))
    kit.softbox("Rim", (5, -2, 1), (0, 0, 0), (0.6, 5), 190, (0.7, 0.82, 1.0))
    kit.softbox("Top", (0, -2.2, 5), (0, 0, 0), (6, 0.6), 200)
    face = kit.empty("Face", at=(0, 0.4, 0))
    face.rotation_euler[0] = math.pi / 2
    kit.turned("Case", vault.rounded([(0, 0), (2.05, 0), (2.05, 0.3), (2.0, 0.4), (1.88, 0.45), (0, 0.45)]), m["navy"], face, steps=200)
    kit.turned("Rim", vault.rounded([(2.05, 0), (2.18, 0), (2.2, 0.03), (2.2, 0.2), (2.15, 0.25), (2.08, 0.25), (2.05, 0.2)]), m["aluminium"], face, steps=200)
    kit.turned("Hub", [(0, 0.62), (0.88, 0.62), (0.94, 0.6), (0.96, 0.55), (0.96, 0.45)], m["turned"], face, steps=200)
    for y in (-0.17, 0.17):
        kit.box("Mark", (0.72, 0.17, 0.02), m["navy"], (0, y, 0.622), face, 0.008)
    lamps = vault.ring_of(kit.box("Lamp", (0.3, 0.052, 0.05), m["lamp"], parent=face, bevel=0.02), 60, 1.38, 0.46, face)
    hand = kit.empty("Hand", face, (0, 0, 0.52))
    kit.box("Pointer", (0.5, 0.04, 0.03), m["polished"], (1.33, 0, 0), hand, 0.012)

    def pose(frame):
        t = (frame - 1) / LENGTH
        go = min(1.0, t / 0.86)
        yield hand, "rotation_euler", 2, math.pi / 2 - 2 * math.pi * go
        for i, lamp in enumerate(lamps):
            # Lamp 0 lies to the right, so the first after noon is number 15, counting backwards.
            turn = ((15 - i) % 60) / 60
            on = kit.smoother((go - turn) * 40)
            yield vault.lit(lamp, on * (1 - kit.smoother((t - 0.88) / 0.1)))

    kit.bake(1, LENGTH + 1, pose)
    cam = kit.camera(56, 4)
    kit.shoot(cam, 1, (-3.1, -6.9, 2.0), (-0.05, 0, 0.0), (0, -0.2, 0.2))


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
