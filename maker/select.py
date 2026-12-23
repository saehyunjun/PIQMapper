"""Click-to-select with SAM 2.1, on this Mac. Holds the last photo's features so later clicks are quick."""
import threading
from pathlib import Path
import numpy as np
from PIL import Image

MODEL = Path(__file__).resolve().parent.parent / "models/sam2"


def drop_specks(mask, points, labels):
    """Keep the pieces that were clicked, and any other piece at least 2% the size of the largest. Fill pinholes."""
    from scipy import ndimage
    parts, n = ndimage.label(mask)
    if n > 1:
        sizes = np.bincount(parts.ravel())
        sizes[0] = 0
        keep = sizes >= sizes.max() * 0.02
        for (x, y), include in zip(points, labels):
            if include:
                keep[parts[min(int(y), mask.shape[0] - 1), min(int(x), mask.shape[1] - 1)]] = True
        keep[0] = False
        mask = keep[parts]
    holes, n = ndimage.label(~mask)
    if n > 1:
        small = np.bincount(holes.ravel()) < mask.sum() * 0.001
        mask = mask | small[holes]
    return mask


class Selector:
    def __init__(self):
        self.lock = threading.Lock()
        self.model = None
        self.photo = None

    def load(self):
        import torch
        from transformers import Sam2Model, Sam2Processor
        self.torch = torch
        self.device = "mps" if torch.backends.mps.is_available() else "cpu"
        self.processor = Sam2Processor.from_pretrained(MODEL)
        self.model = Sam2Model.from_pretrained(MODEL).to(self.device).eval()

    def select(self, photo_id, path, points, labels):
        """points are [x, y] in photo pixels; labels are 1 to include and 0 to leave out. Returns an L image."""
        with self.lock:
            if self.model is None:
                self.load()
            torch = self.torch
            with torch.inference_mode():
                if self.photo != photo_id:
                    img = Image.open(path).convert("RGB")
                    inputs = self.processor(images=img, return_tensors="pt").to(self.device)
                    self.features = self.model.get_image_embeddings(inputs["pixel_values"])
                    self.sizes = inputs["original_sizes"].cpu()
                    self.photo = photo_id
                prompt = self.processor(input_points=[[points]], input_labels=[[labels]],
                                        original_sizes=self.sizes, return_tensors="pt")
                out = self.model(image_embeddings=self.features, multimask_output=len(points) == 1,
                                 input_points=prompt["input_points"].to(self.device, torch.float32),
                                 input_labels=prompt["input_labels"].to(self.device))
                best = int(out.iou_scores[0, 0].argmax())
                mask = self.processor.post_process_masks(out.pred_masks.cpu(), self.sizes)[0][0, best]
            mask = drop_specks(np.asarray(mask) > 0, points, labels)
            return Image.fromarray(mask.astype("uint8") * 255)
