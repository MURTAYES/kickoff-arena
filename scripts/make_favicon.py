#!/usr/bin/env python3
"""Build the KickOff Arena favicon set from the black logo (user instruction:
"for favicon use logo black only").

Inputs : upload/logo black.png  (1263x1264 RGBA, transparent background)
Outputs: src/app/icon.png      (512x512 PNG, Next.js App Router icon)
         src/app/favicon.ico   (16/32/48 multi-size ICO)
"""
from PIL import Image

SRC = "/home/z/my-project/upload/logo black.png"
ICON_PNG = "/home/z/my-project/src/app/icon.png"
FAVICON = "/home/z/my-project/src/app/favicon.ico"

img = Image.open(SRC).convert("RGBA")

# trim transparent margin, then pad to a square with a small even margin
bbox = img.getbbox()
img = img.crop(bbox)
side = max(img.size)
pad = round(side * 0.06)
square = Image.new("RGBA", (side + pad * 2, side + pad * 2), (0, 0, 0, 0))
square.paste(img, (pad, pad), img)

# 512 PNG for src/app/icon.png (Next.js serves it at /icon.png for modern tabs)
square.resize((512, 512), Image.LANCZOS).save(ICON_PNG, "PNG")

# multi-size ICO (classic .ico still requested first by some browsers)
square.resize((48, 48), Image.LANCZOS).save(
    FAVICON, format="ICO", sizes=[(16, 16), (32, 32), (48, 48)]
)
print("icon.png 512px + favicon.ico 16/32/48 written from black logo")
