#!/usr/bin/env python3
"""Generate the How-it-works demo GIF for KickOff Arena.

Four looping scenes inside a phone frame, brand palette:
  1. PICK   — slot pills, cursor taps 7:00 PM, pill turns pink
  2. HOLD   — countdown ring depletes 07:00 -> 05:12, lock badge
  3. PAY    — bKash button tap, spinner, green check "PAID Tk 1,010"
  4. PLAY   — mini floodlit pitch, sweeping beams, ball, GOAL + confetti

Output: /home/z/my-project/public/how-it-works.gif (~4s loop, 440x540)
Drawn at 2x supersampling then LANCZOS-downscaled for crisp edges.
"""

from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math, os

OUT = "/home/z/my-project/public/how-it-works.gif"
W, H = 440, 540                      # final canvas
S = 2                                # supersample factor
FW, FH = W * S, H * S

# brand palette
NAVY   = (22, 30, 48)      # #161e30
NAVY_D = (13, 18, 32)      # bezel
PANEL  = (28, 37, 64)      # #1c2540
PINK   = (240, 36, 117)    # #f02475
PINK_D = (217, 28, 102)
LIME   = (168, 224, 74)    # #a8e04a
LIME_D = (125, 206, 10)    # #7dce0a
WHITE  = (255, 255, 255)
MUTED  = (139, 151, 184)
INK    = (23, 33, 13)      # #17210d
TURF   = (46, 92, 28)

FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"

def font(path, size):
    return ImageFont.truetype(path, size * S)

f_cap    = font(FONT_BOLD, 15)   # scene caption
f_small  = font(FONT_BOLD, 12)
f_slot   = font(FONT_BOLD, 15)
f_price  = font(FONT_MONO, 13)
f_timer  = font(FONT_MONO, 34)
f_pay    = font(FONT_BOLD, 16)
f_goal   = font(FONT_BOLD, 40)
f_step   = font(FONT_BOLD, 11)

def ease(t):
    t = max(0.0, min(1.0, t))
    return 2*t*t if t < 0.5 else 1 - ((-2*t + 2) ** 2) / 2

def rr(d, box, r, fill=None, outline=None, width=1):
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width * S)

def ctext(d, xy, text, fnt, fill, anchor="mm"):
    d.text((xy[0]*S, xy[1]*S), text, font=fnt, fill=fill, anchor=anchor)

def new_frame():
    img = Image.new("RGB", (FW, FH), NAVY)
    return img, ImageDraw.Draw(img)

def screen_base(d):
    """phone screen inner background + top status strip"""
    rr(d, (12, 12, FW-12, FH-12), 34*S, fill=(16, 26, 51))

def caption(d, step, label, progress):
    """top caption strip: step chip + label + thin progress bar"""
    rr(d, (30*S, 30*S, 118*S, 56*S), 13*S, fill=PINK)
    ctext(d, (74, 43), step, f_step, WHITE)
    ctext(d, (132, 43), label, f_cap, WHITE, anchor="lm")
    # progress
    rr(d, (30*S, 66*S, (FW-30)*S, 70*S), 2*S, fill=(255, 255, 255, 18) if False else (40, 52, 84))
    rr(d, (30*S, 66*S, (30 + (FW-60)*progress)*S, 70*S), 2*S, fill=LIME)

def cursor(d, x, y, press=False):
    """tappy circle cursor"""
    r = (7 if press else 10) * S
    d.ellipse((x*S - r, y*S - r, x*S + r, y*S + r), fill=WHITE, outline=INK, width=2*S)
    if press:
        r2 = 15 * S
        d.ellipse((x*S - r2, y*S - r2, x*S + r2, y*S + r2), outline=WHITE, width=2*S)

# ---------------- scene 1: PICK ----------------
def scene_pick(img, d, t):
    """t: 0..1 within scene"""
    screen_base(d)
    caption(d, "1 / 4", "PICK YOUR SLOT", 0.25)
    ctext(d, (220, 106), "TODAY · RABINDRA SARANI, UTTARA", f_small, MUTED)
    slots = [
        ("6:00 PM", "Tk 1,260", 44, 150), ("7:00 PM", "Tk 1,010", 168, 150), ("8:00 PM", "Tk 1,010", 292, 150),
        ("9:00 PM", "Tk 860",   44, 214), ("10:00 PM", "Tk 860", 168, 214), ("11:00 PM", "Tk 700",  292, 214),
    ]
    # cursor flies to the 7:00 PM pill
    cx = 384 + ease(min(1, t*1.6)) * -164
    cy = 460 + ease(min(1, t*1.6)) * -284
    pressed = t > 0.62
    for label, price, x, y in slots:
        active = label == "7:00 PM" and t > 0.62
        box = (x*S, y*S, (x+104)*S, (y+52)*S)
        grow = 4 if (active and t < 0.75) else 0
        if grow: box = (box[0]-grow*S, box[1]-grow*S, box[2]+grow*S, box[3]+grow*S)
        rr(d, box, 16, fill=PINK if active else PANEL, outline=WHITE if active else (52, 66, 104), width=2 if active else 1)
        ctext(d, (x+52, y+17), label, f_slot, WHITE if active else (214, 222, 240))
        ctext(d, (x+52, y+37), price, f_price, (255, 214, 120) if active else MUTED)
    if pressed:
        rr(d, (70*S, 300*S, 370*S, 336*S), 18, fill=(40, 52, 84), outline=LIME, width=2)
        ctext(d, (220, 318), "1 slot · 60 min · Tk 1,010", f_small, LIME)
    if not pressed:
        cursor(d, cx, cy)

