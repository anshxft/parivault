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
    material, tree, shader = kit._principled(name, Base_Color=(1, 1, 1, 1), Roughness=0.0, IOR=1.5, Transmission_Weight=1.0)
    volume = tree.nodes.new("ShaderNodeVolumeAbsorption")
    volume.inputs["Color"].default_value = (*color, 1)
    volume.inputs["Density"].default_value = density
    tree.links.new(volume.outputs[0], tree.nodes["Material Output"].inputs["Volume"])
    return material


def anodised(name, color):
    """Coloured metal. Paint in one flat blue looked like plastic; metal shows the light and the dark of the room along its length."""
    material, _, _ = kit._principled(name, Base_Color=(*color, 1), Metallic=0.75, Roughness=0.42)
    return material


def room(low, level, above, high):
    """Dark below, light above: glass only shows its edges when the room around it is not the same everywhere."""
    tree = bpy.context.scene.world.node_tree
    where = tree.nodes.new("ShaderNodeTexCoord")
    split = tree.nodes.new("ShaderNodeSeparateXYZ")
    height = tree.nodes.new("ShaderNodeMapRange")
    height.inputs["From Min"].default_value = -1
    ramp = tree.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*low, 1)
    ramp.color_ramp.elements[1].color = (*high, 1)
    ramp.color_ramp.elements.new(0.48).color = (*level, 1)
    ramp.color_ramp.elements.new(0.66).color = (*above, 1)  # just over the horizon: what the upper faces mirror
    for start, end in ((where.outputs["Generated"], split.inputs[0]), (split.outputs[2], height.inputs["Value"]), (height.outputs[0], ramp.inputs[0])):
        tree.links.new(start, end)
    tree.links.new(ramp.outputs[0], tree.nodes["Background"].inputs[0])


def flag(name, at, size):
    """A black card beside the bars, as photographers use for glass. It draws a dark line along the edges and is not in the picture."""
    card = kit.box(name, (size[0], 0.02, size[1]), kit.glow(name, (0, 0.004, 0.02), 1), at=at)
    card.rotation_euler = (-card.location).to_track_quat("Y", "Z").to_euler()
    card.visible_camera = card.visible_shadow = card.visible_diffuse = False


def bar(name, height, glass, blue):
    root = kit.empty(name, at=(0, 0, height))
    block = kit.box("Block", (LONG, DEEP, TALL), glass, parent=root, bevel=0.2)
    block.modifiers["Bevel"].segments = 10
    # A solid heart. It keeps the bar blue from every side, and shows how thick the glass around it is.
    heart = kit.box("Heart", (LONG - 0.62, DEEP - 0.62, TALL - 0.56), blue, parent=root, bevel=0.1)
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
    room((0.01, 0.02, 0.08), (0.16, 0.25, 0.58), (1.5, 1.8, 2.3), (1.25, 1.27, 1.3))
    glass = tinted("Tinted", (0.16, 0.36, 1.0), 0.45)
    blue = anodised("Anodised blue", (0.02, 0.13, 1.0))
    kit.softbox("Key", (-4.5, -5, 6), (0, 0, 0), (3.2, 3.2), 620, (1, 0.98, 0.95))
    kit.softbox("Rim", (5, 2.5, 2.5), (0, 0, 0), (1, 5), 380, (0.75, 0.85, 1.0))
    kit.softbox("Strip", (0, -3.5, 5.5), (0, 0, 0), (7, 0.45), 200)
    kit.softbox("Under", (1, -5, -4), (0, 0, 0), (5, 1), 60, (0.8, 0.88, 1.0))
    kit.softbox("Front", (2.5, -8, 3.6), (0, 0, 0), (5, 1.6), 260, (0.9, 0.95, 1.0))
    flag("Left", (-6, -1.5, 0.3), (1.2, 5))
    flag("Right", (6.5, -3, 0), (1.0, 5))
    group = kit.empty("Pair")
    bars = [bar("Upper", GAP, glass, blue), bar("Lower", -GAP, glass, blue)]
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
