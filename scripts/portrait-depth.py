"""Regenerate the static WebGL depth field with MapAnything (see README)."""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image
import torch
from mapanything.models import MapAnything
from mapanything.utils.image import load_images


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="facebook/map-anything-apache")
    args = parser.parse_args()
    public = Path(__file__).resolve().parents[1] / "public"
    size = (448, 560)  # 4:5, divisible by the DINOv2 patch size
    portrait = Image.open(public / "hero-portrait-cutout.webp").convert("RGBA").resize(size)
    background = Image.new("RGB", size, (148, 148, 148))
    background.paste(portrait, mask=portrait.getchannel("A"))
    with TemporaryDirectory() as directory:
        path = Path(directory) / "view.png"
        background.save(path)
        views = load_images([str(path)], resize_mode="fixed_size", size=size)
    model = MapAnything.from_pretrained(args.model).eval()
    with torch.inference_mode():
        prediction = model.infer(views, use_amp=False, apply_mask=False, mask_edges=False)[0]
    z = prediction["depth_z"].squeeze().cpu().numpy()
    alpha = np.asarray(portrait.getchannel("A"))
    if z.shape != alpha.shape or not np.isfinite(z).all():
        raise ValueError("Invalid model output")
    near, far = np.percentile(z[alpha > 240], [2, 98])
    if not far > near:
        raise ValueError("Flat depth field")
    # Use relative relief, with zero reserved for empty space. Store one sample
    # per 2x2 patch. The browser obtains the colors from the original WebP.
    relief = np.clip((far - z) / (far - near), 0, 1)
    depth = np.where(alpha > 128, 1 + np.rint(254 * relief), 0).astype("uint8")
    field = depth[1::2, 1::2]
    print(f"{np.count_nonzero(field)} points, depth percentiles {near:.4f}–{far:.4f}")
    (public / "portrait-depth.bin").write_bytes(field.tobytes())


if __name__ == "__main__":
    main()