# ---------------- scene 2: HOLD ----------------
def scene_hold(img, d, t):
    screen_base(d)
    caption(d, "2 / 4", "LOCKED FOR 7 MIN", 0.5)
    cx, cy, r = FW/2/S, 214, 66
    frac = 1 - t                        # ring depletes
    rect = (cx*S - r*S, cy*S - r*S, cx*S + r*S, cy*S + r*S)
    d.arc(rect, 0, 360, fill=(52, 66, 104), width=10*S)
    d.arc(rect, -90, -90 + 360*frac, fill=PINK, width=10*S)
    secs = 7*60 - int(t * 108)          # 07:00 -> 05:12
    ctext(d, (cx, cy-8), f"{secs//60:02d}:{secs%60:02d}", f_timer, WHITE)
    ctext(d, (cx, cy+28), "until release", f_small, MUTED)
    # lock badge
    bx, by = cx - 14, 312
    rr(d, (bx*S, by*S, (bx+28)*S, (by+22)*S), 7*S, fill=LIME)
    d.arc(((bx+7)*S, (by-11)*S, (bx+21)*S, (by+3)*S), 180, 360, fill=INK, width=3*S)
    rr(d, ((cx-3)*S, (by+8)*S, (cx+3)*S, (by+14)*S), 2*S, fill=INK)
    ctext(d, (cx, 366), "7:00 PM holds for you — others see it booked", f_small, (214, 222, 240))
    ctext(d, (cx, 392), "no app, no account", f_small, MUTED)

# ---------------- scene 3: PAY ----------------
def scene_pay(img, d, t):
    screen_base(d)
    caption(d, "3 / 4", "PAY IN 60 SECONDS", 0.75)
    # method tiles — centered row
    for i, (label, col) in enumerate([("bKash", (226, 19, 110)), ("Nagad", (246, 146, 30)), ("Rocket", (140, 52, 148)), ("Card", (22, 30, 48))]):
        x = 50 + i * 88
        active = label == "bKash"
        rr(d, (x*S, 106*S, (x+76)*S, 146*S), 14, fill=(40, 52, 84), outline=col if active else (52, 66, 104), width=3 if active else 1)
        ctext(d, (x+38, 126), label, f_small, WHITE if active else MUTED)
        if active and t > 0.12:
            d.ellipse(((x+62)*S, 102*S, (x+74)*S, 114*S), fill=LIME)
            d.line(((x+64.5)*S, 108*S, (x+67.5)*S, 111*S, (x+72.5)*S, 104.5*S), fill=INK, width=2*S)
    # the pay button — cursor presses it
    press = 0.30 < t < 0.42
    bx0, by0, bx1, by1 = 70, 190, 370, 244
    if press: bx0 += 3; by0 += 3; bx1 += 3; by1 += 3
    rr(d, (bx0*S, by0*S, bx1*S, by1*S), 26, fill=PINK if t < 0.42 else LIME_D)
    if t < 0.46:
        ctext(d, (220, (by0+by1)/2), "Pay Tk 1,010", f_pay, WHITE)
    cx = 384 - ease(min(1, t*2.4)) * 164
    cy = 460 - ease(min(1, t*2.4)) * 244
    if 0.10 < t < 0.55:
        a0 = t * 720
        d.arc((198*S, 288*S, 242*S, 332*S), a0, a0 + 240, fill=WHITE, width=6*S)
        ctext(d, (220, 366), "contacting bKash…", f_small, MUTED)
    elif t >= 0.55:
        # big success check
        pop = ease((t - 0.55) / 0.2)
        r = 34 * pop
        d.ellipse(((110-r)*S, (296-r)*S, (110+r)*S, (296+r)*S), fill=LIME_D)
        if pop > 0.6:
            d.line(((95*S, 296*S), (107*S, 309*S), (128*S, 283*S)), fill=WHITE, width=6*S)
        ctext(d, (228, 296), "PAID", f_goal, WHITE if pop > 0.6 else (0, 0, 0, 0))
        ctext(d, (220, 352), "Tk 1,010 · receipt by SMS & WhatsApp", f_small, (214, 222, 240))
    if t < 0.55:
        cursor(d, cx, cy, press=press)

