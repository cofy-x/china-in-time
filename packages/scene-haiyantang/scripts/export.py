"""Export one collection after reopening the portable .blend. Changes are never saved."""

import json
import sys
from collections import defaultdict
from pathlib import Path

import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from close_stone import COLLECTION
from concealed_faces import trim
from distances import court_casting, mouth_radius, prepare_stone, protect_folds
from drapery import prepare_robe
from transport import radiance


def shade_mouth(mesh, animal, outlet):
    """Keep the dark interior as a separate primitive during travel.

    An unbroken bronze surface can simplify to a triangle across the jet.
    A short boundary at the lip is fixed by gltfpack -slb. Use the existing
    shadow material, so the seam needs no additional draw or shader.
    """
    radius = mouth_radius(animal)
    dark = mesh.materials.find("dark")
    metal = mesh.materials.find("bronzeDark")
    assert dark >= 0 and metal >= 0
    marked = 0
    for face in mesh.polygons:
        if face.material_index == metal and (face.center - outlet).length < radius:
            face.material_index = dark
            marked += 1
    assert marked, f"Missing inner lip selection for {animal}"
    # A border at just the outer edge still lets a large, dark triangle
    # bridge the throat. Put the vertices at the outlet on two incident
    # colours. Both finishes already occur inside the lips. No extra
    # material or draw, and only the moving mesh needs these seams.
    cavity = {
        v
        for f in mesh.polygons
        if f.material_index == dark and (f.center - outlet).length < 0.126
        for v in f.vertices
    }
    neighbours = defaultdict(list)
    tint = {}
    for f in mesh.polygons:
        if f.material_index not in (dark, metal):
            continue
        for v in f.vertices:
            if v in cavity:
                neighbours[v].append(f.index)
                tint[f.index] = f.material_index
    # Keep one face of each shade once assigned. Prefer to separate
    # small groups of vertices using the same patch of the inner wall.
    fixed = set()
    for incident in sorted(neighbours.values(), key=len):
        if len(incident) < 2:
            continue
        colours = {tint[i] for i in incident}
        if len(colours) == 1:
            choices = [i for i in incident if i not in fixed]
            if not choices:
                continue
            face = min(choices, key=lambda i: mesh.polygons[i].area)
            tint[face] = dark if tint[face] == metal else metal
            mesh.polygons[face].material_index = tint[face]
        for tone in (dark, metal):
            if not any(i in fixed and tint[i] == tone for i in incident):
                fixed.add(next(i for i in incident if tint[i] == tone))


def lock_notch(o, marble):
    """Protect the two banks of a spill on the movement mesh.

    Keep just the strip 162 mm across where the lowered end crosses the lip.
    As for the octagonal pipes, -km -slb keeps its two long boundaries.
    """
    mesh = o.data
    slot = len(mesh.materials)
    mesh.materials.append(marble)
    for face in mesh.polygons:
        if len(face.vertices) != 4 or mesh.materials[face.material_index].name != "marble":
            continue
        x, y, z = face.center
        if abs(y) < 0.001 and x * o["towards"] > 0.38 * o["length"] and z > -0.105:
            face.material_index = slot
    assert sum(f.material_index == slot for f in mesh.polygons) == 6


def lock_nozzles(mesh):
    """Keep all three octagonal rings on the 50 small stone outlets.

    Alternate matching materials from cap to cap. With -km and -slb each
    ring stays a primitive border, including the shoulder under the top.
    """
    caps = [
        face
        for face in mesh.polygons
        if len(face.vertices) == 8 and mesh.materials[face.material_index].name == "stone"
    ]
    upper = [face for face in caps if face.normal.z > 0]
    base = {v for face in caps if face.normal.z < 0 for v in face.vertices}
    lower = [
        face
        for face in mesh.polygons
        if len(face.vertices) == 4 and any(v in base for v in face.vertices)
    ]
    assert len(upper) == 50 and len(base) == len(lower) == 8 * len(upper)
    stone = mesh.materials["stone"].copy()
    stone.name = "stoneCup"
    mesh.materials.append(stone)
    slot = len(mesh.materials) - 1
    for face in upper + lower:
        face.material_index = slot


