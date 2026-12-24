"""Writes the vault door as a small GLB for the live 3D header.

blender -b -P export.py -- <file.glb>

One object per thing that moves: Static, Door (on Hinge), Wheel, Dial, and a single Bolt the page repeats.
"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import bpy  # noqa: E402
import kit  # noqa: E402

kit.DETAIL = 0.6
import vault  # noqa: E402

out = sys.argv[sys.argv.index("--") + 1]
kit.reset()
parts = vault.build(room=False)
first = parts["bolts"][0]
for bolt in parts["bolts"][1:]:
    for thing in [*bolt.children, bolt]:
        bpy.data.objects.remove(thing)
bpy.context.view_layer.update()


for thing in bpy.data.objects:
    thing.name = f"source {thing.name}"  # frees the plain names for the merged parts


def meshes_under(root, stop):
    for child in root.children:
        if child in stop:
            continue
        if child.type == "MESH":
            yield child
        yield from meshes_under(child, stop)


def merge(name, root, stop):
    """Bakes modifiers and joins everything that moves together into one mesh in the root's own space."""
    things = list(meshes_under(root, stop)) + ([root] if root.type == "MESH" else [])
    depsgraph = bpy.context.evaluated_depsgraph_get()
    base = root.matrix_world.inverted()
    copies = []
    for thing in things:
        mesh = bpy.data.meshes.new_from_object(thing.evaluated_get(depsgraph), depsgraph=depsgraph)
        mesh.transform(base @ thing.matrix_world)
        twin = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(twin)
        copies.append(twin)
    bpy.ops.object.select_all(action="DESELECT")
    for twin in copies:
        twin.select_set(True)
    bpy.context.view_layer.objects.active = copies[0]
    bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    joined.name = name
    return joined


moving = [parts["hinge"], parts["door"], parts["wheel"], parts["dial"], first]
keep = [
    merge("Static", parts["frame"], moving),
    merge("Door", parts["door"], moving),
    merge("Post", parts["hinge"], moving),
    merge("Wheel", parts["wheel"], moving),
    merge("Dial", parts["dial"], moving),
    merge("Bolt", first, moving),
]
bpy.ops.object.select_all(action="DESELECT")
for thing in keep:
    thing.parent = None
    thing.matrix_world.identity()
    thing.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(pathlib.Path(out).resolve()), use_selection=True, export_yup=False, export_texcoords=False, export_animations=False, export_materials="EXPORT", export_draco_mesh_compression_enable=False)
print("TRIS", {thing.name: sum(len(p.vertices) - 2 for p in thing.data.polygons) for thing in keep})
