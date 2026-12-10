"""Simple Blender script to import and properly frame/shade anatomy_web.glb.

Usage:
    blender --python view_in_blender.py
"""
from pathlib import Path
import bpy
from mathutils import Vector

GLB_PATH = Path(__file__).resolve().parent / "anatomy_web.glb"


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_lighting_and_world() -> None:
    world = bpy.data.worlds.new("StudioWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.04, 0.06, 0.1, 1.0)
        bg.inputs[1].default_value = 0.8

    bpy.ops.object.light_add(type="AREA", location=(2.5, -2.5, 3.0))
    key = bpy.context.active_object
    key.data.energy = 250.0
    key.data.size = 2.5

    bpy.ops.object.light_add(type="AREA", location=(-2.5, 2.5, 2.2))
    rim = bpy.context.active_object
    rim.data.energy = 140.0
    rim.data.color = (0.5, 0.85, 1.0)
    rim.data.size = 2.0


def frame_camera(objects) -> None:
    meshes = [o for o in objects if o.type == "MESH"]
    if not meshes:
        return

    coords = [o.matrix_world @ Vector(corner) for o in meshes for corner in o.bound_box]
    min_c = Vector((min(c.x for c in coords), min(c.y for c in coords), min(c.z for c in coords)))
    max_c = Vector((max(c.x for c in coords), max(c.y for c in coords), max(c.z for c in coords)))
    center = (min_c + max_c) * 0.5
    size = max((max_c - min_c).length, 1.0)

    bpy.ops.object.camera_add(location=(center.x + size * 0.7, center.y - size * 1.1, center.z + size * 0.2))
    cam = bpy.context.active_object
    direction = center - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam


def configure_viewport() -> None:
    if not bpy.context.screen:
        return
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            for space in area.spaces:
                if space.type == "VIEW_3D":
                    space.shading.type = "MATERIAL"
                    space.clip_start = 0.01
                    space.clip_end = 100.0
                    if space.region_3d:
                        space.region_3d.view_perspective = "CAMERA"
            break


def main() -> None:
    reset_scene()
    setup_lighting_and_world()
    bpy.ops.import_scene.gltf(filepath=str(GLB_PATH))
    imported = list(bpy.context.selected_objects)
    frame_camera(imported)
    configure_viewport()
    print("Loaded actions:", [a.name for a in bpy.data.actions])


if __name__ == "__main__":
    main()
