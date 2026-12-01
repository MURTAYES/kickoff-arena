"""Sample exact pixel colors from the FC27 reference screenshots."""
from PIL import Image

SHOTS = "/home/z/my-project/upload/"

shots = {
    "official": SHOTS + "Screenshot 2026-11-21 at 13-54-41 EA SPORTS FC\u2122 27 - Official Site - Electronic Arts.png",
    "features": SHOTS + "Screenshot 2026-11-21 at 13-55-08 EA SPORTS FC\u2122 27 Features.png",
    "feedback": SHOTS + "Screenshot 2026-11-21 at 13-57-36 EA SPORTS FC\u2122 27 - FC Feedback - Electronic Arts.png",
}

for name, path in shots.items():
    im = Image.open(path).convert("RGB")
    w, h = im.size
    print(f"\n=== {name} ({w}x{h}) ===")
    # sample a grid of interesting points; print as hex
    points = []
    if name == "official":
        points = [
            ("header bar bg", (w // 2, 8)),
            ("signin button", (int(w * 0.965), 17)),
            ("page bg (features band)", (w // 2, int(h * 0.195))),
            ("dark card bg", (int(w * 0.5), int(h * 0.335))),
            ("news band bg", (w // 2, int(h * 0.448))),
            ("news card bg", (int(w * 0.5), int(h * 0.51))),
            ("footer bg", (w // 2, int(h * 0.965))),
            ("green text CYA", (int(w * 0.622), int(h * 0.468))),
        ]
    elif name == "features":
        points = [
            ("hero green bg 1", (int(w * 0.18), int(h * 0.10))),
            ("hero green bg 2", (int(w * 0.35), int(h * 0.19))),
            ("hero dark shape", (int(w * 0.10), int(h * 0.235))),
            ("section dark bg", (w // 2, int(h * 0.29))),
            ("card image border area", (int(w * 0.2), int(h * 0.33))),
            ("body text grey", (int(w * 0.15), int(h * 0.405))),
            ("signin green", (int(w * 0.963), 20)),
        ]
    else:
        points = [
            ("hero green solid", (int(w * 0.3), int(h * 0.07))),
            ("hero green light patch", (int(w * 0.42), int(h * 0.055))),
            ("black band", (w // 2, int(h * 0.15))),
            ("card dark", (int(w * 0.28), int(h * 0.23))),
            ("green cta", (int(w * 0.135), int(h * 0.322))),
            ("signin green", (int(w * 0.962), 20)),
            ("quote card dark", (int(w * 0.66), int(h * 0.315))),
        ]
    for label, (x, y) in points:
        x = min(max(x, 0), w - 1); y = min(max(y, 0), h - 1)
        r, g, b = im.getpixel((x, y))
        print(f"  {label:26s} #{r:02X}{g:02X}{b:02X}  rgb({r} {g} {b})")
