"""Runs the image-to-3D engine (engine/build/t2) one object at a time and reports its progress."""
import json, os, queue, re, struct, subprocess, threading, time, traceback
from pathlib import Path
from . import library

ENGINE = Path(__file__).resolve().parent.parent / "engine"
COMMAND = os.environ.get("MO_ENGINE")  # tests point this at a stand-in
STAGES = ["preprocess", "cond", "sparse_structure", "shape_slat", "tex_slat", "decode_shape", "decode_tex"]
WORDS = {"preprocess": "Reading the picture", "cond": "Finding the rough form", "sparse_structure": "Shaping the surface",
         "shape_slat": "Painting the colour and material", "tex_slat": "Building the mesh",
         "decode_shape": "Building the mesh", "decode_tex": "Wrapping the colour around the model"}
TIMEOUT = 1200
MODE = "parity"  # "fast" saves about 10 s an object but lost colour on all three test objects (docs/ROADMAP.md)
WEIGHTS = ["ss_flow_img_dit_1_3B_64_bf16", "slat_flow_img2shape_dit_1_3B_512_bf16", "slat_flow_imgshape2tex_dit_1_3B_512_bf16",
           "shape_dec_next_dc_f16c32_fp16", "tex_dec_next_dc_f16c32_fp16"]


def missing():
    if COMMAND:
        return None
    if not (ENGINE / "build/t2").exists():
        return "The 3D engine is not built yet."
    names = ["dino/model", "ss_dec/ss_dec_conv3d_16l8_fp16"] + ["trellis2/ckpts/" + n for n in WEIGHTS]
    if not all((ENGINE.parent / "models" / f"{n}.safetensors").exists() for n in names):
        return "The 3D model weights are still downloading, so new models cannot be made yet."
    return None


def check_glb(path):
    """Faces and vertices of a GLB, or ValueError if the file is not a complete one."""
    data = path.read_bytes()
    if len(data) < 20 or data[:4] != b"glTF" or struct.unpack_from("<I", data, 8)[0] != len(data):
        raise ValueError("the engine wrote an incomplete model")
    n = struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:20 + n])
    prims = [p for m in doc.get("meshes", []) for p in m["primitives"]]
    faces = sum(doc["accessors"][p["indices"]]["count"] // 3 for p in prims)
    if not faces:
        raise ValueError("the engine made an empty model")
    return {"faces": faces, "vertices": sum(doc["accessors"][p["attributes"]["POSITION"]]["count"] for p in prims),
            "bytes": len(data)}


class Jobs:
    def __init__(self):
        self.queue = queue.Queue()
        self.progress = {}
        for o in library.list_objects():  # a restart picks unfinished objects up again
            if o["status"] in ("waiting", "working"):
                self.add(o["id"])
        threading.Thread(target=self.loop, daemon=True).start()

    def add(self, id):
        library.update(id, status="waiting", error=None)
        self.queue.put(id)

    def loop(self):
        while True:
            id = self.queue.get()
            try:
                self.run(id)
            except KeyError:
                pass  # moved to the trash while waiting
            except Exception as e:
                traceback.print_exc()
                try:
                    library.update(id, status="failed", error=str(e)[:300])
                except KeyError:
                    pass
            finally:
                self.progress.pop(id, None)

    def run(self, id):
        problem = missing()
        if problem:
            raise RuntimeError(problem)
        info = library.update(id, status="working")
        d = library.folder("objects", id)
        version = len(info["versions"]) + 1
        part, dest = d / "part.glb", d / f"model-{version}.glb"
        part.unlink(missing_ok=True)
        command = [COMMAND] if COMMAND else [str(ENGINE / "build/t2"), "--root", str(ENGINE)]
        command += ["--image", str(d / "cutout.png"), "--type", "512", "--mode", MODE, "--lowmem", "--pool-gb", "4",
                    "--faces", "150000", "--texture-size", "2048", "--seed", str(info["seed"]), "--glb", str(part)]
        self.progress[id] = {"step": 0, "of": len(STAGES) + 1, "words": "Starting"}
        start, tail = time.time(), []
        proc = subprocess.Popen(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors="replace")
        timer = threading.Timer(TIMEOUT, proc.kill)
        timer.start()
        try:
            for line in proc.stdout:
                tail = (tail + [line.strip()])[-6:]
                m = re.match(r"\[\w+\] (\w+)", line)
                if m and m[1] in STAGES:
                    self.progress[id] = {"step": STAGES.index(m[1]) + 1, "of": len(STAGES) + 1, "words": WORDS[m[1]]}
            code = proc.wait()
        finally:
            timer.cancel()
            proc.stdout.close()
            proc.stdout.close()
        if code or not part.exists():
            raise RuntimeError(f"The engine stopped (code {code}). " + " ".join(tail)[-200:])
        facts = check_glb(part)
        part.replace(dest)
        library.update(id, status="done", versions=info["versions"] + [
            {"file": dest.name, "seed": info["seed"], "mode": MODE, "seconds": round(time.time() - start, 1), **facts}])
