"""Memory Objects: photo of an object in, 3D model out. Serves this Mac only and sends nothing anywhere."""
import argparse, io, json, mimetypes, os, re, sys, tempfile, traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse
from PIL import Image, UnidentifiedImageError

os.environ.setdefault("HF_HUB_OFFLINE", "1")
from maker import engine, guide, library
from maker.select import Selector

WEB = Path(__file__).resolve().parent / "web"
MAX_BODY = 80 * 1024 * 1024
selector = Selector()
jobs = None


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def reply(self, code, body, kind="application/json", cache="no-store"):
        if not isinstance(body, bytes):
            body = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def file(self, path, cache="no-store"):
        if not path.is_file():
            raise KeyError("not found")
        kind = "model/gltf-binary" if path.suffix == ".glb" else mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        self.reply(200, path.read_bytes(), kind, cache)

    def allowed(self, write):
        """Only pages this server served may talk to it, so another website cannot read or change the library."""
        port = self.server.server_address[1]
        hosts = {f"localhost:{port}", f"127.0.0.1:{port}"}
        origin = self.headers.get("Origin")
        if self.headers.get("Host") not in hosts or (origin and urlparse(origin).netloc not in hosts):
            return False
        return not write or self.headers.get("Sec-Fetch-Site", "same-origin") in ("same-origin", "none")

    def handle_one(self, write, fn):
        try:
            if not self.allowed(write):
                self.close_connection = True
                return self.reply(403, {"error": "Refused: this request came from another site."})
            fn(urlparse(self.path))
        except (BrokenPipeError, ConnectionResetError):
            pass
        except KeyError as e:
            self.reply(404, {"error": str(e).strip("'\"")})
        except UnidentifiedImageError:
            self.reply(400, {"error": "That file is not a picture this tool can read."})
        except ValueError as e:
            self.reply(400, {"error": str(e)})
        except Exception as e:
            traceback.print_exc()
            self.reply(500, {"error": str(e)[:300]})

    def do_GET(self):
        self.handle_one(False, self.get)

    def do_POST(self):
        self.handle_one(True, self.post)

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > MAX_BODY:
            self.close_connection = True
            raise ValueError("That file is larger than 80 MB.")
        return self.rfile.read(n)

    def get(self, url):
        p = unquote(url.path)
        if p == "/api/state":
            return self.reply(200, {"objects": library.list_objects(), "progress": jobs.progress, "missing": engine.missing()})
        if p == "/api/museum":
            return self.reply(200, library.museum_items())
        m = re.fullmatch(r"/museum/([0-9a-f]{12})\.jpg", p)
        if m:
            return self.file(library.museum_file(m[1], "wall")[0])
        m = re.fullmatch(r"/photos/([0-9a-f]{12})\.jpg", p)
        if m:
            return self.file(library.folder("photos", m[1]) / "photo.jpg")
        m = re.fullmatch(r"/objects/([0-9a-f]{12})/(cutout\.png|model-\d+\.glb)", p)
        if m:
            return self.file(library.folder("objects", m[1]) / m[2])
        m = re.fullmatch(r"/api/object/([0-9a-f]{12})/guide", p)
        if m:
            library.read("objects", m[1])
            return self.reply(200, guide.read(m[1]))
        path = (WEB / (p.lstrip("/") or "index.html")).resolve()
        if not path.is_relative_to(WEB):
            raise KeyError("not found")
        self.file(path)

    def post(self, url):
        raw = self.body()
        q = {k: v[0] for k, v in parse_qs(url.query).items()}
        if url.path == "/api/photo":
            with tempfile.NamedTemporaryFile() as f:
                f.write(raw)
                f.flush()
                return self.reply(200, library.add_photo(f.name, q.get("name", "photo")[:200]))
        if url.path == "/api/object":
            photo = q.get("photo", "")
            library.read("photos", photo)
            info = library.add_object(photo, Image.open(io.BytesIO(raw)), q.get("name", ""))
            jobs.add(info["id"])
            return self.reply(200, info)
        data = json.loads(raw or b"{}")
        if url.path == "/api/museum":
            path, item = library.museum_file(data["id"], "full")
            return self.reply(200, library.add_photo(path, f"Memory Museum {data['id']}", {"takenAt": item.get("takenAt"), "geo": item.get("geo")}))
        if url.path == "/api/select":
            info = library.read("photos", data["photo"])
            points = [[float(x), float(y)] for x, y in data["points"]][:64]
            labels = [1 if v else 0 for v in data["labels"]][:64]
            if not points or len(points) != len(labels):
                raise ValueError("Click the object first.")
            mask = selector.select(info["id"], library.folder("photos", info["id"]) / "photo.jpg", points, labels)
            out = io.BytesIO()
            mask.save(out, "PNG")
            return self.reply(200, out.getvalue(), "image/png")
        m = re.fullmatch(r"/api/object/([0-9a-f]{12})/(edit|again|trash)", url.path)
        if m:
            id, act = m[1], m[2]
            info = library.read("objects", id)
            if act == "trash":
                library.trash(id)
                return self.reply(200, {})
            if act == "again":
                if info["status"] in ("waiting", "working"):
                    raise ValueError("This object is already being made.")
                info = library.update(id, seed=info["seed"] + (1 if info["versions"] or info["status"] == "failed" else 0))  # the same seed fails the same way
                jobs.add(id)
                return self.reply(200, info)
            fields = {}
            if "name" in data:
                fields["name"] = str(data["name"]).strip()[:80] or info["name"]
            if "note" in data:
                fields["note"] = str(data["note"])[:4000]
            if "heightCm" in data:
                h = data["heightCm"]
                fields["heightCm"] = None if h in (None, "") else round(float(h), 1)
                if fields["heightCm"] is not None and not 0 < fields["heightCm"] < 100000:
                    raise ValueError("The height must be more than 0 cm.")
            return self.reply(200, library.update(id, **fields))
        raise KeyError("not found")


def main():
    global jobs
    a = argparse.ArgumentParser()
    a.add_argument("--port", type=int, default=5391)
    a.add_argument("--strictPort", action="store_true")
    args = a.parse_args()
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    server.daemon_threads = True
    jobs = engine.Jobs()
    print(f"http://localhost:{args.port}/", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
