"""Build a model from a guide: a list of simple parts with sizes in millimetres.

y is up and +z is the side seen in the photo. Parts (all take colour "#rrggbb", rough, metal, and glow from 0 to 1 for thin paper that light shines through):
  lathe  profile [[radius, y], ...] from bottom to top, label {image, from, to} wrapped once round, turn (degrees),
         face [x, y, z] lays it on its back at that place, so its top points at the viewer
         image covers the whole surface instead of a label, petals {count, depth, from} waves the edge above height from
  slab   size [w, h, d], at [x, y, z] (centre), corner (radius of the outline), edge (rounding), image on the front
  tube   path [[x, y, z], ...], radius (one number, or one per point)
  coil   from, to, radius (of the coil), wire (radius of the wire), turns
  cut    a flat piece cut from a sheet: outline [[x, y], ...] with holes [[[x, y], ...]], or image (white is the piece) stretched to
         size [w, h], mirror [x, y] with -1 to flip, within [x0, y0, x1, y1] trims it to a box (measured after at); depth, at [x, y, z] (middle of the picture, or 0, 0 of the outline, half way through)
  photo  file (a GLB the 3D engine made), height, turn (degrees), at (middle of its base), colour (replaces its own): a soft part that no drawing describes
Any part takes place {turn [x, y, z] in degrees, at [x, y, z]}: it is turned about 0, 0, 0, then moved.
"""
import math
from pathlib import Path
import numpy as np
import trimesh
from PIL import Image
from shapely import Polygon, box, unary_union
from shapely.affinity import affine_transform
from trimesh.visual.material import PBRMaterial
from trimesh.visual import TextureVisuals

TAU = 2 * math.pi


def material(part, image=None):
    c = part.get("colour", "#ffffff").lstrip("#")
    if len(c) != 6:
        raise ValueError(f"colour must be #rrggbb, not {part.get('colour')}")
    rgb = [int(c[i:i + 2], 16) for i in (0, 2, 4)]
    if image is None:
        image = Image.new("RGB", (4, 4), tuple(rgb))
    glow = {"emissiveTexture": image, "emissiveFactor": [part["glow"]] * 3} if part.get("glow") else {}
    return PBRMaterial(**glow, baseColorTexture=image, roughnessFactor=part.get("rough", 0.6), metallicFactor=part.get("metal", 0.0))


def grid(rows, uv, mat, closed=True):
    """A surface from rows of points (rows x around x 3). Normals are smooth inside one grid and sharp between grids."""
    rows, uv = np.asarray(rows, float), np.asarray(uv, float)
    n, m = rows.shape[:2]
    i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing="ij")
    a, b, c, d = (i * m + j).ravel(), (i * m + j + 1).ravel(), ((i + 1) * m + j + 1).ravel(), ((i + 1) * m + j).ravel()
    faces = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])
    du, dv = np.gradient(rows, axis=1), np.gradient(rows, axis=0)
    if closed:  # first and last column are the same place
        du[:, 0] = du[:, -1] = rows[:, 1] - rows[:, -2]
    normal = np.cross(du, dv)
    size = np.linalg.norm(normal, axis=2, keepdims=True)
    normal = normal / np.maximum(size, 1e-9)
    points = rows.reshape(-1, 3)
    good = np.linalg.norm(np.cross(points[faces[:, 1]] - points[faces[:, 0]], points[faces[:, 2]] - points[faces[:, 0]]), axis=1) > 1e-9
    return trimesh.Trimesh(points, faces[good], vertex_normals=normal.reshape(-1, 3), process=False,
                           visual=TextureVisuals(uv=uv.reshape(-1, 2), material=mat))


