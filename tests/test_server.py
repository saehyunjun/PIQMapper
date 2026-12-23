"""Server checks with a drawn photo, a stand-in engine, and a stand-in selector. No model weights and no family photos."""
import http.client, io, json, os, sys, tempfile, threading, time, unittest
from pathlib import Path
import numpy as np, trimesh
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
TMP = tempfile.TemporaryDirectory()
os.environ["MO_LIBRARY"] = TMP.name
os.environ["MO_ENGINE"] = str(HERE / "fake_engine.py")
os.environ["MO_MUSEUM"] = TMP.name + "/none"
import server
from maker import build, engine, guide, library


class FakeSelector:
    def select(self, id, path, points, labels):
        with Image.open(path) as p:
            img = Image.new("L", p.size)
        x, y = points[0]
        ImageDraw.Draw(img).ellipse((x - 150, y - 150, x + 150, y + 150), fill=255)
        return img


def photo(orientation=None):
    img = Image.new("RGB", (800, 600), "#d8d0c0")
    ImageDraw.Draw(img).ellipse((250, 150, 550, 450), fill="#c03020")
    exif = Image.Exif()
    exif.get_ifd(0x8769)[0x9003] = "2026:10:17 13:35:53"
    exif.get_ifd(0x8825).update({1: "N", 2: (37.0, 48.0, 30.9), 3: "W", 4: (122.0, 24.0, 40.0), 5: b"\0", 6: 4.5})
    if orientation:
        exif[0x0112] = orientation
    out = io.BytesIO()
    img.save(out, "JPEG", exif=exif)
    return out.getvalue()


class ServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        server.selector = FakeSelector()
        cls.http = server.ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        cls.http.daemon_threads = True
        server.jobs = engine.Jobs()
        threading.Thread(target=cls.http.serve_forever, daemon=True).start()
        cls.port = cls.http.server_address[1]

    def ask(self, method, path, body=None, headers=None):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=20)
        c.request(method, path, json.dumps(body) if isinstance(body, dict) else body, headers or {})
        r = c.getresponse()
        data = r.read()
        c.close()
        return r.status, json.loads(data) if r.getheader("Content-Type") == "application/json" else data

    def make(self, name="Red ball"):
        _, p = self.ask("POST", "/api/photo?name=ball.jpg", photo())
        code, mask = self.ask("POST", "/api/select", {"photo": p["id"], "points": [[400, 300]], "labels": [True]})
        self.assertEqual(code, 200)
        code, o = self.ask("POST", f"/api/object?photo={p['id']}&name={name.replace(' ', '%20')}", mask)
        self.assertEqual(code, 200, o)
        return o

    def wait(self, id):
        for _ in range(100):
            o = next(o for o in self.ask("GET", "/api/state")[1]["objects"] if o["id"] == id)
            if o["status"] in ("done", "failed"):
                return o
            time.sleep(0.1)
        self.fail("the object never finished")

    def test_photo_keeps_date_place_and_direction(self):
        _, p = self.ask("POST", "/api/photo?name=a.jpg", photo())
        self.assertEqual(p["takenAt"], "2026-10-17T13:35:53")
        self.assertAlmostEqual(p["geo"]["lat"], 37.808583, 5)
        self.assertAlmostEqual(p["geo"]["lon"], -122.411111, 5)
        self.assertEqual(p["elevation"], 4.5)
        _, turned = self.ask("POST", "/api/photo?name=b.jpg", photo(6))
        self.assertEqual((turned["width"], turned["height"]), (600, 800))

    def test_photo_to_model(self):
        o = self.wait(self.make()["id"])
        self.assertEqual(o["status"], "done", o.get("error"))
        self.assertEqual(o["versions"][0]["faces"], 12)
        self.assertEqual(o["takenAt"], "2026-10-17T13:35:53")
        r, g, b = bytes.fromhex(o["colours"][0]["hex"][1:])
        self.assertTrue(r > 150 and g < 90 and b < 90)
        code, glb = self.ask("GET", f"/objects/{o['id']}/model-1.glb")
        self.assertEqual((code, glb[:4]), (200, b"glTF"))
        cut = Image.open(library.folder("objects", o["id"]) / "cutout.png")
        self.assertEqual(cut.mode, "RGBA")
        self.assertEqual((cut.getpixel((0, 0))[3], cut.getpixel((cut.width // 2, cut.height // 2))[3]), (0, 255))
        self.assertLess(cut.width, 340)

    def test_another_version_keeps_the_first_and_a_failure_keeps_both(self):
        id = self.make()["id"]
        self.wait(id)
        self.ask("POST", f"/api/object/{id}/again", {})
        self.assertEqual([v["seed"] for v in self.wait(id)["versions"]], [42, 43])
        self.ask("POST", f"/api/object/{id}/again", {})
        o = self.wait(id)
        self.assertEqual((o["status"], len(o["versions"])), ("failed", 2))
        self.assertIn("empty sparse structure", o["error"])
        self.assertEqual(self.ask("POST", f"/api/object/{id}/again", {})[1]["seed"], 45)  # the seed that failed is not tried twice
        self.wait(id)

    def test_edit_and_trash(self):
        id = self.make()["id"]
        self.wait(id)
        _, o = self.ask("POST", f"/api/object/{id}/edit", {"note": "It rolled into the bay.", "heightCm": "22.5", "name": " "})
        self.assertEqual((o["note"], o["heightCm"], o["name"]), ("It rolled into the bay.", 22.5, "Red ball"))
        self.assertEqual(self.ask("POST", f"/api/object/{id}/edit", {"heightCm": "-3"})[0], 400)
        self.ask("POST", f"/api/object/{id}/trash", {})
        self.assertNotIn(id, [o["id"] for o in self.ask("GET", "/api/state")[1]["objects"]])
        self.assertEqual(len(list((library.ROOT / "trash").glob(f"{id}-*/model-1.glb"))), 1)

    def test_bad_input_is_refused(self):
        self.assertEqual(self.ask("POST", "/api/photo?name=x", b"not a picture")[0], 400)
        _, p = self.ask("POST", "/api/photo?name=a.jpg", photo())
        empty = io.BytesIO()
        Image.new("L", (800, 600)).save(empty, "PNG")
        self.assertEqual(self.ask("POST", f"/api/object?photo={p['id']}&name=x", empty.getvalue())[0], 400)
        for path in ("/../server.py", "/%2e%2e/server.py", "/objects/../../x", "/photos/zz.jpg"):
            self.assertEqual(self.ask("GET", path)[0], 404, path)

    def test_other_sites_are_refused(self):
        self.assertEqual(self.ask("GET", "/api/state", headers={"Host": "evil.example"})[0], 403)
        self.assertEqual(self.ask("GET", "/api/state", headers={"Origin": "https://evil.example"})[0], 403)
        self.assertEqual(self.ask("POST", "/api/photo", photo(), {"Sec-Fetch-Site": "cross-site"})[0], 403)

    def test_specks_go_and_clicked_pieces_stay(self):
        import numpy as np
        from maker.select import drop_specks
        m = np.zeros((200, 200), bool)
        m[50:150, 50:150] = True
        m[100, 100] = False  # a pinhole inside the object
        m[10:13, 10:13] = m[180:183, 180:183] = True  # two specks, the second one clicked
        out = drop_specks(m, [[60, 60], [181, 181]], [1, 1])
        self.assertEqual((out[100, 100], out[11, 11], out[181, 181], out[60, 60]), (True, False, True, True))

    def test_guide_builds_to_size_and_adds_a_version(self):
        id = self.make()["id"]
        self.wait(id)
        self.assertIsNone(self.ask("GET", f"/api/object/{id}/guide")[1])
        d = library.folder("objects", id) / "guide"
        d.mkdir()
        Image.new("RGB", (64, 32), "#2040c0").save(d / "label.png")
        g = {"what": "Cup", "build": "Drawn.", "sources": [{"key": "a", "title": "A drawing"}], "checklist": [],
             "measures": [{"what": "Height", "value": "100 mm", "basis": "drawing", "source": "a"}],
             "parts": [{"shape": "lathe", "profile": [[0, 0], [30, 0], [30, 100], [28, 100]], "label": {"image": "label.png", "from": 20, "to": 80}},
                       {"shape": "slab", "size": [20, 10, 4], "at": [0, 50, 40], "corner": 2, "image": "label.png"},
                       {"shape": "tube", "path": [[-40, 10, 0], [-40, 90, 0]], "radius": 2},
                       {"shape": "coil", "from": [40, 10, 0], "to": [40, 90, 0], "radius": 3, "wire": 1, "turns": 5}]}
        (d / "guide.json").write_text(json.dumps(g))
        dest, size, _ = guide.make(id)
        self.assertEqual(size[1], 100)
        self.assertAlmostEqual(size[0], 42 + 44, delta=0.3)
        o = self.wait(id)
        self.assertEqual([v["file"] for v in o["versions"]], ["model-1.glb", "model-2.glb"])
        self.assertEqual(o["versions"][1]["mode"], "guide")
        self.assertEqual(self.ask("GET", f"/api/object/{id}/guide")[1]["what"], "Cup")
        # every face points the way its normals do, so nothing shows inside out
        import numpy as np, trimesh
        for m in trimesh.load(dest).geometry.values():
            facing = (m.face_normals * m.vertex_normals[m.faces].mean(1)).sum(1)
            self.assertGreater(facing.min(), 0)
        body = max(trimesh.load(dest).geometry.values(), key=lambda m: m.area)
        self.assertGreater(((body.triangles_center - body.centroid) * body.face_normals)[:, [0, 2]].sum(), 0)
        # a soft part from a photo model, scaled and moved, beside a petal bowl
        import shutil
        shutil.copy(d.parent / "model-1.glb", d / "soft.glb")
        both = {**g, "parts": [{"shape": "photo", "file": "soft.glb", "height": 80, "at": [0, 20, 0], "colour": "#ffffff"},
                               {"shape": "lathe", "profile": [[0, 0], [40, 0], [50, 30]], "petals": {"count": 8, "depth": 0.1, "from": 10}, "place": {"turn": [0, 0, 90], "at": [0, 0, 200]}}]}
        (d / "guide.json").write_text(json.dumps(both))
        size = guide.make(id)[1]
        self.assertAlmostEqual(size[1], 55 + 100, delta=0.5)  # the bowl lies on its side: 55 below, the box reaches 100 above
        self.assertEqual(self.wait(id)["heightCm"], 10.0)  # filled once, then left alone
        g["measures"][0].pop("source")
        (d / "guide.json").write_text(json.dumps(g))
        self.assertEqual(self.ask("GET", f"/api/object/{id}/guide")[0], 400)

    def test_cut_piece_keeps_its_holes_and_size(self):
        d = Path(tempfile.mkdtemp())
        im = Image.new("L", (200, 100), 0)
        ImageDraw.Draw(im).rectangle((0, 0, 199, 99), fill=255)
        ImageDraw.Draw(im).rectangle((20, 20, 79, 79), fill=0)  # a hole on the left, 60 x 60
        im.save(d / "mask.png")
        part = {"shape": "cut", "image": "mask.png", "size": [400, 200], "depth": 10}
        for more, left in (({}, True), ({"mirror": [-1, 1]}, False)):
            mesh = build.cut(part | more, d)[0]
            self.assertEqual(np.round(mesh.extents).tolist(), [400, 200, 10])
            front = mesh.triangles[mesh.triangles[:, :, 2].min(1) > 4.9]
            area = np.linalg.norm(np.cross(front[:, 1] - front[:, 0], front[:, 2] - front[:, 0]), axis=1).sum() / 2
            self.assertAlmostEqual(area / (400 * 200 - 120 * 120), 1, delta=0.02)
            corners = front.reshape(-1, 3)
            inside = corners[(abs(corners[:, 0]) < 190) & (abs(corners[:, 1]) < 90)]
            self.assertEqual(bool(inside[:, 0].mean() < 0), left)
        trimmed = build.cut(part | {"at": [0, 0, 0], "within": [-100, -100, 200, 100]}, d)[0]
        self.assertEqual(round(trimmed.extents[0]), 300)
        ring = build.cut({"outline": [[0, 0], [50, 0], [50, 50], [0, 50]], "holes": [[[10, 10], [40, 10], [40, 40], [10, 40]]], "depth": 5}, d)[0]
        self.assertAlmostEqual(trimesh.Trimesh(ring.vertices, ring.faces).volume, 5 * (2500 - 900), delta=1)

    def test_incomplete_model_is_refused(self):
        path = Path(TMP.name) / "bad.glb"
        path.write_bytes(b"glTF\x02\0\0\0\xff\xff\0\0" + b"\0" * 20)
        with self.assertRaises(ValueError):
            engine.check_glb(path)


if __name__ == "__main__":
    unittest.main()
