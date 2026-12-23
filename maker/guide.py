"""An object's guide: what it is, its measurements with their sources, and the parts to build.

Guides live in library/objects/<id>/guide/guide.json with their pictures beside them.
Build a new version of the object from its guide:  .venv/bin/python -m maker.guide <object id>
"""
import json, sys, time
from . import engine, library
from .build import build

BASIS = {"published", "drawing", "photo", "guess"}


def read(id):
    path = library.folder("objects", id) / "guide/guide.json"
    if not path.exists():
        return None
    guide = json.loads(path.read_text())
    keys = {s["key"] for s in guide.get("sources", [])}
    for m in guide.get("measures", []):
        if m["basis"] not in BASIS:
            raise ValueError(f"{m['what']}: basis must be one of {sorted(BASIS)}")
        if m["basis"] in ("published", "drawing") and m.get("source") not in keys:
            raise ValueError(f"{m['what']}: name the source it came from")
    return guide


def make(id):
    guide = read(id)
    if not guide or not guide.get("parts"):
        raise ValueError("this object has no parts to build")
    d = library.folder("objects", id)
    start, part = time.time(), d / "part-guide.glb"
    size = build(guide["parts"], d / "guide", part)
    facts = engine.check_glb(part)
    with library.LOCK:
        info = library.read("objects", id)
        dest = d / f"model-{len(info['versions']) + 1}.glb"
        part.replace(dest)
        library.update(id, status="done", error=None, heightCm=info.get("heightCm") or round(size[1] / 10, 1), versions=info["versions"] + [
            {"file": dest.name, "mode": "guide", "sizeMm": size, "seconds": round(time.time() - start, 1), **facts}])
    return dest, size, facts


if __name__ == "__main__":
    for id in sys.argv[1:]:
        print(*make(id))