def lathe(part, folder):
    p = np.asarray(part["profile"], float)
    if (p[:, 0] < 0).any():
        raise ValueError("a lathe radius is below zero")
    around = np.linspace(0, TAU, part.get("segments", 128) + 1)
    turn = math.radians(part.get("turn", 0))

    petals = part.get("petals")

    def surface(q, mat, y0=0.0, y1=1.0):
        t = around + turn
        if petals:
            k = np.clip((q[:, 1] - petals["from"]) / (p[:, 1].max() - petals["from"]), 0, 1)[:, None]
            r = q[:, :1] * (1 + petals["depth"] * k * np.cos(petals["count"] * t))
        else:
            r = q[:, :1]
        rows = np.stack([r * np.sin(t), np.repeat(q[:, 1:], len(t), 1), r * np.cos(t)], 2)
        v = np.clip((q[:, 1:] - y0) / (y1 - y0), 0, 1)
        # u is 0.5 at the front, so the middle of the label faces the viewer
        return grid(rows, np.stack([np.tile(around / TAU, (len(q), 1)), np.repeat(v, len(t), 1)], 2), mat)

    label = part.get("label")
    if label:
        turn += math.pi
        y0, y1 = label["from"], label["to"]
        k = next(i for i in range(len(p) - 1) if p[i, 1] <= y0 <= p[i + 1, 1] and p[i + 1, 1] > p[i, 1])
        e = next(i for i in range(k, len(p) - 1) if p[i, 1] <= y1 <= p[i + 1, 1] and p[i + 1, 1] > p[i, 1])
        at = lambda y, i: [np.interp(y, p[i:i + 2, 1], p[i:i + 2, 0]), y]
        low, high = np.array([at(y0, k)]), np.array([at(y1, e)])
        image = Image.open(folder / label["image"]).convert("RGB")
        plain = material(part)
        pieces = [(np.concatenate([p[:k + 1], low]), plain), (np.concatenate([low, p[k + 1:e + 1], high]), None), (np.concatenate([high, p[e + 1:]]), plain)]
        return [surface(q, m or material(part, image), y0, y1) for q, m in pieces if len(q) > 1]
    if part.get("image"):
        turn += math.pi
        return [surface(p, material(part, Image.open(folder / part["image"]).convert("RGB")), p[:, 1].min(), p[:, 1].max())]
    return [surface(p, material(part))]


def outline(w, h, r, steps=10):
    r = min(r, w / 2 - 1e-3, h / 2 - 1e-3)
    pts = []
    for cx, cy, a in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 1), (-w / 2 + r, -h / 2 + r, 2), (w / 2 - r, -h / 2 + r, 3)):
        for t in np.linspace(0, math.pi / 2, steps + 1) + a * math.pi / 2:
            pts.append([cx + r * math.cos(t), cy + r * math.sin(t)])
    return np.array(pts + pts[:1])


def slab(part, folder):
    w, h, d = part["size"]
    at, edge = np.array(part.get("at", [0, 0, 0]), float), min(part.get("edge", 0.5), d / 2 - 1e-3)
    corner = max(part.get("corner", 1), edge + 1e-3)
    q = np.linspace(0, math.pi / 2, 7)
    inset = np.concatenate([edge * (1 - np.sin(q)), edge * (1 - np.cos(q))])
    z = np.concatenate([-d / 2 + edge * (1 - np.cos(q)), d / 2 - edge + edge * np.sin(q)])
    rows = [np.column_stack([outline(w - 2 * i, h - 2 * i, corner - i), np.full(45, zz)]) for i, zz in zip(inset, z)]
    plain = material(part)
    uv = lambda r: np.stack([np.clip(r[..., 0] / w + 0.5, 0, 1), np.clip(r[..., 1] / h + 0.5, 0, 1)], -1)
    rows = np.array(rows)
    front = np.stack([rows[-1], rows[-1] * [0, 0, 1]])
    back = np.stack([rows[0] * [0, 0, 1], rows[0]])
    face = material(part, Image.open(folder / part["image"]).convert("RGB")) if part.get("image") else plain
    out = [grid(rows, uv(rows), plain), grid(front, uv(front), face), grid(back, uv(back), plain)]
    for mesh, n in zip(out[1:], (1, -1)):
        mesh.vertex_normals = np.tile([0, 0, n], (len(mesh.vertices), 1))
    for mesh in out:
        mesh.apply_translation(at)
    return out


def tube(part, folder=None):
    path = np.asarray(part["path"], float)
    radius = np.broadcast_to(np.asarray(part["radius"], float), len(path)).copy()
    tangent = np.gradient(path, axis=0)
    tangent /= np.maximum(np.linalg.norm(tangent, axis=1, keepdims=True), 1e-9)
    side = np.cross(tangent[0], [0, 0, 1] if abs(tangent[0][2]) < 0.9 else [1, 0, 0])
    a = np.linspace(0, TAU, part.get("segments", 20) + 1)
    rows = []
    for p, t, r in zip(path, tangent, radius):
        side = side - t * (side @ t)  # carried along the path, so the tube never twists
        side /= np.linalg.norm(side)
        rows.append(p + r * (np.cos(a)[:, None] * side + np.sin(a)[:, None] * np.cross(t, side)))
    rows = np.array([np.tile(path[0], (len(a), 1)), *rows, np.tile(path[-1], (len(a), 1))])
    mat = material(part)
    uv = np.zeros((*rows.shape[:2], 2)) + 0.5
    out = [grid(rows[1:-1], uv[1:-1], mat)]
    for cap, n in ((rows[:2], -tangent[0]), (rows[-2:], tangent[-1])):
        mesh = grid(cap, uv[:2], mat)
        mesh.vertex_normals = np.tile(n, (len(mesh.vertices), 1))
        out.append(mesh)
    return out


