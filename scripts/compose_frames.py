#!/usr/bin/env python3
"""Compose all video frames for the KickOff Arena FC trailer.
Outputs 2560x1440 canvases to video-work/frames/ (zoompan headroom -> 1920x1080).
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H = 2560, 1440
SRC = '/home/z/my-project/video-work'
OUT = f'{SRC}/frames'
os.makedirs(OUT, exist_ok=True)

NAVY = (13, 21, 38)
NAVY2 = (16, 24, 43)
LIME = (164, 218, 46)
PINK = (240, 36, 117)
WHITE = (245, 247, 250)
BLUE = (37, 83, 214)

F_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
F_REG = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'

def font(sz, bold=True):
    return ImageFont.truetype(F_BOLD if bold else F_REG, sz)

# ---------- typography helpers ----------
def draw_slam(img, cx, cy, lines, size, hscale=0.78, skew=-10):
    """FC-style giant italic condensed uppercase. lines: [(text, fill), ...] stacked."""
    cur_y = int(cy)
    heights = []
    for text, _ in lines:
        f = font(size)
        bb = f.getbbox(text.upper())
        heights.append(bb[3] - bb[1])
    total = sum(heights) + (len(lines) - 1) * int(size * 0.12)
    y = cur_y - total // 2
    for (text, fill), hh in zip(lines, heights):
        f = font(size)
        bb = f.getbbox(text.upper())
        w0, h0 = bb[2] - bb[0], hh
        pad = 40
        tmp = Image.new('RGBA', (w0 + pad * 2, h0 + pad * 2), (0, 0, 0, 0))
        td = ImageDraw.Draw(tmp)
        td.text((pad - bb[0], pad - bb[1]), text.upper(), font=f, fill=fill)
        tmp = tmp.resize((int(tmp.width * hscale), tmp.height), Image.LANCZOS)
        ang = skew
        sinv = np.tan(np.radians(abs(ang)))
        skew_w = int(tmp.height * sinv)
        canvas = Image.new('RGBA', (tmp.width + skew_w + 20, tmp.height + 20), (0, 0, 0, 0))
        for col in range(tmp.width):
            shift = int((tmp.width - col) * sinv)
            strip = tmp.crop((col, 0, col + 1, tmp.height))
            canvas.paste(strip, (col + shift, 10), strip)
        # subtle black offset shadow
        sh = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
        alpha = canvas.split()[3].point(lambda a: int(a * 0.55))
        black = Image.new('RGBA', canvas.size, (0, 0, 0, 255))
        sh.paste(black, (14, 16), alpha)
        px = int(cx - canvas.width / 2)
        yy0 = int(y - 10)
        img.paste(sh, (px + 14, yy0 + 16), sh)
        img.paste(canvas, (px, yy0), canvas)
        y += hh + int(size * 0.12)
    return y

def draw_kicker(img, cx, y, text, fill, size=44, track=18):
    """small tracked-out uppercase kicker"""
    f = font(size)
    widths = [f.getbbox(c)[2] - f.getbbox(c)[0] if c != ' ' else size * 0.6 for c in text]
    total = int(sum(widths) + track * (len(text) - 1))
    x = int(cx - total / 2)
    d = ImageDraw.Draw(img)
    for c, w in zip(text, widths):
        if c != ' ':
            bb = f.getbbox(c)
            d.text((x - bb[0], y), c, font=f, fill=fill)
        x += w + track
    return y + size + 10

def draw_rule(img, cx, y, w, color, thick=6):
    d = ImageDraw.Draw(img)
    d.rectangle([cx - w / 2, y, cx + w / 2, y + thick], fill=color)

# ---------- backgrounds ----------
def navy_bg(glow=0.0, glow_color=(38, 58, 100)):
    """navy base + vignette + diagonal stripes + grid"""
    yy, xx = np.mgrid[0:H, 0:W]
    d = np.sqrt(((xx - W / 2) / (W / 2)) ** 2 + ((yy - H / 2) / (H / 2)) ** 2)
    if glow > 0:
        g = np.clip(1 - d / glow, 0, 1) ** 2
    else:
        g = np.zeros_like(d)
    base = np.zeros((H, W, 3), dtype=np.float32)
    for c in range(3):
        base[..., c] = NAVY[c] * (1 - 0.45 * d) + glow_color[c] * g
    img = Image.fromarray(base.astype(np.uint8))
    dr = ImageDraw.Draw(img, 'RGBA')
    # diagonal stripes
    for i in range(-H, W, 140):
        dr.line([(i, H), (i + H, 0)], fill=(164, 218, 46, 14), width=2)
    # faint grid
    for gx in range(0, W, 160):
        dr.line([(gx, 0), (gx, H)], fill=(255, 255, 255, 7), width=1)
    for gy in range(0, H, 160):
        dr.line([(0, gy), (W, gy)], fill=(255, 255, 255, 7), width=1)
    return img

def scanlines(img, alpha=10):
    dr = ImageDraw.Draw(img, 'RGBA')
    for y in range(0, H, 4):
        dr.line([(0, y), (W, y)], fill=(0, 0, 0, alpha), width=1)
    return img

def corner_ticks(img):
    d = ImageDraw.Draw(img)
    m, L = 56, 66
    for (x0, y0, dx, dy) in [(m, m, 1, 1), (W - m, m, -1, 1), (m, H - m, 1, -1), (W - m, H - m, -1, -1)]:
        d.line([(x0, y0), (x0 + dx * L, y0)], fill=LIME, width=5)
        d.line([(x0, y0), (x0, y0 + dy * L)], fill=LIME, width=5)
    return img

def ball_logo(img, cx, cy, r=64):
    """lime football badge on navy ring"""
    d = ImageDraw.Draw(img)
    d.ellipse([cx - r - 10, cy - r - 10, cx + r + 10, cy + r + 10], outline=LIME, width=7)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=LIME)
    # pentagon + patches
    pts = [(cx + r * 0.32 * np.cos(a - np.pi / 2), cy + r * 0.32 * np.sin(a - np.pi / 2))
           for a in np.linspace(0, 2 * np.pi, 5, endpoint=False)]
    d.polygon(pts, fill=NAVY)
    for a in np.linspace(0, 2 * np.pi, 5, endpoint=False) + 0.4:
        px, py = cx + r * 0.82 * np.cos(a), cy + r * 0.82 * np.sin(a)
        d.ellipse([px - r * 0.13, py - r * 0.13, px + r * 0.13, py + r * 0.13], fill=NAVY)

# ---------- lime key for dark arena ----------
def key_lime(src_img, box=None, out_size=None):
    """chroma-key the lime page background; return RGBA arena on transparent"""
    img = src_img.crop(box) if box else src_img
    arr = np.asarray(img.convert('RGB')).astype(np.float32) / 255.0
    mx = arr.max(axis=2); mn = arr.min(axis=2)
    v = mx
    s = np.where(mx > 0, (mx - mn) / (mx + 1e-6), 0)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    hue = np.zeros_like(mx)
    m = (mx == r) & (mx != mn)
    hue[m] = ((g - b)[m] / (mx - mn)[m]) % 6
    m = (mx == g) & (mx != mn)
    hue[m] = ((b - r)[m] / (mx - mn)[m]) + 2
    m = (mx == b) & (mx != mn)
    hue[m] = ((r - g)[m] / (mx - mn)[m]) + 4
    hue = hue / 6.0
    # lime bg: hue ~0.20-0.26, bright
    mask = (hue > 0.16) & (hue < 0.28) & (v > 0.55) & (s > 0.35)
    alpha = np.where(mask, 0.0, 1.0) * 255
    a_img = Image.fromarray(alpha.astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.2))
    rgba = img.convert('RGBA')
    rgba.putalpha(a_img)
    return rgba

def dark_stage(bg_glow=0.95):
    bg = navy_bg(glow=bg_glow, glow_color=(44, 66, 110))
    dr = ImageDraw.Draw(bg, 'RGBA')
    # spot beams from top
    for bx, ang in ((W * 0.3, -0.35), (W * 0.72, 0.3)):
        dr.polygon([(bx, 0), (bx + 120, 0), (bx + ang * H + 420, H), (bx + ang * H - 160, H)],
                   fill=(190, 210, 255, 26))
    return bg

def place_center(bg, fg, cy=None, scale=1.0, dy=0):
    if scale != 1.0:
        fg = fg.resize((int(fg.width * scale), int(fg.height * scale)), Image.LANCZOS)
    y = int((H - fg.height) / 2 + (dy if cy is None else 0))
    bg.paste(fg, (int((W - fg.width) / 2), y), fg)
    return bg

# ---------- load sources ----------
arena2x = Image.open(f'{SRC}/arena-2x-b.png')          # 3200x1800
hero4k = Image.open(f'{SRC}/hero-4k-a.png')            # 2560x1440
bookingA = Image.open(f'{SRC}/booking-a.png')          # 2560x1440
bookingFlow = Image.open(f'{SRC}/booking-flow.png')
popupMain = Image.open(f'{SRC}/popup-main.png')
holding = Image.open(f'{SRC}/holding.png')             # 1920x1080
paid = Image.open(f'{SRC}/paid.png')                   # 1920x1080
ownerDash = Image.open(f'{SRC}/owner-dash.png')
dashMid = Image.open(f'{SRC}/dash-mid.png')
dashLow = Image.open(f'{SRC}/dash-low.png')
schedTop = Image.open(f'{SRC}/sched-top.png')
ticketModal = Image.open(f'{SRC}/ticket-modal.png')
reportsTop = Image.open(f'{SRC}/reports-top.png')
reportsLow = Image.open(f'{SRC}/reports-low.png')
broll = Image.open(f'{SRC}/broll-stadium.png')         # 1344x768
mhero = Image.open(f'{SRC}/m-hero.png')                # 390x844
mbooking = Image.open(f'{SRC}/m-booking.png')
mpopup = Image.open(f'{SRC}/m-popup.png')
mdash = Image.open(f'{SRC}/m-dash.png')

def fit_cover(img, w, h, focus=0.5):
    """scale-crop to cover w x h"""
    s = max(w / img.width, h / img.height)
    img = img.resize((int(img.width * s) + 1, int(img.height * s) + 1), Image.LANCZOS)
    x = (img.width - w) // 2
    y = int((img.height - h) * focus)
    return img.crop((x, y, x + w, y + h))

def shot_with_caption(src, box, out, caption=None, kick=None, fill=WHITE,
                      kfill=LIME, cap_scale=120, cap_pos='left', dark=False):
    """crop box from src, place on canvas, optional side caption"""
    if dark:
        cv = dark_stage()
    else:
        cv = navy_bg(glow=0.8, glow_color=(56, 82, 40))
    crop = src.crop(box)
    tw = int(W * (0.60 if caption else 0.74))
    s = tw / crop.width
    crop = crop.resize((tw, int(crop.height * s)), Image.LANCZOS)
    if crop.height > H - 160:
        s2 = (H - 160) / crop.height
        crop = crop.resize((int(crop.width * s2), H - 160), Image.LANCZOS)
    if caption:
        px = int(W * 0.66 - crop.width / 2)
    else:
        px = int((W - crop.width) / 2)
    py = int((H - crop.height) / 2)
    # drop shadow
    sh = Image.new('RGBA', (crop.width + 60, crop.height + 60), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    sd.rectangle([30, 30, crop.width + 30, crop.height + 30], fill=(0, 0, 0, 170))
    sh = sh.filter(ImageFilter.GaussianBlur(22))
    cv.paste(sh, (px - 30 + 18, py - 30 + 22), sh)
    cv.paste(crop, (px, py))
    d = ImageDraw.Draw(cv)
    d.rectangle([px - 4, py - 4, px + crop.width + 4, py + crop.height + 4], outline=LIME, width=3)
    if caption:
        cx = int(W * 0.25)
        yy = H * 0.40
        if kick:
            draw_kicker(cv, cx, yy - 210, kick, kfill, size=38)
        draw_slam(cv, cx, yy + 60, caption, cap_scale)
    corner_ticks(cv)
    scanlines(cv, 8)
    cv.convert('RGB').save(f'{OUT}/{out}.png')
    print('frame:', out)

# =====================================================================
# BUILD ALL FRAMES
# =====================================================================

# --- S01 cold open card
cv = navy_bg(glow=0.5, glow_color=(30, 44, 72))
ball_logo(cv, W // 2, 380, 74)
draw_kicker(cv, W // 2, 560, 'GULSHAN · DHAKA · 5-A-SIDE', (150, 165, 190), 42)
draw_slam(cv, W // 2, 780, [('KICKOFF', WHITE), ('ARENA', LIME)], 230)
draw_rule(cv, W // 2, 1030, 900, PINK, 8)
draw_kicker(cv, W // 2, 1070, "THE TURF'S GAME", PINK, 46)
corner_ticks(cv); scanlines(cv)
cv.convert('RGB').save(f'{OUT}/s01-card.png'); print('frame: s01-card')

# --- S02 stadium b-roll
b = fit_cover(broll, W, H, 0.45)
b.convert('RGB').save(f'{OUT}/s02-stadium.png'); print('frame: s02-stadium')

# --- S03 ball hero breath (b-roll)
b = fit_cover(Image.open(f'{SRC}/broll-ball.png'), W, H, 0.5)
from PIL import ImageEnhance
b = ImageEnhance.Brightness(b).enhance(0.92)
b = ImageEnhance.Contrast(b).enhance(1.06)
d = ImageDraw.Draw(b, 'RGBA')
d.rectangle([0, 0, W, H], fill=(10, 16, 30, 90))
draw_kicker(b, int(W * 0.27), H * 0.36, 'THE LAST LINE', LIME, 44)
draw_slam(b, int(W * 0.27), H * 0.52, [('NO', WHITE), ('GIVEAWAYS.', WHITE)], 150)
corner_ticks(b); scanlines(b, 8)
b.convert('RGB').save(f'{OUT}/s03-keeper.png'); print('frame: s03-keeper')

# --- S04 spain card
keyed2 = key_lime(arena2x, box=(2100, 1240, 2330, 1470))
cv = dark_stage(0.9)
kit = keyed2.resize((keyed2.width * 4, keyed2.height * 4), Image.LANCZOS).filter(ImageFilter.UnsharpMask(6, 140, 3))
kit = kit.crop((0, 0, kit.width, min(kit.height, 860)))
px, py = W - kit.width - 170, (H - kit.height) // 2
cv.paste(kit, (px, py), kit)
draw_kicker(cv, W * 0.30, H * 0.30, 'MATCHDAY KIT · LA ROJA', PINK, 44)
draw_slam(cv, W * 0.30, H * 0.50, [('SPAIN', WHITE)], 240)
draw_kicker(cv, W * 0.30, H * 0.66, 'PRESSING IN RED', (150, 165, 190), 40)
corner_ticks(cv); scanlines(cv, 8)
cv.convert('RGB').save(f'{OUT}/s04-spain.png'); print('frame: s04-spain')

# --- S05 france card
keyed3 = key_lime(arena2x, box=(2290, 1225, 2532, 1465))
cv = dark_stage(0.9)
kit = keyed3.resize((keyed3.width * 4, keyed3.height * 4), Image.LANCZOS).filter(ImageFilter.UnsharpMask(6, 140, 3))
kit = kit.crop((0, 0, kit.width, min(kit.height, 860)))
px, py = 170, (H - kit.height) // 2
cv.paste(kit, (px, py), kit)
draw_kicker(cv, W * 0.62, H * 0.30, 'MATCHDAY KIT · LES BLEUS', BLUE, 44)
draw_slam(cv, W * 0.62, H * 0.50, [('FRANCE', WHITE)], 240)
draw_kicker(cv, W * 0.62, H * 0.66, 'COUNTER IN BLUE', (150, 165, 190), 40)
corner_ticks(cv); scanlines(cv, 8)
cv.convert('RGB').save(f'{OUT}/s05-france.png'); print('frame: s05-france')

# --- S06 GOAL: dark arena wide + GOOOAL overlay
keyed_all = key_lime(arena2x, box=(1707, 676, 2649, 1547))
cv = dark_stage(1.05)
aw = keyed_all.resize((int(keyed_all.width * 1.5), int(keyed_all.height * 1.5)), Image.LANCZOS)
from PIL import ImageEnhance as _IE
aw = _IE.Brightness(aw).enhance(1.12)
aw = aw.filter(ImageFilter.UnsharpMask(4, 120, 3))
px, py = int((W - aw.width) / 2), int((H - aw.height) / 2) + 130
cv.paste(aw, (px, py), aw)
draw_kicker(cv, W // 2, 110, 'TOP BINS · 81:53', PINK, 44)
draw_slam(cv, W // 2, 300, [('GOOOAL.', PINK)], 190)
corner_ticks(cv); scanlines(cv, 8)
cv.convert('RGB').save(f'{OUT}/s06-goal.png'); print('frame: s06-goal')

# --- S07 stats bar (numbers slam)
shot_with_caption(bookingA, (688, 560, 1872, 704), 's07-stats',
                  caption=None, dark=True)
cv = Image.open(f'{OUT}/s07-stats.png')
draw_kicker(cv, W // 2, 120, 'BY THE NUMBERS', LIME, 44)
draw_slam(cv, W // 2, 1010, [('2,400+ SLOTS. EVERY MONTH.', WHITE)], 110)
cv.save(f'{OUT}/s07-stats.png')

# --- S08 booking flow card
shot_with_caption(bookingFlow, (640, 90, 1904, 934), 's08-booking',
                  caption=[('BOOK IN', WHITE), ('60 SECONDS.', LIME)],
                  kick='NO ACCOUNTS. NO WAITING.',
                  cap_scale=130)

# --- S09 popup + RESERVE & PAY
shot_with_caption(popupMain, (816, 358, 1754, 1094), 's09-popup',
                  caption=[('RESERVE', WHITE), ('& PAY.', LIME)],
                  kick='LOCK IT IN.',
                  cap_scale=140)

# --- S10 ticket close (filled popup at 1920 -> upscale)
shot_with_caption(holding, (439, 228, 936, 516), 's10-ticket',
                  caption=[('YOUR SLOT,', WHITE), ('LOCKED.', LIME)],
                  kick='7-MINUTE FREE HOLD',
                  cap_scale=130)

# --- S11 holding: ticket + button column, type on left
shot_with_caption(holding, (439, 228, 1400, 880), 's11-holding',
                  caption=[('HOLD.', WHITE), ('PAY.', LIME)],
                  kick='PRESS & PAY · ৳1,004',
                  cap_scale=170)

# --- S12 paid GOOOAL modal
shot_with_caption(paid, (715, 211, 1181, 845), 's12-paid',
                  caption=[('BOOKED.', WHITE)],
                  kick='SMS + WHATSAPP RECEIPT',
                  cap_scale=170)

# --- S13 mobile booking phone
def phone_card(src, out, caption, kick, fill=LIME, flip=False):
    cv = dark_stage(0.9)
    ph = src.resize((560, 1211), Image.LANCZOS)
    mask = Image.new('L', ph.size, 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle([0, 0, ph.width, ph.height], radius=44, fill=255)
    ph.putalpha(mask)
    sh = Image.new('RGBA', (ph.width + 90, ph.height + 90), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    sd.rounded_rectangle([45, 45, ph.width + 45, ph.height + 45], radius=48, fill=(0, 0, 0, 190))
    sh = sh.filter(ImageFilter.GaussianBlur(26))
    px = int(W * 0.63) - ph.width // 2
    if flip:
        px = int(W * 0.37) - ph.width // 2
    py = (H - ph.height) // 2
    cv.paste(sh, (px - 45 + 20, py - 45 + 26), sh)
    cv.paste(ph, (px, py), ph)
    d = ImageDraw.Draw(cv)
    d.rounded_rectangle([px - 3, py - 3, px + ph.width + 3, py + ph.height + 3],
                        radius=46, outline=(90, 105, 130), width=2)
    cx = W * 0.30 if not flip else W * 0.70
    draw_kicker(cv, cx, H * 0.30, kick, fill, 42)
    draw_slam(cv, cx, H * 0.50, caption, 120)
    corner_ticks(cv); scanlines(cv, 8)
    cv.convert('RGB').save(f'{OUT}/{out}.png'); print('frame:', out)

phone_card(mbooking, 's13-mbooking',
           [('TURF IN', WHITE), ('YOUR POCKET.', LIME)], 'ANYWHERE IN DHAKA')

# --- S14 radar + OWN THE GAME
shot_with_caption(dashLow, (816, 448, 1274, 816), 's14-radar',
                  caption=[('OWN THE', WHITE), ('GAME.', LIME)],
                  kick='OWNER MODE · LIVE P&L',
                  cap_scale=135)

# --- S15 scatter
shot_with_caption(dashLow, (1408, 448, 1888, 816), 's15-scatter',
                  caption=None, dark=True)
cv = Image.open(f'{OUT}/s15-scatter.png')
draw_kicker(cv, W // 2, 120, 'EVERY HOUR. EVERY BUBBLE.', LIME, 42)
cv.save(f'{OUT}/s15-scatter.png')

# --- S16 treemap + EVERY MATCH
shot_with_caption(dashLow, (816, 864, 1382, 1136), 's16-treemap',
                  caption=[('WHERE THE', WHITE), ('MONEY SITS.', LIME)],
                  kick='REVISIONS TREEMAP',
                  cap_scale=118)

# --- S17 schedule board wide
shot_with_caption(schedTop, (688, 282, 1888, 784), 's17-board',
                  caption=[('EVERY MATCH.', WHITE), ('ONE BOARD.', LIME)],
                  kick='MASTER SCHEDULE',
                  cap_scale=112)

# --- S18 ticket modal close
shot_with_caption(ticketModal, (992, 538, 1568, 922), 's18-receipt',
                  caption=[('PAID', LIME), ('IN FULL.', WHITE)],
                  kick='BKASH · TICKET KA-UTGVJY',
                  cap_scale=140)

# --- S19 payment bars + REVENUE VISIBLE
shot_with_caption(reportsLow, (816, 224, 1894, 464), 's19-bars',
                  caption=None, dark=True)
cv = Image.open(f'{OUT}/s19-bars.png')
draw_kicker(cv, W // 2, 110, 'CA REPORTING', LIME, 42)
draw_slam(cv, W // 2, 1020, [('REVENUE, VISIBLE.', WHITE)], 110)
cv.save(f'{OUT}/s19-bars.png')

# --- S20 reports header pull-back
shot_with_caption(reportsTop, (688, 80, 1894, 378), 's20-reports',
                  caption=None, dark=True)
cv = Image.open(f'{OUT}/s20-reports.png')
draw_kicker(cv, W // 2, 130, 'MONTH-END? ALREADY DONE.', (150, 165, 190), 42)
draw_slam(cv, W // 2, 1010, [('EXPORT THE PACK.', LIME)], 100)
cv.save(f'{OUT}/s20-reports.png')

# --- S21 mobile hero phone
phone_card(mhero, 's21-mhero',
           [('YOUR GAME.', WHITE), ('YOUR GLORY.', LIME)], 'THE HOOK', flip=True)

# --- S22 mobile popup phone
phone_card(mpopup, 's22-mpopup',
           [('TAP. HOLD.', WHITE), ('PLAY.', LIME)], '60-SECOND FLOW')

# --- S23 mobile dash phone
phone_card(mdash, 's23-mdash',
           [('THE CLUB,', WHITE), ('RUN FROM PHONE.', LIME)], 'OWNER ON THE GO', flip=True)

# --- S25 end card
cv = navy_bg(glow=0.55, glow_color=(30, 46, 76))
ball_logo(cv, W // 2, 360, 78)
draw_kicker(cv, W // 2, 540, 'GULSHAN · DHAKA · OPEN 6 AM – 11 PM', (150, 165, 190), 42)
draw_slam(cv, W // 2, 760, [('BOOK YOUR SLOT.', LIME)], 190)
draw_rule(cv, W // 2, 1000, 980, PINK, 8)
draw_kicker(cv, W // 2, 1040, '60-SECOND BOOKING · 7-MIN FREE HOLD · BKASH & NAGAD', WHITE, 38)
corner_ticks(cv); scanlines(cv)
cv.convert('RGB').save(f'{OUT}/s25-endcard.png'); print('frame: s25-endcard')

# --- flash frames
Image.new('RGB', (W, H), WHITE).save(f'{OUT}/f-white.png')
Image.new('RGB', (W, H), LIME).save(f'{OUT}/f-lime.png')
Image.new('RGB', (W, H), PINK).save(f'{OUT}/f-pink.png')
Image.new('RGB', (W, H), (0, 0, 0)).save(f'{OUT}/f-black.png')

# =====================================================================
# contact sheet for QC
# =====================================================================
names = sorted(n for n in os.listdir(OUT) if n.endswith('.png') and not n.startswith('f-'))
cols, rows = 5, (len(names) + 4) // 5
tw, th = 512, 288
sheet = Image.new('RGB', (cols * tw, rows * th), (8, 12, 20))
for i, n in enumerate(names):
    im = Image.open(f'{OUT}/{n}').resize((tw - 8, th - 8))
    sheet.paste(im, ((i % cols) * tw + 4, (i // cols) * th + 4))
sheet.save('/tmp/render/contact-sheet.jpg', quality=68)
print('contact sheet with', len(names), 'frames ->', '/tmp/render/contact-sheet.jpg')
