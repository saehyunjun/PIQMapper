"""Time click-to-select on one photo and save the cut-out. Usage: try_select.py <photo> <out.png> x,y[,0] ... (x and y are 0 to 1; a third value of 0 leaves that spot out)"""
import sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from PIL import Image, ImageOps
from maker.select import Selector
img = ImageOps.exif_transpose(Image.open(sys.argv[1])).convert("RGB")
pts = [[float(v) for v in a.split(",")] for a in sys.argv[3:]]
points = [[p[0] * img.width, p[1] * img.height] for p in pts]
labels = [int(p[2]) if len(p) > 2 else 1 for p in pts]
s = Selector()
for run in ("first click", "next click"):
    t = time.time()
    mask = s.select("x", sys.argv[1], points, labels)
    print(run, f"{time.time() - t:.2f} s", mask.size, "covers", round(sum(mask.resize((200, 200)).get_flattened_data()) / 255 / 400, 1), "%")
img.putalpha(mask)
img.crop(mask.getbbox()).save(sys.argv[2])
