"""Scan FC27 screenshots for the exact signature green + neutral greys."""
from PIL import Image
import collections

SHOTS = "/home/z/my-project/upload/"
shots = {
    "official": SHOTS + "Screenshot 2026-11-21 at 13-54-41 EA SPORTS FC\u2122 27 - Official Site - Electronic Arts.png",
    "features": SHOTS + "Screenshot 2026-11-21 at 13-55-08 EA SPORTS FC\u2122 27 Features.png",
    "feedback": SHOTS + "Screenshot 2026-11-21 at 13-57-36 EA SPORTS FC\u2122 27 - FC Feedback - Electronic Arts.png",
}

def top_colors(im, box, filt=None, n=8):
    crop = im.crop(box)
    cnt = collections.Counter(crop.getdata())
    out = []
    for (r, g, b), c in cnt.most_common(4000):
        if filt and not filt(r, g, b):
            continue
        out.append((f"#{r:02X}{g:02X}{b:02X}", c))
        if len(out) >= n:
            break
    return out

is_green = lambda r, g, b: g > 180 and r < 160 and b < 200 and g - b > 40
is_dark = lambda r, g, b: r < 70 and g < 70 and b < 70

for name, path in shots.items():
    im = Image.open(path).convert("RGB")
    w, h = im.size
    print(f"\n=== {name} ({w}x{h}) ===")
    # header region: top 40px — find green button pixels
    print(" header greens :", top_colors(im, (0, 0, w, 40), is_green, 5))
    # whole-page most common greens
    print(" page greens   :", top_colors(im, (0, 0, w, h), is_green, 6))
    # whole-page most common dark neutrals
    print(" page darks    :", top_colors(im, (0, 0, w, h), is_dark, 10))
