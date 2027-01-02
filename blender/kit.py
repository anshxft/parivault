"""Shared pieces for every Parivault render: metals, turned parts, lights and render settings."""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

SMOOTH = math.radians(32)
DETAIL = 1.0  # lowered for the model the browser draws


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    world = bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.34, 0.37, 0.43, 1)
    return scene


def quality(scene, width, height, samples=96, fps=24):
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            for device in prefs.devices:
                device.use = device.type == kind
            if any(device.use for device in prefs.devices):
                scene.cycles.device = "GPU"
                break
        except TypeError:
            continue
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.03
    scene.cycles.use_denoising = True
    if scene.cycles.device == "GPU":  # on the CPU this one step takes five times longer than the render
        scene.cycles.denoising_use_gpu = True
    scene.cycles.max_bounces = 6
    scene.cycles.glossy_bounces = 5
    scene.cycles.sample_clamp_indirect = 6
    scene.render.use_persistent_data = True
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.fps = fps
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0.15


# Materials -----------------------------------------------------------------


def _principled(name, **values):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    shader = material.node_tree.nodes["Principled BSDF"]
    for key, value in values.items():
        shader.inputs[key.replace("_", " ")].default_value = value
    return material, material.node_tree, shader


def metal(name, color, roughness, brushed=None, grain=0.05):
    """`brushed` is 'radial' for turned faces, 'linear' for rolled plate, or None for cast metal."""
    material, tree, shader = _principled(name, Base_Color=(*color, 1), Metallic=1.0, Roughness=roughness)
    nodes, links = tree.nodes, tree.links
    coords = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Detail"].default_value = 6
    mapping = nodes.new("ShaderNodeMapping")
    if brushed == "radial":
        # Rings: noise that only depends on the distance from the axis, plus a little drift.
        split = nodes.new("ShaderNodeSeparateXYZ")
        length = nodes.new("ShaderNodeVectorMath")
        length.operation = "LENGTH"
        flat = nodes.new("ShaderNodeVectorMath")
        flat.operation = "MULTIPLY"
        flat.inputs[1].default_value = (1, 1, 0)
        links.new(coords.outputs["Object"], flat.inputs[0])
        links.new(flat.outputs[0], length.inputs[0])
        links.new(coords.outputs["Object"], split.inputs[0])
        join = nodes.new("ShaderNodeCombineXYZ")
        links.new(length.outputs["Value"], join.inputs[0])
        links.new(join.outputs[0], noise.inputs["Vector"])
        noise.inputs["Scale"].default_value = 160
        tangent = nodes.new("ShaderNodeTangent")
        tangent.direction_type = "RADIAL"
        tangent.axis = "Z"
        links.new(tangent.outputs[0], shader.inputs["Tangent"])
        shader.inputs["Anisotropic"].default_value = 0.75
    else:
        mapping.inputs["Scale"].default_value = (2, 2, 150) if brushed == "linear" else (9, 9, 9)
        links.new(coords.outputs["Object"], mapping.inputs[0])
        links.new(mapping.outputs[0], noise.inputs["Vector"])
        noise.inputs["Scale"].default_value = 3 if brushed == "linear" else 1.6
    ramp = nodes.new("ShaderNodeMapRange")
    ramp.inputs["To Min"].default_value = max(0.04, roughness - grain * 1.6)
    ramp.inputs["To Max"].default_value = roughness + grain * 1.6
    links.new(noise.outputs[0], ramp.inputs["Value"])
    links.new(ramp.outputs[0], shader.inputs["Roughness"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.05 if brushed else 0.03
    bump.inputs["Distance"].default_value = 0.01
    links.new(noise.outputs[0], bump.inputs["Height"])
    links.new(bump.outputs[0], shader.inputs["Normal"])
    return material


def enamel(name, color, roughness=0.3):
    material, _, _ = _principled(name, Base_Color=(*color, 1), Roughness=roughness, Coat_Weight=0.6, Coat_Roughness=0.08)
    return material


def stone(name, color, roughness=0.75):
    material, tree, shader = _principled(name, Base_Color=(*color, 1), Roughness=roughness)
    nodes, links = tree.nodes, tree.links
    coords = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1.4
    noise.inputs["Detail"].default_value = 12
    noise.inputs["Roughness"].default_value = 0.62
    links.new(coords.outputs["Object"], noise.inputs["Vector"])
    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.inputs[6].default_value = (*[c * 0.7 for c in color], 1)
    mix.inputs[7].default_value = (*[min(1, c * 1.35) for c in color], 1)
    links.new(noise.outputs[0], mix.inputs[0])
    links.new(mix.outputs[2], shader.inputs["Base Color"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.18
    bump.inputs["Distance"].default_value = 0.02
    links.new(noise.outputs[0], bump.inputs["Height"])
    links.new(bump.outputs[0], shader.inputs["Normal"])
    return material


def frosted(name, color=(0.72, 0.83, 1.0), roughness=0.3):
    material, _, _ = _principled(name, Base_Color=(*color, 1), Roughness=roughness, IOR=1.3, Transmission_Weight=1.0)
    return material


def glow(name, color, strength):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    light = tree.nodes.new("ShaderNodeEmission")
    light.inputs[0].default_value = (*color, 1)
    light.inputs[1].default_value = strength
    out = tree.nodes.new("ShaderNodeOutputMaterial")
    tree.links.new(light.outputs[0], out.inputs[0])
    return material


def lamp(name, off, on, strength):
    """Dull until the object's own colour is turned up: `thing.color[0]` runs from 0 (off) to 1 (lit)."""
    material, tree, shader = _principled(name, Base_Color=(*off, 1), Roughness=0.35)
    info = tree.nodes.new("ShaderNodeObjectInfo")
    split = tree.nodes.new("ShaderNodeSeparateColor")
    gain = tree.nodes.new("ShaderNodeMath")
    gain.operation = "MULTIPLY"
    gain.inputs[1].default_value = strength
    tree.links.new(info.outputs["Color"], split.inputs[0])
    tree.links.new(split.outputs[0], gain.inputs[0])
    tree.links.new(gain.outputs[0], shader.inputs["Emission Strength"])
    shader.inputs["Emission Color"].default_value = (*on, 1)
    return material


AMBER = (1.0, 0.52, 0.16)  # the light of everything that is lit


def materials():
    return {
        "ceramic": enamel("Ceramic", (0.8, 0.81, 0.83), 0.34),
        "aluminium": metal("Aluminium", (0.78, 0.81, 0.86), 0.27, grain=0.03),
        "turned": metal("Turned", (0.74, 0.78, 0.84), 0.24, "radial", 0.05),
        "polished": metal("Polished", (0.88, 0.9, 0.94), 0.07, grain=0.015),
        "graphite": metal("Navy", (0.034, 0.036, 0.042), 0.31, grain=0.03),
        "anodised": metal("Anodised", (0.013, 0.014, 0.017), 0.4, grain=0.04),
        "glass": enamel("Glass", (0.01, 0.011, 0.014), 0.05),
        "bronze": enamel("Blue", (0.42, 0.25, 0.085), 0.22),
        "lamp": lamp("Lamp", (0.34, 0.33, 0.31), AMBER, 2.6),
        "light": glow("Light", (1.0, 0.56, 0.2), 3),
    }


# Shapes --------------------------------------------------------------------


def _finish(name, mesh, material, parent=None, bevel=0.0):
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.set_sharp_from_angle(angle=SMOOTH)
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    mesh.materials.append(material)
    if parent:
        thing.parent = parent
    if bevel:
        edge = thing.modifiers.new("Bevel", "BEVEL")
        edge.width = bevel
        edge.segments = 3 if DETAIL == 1 else 1
        edge.limit_method = "ANGLE"
        edge.angle_limit = SMOOTH
        edge.harden_normals = True
    return thing


def soft(angle, power):
    """How far a rounded square reaches at this angle, next to a circle: power 2 is the circle, 4 a soft square."""
    return (abs(math.cos(angle)) ** power + abs(math.sin(angle)) ** power) ** (-1 / power)


def turned(name, profile, material, parent=None, bevel=0.0, steps=160):
    """A part cut on a lathe: `profile` is a list of (radius, height) around Z. A third number makes that ring a soft square."""
    steps = max(12, round(steps * DETAIL))
    shape = bmesh.new()
    rings = []
    for radius, height, *square in profile:
        if radius < 1e-6:
            rings.append([shape.verts.new((0, 0, height))])
        else:
            power = square[0] if square else 2
            turns = [2 * math.pi * i / steps for i in range(steps)]
            rings.append([shape.verts.new((radius * soft(a, power) * math.cos(a), radius * soft(a, power) * math.sin(a), height)) for a in turns])
    for low, high in zip(rings, rings[1:]):
        for i in range(steps):
            j = (i + 1) % steps
            corners = [low[i % len(low)], low[j % len(low)], high[j % len(high)], high[i % len(high)]]
            unique = list(dict.fromkeys(corners))
            if len(unique) > 2:
                shape.faces.new(unique)
    bmesh.ops.recalc_face_normals(shape, faces=shape.faces)
    mesh = bpy.data.meshes.new(name)
    shape.to_mesh(mesh)
    shape.free()
    return _finish(name, mesh, material, parent, bevel)


def pill(name, radius, length, material, parent=None, at=(0, 0, 0), steps=48):
    """A rod along Z with round ends, starting at the origin."""
    ends = 10 if DETAIL == 1 else 5
    line = [(radius * math.sin(i * math.pi / 2 / ends), radius * (1 - math.cos(i * math.pi / 2 / ends))) for i in range(ends + 1)]
    line += [(r, length - z) for r, z in reversed(line)]
    thing = turned(name, line, material, parent, steps=steps)
    thing.location = at
    return thing


def box(name, size, material, at=(0, 0, 0), parent=None, bevel=0.0):
    shape = bmesh.new()
    bmesh.ops.create_cube(shape, size=1, matrix=Matrix.Diagonal((*size, 1)))
    mesh = bpy.data.meshes.new(name)
    shape.to_mesh(mesh)
    shape.free()
    thing = _finish(name, mesh, material, parent, bevel)
    thing.location = at
    return thing


def rod(name, radius, length, material, parent=None, bevel=0.0, sides=48):
    """A cylinder along Z that starts at the origin."""
    return turned(name, [(0, 0), (radius, 0), (radius, length), (0, length)], material, parent, bevel, sides)


def torus(name, major, minor, material, parent=None):
    turns = 28 if DETAIL == 1 else 14
    profile = [(major + minor * math.cos(2 * math.pi * i / turns), minor * math.sin(2 * math.pi * i / turns)) for i in range(turns + 1)]
    return turned(name, profile, material, parent)


def empty(name, parent=None, at=(0, 0, 0)):
    thing = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(thing)
    thing.parent = parent
    thing.location = at
    return thing


def copy_of(thing, name, parent=None):
    """Another object that shares the same mesh, so hundreds of screws cost almost nothing."""
    twin = thing.copy()
    twin.name = name
    bpy.context.scene.collection.objects.link(twin)
    if parent:
        twin.parent = parent
    return twin


# Light, camera, time -------------------------------------------------------


def aim(thing, target):
    thing.rotation_euler = (Vector(target) - thing.location).to_track_quat("-Z", "Y").to_euler()


def softbox(name, at, target, size, power, color=(1, 1, 1)):
    light = bpy.data.lights.new(name, "AREA")
    light.shape = "RECTANGLE"
    light.size, light.size_y = size
    light.energy = power
    light.color = color
    thing = bpy.data.objects.new(name, light)
    bpy.context.scene.collection.objects.link(thing)
    thing.location = at
    aim(thing, target)
    return thing


def camera(lens=50, aperture=None):
    data = bpy.data.cameras.new("Camera")
    data.lens = lens
    thing = bpy.data.objects.new("Camera", data)
    bpy.context.scene.collection.objects.link(thing)
    bpy.context.scene.camera = thing
    if aperture:
        data.dof.use_dof = True
        data.dof.aperture_fstop = aperture
    return thing


def shoot(cam, frame, at, target, focus=None):
    cam.location = at
    aim(cam, target)
    cam.keyframe_insert("location", frame=frame)
    cam.keyframe_insert("rotation_euler", frame=frame)
    if cam.data.dof.use_dof:
        cam.data.dof.focus_distance = (Vector(focus or target) - Vector(at)).length
        cam.data.dof.keyframe_insert("focus_distance", frame=frame)


def smoother(t):
    t = min(1.0, max(0.0, t))
    return t * t * t * (t * (6 * t - 15) + 10)


def span(frame, start, end):
    return smoother((frame - start) / (end - start))


def bake(first, last, pose):
    """Calls `pose(frame)` for each frame; it returns [(object, channel, index, value)]."""
    for frame in range(first, last + 1):
        for thing, channel, index, value in pose(frame):
            getattr(thing, channel)[index] = value
            thing.keyframe_insert(channel, index=index, frame=frame)
