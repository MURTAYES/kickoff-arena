#!/usr/bin/env python3
"""KickOff Arena — brand asset generation.

Inputs  (upload/):  logo white.png / logo black.png (KO KICKOFF disc badges),
                    the 5 street-cage "legend" photos (messi/dinho/maldini/ron/neymar).
Outputs (public/):  logo-badge.png        160px white disc  — dark UI mastheads
                    logo-badge-dark.png   160px black disc  — on the green band
                    legends/*.jpg         900px-wide q80 JPEG story cards
Outputs (src/app/): icon.png 256px + favicon.ico 32px (browser tab mark).
"""
from PIL import Image
import os

UP = "/home/z/my-project/upload"
PUB = "/home/z/my-project/public"
APP = "/home/z/my-project/src/app"

os.makedirs(f"{PUB}/legends", exist_ok=True)

def disc(src, out, size):
    im = Image.open(f"{UP}/{src}").convert("RGBA")
    im = im.resize((size, size), Image.LANCZOS)
    im.save(out, optimize=True)
    print(out, os.path.getsize(out) // 1024, "KB")

disc("logo white.png", f"{PUB}/logo-badge.png", 160)
disc("logo black.png", f"{PUB}/logo-badge-dark.png", 160)

# favicon: white disc stays legible on any tab background
disc("logo white.png", f"{APP}/icon.png", 256)
ico = Image.open(f"{UP}/logo white.png").convert("RGBA").resize((32, 32), Image.LANCZOS)
ico.save(f"{APP}/favicon.ico", sizes=[(16, 16), (32, 32)])
print(f"{APP}/favicon.ico", os.path.getsize(f"{APP}/favicon.ico") // 1024, "KB")

LEGENDS = {
    "messi.jpg":   "legend-n10.jpg",
    "dinho.jpg":   "legend-showman.jpg",
    "maldini.jpg": "legend-captain.jpg",
    "ron.jpg":     "legend-aerialist.jpg",
    "neymar.jpg":  "legend-joker.jpg",
}
for src, out in LEGENDS.items():
    im = Image.open(f"{UP}/{src}").convert("RGB")
    w, h = im.size
    nw = 900
    nh = round(h * nw / w)
    im = im.resize((nw, nh), Image.LANCZOS)
    im.save(f"{PUB}/legends/{out}", quality=80, optimize=True, progressive=True)
    print(f"{PUB}/legends/{out}", os.path.getsize(f'{PUB}/legends/{out}') // 1024, "KB", im.size)
