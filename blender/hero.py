"""The object at the top of the home page: two equal glass bars, one above the other. Together they are the logo, an equals sign.

It has no background. publish.sh lays it on the colour of the page, so it floats there without a frame.

blender -b -P hero.py -- <out dir> <first> <last> <step> <percent>
"""
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import bpy  # noqa: E402
import kit  # noqa: E402

LENGTH = 144  # frames in a loop, at 24 a second
SIZE = (1080, 1080)
LONG, DEEP, TALL = 4.2, 1.25, 1.0  # one bar
GAP = 0.86  # from the middle to the axis of each bar


def tinted(name, color, density):
    """Clear glass that gets deeper in colour the more of it the light goes through."""
    material, tree, shader = kit._principled(name, Base_Color=(1, 1, 1, 1), Roughness=0.02, IOR=1.46, Transmission_Weight=1.0)
    volume = tree.nodes.new("ShaderNodeVolumeAbsorption")
    volume.inputs["Color"].default_value = (*color, 1)
    volume.inputs["Density"].default_value = density
    tree.links.new(volume.outputs[0], tree.nodes["Material Output"].inputs["Volume"])
    return material


def bar(m, name, height, glass):
    root = kit.empty(name, at=(0, 0, height))
    block = kit.box("Block", (LONG, DEEP, TALL), glass, parent=root, bevel=0.2)
    block.modifiers["Bevel"].segments = 10
    # A solid heart. It keeps the bar blue from every side, and shows how thick the glass around it is.
    heart = kit.box("Heart", (LONG - 0.62, DEEP - 0.62, TALL - 0.56), m["blue"], parent=root, bevel=0.1)
    heart.modifiers["Bevel"].segments = 6
    return root


def build():
    scene = bpy.context.scene
    scene.render.film_transparent = True
    scene.cycles.film_transparent_glass = True
    scene.cycles.transmission_bounces = 10
    scene.cycles.max_bounces = 12
    scene.view_settings.view_transform = "Standard"  # keeps the blue as strong as the buttons on the page
    scene.view_settings.look = "None"
    scene.view_settings.exposure = -0.35
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.5, 0.6, 0.85, 1)
    m = kit.materials()
    glass = tinted("Tinted", (0.32, 0.52, 1.0), 0.55)
    kit.softbox("Key", (-4.5, -5, 6), (0, 0, 0), (3.2, 3.2), 900, (1, 0.98, 0.95))
    kit.softbox("Rim", (5, 2.5, 2.5), (0, 0, 0), (1, 5), 420, (0.75, 0.85, 1.0))
    kit.softbox("Strip", (0, -3.5, 5.5), (0, 0, 0), (7, 0.45), 260)
    kit.softbox("Under", (1, -5, -4), (0, 0, 0), (5, 1), 120, (0.8, 0.88, 1.0))
    group = kit.empty("Pair")
    bars = [bar(m, "Upper", GAP, glass), bar(m, "Lower", -GAP, glass)]
    for one in bars:
        one.parent = group

    def pose(frame):
        t = 2 * math.pi * (frame - 1) / LENGTH
        yield group, "rotation_euler", 2, math.radians(-24 + 14 * math.sin(t))
        yield group, "rotation_euler", 0, math.radians(3 * math.cos(t))
        for side, one in zip((1, -1), bars):
            yield one, "location", 2, side * GAP + 0.09 * side * math.sin(t + 0.6)
            yield one, "location", 0, side * 0.2 * math.sin(t)

    kit.bake(1, LENGTH + 1, pose)
    cam = kit.camera(70)
    kit.shoot(cam, 1, (0.0, -11.6, 3.5), (0, 0, 0))


if __name__ == "__main__":
    out, first, last, step, percent = sys.argv[sys.argv.index("--") + 1 :]
    scene = kit.reset()
    kit.quality(scene, *SIZE, samples=96)
    scene.render.resolution_percentage = int(percent)
    build()
    scene.frame_start, scene.frame_end, scene.frame_step = int(first), int(last), int(step)
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.filepath = str(pathlib.Path(out).resolve() / "####")
    bpy.ops.render.render(animation=True)
