"""The scroll chapter: the open vault swings shut, the bolts go home and the wheel spins.

blender -b -P chapter.py -- <out dir> <wide|tall> <first> <last> <step> <percent>
"""
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import bpy  # noqa: E402
import kit  # noqa: E402
import vault  # noqa: E402

LAST = 144
OPEN = math.radians(112)
SHUT = (12, 78)
THROW = (80, 98)
SPIN = (78, 126)

out, shape, first, last, step, percent = sys.argv[sys.argv.index("--") + 1 :]
scene = kit.reset()
kit.quality(scene, *((1600, 900) if shape == "wide" else (810, 1440)), samples=48)
scene.render.resolution_percentage = int(percent)
parts = vault.build()
vault.lights()


def pose(frame):
    yield parts["hinge"], "rotation_euler", 1, OPEN * (1 - kit.span(frame, *SHUT))
    turn = kit.span(frame, *SPIN)
    yield parts["wheel"], "rotation_euler", 2, -turn * math.radians(270)
    yield parts["dial"], "rotation_euler", 2, kit.span(frame, 104, 142) * math.radians(360)  # once round, so that the bird ends upright
    for i, bolt in enumerate(parts["bolts"]):
        late = (i % vault.BOLTS) * 0.35
        yield bolt, "location", 2, vault.HOME + vault.THROW * kit.span(frame, THROW[0] + late, THROW[1] + late)
        yield vault.lit(parts["bands"][i], kit.span(frame, THROW[1] - 6 + late, THROW[1] + 4 + late))


kit.bake(1, LAST, pose)
far = 1.0 if shape == "wide" else 1.75
cam = kit.camera(40 if shape == "wide" else 38, 5.6)
for frame in range(1, LAST + 1):
    near = kit.span(frame, 1, 96)
    close = kit.span(frame, 88, LAST)
    x = -2.6 + 1.7 * near + 0.75 * close
    y = -(10.8 - 0.6 * near - 0.9 * close) * far
    z = 0.55 + 0.1 * near - 0.45 * close
    kit.shoot(cam, frame, (x, y, z), (0.35 - 0.3 * near, 0, 0.05 - 0.05 * near), (0, -0.4, 0))

scene.frame_start, scene.frame_end, scene.frame_step = int(first), int(last), int(step)
scene.render.image_settings.file_format = "WEBP" if percent == "100" else "PNG"
scene.render.image_settings.quality = 82
scene.render.filepath = str(pathlib.Path(out).resolve() / "####")
bpy.ops.render.render(animation=True)