def coil(part, folder=None):
    a, b = np.asarray(part["from"], float), np.asarray(part["to"], float)
    axis = (b - a) / np.linalg.norm(b - a)
    x = np.cross(axis, [0, 0, 1] if abs(axis[2]) < 0.9 else [1, 0, 0])
    x /= np.linalg.norm(x)
    y, turns = np.cross(axis, x), part["turns"]
    t = np.linspace(0, 1, max(8, int(turns * 16)))
    s = t * turns * TAU
    path = a + t[:, None] * (b - a) + part["radius"] * (np.cos(s)[:, None] * x + np.sin(s)[:, None] * y)
    return tube(part | {"path": path, "radius": part["wire"], "segments": part.get("segments", 8)})


def shapes(part, folder):
    """The outline of a cut piece, as polygons with holes."""
    if part.get("outline"):
        return [Polygon(part["outline"], part.get("holes"))]
    mask = Image.open(folder / part["image"]).convert("L")
    mask = np.pad(np.asarray(mask) > 127, 1)
    w, h = part["size"]
    fx, fy = part.get("mirror", [1, 1])
    k = np.array([w / (mask.shape[1] - 2), h / (mask.shape[0] - 2)])
    # each run of white pixels in a row is a strip, and the strips join into the piece
    strips = []
    for y, row in enumerate(mask):
        ends = np.flatnonzero(np.diff(row.astype(np.int8)))
        strips += [box(a, y - 0.01, b, y + 1.01) for a, b in zip(ends[::2], ends[1::2])]
    whole = unary_union(strips).simplify(1.2)
    whole = affine_transform(whole, [k[0] * fx, 0, 0, -k[1] * fy, -w / 2 * fx, h / 2 * fy])
    if part.get("within"):
        (x0, y0, x1, y1), (x, y) = part["within"], part["at"][:2]
        whole = whole.intersection(box(x0 - x, y0 - y, x1 - x, y1 - y))
    return [g for g in getattr(whole, "geoms", [whole]) if g.area > w * h * 1e-4]


def cut(part, folder):
    out = []
    for shape in shapes(part, folder):
        mesh = trimesh.creation.extrude_polygon(shape.buffer(0), part["depth"])
        mesh.fix_normals()
        points, normal = mesh.triangles.reshape(-1, 3), np.repeat(mesh.face_normals, 3, 0)
        points = points + np.array(part.get("at", [0, 0, 0]), float) - [0, 0, part["depth"] / 2]
        out.append(trimesh.Trimesh(points, np.arange(len(points)).reshape(-1, 3), vertex_normals=normal, process=False,
                                   visual=TextureVisuals(uv=np.full((len(points), 2), 0.5), material=material(part))))
    return out


def photo(part, folder):
    scene = trimesh.load(folder / part["file"], force="scene")
    out = [m for m in scene.dump() if isinstance(m, trimesh.Trimesh)]
    turn = trimesh.transformations.rotation_matrix(math.pi + math.radians(part.get("turn", 0)), [0, 1, 0])  # the engine writes the photo's side facing -z
    for mesh in out:
        mesh.apply_transform(turn)
    low, high = np.min([m.bounds[0] for m in out], 0), np.max([m.bounds[1] for m in out], 0)
    k = part["height"] / (high[1] - low[1])
    base = np.array([(low[0] + high[0]) / 2, low[1], (low[2] + high[2]) / 2])
    plain = material(part) if part.get("colour") else None
    for mesh in out:
        if plain:
            mesh.visual.material = plain
        mesh.apply_translation(-base)
        mesh.apply_scale(k)
        mesh.apply_translation(part.get("at", [0, 0, 0]))
    return out


PARTS = {"lathe": lathe, "slab": slab, "tube": tube, "coil": coil, "cut": cut, "photo": photo}


def build(parts, folder, dest):
    """Write the parts as one GLB. Returns the size in millimetres."""
    scene = trimesh.Scene()
    for i, part in enumerate(parts):
        if part.get("shape") not in PARTS:
            raise ValueError(f"part {i + 1} has an unknown shape: {part.get('shape')}")
        for mesh in PARTS[part["shape"]](part, Path(folder)):
            if part.get("face"):
                mesh.apply_transform(trimesh.transformations.rotation_matrix(math.pi / 2, [1, 0, 0]))
                mesh.apply_translation(part["face"])
            if part.get("place"):
                x, y, z = np.radians(part["place"].get("turn", [0, 0, 0]))
                mesh.apply_transform(trimesh.transformations.euler_matrix(x, y, z))
                mesh.apply_translation(part["place"].get("at", [0, 0, 0]))
            scene.add_geometry(mesh)
    size = scene.extents.round(1).tolist()
    # the 3D engine writes the photographed side facing -z, and the viewer turns every model to match
    scene.apply_transform(trimesh.transformations.rotation_matrix(math.pi, [0, 1, 0]))
    dest.write_bytes(scene.export(file_type="glb"))
    return size