# ---------------- scene 4: PLAY ----------------
def scene_play(img, d, t):
    screen_base(d)
    caption(d, "4 / 4", "PLAY. FLOODLITS ON.", 1.0)
    # lamp towers + sweeping beams (drawn on a blurred RGBA overlay)
    py0, py1 = 176, 430
    px0, px1 = 40, 400
    overlay = Image.new("RGBA", (FW, FH), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    for k, side in enumerate([-1, 1]):
        sway = math.sin(t * 2*math.pi + k * math.pi) * 0.5 + 0.5
        bx = 220 + side * (110 - sway * 44)
        od.polygon([(bx*S, (py0-30)*S), ((bx-84)*S, py1*S), ((bx+84)*S, py1*S)], fill=(255, 246, 204, 120))
    overlay = overlay.filter(ImageFilter.GaussianBlur(9*S))
    img.paste(overlay, (0, 0), overlay)
    # redraw screen base edges over the pasted overlay
    d2 = ImageDraw.Draw(img)
    # pitch
    d2.rounded_rectangle((px0*S, py0*S, px1*S, py1*S), radius=18*S, fill=(52, 110, 34))
    for i in range(6):  # mow stripes
        x = px0 + i * (px1-px0) / 6
        if i % 2 == 0:
            d2.rectangle((x*S, py0*S, (x + (px1-px0)/6)*S, py1*S), fill=(58, 122, 38))
    d2.rounded_rectangle((px0*S, py0*S, px1*S, py1*S), radius=18*S, outline=WHITE, width=2*S)
    d2.line((220*S, (py0+8)*S, 220*S, (py1-8)*S), fill=WHITE, width=2*S)
    d2.ellipse(((220-38)*S, (py0+60)*S, (220+38)*S, (py0+136)*S), outline=WHITE, width=2*S)
    rr(d, ((px0+14)*S, (py1-30)*S, (px0+60)*S, (py1-12)*S), 4, outline=WHITE, width=2)
    rr(d, ((px1-60)*S, (py1-30)*S, (px1-14)*S, (py1-12)*S), 4, outline=WHITE, width=2)
    # lamp heads + poles (over beams)
    for side in [-1, 1]:
        bx = 220 + side * 110
        d2.rectangle(((bx-3)*S, (py0-34)*S, (bx+3)*S, py0*S), fill=(60, 70, 100))
        d2.rounded_rectangle(((bx-18)*S, (py0-52)*S, (bx+18)*S, (py0-34)*S), radius=5*S, fill=WHITE)
    # ball rolling toward the goal + GOAL pop
    bx2 = 90 + ease(min(1, t*1.3)) * 260
    by2 = 300 - math.sin(min(1, t*1.3) * math.pi) * 34
    d2.ellipse(((bx2-9)*S, (by2-9)*S, (bx2+9)*S, (by2+9)*S), fill=WHITE)
    if t > 0.72:
        pop = ease((t - 0.72) / 0.2)
        ctext(d, (220, 226), "GOAL!", f_goal, LIME if int(t*30) % 2 else PINK)
        for (dx, dy, c) in [(-96, -16, PINK), (92, -22, LIME), (-64, 18, WHITE), (76, 24, LIME_D), (0, -38, PINK), (-34, 34, WHITE), (40, 38, LIME), (110, 8, WHITE)]:
            d2.rectangle(((220+dx*pop-5)*S, (226+dy*pop-3)*S, (220+dx*pop+5)*S, (226+dy*pop+3)*S), fill=c)

SCENES = [(scene_pick, 13), (scene_hold, 10), (scene_pay, 14), (scene_play, 12)]

def main():
    frames = []
    total = sum(n for _, n in SCENES)
    idx = 0
    for fn, n in SCENES:
        for i in range(n):
            t = i / (n - 1) if n > 1 else 0
            img, d = new_frame()
            # phone bezel
            rr(d, (0, 0, FW-1, FH-1), 44*S, fill=NAVY_D)
            rr(d, (4, 4, FW-5, FH-5), 40*S, outline=(70, 84, 122), width=2)
            fn(img, d, t)
            frames.append(img.resize((W, H), Image.LANCZOS))
            idx += 1
    # per-frame durations: 90ms base, hold a bit at scene ends
    durations = []
    i = 0
    for _, n in SCENES:
        for j in range(n):
            durations.append(420 if j == n-1 else 90)
            i += 1
    frames[0].save(OUT, save_all=True, append_images=frames[1:], duration=durations, loop=0, optimize=True)
    print(f"frames={len(frames)} size={os.path.getsize(OUT)/1024:.0f}KB -> {OUT}")

if __name__ == "__main__":
    main()
