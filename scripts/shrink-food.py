#!/usr/bin/env python3
"""Shrink the raw 1024px food PNGs into light web JPEGs for POS card backgrounds."""
from PIL import Image
from pathlib import Path

SRC = Path("/tmp/foodgen")
DST = Path("/home/z/my-project/public/food")
DST.mkdir(parents=True, exist_ok=True)

for png in sorted(SRC.glob("*.png")):
    out = DST / (png.stem + ".jpg")
    im = Image.open(png).convert("RGB")
    if im.width != 640:
        im = im.resize((640, 640), Image.LANCZOS)
    im.save(out, "JPEG", quality=80, progressive=True, optimize=True)
    print(f"{out.name}: {im.width}x{im.height} {out.stat().st_size//1024} KB")
print("done:", len(list(DST.glob('*.jpg'))), "files")