def export(phase, destination, samples, reuse=()):
    scene = bpy.context.scene
    filename = phase
    stone = phase == "carvings"
    if stone:
        phase = "qing"
    for group in scene.collection.children:
        show = group.name == phase or (stone and group.name == COLLECTION)
        group.hide_render = group.hide_viewport = not show
    group = bpy.data.collections[COLLECTION if stone else phase]
    if stone:
        keys = {o["subject"] for o in group.all_objects}
        for obj in list(bpy.data.collections[phase].all_objects):
            if obj.get("subject") in keys:
                obj.hide_render = obj.hide_viewport = True
    bpy.context.view_layer.update()
    if phase == "qing" and not stone:
        points = {
            o["outlet"]: [round(v, 5) for v in o.matrix_world.translation]
            for o in group.all_objects
            if "outlet" in o
        }
        assert len(points) == 12
        # A trough origin records its waterline. Write both the stone
        # outlet and the downhill axis so moving a seat carries its spray.
        cups = {}
        lip = bpy.data.materials["marble"].copy()
        lip.name = "marbleNotch"
        for o in group.all_objects:
            if "channel" not in o:
                continue
            xyz = o.matrix_world.translation
            assert (
                abs(o.scale.x - 1) < 1e-6
                and abs(o.scale.y - 1) < 1e-6
                and abs(o.scale.z - 1) < 1e-6
            )
            assert abs(o.rotation_euler.x) + abs(o.rotation_euler.y) < 1e-6
            heading = o.rotation_euler.z
            fields = [
                *xyz,
                heading,
                o["towards"],
                o["length"],
                o["width"],
                o["depth"],
                o["spill"],
            ]
            cups[o["channel"]] = [round(v, 6) for v in fields]
            if o["spill"]:
                lock_notch(o, lip)
            for key in ["length", "width", "depth", "channel", "towards", "spill"]:
                del o[key]
        assert len(cups) == 50
        lines = [f'  "{key}": {json.dumps(value)}' for key, value in sorted(cups.items())]
        (destination / "channels.json").write_text("{\n" + ",\n".join(lines) + "\n}\n")
        lines = [f'  "{key}": {json.dumps(value)}' for key, value in sorted(points.items())]
        (destination / "outlets.json").write_text("{\n" + ",\n".join(lines) + "\n}\n")
    bpy.ops.object.select_all(action="DESELECT")
    layers = defaultdict(list)
    nodes = list(group.all_objects)
    outlets = {o["outlet"]: o.matrix_world.translation.copy() for o in nodes if "outlet" in o}
    castings = []
    for obj in nodes:
        if obj.type in ("MESH", "CURVE"):
            if (
                obj.name.endswith(".head")
                and phase == "qing"
                and court_casting(obj, outlets[obj["subject"].split(".")[1]])
            ):
                castings.append(obj)
            if obj.name.endswith(".robe") and phase == "qing":
                # Collapse nearly planar runs on the stone bodies before
                # baking. Retain the sharp edges of hands and implements
                # and keep all original vertices in the editable file.
                prepare_robe(obj)
            if phase == "qing" and not stone:
                prepare_stone(obj)
            layers[obj["subject"]].append(obj)
            obj.select_set(True)
    if castings:
        protect_folds(castings)
    bpy.context.view_layer.objects.active = next(iter(layers.values()))[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.select_all(action="DESELECT")
    # Join only within an evidence object. A pick must still resolve to the
    # correct animal, shell, stair, gutter, etc. after glTF compression.
    joined = []
    for subject, objects in layers.items():
        for obj in objects:
            obj.select_set(True)
        obj = objects[0]
        bpy.context.view_layer.objects.active = obj
        if len(objects) > 1:
            bpy.ops.object.join()
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        # The glTF exporter otherwise repairs malformed faces after baking.
        # Reject duplicates and damaged data while the subject is identifiable.
        if obj.data.validate(verbose=True):
            raise ValueError(f"{phase}: {subject} is invalid after conversion")
        obj.name = subject
        obj["subject"] = subject
        obj["phase"] = phase
        joined.append(obj)
        obj.select_set(False)
    scene.render.engine = "CYCLES"
    scene.cycles.samples = max(samples, 1)
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.seed = 1724
    scene.world.light_settings.distance = 1.55
    for obj in joined:
        obj.select_set(True)
        if samples:
            attr = obj.data.color_attributes.new(
                name="Visibility", type="FLOAT_COLOR", domain="CORNER"
            )
            obj.data.color_attributes.active_color = attr
    if samples:
        if phase == "qing":
            windows, bounce = radiance(joined)
        bpy.context.view_layer.objects.active = joined[0]
        bpy.ops.object.bake(type="AO", target="VERTEX_COLORS", use_clear=True)
        for obj in joined:
            attr = obj.data.color_attributes.active_color
            colors = np.empty(len(attr.data) * 4, dtype=np.float32)
            attr.data.foreach_get("color", colors)
            rgba = colors.reshape((-1, 4))
            ao = rgba[:, 0]
            print("Visibility", obj.name, len(ao), round(float(ao.mean()), 3), flush=True)
            # Limit discontinuities across long planar faces. The runtime uses this
            # independent visibility term to attenuate indirect light, never direct light.
            rgba[:, :3] = np.round(np.clip(ao, 0.09, 1) * 63)[:, None] / 63
            if phase == "qing":
                rgba[:, 1] = windows.get(obj.name, 0)
                rgba[:, 2] = bounce[obj.name]
            rgba[:, 3] = 1
            attr.data.foreach_set("color", colors)
    if phase == "qing" and not stone:
        for obj in joined:
            trim(obj)
    print(
        "Export",
        phase,
        sum(len(o.data.loop_triangles) for o in joined),
        "triangles",
        flush=True,
    )
    options = {
        "export_format": "GLB",
        "use_selection": True,
        "export_apply": True,
        "export_texcoords": False,
        "export_normals": True,
        "export_yup": True,
        "export_extras": True,
        "export_animations": False,
        "export_materials": "EXPORT",
        "export_vertex_color": "ACTIVE" if samples else "NONE",
        "export_copyright": "China in Time contributors • MIT",
    }
    # Protect nozzle rings in both delivery meshes. Even a small error
    # tolerance can otherwise turn an octagonal rim into six triangles.
    if phase == "qing" and not stone:
        lock_nozzles(next(o.data for o in joined if o.name == "gutter"))
    if stone:
        # Centre each pair on its own geometry after baking. This reduces
        # the quantization interval across the two sides of the court.
        from mathutils import Matrix, Vector

        for obj in joined:
            centre = sum((Vector(v) for v in obj.bound_box), Vector()) / 8
            obj.data.transform(Matrix.Translation(-centre))
            obj.location = centre
        bpy.context.view_layer.update()
    bpy.ops.export_scene.gltf(filepath=str(destination / (filename + ".glb")), **options)
    # Simplification considers vertex colours. On very thin lips, variation
    # in the bounce pass can take precedence over retaining the water seat.
    # Omit only the secondary transport there in the movement source.
    if phase == "qing" and samples and not stone:
        for obj in joined:
            if obj.name.startswith("zodiac."):
                animal = obj.name.split(".")[1]
                shade_mouth(obj.data, animal, outlets[animal])
            if obj.name not in ("rockery", "gutter", "shell", "shell.screen"):
                continue
            attr = obj.data.color_attributes.active_color
            rgba = np.empty((len(attr.data), 4), dtype=np.float32)
            attr.data.foreach_get("color", rgba.ravel())
            rgba[:, 1:3] = 0
            attr.data.foreach_set("color", rgba.ravel())
    # These subjects are always shared with the full model. Preserve their
    # selection in the source and omit them only from the travel supplement.
    if not stone and (phase == "qing" or reuse):
        for obj in joined:
            obj.select_set(obj.get("subject") not in reuse)
        bpy.ops.export_scene.gltf(filepath=str(destination / (phase + "-travel.glb")), **options)


if __name__ == "__main__":
    phase, path, count, *reuse = sys.argv[sys.argv.index("--") + 1 :]
    export(phase, Path(path), int(count), reuse)
