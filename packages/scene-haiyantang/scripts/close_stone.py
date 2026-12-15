"""Interchangeable carvings for the Qianlong water studies. Never save a swap."""

from contextlib import contextmanager

import bpy

COLLECTION = "Detail • water"


def build():
    import lion_portrait
    import lip
    import lotus_bank
    import urn

    group = bpy.data.collections.new(COLLECTION)
    bpy.context.scene.collection.children.link(group)
    layer = bpy.context.view_layer
    layer.active_layer_collection = layer.layer_collection.children[COLLECTION]
    lion_portrait.build()
    lotus_bank.build(fine=True)
    urn.fountain(fine=True)
    lip.pendant(fine=True)
    group.hide_render = group.hide_viewport = True
    keys = {o["subject"] for o in group.all_objects}
    assert keys and keys <= {o.get("subject") for o in bpy.data.collections["qing"].all_objects}
    print(COLLECTION, len(group.all_objects), "objects", sorted(keys))


@contextmanager
def installed():
    """For audits only, exchange whole objects without touching their data."""
    court = bpy.data.collections["qing"]
    detail = bpy.data.collections[COLLECTION]
    keys = {o["subject"] for o in detail.all_objects}
    coarse = [
        (c, o) for o in court.all_objects if o.get("subject") in keys for c in o.users_collection
    ]
    assert {o["subject"] for _, o in coarse} == keys
    try:
        for collection, obj in coarse:
            collection.objects.unlink(obj)
        for obj in detail.all_objects:
            court.objects.link(obj)
        bpy.context.view_layer.update()
        yield
    finally:
        for obj in detail.all_objects:
            court.objects.unlink(obj)
        for collection, obj in coarse:
            collection.objects.link(obj)
        bpy.context.view_layer.update()
