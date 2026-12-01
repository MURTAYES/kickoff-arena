#!/usr/bin/env python3
"""Extract per-frame audio band data for the brag music track and emit a
compact JS file (window.__KO_AUDIO) that scene timelines can read at build
time — the media-use build-time audio modulation pattern."""
import json
import subprocess
import sys

MUSIC = "/home/z/my-project/brag-output/composition/assets/music/happy-beats-business-moves-vol-1-by-ende-dot-app.mp3"
RAW = "/home/z/my-project/brag-output/composition/assets/music/audio-data.json"
OUT = "/home/z/my-project/brag-output/composition/assets/music/audio-data.js"

subprocess.run(
    [
        "python3",
        "/home/z/.claude/skills/media-use/audio/scripts/extract-audio-data.py",
        MUSIC,
        "--fps", "30",
        "--bands", "8",
        "-o", RAW,
    ],
    check=True,
)

with open(RAW) as f:
    data = json.load(f)

fps = data["fps"]
frames = data["frames"]
# compact: bands flattened, 3dp
flat = []
for fr in frames:
    bands = fr.get("bands", [])
    flat.extend(round(float(b), 3) for b in bands)

js = (
    "// build-time audio data (extract-audio-data.py, 30fps, 8 bands) —\n"
    "// per-frame band energy used for subtle audio-reactive glow modulation\n"
    f"window.__KO_AUDIO = {{ fps: {fps}, totalFrames: {len(frames)}, bands: 8, flat: {json.dumps(flat)} }};\n"
)
with open(OUT, "w") as f:
    f.write(js)

# report a few window peaks for the plan
def peak(t0, t1, band_lo=0, band_hi=2):
    a = int(t0 * fps)
    b = min(int(t1 * fps), len(frames) - 1)
    best = 0.0
    for i in range(a, b + 1):
        for k in range(band_lo, band_hi + 1):
            best = max(best, float(frames[i]["bands"][k]))
    return round(best, 3)

print("windows bass peak 0-3s:", peak(0, 3))
print("windows bass peak 3-7.5s:", peak(3, 7.5))
print("windows bass peak 16-21s:", peak(16, 21))
print("frames:", len(frames), "->", OUT)
