"""Single pictures: the coin in the logo, and the wall of boxes behind the footer.

blender -b -P stills.py -- <out dir> <percent>
"""
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import bpy  # noqa: E402
import clips  # noqa: E402
import kit  # noqa: E402

out, percent = sys.argv[sys.argv.index("--") + 1 :]


def save(scene, name, frame=1):
    scene.frame_set(frame)
    scene.render.resolution_percentage = int(percent)
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(pathlib.Path(out).resolve() / f"{name}.png")
    bpy.ops.render.render(write_still=True)


scene = kit.reset()
kit.quality(scene, 900, 900, samples=128)
scene.render.film_transparent = True
scene.render.image_settings.color_mode = "RGBA"
coin = clips.coin_mesh(kit.metals())
coin.rotation_euler[2] = math.radians(0)
kit.softbox("Key", (-3, 3, 5), (0, 0, 0), (3, 3), 330)
kit.softbox("Rim", (4, -2.5, 2.2), (0, 0, 0), (0.8, 5), 170, (0.8, 1, 0.92))
kit.softbox("Low", (-1, -4, 2.4), (0, 0, 0), (5, 0.6), 110)
cam = kit.camera(85)
kit.shoot(cam, 1, (0, -0.001, 5.1), (0, 0, 0.1))
save(scene, "coin")

scene = kit.reset()
kit.quality(scene, 2200, 1238, samples=96)
clips.drawers(columns=8, rows=7)
cam = scene.camera
cam.data.lens = 34
cam.data.dof.use_dof = False
kit.shoot(cam, 1, (-3.4, -8.2, 2.4), (0, 0, 0))
save(scene, "boxes", 46)
