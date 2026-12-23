"""Photos and objects on disk, under library/ (git-ignored). One folder and one JSON file per object."""
import colorsys, json, os, re, secrets, shutil, threading, time
from pathlib import Path
from PIL import Image, ImageOps
import pillow_heif

pillow_heif.register_heif_opener()
Image.MAX_IMAGE_PIXELS = 120_000_000
ROOT = Path(os.environ.get("MO_LIBRARY") or Path(__file__).resolve().parent.parent / "library")
MUSEUM = Path(os.environ.get("MO_MUSEUM") or Path.home() / "MemoryMuseum/collection")
ID = re.compile(r"^[0-9a-f]{12}$")
LOCK = threading.RLock()
WORK_SIZE = 2048


def new_id():
    return secrets.token_hex(6)


def folder(kind, id):
    if kind not in ("photos", "objects") or not ID.match(id or ""):
        raise KeyError("no such item")
    return ROOT / kind / id


def write_json(path, data):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=1, ensure_ascii=False))
    tmp.replace(path)


def read(kind, id):
    path = folder(kind, id) / "info.json"
    if not path.exists():
        raise KeyError("no such item")
    return json.loads(path.read_text())


def update(id, **fields):
    with LOCK:
        info = read("objects", id) | fields
        write_json(folder("objects", id) / "info.json", info)
        return info


def exif_facts(img):
    facts = {}
    exif = img.getexif()
    sub = exif.get_ifd(0x8769)
    taken = sub.get(0x9003) or exif.get(0x0132)
    m = re.match(r"(\d{4}):(\d\d):(\d\d) (\d\d:\d\d:\d\d)", str(taken or ""))
    if m:
        facts["takenAt"] = f"{m[1]}-{m[2]}-{m[3]}T{m[4]}" + str(sub.get(0x9011) or "")
    gps = exif.get_ifd(0x8825)
    try:
        def deg(v, ref):
            return round((float(v[0]) + float(v[1]) / 60 + float(v[2]) / 3600) * (-1 if ref in ("S", "W") else 1), 6)
        if 2 in gps and 4 in gps:
            facts["geo"] = {"lat": deg(gps[2], gps.get(1)), "lon": deg(gps[4], gps.get(3))}
        if 6 in gps:
            below = gps.get(5) in (1, b"\x01")
            facts["elevation"] = round(float(gps[6]) * (-1 if below else 1), 1)
    except (TypeError, ValueError, ZeroDivisionError, IndexError):
        pass
    return facts


def add_photo(path, source, extra=None):
    with Image.open(path) as img:
        facts = exif_facts(img) | {k: v for k, v in (extra or {}).items() if v is not None}
        work = ImageOps.exif_transpose(img).convert("RGB")
    work.thumbnail((WORK_SIZE, WORK_SIZE), Image.LANCZOS)
    id = new_id()
    d = folder("photos", id)
    d.mkdir(parents=True)
    work.save(d / "photo.jpg", quality=93)
    info = {"id": id, "source": source, "width": work.width, "height": work.height, **facts}
    write_json(d / "info.json", info)
    return info


def main_colours(rgba, n=5):
    small = rgba.copy()
    small.thumbnail((160, 160))
    pixels = [p[:3] for p in small.get_flattened_data() if p[3] > 200]
    if not pixels:
        return []
    strip = Image.new("RGB", (len(pixels), 1))
    strip.putdata(pixels)
    q = strip.quantize(n, method=Image.Quantize.MEDIANCUT)
    pal = q.getpalette()
    total = len(pixels)
    out = []
    for count, i in sorted(q.getcolors(), reverse=True):
        rgb = pal[i * 3:i * 3 + 3]
        h, s, v = colorsys.rgb_to_hsv(*[c / 255 for c in rgb])
        out.append({"hex": "#%02x%02x%02x" % tuple(rgb), "share": round(count / total, 3), "hue": round(h * 360)})
    return out


def cut_out(photo_id, mask):
    """RGBA picture of the object, cropped to it with a margin. mask is an L image, white where the object is."""
    photo = Image.open(folder("photos", photo_id) / "photo.jpg").convert("RGB")
    mask = mask.convert("L")
    if mask.size != photo.size:
        mask = mask.resize(photo.size, Image.BILINEAR)
    box = mask.point(lambda v: 255 if v > 127 else 0).getbbox()
    if not box or (box[2] - box[0]) < 24 or (box[3] - box[1]) < 24:
        raise ValueError("The selection is empty or too small. Select more of the object.")
    photo.putalpha(mask)
    pad = round(max(box[2] - box[0], box[3] - box[1]) * 0.04)
    return photo.crop((max(0, box[0] - pad), max(0, box[1] - pad), min(photo.width, box[2] + pad), min(photo.height, box[3] + pad)))


def add_object(photo_id, mask, name, seed=42):
    photo = read("photos", photo_id)
    cut = cut_out(photo_id, mask)
    id = new_id()
    d = folder("objects", id)
    d.mkdir(parents=True)
    cut.save(d / "cutout.png")
    info = {"id": id, "photo": photo_id, "name": name.strip()[:80] or "Untitled object", "note": "", "heightCm": None,
            "createdAt": time.strftime("%Y-%m-%dT%H:%M:%S"), "colours": main_colours(cut), "seed": seed,
            "status": "waiting", "versions": []}
    for key in ("takenAt", "geo", "elevation"):
        if key in photo:
            info[key] = photo[key]
    write_json(d / "info.json", info)
    return info


def list_objects():
    base = ROOT / "objects"
    items = [json.loads(p.read_text()) for p in base.glob("*/info.json")] if base.exists() else []
    return sorted(items, key=lambda o: (o.get("takenAt") or "9999", o["createdAt"]))


def trash(id):
    src = folder("objects", id)
    read("objects", id)
    dest = ROOT / "trash" / f"{id}-{int(time.time())}"
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(src, dest)


def museum_items():
    path = MUSEUM / "collection.json"
    if not path.exists():
        return []
    items = json.loads(path.read_text()).get("items", [])
    return [{"id": i["id"], "takenAt": i.get("takenAt"), "caption": (i.get("caption") or "").strip()}
            for i in items if i.get("kind") == "photo" and i.get("media", {}).get("full")]


def museum_file(id, size):
    for i in json.loads((MUSEUM / "collection.json").read_text())["items"]:
        if i["id"] == id:
            path = (MUSEUM / i["media"][size]).resolve()
            if path.is_relative_to(MUSEUM.resolve()):
                return path, i
    raise KeyError("no such photo")
