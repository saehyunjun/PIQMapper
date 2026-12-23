"""Download the model weights into models/. Runs once. Add --high for the 1024 weights (5.2 GB more)."""
import sys
from pathlib import Path
from huggingface_hub import snapshot_download

ROOT = Path(__file__).resolve().parent.parent / "models"
HIGH = "--high" in sys.argv

ckpts = ["ss_flow_img_dit_1_3B_64_bf16", "slat_flow_img2shape_dit_1_3B_512_bf16",
         "slat_flow_imgshape2tex_dit_1_3B_512_bf16", "shape_dec_next_dc_f16c32_fp16", "tex_dec_next_dc_f16c32_fp16"]
if HIGH:
    ckpts += ["slat_flow_img2shape_dit_1_3B_1024_bf16", "slat_flow_imgshape2tex_dit_1_3B_1024_bf16"]

snapshot_download("microsoft/TRELLIS.2-4B", local_dir=ROOT / "trellis2",
                  allow_patterns=["*.json", "ckpts/*.json"] + [f"ckpts/{c}.*" for c in ckpts])
snapshot_download("microsoft/TRELLIS-image-large", local_dir=ROOT / "trellis1", allow_patterns=["ckpts/ss_dec_conv3d_16l8_fp16.*"])
snapshot_download("timm/vit_large_patch16_dinov3.lvd1689m", local_dir=ROOT / "dino-timm", allow_patterns=["*.json", "model.safetensors", "LICENSE*", "README*"])
snapshot_download("facebook/sam2.1-hiera-base-plus", local_dir=ROOT / "sam2", allow_patterns=["*.json", "model.safetensors"])
link = ROOT / "ss_dec"
if not link.exists():
    link.symlink_to("trellis1/ckpts")
print("models ready")
