#!/usr/bin/env python3
"""Build all brand + background assets for the KO logo swap and the
full-page blurred landing backdrop.

Inputs : upload/logo white.png   (black square, white circle, black KO)
         upload/logo black.png   (unused here — white variant carries the site)
         public/turf-night.png   (floodlit pitch photo)

Outputs:
  public/ko-mark.png     transparent circular mark (white disc + black KO)
  src/app/icon.png       256px app icon (square tile crop)
  src/app/favicon.ico    multi-size 16/32/48 favicon
  public/landing-bg.jpg  pre-blurred + darkened full-page backdrop
"""
from PIL import Image, ImageFilter, ImageEnhance, ImageDraw
import os

ROOT = "/home/z/my-project"
logo_path = os.path.join(ROOT, "upload", "logo white.png")
turf_path = os.path.join(ROOT, "public", "turf-night.png")

logo = Image.open(logo_path).convert("RGB")
W, H = logo.size
print(f"logo: {W}x{H}")

# ---- 1. locate the white disc (threshold + row/col occupancy) ----
gray = logo.convert("L")
mask = gray.point(lambda p: 255 if p > 110 else 0)
px = mask.load()
cols = [x for x in range(W) if sum(1 for y in range(0, H, 4) if px[x, y]) > H / 4 * 0.5 * 0.5]
rows = [y for y in range(H) if sum(1 for x in range(0, W, 4) if px[x, y]) > W / 4 * 0.5 * 0.5]
left, right = min(cols), max(cols)
top, bottom = min(rows), max(rows)
cx, cy = (left + right) / 2, (top + bottom) / 2
R = min(right - left, bottom - top) / 2
print(f"disc bbox=({left},{top},{right},{bottom}) c=({cx:.0f},{cy:.0f}) R={R:.0f}")

# ---- 2. transparent circular mark ----
size = 512
mark = logo.crop((int(cx - R), int(cy - R), int(cx + R), int(cy + R))).resize((size, size), Image.LANCZOS).convert("RGBA")
# feathered circular alpha — 1.5px soft edge
alpha = Image.new("L", (size * 2, size * 2), 0)
d = ImageDraw.Draw(alpha)
d.ellipse((6, 6, size * 2 - 6, size * 2 - 6), fill=255)
alpha = alpha.resize((size, size), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.8))
mark.putalpha(alpha)
mark.save(os.path.join(ROOT, "public", "ko-mark.png"), optimize=True)
print("public/ko-mark.png written")

# ---- 3. app icon + favicon (square tile: crop tight around disc) ----
pad = int(R * 0.04)
tile = logo.crop((int(left - pad), int(top - pad), int(right + pad), int(bottom + pad)))
side = max(tile.size)
canvas = Image.new("RGB", (side, side), (0, 0, 0))
canvas.paste(tile, ((side - tile.size[0]) // 2, (side - tile.size[1]) // 2))
icon256 = canvas.resize((256, 256), Image.LANCZOS).convert("RGBA")  # Next.js metadata icons must be RGBA
icon256.save(os.path.join(ROOT, "src", "app", "icon.png"), optimize=True)
icon256.resize((48, 48), Image.LANCZOS).save(
    os.path.join(ROOT, "src", "app", "favicon.ico"),
    sizes=[(16, 16), (32, 32), (48, 48)],
)
print("src/app/icon.png + favicon.ico written")

# ---- 4. full-page blurred backdrop ----
turf = Image.open(turf_path).convert("RGB")
tw, th = turf.size
target_w = 1600
if tw > target_w:
    turf = turf.resize((target_w, int(th * target_w / tw)), Image.LANCZOS)
else:
    turf = turf.resize((target_w, int(th * target_w / tw)), Image.LANCZOS)
turf = turf.filter(ImageFilter.GaussianBlur(18))
turf = ImageEnhance.Brightness(turf).enhance(0.52)
turf = ImageEnhance.Color(turf).enhance(1.12)
turf.save(os.path.join(ROOT, "public", "landing-bg.jpg"), quality=80, optimize=True)
print(f"public/landing-bg.jpg written {turf.size}")
