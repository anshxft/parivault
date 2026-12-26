"""The object at the top of the home page: the logo in glass, a kingfisher with a dark head and a rose breast.

It has no background. publish.sh lays it on the colour of the page, so it floats there without a frame.

blender -b -P hero.py -- <out dir> <first> <last> <step> <percent>
"""
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import bird  # noqa: E402
import bpy  # noqa: E402
import kit  # noqa: E402

LENGTH = 144  # frames in a loop, at 24 a second
SIZE = (1080, 1080)
SCALE = 0.055  # one unit of the logo
DEEP = 1.05


def tinted(name, color, density):
    """Clear glass that gets deeper in colour the more of it the light goes through."""
    material, tree, shader = kit._principled(name, Base_Color=(1, 1, 1, 1), Roughness=0.0, IOR=1.5, Transmission_Weight=1.0)
    volume = tree.nodes.new("ShaderNodeVolumeAbsorption")
    volume.inputs["Color"].default_value = (*color, 1)
    volume.inputs["Density"].default_value = density
    tree.links.new(volume.outputs[0], tree.nodes["Material Output"].inputs["Volume"])
    return material


def fading(name, stops, start, end, metallic, roughness, light=0.0):
    """Colour that changes from one place on the logo to another, as in the flat drawing. `start` and `end` are places on its field."""
    material, tree, shader = kit._principled(name, Metallic=metallic, Roughness=roughness)
    where, ramp = tree.nodes.new("ShaderNodeTexCoord"), tree.nodes.new("ShaderNodeValToRGB")
    along = tree.nodes.new("ShaderNodeVectorMath")
    along.operation = "DOT_PRODUCT"
    (x1, y1), (x2, y2) = (((x - bird.MIDDLE[0]) * SCALE, (bird.MIDDLE[1] - y) * SCALE) for x, y in (start, end))
    size = (x2 - x1) ** 2 + (y2 - y1) ** 2
    along.inputs[1].default_value = ((x2 - x1) / size, (y2 - y1) / size, 0)
    shift = tree.nodes.new("ShaderNodeMath")
    shift.operation = "SUBTRACT"
    shift.inputs[1].default_value = (x1 * (x2 - x1) + y1 * (y2 - y1)) / size
    steps = ramp.color_ramp.elements
    while len(steps) < len(stops):
        steps.new(0.5)
    for step, (at, color) in zip(steps, stops):
        step.position, step.color = at, (*color, 1)
    for one, two in ((where.outputs["Object"], along.inputs[0]), (along.outputs["Value"], shift.inputs[0]), (shift.outputs[0], ramp.inputs[0]), (ramp.outputs[0], shader.inputs["Base Color"]), (ramp.outputs[0], shader.inputs["Emission Color"])):
        tree.links.new(one, two)
    shader.inputs["Emission Strength"].default_value = light  # a little of its own, so that the pink stays pink in a blue room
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


def piece(name, outline, glass, heart):
    root = kit.empty(name)
    bird.plate("Block", bird.rounded(outline, 3.2), DEEP, SCALE, glass, root, 0.11, 8)
    # A solid heart. It keeps the colour from every side, and shows how thick the glass around it is.
    bird.plate("Heart", bird.rounded(bird.shrunk(outline, 3), 2), DEEP - 0.36, SCALE, heart, root, 0.06, 6)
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
    smoke = tinted("Smoke", (0.42, 0.62, 1.0), 0.32)
    rose = tinted("Rose", (1.0, 0.72, 0.84), 0.22)
    ink = fading("Ink", ((0, (0.13, 0.33, 0.8)), (0.28, (0.014, 0.04, 0.11)), (0.62, (0.002, 0.005, 0.012))), (72, 20), (38, 44), 0.6, 0.36, 0.12)
    pink = fading("Pink", ((0, (0.35, 0.58, 1.0)), (0.32, (0.72, 0.42, 0.8)), (0.62, (1.0, 0.42, 0.62)), (1, (0.95, 0.32, 0.53))), (72, 44), (50, 92), 0.15, 0.34, 0.35)
    kit.softbox("Key", (-4.5, -5, 6), (0, 0, 0), (3.2, 3.2), 620, (1, 0.98, 0.95))
    kit.softbox("Rim", (5, 2.5, 2.5), (0, 0, 0), (1, 5), 380, (0.75, 0.85, 1.0))
    kit.softbox("Strip", (0, -3.5, 5.5), (0, 0, 0), (7, 0.45), 200)
    kit.softbox("Under", (1, -5, -4), (0, 0, 0), (5, 1), 60, (0.8, 0.88, 1.0))
    kit.softbox("Front", (2.5, -8, 3.6), (0, 0, 0), (5, 1.6), 260, (0.9, 0.95, 1.0))
    flag("Left", (-6, -1.5, 0.3), (1.2, 5))
    flag("Right", (6.5, -3, 0), (1.0, 5))
    turn = kit.empty("Turn")
    stand = kit.empty("Stand", turn)
    stand.rotation_euler[0] = math.radians(90)  # the plates lie flat, and the logo stands
    head, breast = piece("Head", bird.HEAD, smoke, ink), piece("Breast", bird.BREAST, rose, pink)
    bird.eye(DEEP + 0.03, SCALE, kit.enamel("White", (0.93, 0.93, 0.92), 0.35), head)
    head.parent = breast.parent = stand

    def pose(frame):
        t = 2 * math.pi * (frame - 1) / LENGTH
        yield turn, "rotation_euler", 2, math.radians(-20 + 15 * math.sin(t))
        yield turn, "rotation_euler", 0, math.radians(3 * math.cos(t))
        yield head, "location", 1, 0.05 + 0.05 * math.sin(t + 0.6)
        yield breast, "location", 1, -0.05 - 0.05 * math.sin(t + 0.6)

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
