#!/usr/bin/env python3
"""Stand-in for engine/build/t2: prints the same progress lines and writes a small coloured box as a GLB."""
import json, struct, sys, time
a = sys.argv
out, image = a[a.index("--glb") + 1], a[a.index("--image") + 1]
assert open(image, "rb").read(8) == b"\x89PNG\r\n\x1a\n"
for s in ["preprocess", "cond", "sparse_structure", "shape_slat", "tex_slat", "decode_shape", "decode_tex"]:
    print(f"[fast] {s:16s} 0.10s", file=sys.stderr, flush=True)
    time.sleep(0.15)
if a[a.index("--seed") + 1] == "44":
    sys.exit("empty sparse structure")
P = [(x, y, z) for x in (-.5, .5) for y in (-.8, .8) for z in (-.3, .3)]
F = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3]
b = b"".join(struct.pack("<3f", *p) for p in P) + struct.pack("<36H", *F)
doc = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0}],
       "materials": [{"pbrMetallicRoughness": {"baseColorFactor": [.8, .2, .1, 1], "metallicFactor": 0}}],
       "meshes": [{"primitives": [{"attributes": {"POSITION": 0}, "indices": 1, "material": 0}]}],
       "buffers": [{"byteLength": len(b)}],
       "bufferViews": [{"buffer": 0, "byteLength": 96}, {"buffer": 0, "byteOffset": 96, "byteLength": 72}],
       "accessors": [{"bufferView": 0, "componentType": 5126, "count": 8, "type": "VEC3", "min": [-.5, -.8, -.3], "max": [.5, .8, .3]},
                     {"bufferView": 1, "componentType": 5123, "count": 36, "type": "SCALAR"}]}
j = json.dumps(doc).encode(); j += b" " * (-len(j) % 4); b += b"\0" * (-len(b) % 4)
open(out, "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(b)) + struct.pack("<I4s", len(j), b"JSON") + j + struct.pack("<I4s", len(b), b"BIN\0") + b)
