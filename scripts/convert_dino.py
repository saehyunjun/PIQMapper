"""Rename the DINOv3 ViT-L/16 weights from timm's layout to the layout the engine reads, then check them.

The check runs one test picture through timm's own model and through transformers' DINOv3 with the
renamed weights. The outputs must agree, or nothing is written."""
import json
from pathlib import Path
import torch
from safetensors.torch import load_file, save_file

ROOT = Path(__file__).resolve().parent.parent / "models"
CONFIG = dict(model_type="dinov3_vit", hidden_size=1024, intermediate_size=4096, num_attention_heads=16,
              num_hidden_layers=24, patch_size=16, num_register_tokens=4, layer_norm_eps=1e-5, rope_theta=100.0,
              hidden_act="gelu", use_gated_mlp=False, query_bias=True, key_bias=False, value_bias=True)


def convert(src):
    out = {"embeddings.cls_token": src["cls_token"], "embeddings.register_tokens": src["reg_token"],
           "embeddings.patch_embeddings.weight": src["patch_embed.proj.weight"],
           "embeddings.patch_embeddings.bias": src["patch_embed.proj.bias"],
           "embeddings.mask_token": torch.zeros(1, 1, 1024)}
    for name in ("norm.weight", "norm.bias"):
        out[name] = src[name]
    for i in range(CONFIG["num_hidden_layers"]):
        a, b = f"blocks.{i}.", f"layer.{i}."
        q, k, v = src[a + "attn.qkv.weight"].chunk(3)
        out |= {b + "attention.q_proj.weight": q, b + "attention.k_proj.weight": k, b + "attention.v_proj.weight": v}
        if a + "attn.qkv.bias" in src:
            qb, kb, vb = src[a + "attn.qkv.bias"].chunk(3)
            if kb.abs().max() > 0:
                raise SystemExit(f"block {i} has a key bias; the engine expects none")
        elif a + "attn.q_bias" in src:
            qb, vb = src[a + "attn.q_bias"], src[a + "attn.v_bias"]
        else:
            qb = vb = torch.zeros(1024)
        out |= {b + "attention.q_proj.bias": qb, b + "attention.v_proj.bias": vb}
        for new, old in (("attention.o_proj", "attn.proj"), ("norm1", "norm1"), ("norm2", "norm2"),
                         ("mlp.up_proj", "mlp.fc1"), ("mlp.down_proj", "mlp.fc2")):
            for part in ("weight", "bias"):
                out[f"{b}{new}.{part}"] = src[f"{a}{old}.{part}"]
        out[b + "layer_scale1.lambda1"] = src[a + "gamma_1"]
        out[b + "layer_scale2.lambda1"] = src[a + "gamma_2"]
    return {k: v.contiguous().clone() for k, v in out.items()}


def main():
    import timm
    from transformers import DINOv3ViTConfig, DINOv3ViTModel
    src = load_file(ROOT / "dino-timm/model.safetensors")
    new = convert(src)
    ref = timm.create_model("vit_large_patch16_dinov3.lvd1689m", pretrained=False, num_classes=0).eval()
    ref.load_state_dict(src, strict=False)
    model = DINOv3ViTModel(DINOv3ViTConfig(**CONFIG)).eval()
    wants_prefix = any(k.startswith("model.layer.") for k in model.state_dict())
    state = {("model." + k if wants_prefix and k.startswith("layer.") else k): v for k, v in new.items()}
    missing, unexpected = model.load_state_dict(state, strict=False)
    if missing or unexpected:
        raise SystemExit(f"weights do not line up: missing {missing[:4]}, unexpected {unexpected[:4]}")
    x = torch.randn(1, 3, 512, 512, generator=torch.Generator().manual_seed(0))
    with torch.no_grad():
        a, b = ref.forward_features(x), model(x).last_hidden_state
    diff = ((a - b).norm() / a.norm()).item()
    print(f"relative difference between timm and the renamed weights: {diff:.2e}")
    if diff > 1e-3:
        raise SystemExit("the renamed weights give a different result; nothing written")
    dest = ROOT / "dino"
    dest.mkdir(exist_ok=True)
    save_file(new, dest / "model.safetensors")
    (dest / "config.json").write_text(json.dumps(CONFIG, indent=1))
    print("wrote", dest)


if __name__ == "__main__":
    main()
