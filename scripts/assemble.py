#!/usr/bin/env python3
"""Assemble the KickOff Arena FC trailer.
Segments (2560x1440 stills -> zoompan -> 1920x1080@30fps) -> concat -> grade -> mux music.
"""
import os
import subprocess
import shlex

SRC = '/home/z/my-project/video-work'
F = f'{SRC}/frames'
TMP = f'{SRC}/segs'
OUT = '/home/z/my-project/download/kickoff-arena-fc-trailer.mp4'
os.makedirs(TMP, exist_ok=True)
os.makedirs('/home/z/my-project/download', exist_ok=True)

FPS = 30

def zpan(z_expr, x_expr=None, y_expr=None):
    x = x_expr or "iw/2-(iw/zoom/2)"
    y = y_expr or "ih/2-(ih/zoom/2)"
    return f"zoompan=z='{z_expr}':x='{x}':y='{y}':s=1920x1080:fps={FPS}"

def push(amount, ease=1.0):
    """zoom in from 1.0; ease>1 accelerates late"""
    return ("push", amount, ease)

def pull(amount):
    return ("pull", amount, 1.0)

def pan_h(zoom=1.12):
    return ("panh", zoom, 0)

SEGMENTS = [
    # (frame file, frames, motion)
    ('s01-card.png',    112, push(0.07, 1.4)),
    ('s02-stadium.png', 112, push(0.17, 1.0)),
    ('s03-keeper.png',   56, push(0.16, 1.2)),
    ('s04-spain.png',    28, push(0.10, 1.5)),
    ('s05-france.png',   28, push(0.10, 1.5)),
    ('f-white.png',       2, push(0.0)),
    ('s06-goal.png',     54, push(0.16, 1.3)),
    ('s07-stats.png',    56, pan_h(1.14)),
    ('s08-booking.png',  56, push(0.12, 1.2)),
    ('f-white.png',       2, push(0.0)),
    ('s09-popup.png',    54, push(0.18, 1.6)),
    ('s10-ticket.png',   56, push(0.13, 1.2)),
    ('s11-holding.png',  56, push(0.11, 1.2)),
    ('s12-paid.png',     56, push(0.18, 1.5)),
    ('s13-mbooking.png', 56, push(0.10, 1.2)),
    ('f-white.png',       2, push(0.0)),
    ('s14-radar.png',    54, push(0.13, 1.3)),
    ('s15-scatter.png',  56, pan_h(1.15)),
    ('f-white.png',       2, push(0.0)),
    ('s16-treemap.png',  54, push(0.17, 1.5)),
    ('s17-board.png',   112, pan_h(1.12)),
    ('s18-receipt.png',  56, push(0.14, 1.3)),
    ('s19-bars.png',     56, push(0.12, 1.2)),
    ('s20-reports.png',  56, pull(0.16)),
    ('s21-mhero.png',    28, push(0.10, 1.4)),
    ('s22-mpopup.png',   28, push(0.10, 1.4)),
    ('s23-mdash.png',    56, push(0.10, 1.4)),
    # finale flash montage (45.0s slam lands inside)
    ('s02-stadium.png',  14, push(0.30, 2.2)),
    ('s12-paid.png',     14, push(0.30, 2.2)),
    ('f-white.png',       2, push(0.0)),
    ('s01-card.png',     12, push(0.30, 2.2)),
    ('f-lime.png',        2, push(0.0)),
    ('s03-keeper.png',   12, push(0.30, 2.2)),
    ('s25-endcard.png', 274, push(0.06, 0.9)),
]

TOTAL = sum(s[1] for s in SEGMENTS)
print(f'total frames {TOTAL} = {TOTAL/FPS:.2f}s')

def seg_filter(name, frames, motion, idx):
    vf = []
    if name == 's01-card.png' and idx == 0:
        vf.append('fade=t=in:st=0:d=0.6')
    if name == 's25-endcard.png':
        d = frames / FPS
        vf.append(f'fade=t=out:st={d-1.5:.3f}:d=1.5')
    kind, a, e = motion
    if kind == 'push':
        if a == 0:
            zf = "1"
        elif e == 1.0:
            zf = f"1+{a}*on/{frames}"
        else:
            zf = f"1+{a}*pow(on/{frames},{e})"
        vf.append(zpan(zf))
    elif kind == 'pull':
        zf = f"{1+a}-{a}*on/{frames}"
        vf.append(zpan(zf))
    elif kind == 'panh':
        vf.append(zpan(f"{a}", x_expr=f"(iw-iw/zoom)*on/{frames}"))
    return ",".join(vf)

def run(cmd):
    r = subprocess.run(cmd, shell=True, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"CMD FAILED: {cmd}\n{r.stderr[-1200:]}")

manifest = []
for i, (name, frames, motion) in enumerate(SEGMENTS):
    outp = f'{TMP}/seg{i:03d}.mp4'
    manifest.append((outp, frames))
    vf = seg_filter(name, frames, motion, i)
    run(f'ffmpeg -y -i {F}/{name} -vf "{vf}" -frames:v {frames} '
        f'-r {FPS} -c:v libx264 -crf 16 -preset fast -pix_fmt yuv420p {outp}')
    print(f'seg{i:03d} {name} {frames}f ok')

# concat
with open(f'{TMP}/list.txt', 'w') as f:
    for p, _ in manifest:
        f.write(f"file '{p}'\n")
run(f'ffmpeg -y -f concat -safe 0 -i {TMP}/list.txt -c copy {TMP}/cut.mp4')
print('concat ok')

# grade + mux
af = 'afade=t=out:st=53.3:d=2.5'
vf = ('eq=contrast=1.06:saturation=1.17:brightness=0.004,'
      'vignette=angle=PI/4.3,'
      'noise=alls=5:allf=t+u,'
      'unsharp=5:5:0.35,'
      'format=yuv420p')
run(f'ffmpeg -y -i {TMP}/cut.mp4 -i {SRC}/trailer-music.wav '
    f'-filter_complex "[0:v]{vf}[v];[1:a]{af}[a]" '
    f'-map "[v]" -map "[a]" -c:v libx264 -crf 17 -preset slow '
    f'-c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest {OUT}')
print('final render ok ->', OUT)

# poster frame (endcard region, ~48s)
run(f"ffmpeg -y -ss 48.2 -i {OUT} -frames:v 1 -q:v 2 "
    f"/home/z/my-project/download/kickoff-arena-trailer-poster.jpg")
print('poster ok')

size = os.path.getsize(OUT) / 1e6
print(f'DONE {OUT} {size:.1f} MB')
