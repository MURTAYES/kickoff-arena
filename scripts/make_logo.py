#!/usr/bin/env python3
"""KickOff Arena logo pack generator.
Flat, athletic brand system: navy #10182b / lime #a4da2e / pink #f02475.
Mark = floodlit pitch badge (top-down pitch, ball on the centre spot, pink kick trail).
Wordmark = sheared condensed bold caps, text baked to SVG outlines (fully portable).
Outputs SVG + PNG variants into /home/z/my-project/download/logo/
"""
import math, os
from matplotlib.textpath import TextPath
from matplotlib.font_manager import FontProperties
from matplotlib.path import Path as MPath
from matplotlib.ft2font import FT2Font
import cairosvg
from PIL import Image, ImageDraw

OUT = '/home/z/my-project/download/logo'
os.makedirs(OUT, exist_ok=True)

NAVY = '#10182b'; LIME = '#a4da2e'; PINK = '#f02475'; WHITE = '#ffffff'
FONT_MAIN = '/usr/share/fonts/opentype/urw-base35/NimbusSansNarrow-Bold.otf'
FONT_TAG = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
SHEAR = math.tan(math.radians(10))

_font = FT2Font(FONT_MAIN)
_font_tag = FT2Font(FONT_TAG)
_prop = FontProperties(fname=FONT_MAIN)
_prop_tag = FontProperties(fname=FONT_TAG)

def make_adv(prop):
    """Advance widths derived from TextPath layout itself — format-agnostic, always correct."""
    def adv(ch, size):
        ref = TextPath((0, 0), 'H', prop=prop, size=size).get_extents().x1
        return TextPath((0, 0), ch + 'H', prop=prop, size=size).get_extents().x1 - ref
    return adv

advance_main = make_adv(_prop)
advance_tag = make_adv(_prop_tag)

def tp_svg(tp, dx=0.0, shear=0.0):
    verts = tp.vertices.astype(float).copy()
    codes = tp.codes
    if shear:
        ymin = tp.get_extents().y0
        verts[:, 0] += shear * (verts[:, 1] - ymin)
    d = []
    i, n = 0, len(codes)
    while i < n:
        c = codes[i]; v = verts[i]
        if c == MPath.MOVETO:
            d.append("M%.2f %.2f" % (v[0]+dx, v[1]))
        elif c == MPath.LINETO:
            d.append("L%.2f %.2f" % (v[0]+dx, v[1]))
        elif c == MPath.CURVE3:
            v2 = verts[i+1]
            d.append("Q%.2f %.2f %.2f %.2f" % (v[0]+dx, v[1], v2[0]+dx, v2[1])); i += 1
        elif c == MPath.CURVE4:
            v2 = verts[i+1]; v3 = verts[i+2]
            d.append("C%.2f %.2f %.2f %.2f %.2f %.2f" % (v[0]+dx, v[1], v2[0]+dx, v2[1], v3[0]+dx, v3[1])); i += 2
        elif c == MPath.CLOSEPOLY:
            d.append("Z")
        else:
            break
        i += 1
    return ' '.join(d)

def word(text, size, tracking=0.0):
    """Return (pieces, ink_x0, ink_x1, cap_top, total_adv). Glyph coords y-up, baseline 0."""
    pieces, x = [], 0.0
    for ch in text:
        tp = TextPath((0, 0), ch, prop=_prop, size=size)
        pieces.append((x, tp))
        x += advance_main(ch, size) + tracking * size
    x -= tracking * size
    x0 = min(x + tp.get_extents().x0 for x, tp in pieces)
    x1 = max(x + tp.get_extents().x1 for x, tp in pieces)
    ytop = max(tp.get_extents().y1 for _, tp in pieces)
    return pieces, x0, x1, ytop, x

def word_group(text, size, fill, tracking, center_x, baseline_y, shear=SHEAR):
    """SVG group of glyph outline paths, sheared, centered, placed on baseline (svg y-down)."""
    pieces, x0, x1, ytop, adv = word(text, size, tracking)
    ink_w = x1 - x0
    tx = center_x - ink_w / 2.0 - x0 - shear * ytop / 2.0
    out = []
    for x, tp in pieces:
        d = tp_svg(tp, dx=x, shear=shear)
        out.append('<path transform="translate(%.2f %.2f) scale(1 -1)" d="%s" fill="%s"/>' % (tx, baseline_y, d, fill))
    return '\n  '.join(out), ink_w, ytop

def tagline_group(text, size, fill, center_x, baseline_y, tracking=0.0):
    pieces, x = [], 0.0
    for ch in text:
        tp = TextPath((0, 0), ch, prop=_prop_tag, size=size)
        pieces.append((x, tp))
        x += advance_tag(ch, size) + tracking * size
    x -= tracking * size
    exts = [tp.get_extents() for _, tp in pieces]
    x0 = min(x + e.x0 for (x, _), e in zip(pieces, exts))
    x1 = max(x + e.x1 for (x, _), e in zip(pieces, exts))
    tx = center_x - (x1 - x0) / 2.0 - x0
    out = []
    for x, tp in pieces:
        d = tp_svg(tp, dx=x)
        out.append('<path transform="translate(%.2f %.2f) scale(1 -1)" d="%s" fill="%s"/>' % (tx, baseline_y, d, fill))
    return '\n  '.join(out)

# ---------------------------------------------------------------- mark (512 box)
def mark_group(ring=False):
    g = []
    if ring:
        g.append('<rect x="9" y="9" width="494" height="494" rx="118" fill="none" stroke="%s" stroke-width="5"/>' % LIME)
    g.append('<rect x="14" y="14" width="484" height="484" rx="110" fill="%s"/>' % NAVY)
    # pitch boundary + halfway line + centre circle
    g.append('<rect x="96" y="96" width="320" height="320" fill="none" stroke="%s" stroke-width="10"/>' % LIME)
    g.append('<line x1="256" y1="96" x2="256" y2="416" stroke="%s" stroke-width="6"/>' % LIME)
    g.append('<circle cx="256" cy="256" r="84" fill="%s" stroke="%s" stroke-width="6"/>' % (NAVY, LIME))
    # corner arcs (quarter circles hugging each pitch corner, inside the pitch)
    g.append('<path d="M126 96 A30 30 0 0 1 96 126" fill="none" stroke="%s" stroke-width="6"/>' % LIME)   # TL
    g.append('<path d="M416 126 A30 30 0 0 1 386 96" fill="none" stroke="%s" stroke-width="6"/>' % LIME)   # TR
    g.append('<path d="M96 386 A30 30 0 0 1 126 416" fill="none" stroke="%s" stroke-width="6"/>' % LIME)   # BL
    g.append('<path d="M386 416 A30 30 0 0 1 416 386" fill="none" stroke="%s" stroke-width="6"/>' % LIME)  # BR
    # pink kick trail (three tapered bars behind the ball, pointing down-left)
    ux, uy = math.cos(math.radians(135)), math.sin(math.radians(135))
    px, py = math.cos(math.radians(45)), math.sin(math.radians(45))
    for i, dist in enumerate((92, 122, 152)):
        L = 44 + i * 20
        cx, cy = 256 + ux * dist, 256 + uy * dist
        g.append('<rect x="%.2f" y="%.2f" width="%d" height="12" rx="6" fill="%s" transform="rotate(45 %.2f %.2f)"/>'
                 % (cx - L / 2.0, cy - 6, L, PINK, cx, cy))
    # ball on the centre spot
    g.append('<circle cx="256" cy="256" r="62" fill="%s"/>' % WHITE)
    pts = []
    for k in range(5):
        a = math.radians(-90 + 72 * k)
        pts.append((256 + 30 * math.cos(a), 256 + 30 * math.sin(a)))
    pent = ' '.join('%.2f,%.2f' % p for p in pts)
    g.append('<polygon points="%s" fill="%s"/>' % (pent, NAVY))
    for px_, py_ in pts:
        ax, ay = (px_ - 256) / 30.0, (py_ - 256) / 30.0
        g.append('<line x1="%.2f" y1="%.2f" x2="%.2f" y2="%.2f" stroke="%s" stroke-width="5" stroke-linecap="round"/>'
                 % (px_, py_, 256 + ax * 54, 256 + ay * 54, NAVY))
    return '\n  '.join(g)

def svg_doc(w, h, body):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" width="%d" height="%d">\n  %s\n</svg>'
            % (w, h, w, h, body))

# ---------------------------------------------------------------- variants
def build_mark(ring=False):
    return svg_doc(512, 512, mark_group(ring))

def build_vertical(dark=True):
    ring = dark
    kick_fill = WHITE if dark else NAVY
    arena_fill = LIME if dark else PINK
    size = 122
    kick_g, kw, caph = word_group('KICKOFF', size, kick_fill, 0.05, 0, 0)
    _, _, kw = None, None, None  # recompute below properly
    pieces, x0, x1, ytop, adv = word('KICKOFF', size, 0.05); kw = x1 - x0
    pieces_a, x0a, x1a, ytopa, adva = word('ARENA', size, 0.16); aw = x1a - x0a
    caph = max(ytop, ytopa)
    dot = 26
    W = int(math.ceil(max(300, kw, aw + dot + 12) + 96))
    badge_s = 300 / 512.0
    badge_x = (W - 300) / 2.0
    y = 48
    body = ['<g transform="translate(%.2f %.2f) scale(%.5f)">%s</g>' % (badge_x, y, badge_s, mark_group(ring))]
    y += 300 + 56
    base1 = y + caph
    g1, _, _ = word_group('KICKOFF', size, kick_fill, 0.05, W / 2.0, base1)
    body.append(g1)
    base2 = base1 + caph + 30
    g2, _, _ = word_group('ARENA', size, arena_fill, 0.16, W / 2.0, base2)
    body.append(g2)
    # pink square dot aligned to ARENA baseline
    pieces_a2, x0a2, x1a2, _, _ = word('ARENA', size, 0.16)
    aw2 = x1a2 - x0a2
    dx = W / 2.0 + aw2 / 2.0 + 12
    body.append('<rect x="%.2f" y="%.2f" width="%d" height="%d" fill="%s"/>' % (dx, base2 - dot, dot, dot, PINK))
    H = int(math.ceil(base2 + 48))
    return svg_doc(W, H, '\n  '.join(body))

def build_horizontal(dark=True):
    ring = dark
    kick_fill = WHITE if dark else NAVY
    arena_fill = LIME if dark else PINK
    size = 104
    badge = 256
    pad = 40
    pieces, x0, x1, ytop, adv = word('KICKOFF', size, 0.05); kw = x1 - x0
    pieces_a, x0a, x1a, ytopa, adva = word('ARENA', size, 0.16); aw = x1a - x0a
    caph = max(ytop, ytopa)
    dot = 22
    textw = max(kw, aw + dot + 10)
    W = int(math.ceil(pad + badge + 46 + textw + pad))
    H = badge + 2 * pad
    badge_x, badge_y = pad, pad
    body = ['<g transform="translate(%.2f %.2f) scale(%.5f)">%s</g>' % (badge_x, badge_y, badge / 512.0, mark_group(ring))]
    tx = badge_x + badge + 46 + textw / 2.0
    base1 = H / 2.0 - caph / 2.0 - 13 + caph
    g1, _, _ = word_group('KICKOFF', size, kick_fill, 0.05, tx, base1)
    body.append(g1)
    base2 = base1 + caph + 26
    g2, _, _ = word_group('ARENA', size, arena_fill, 0.16, tx, base2)
    body.append(g2)
    pieces_a2, x0a2, x1a2, _, _ = word('ARENA', size, 0.16)
    aw2 = x1a2 - x0a2
    body.append('<rect x="%.2f" y="%.2f" width="%d" height="%d" fill="%s"/>'
                % (tx + aw2 / 2.0 + 10, base2 - dot, dot, dot, PINK))
    return svg_doc(W, H, '\n  '.join(body))

def build_og():
    hor = build_horizontal(dark=True)
    # extract W,H of horizontal via recompute: simpler to embed scaled group
    size = 104; badge = 256; pad = 40
    pieces, x0, x1, ytop, adv = word('KICKOFF', size, 0.05); kw = x1 - x0
    pieces_a, x0a, x1a, ytopa, adva = word('ARENA', size, 0.16); aw = x1a - x0a
    caph = max(ytop, ytopa)
    dot = 22
    textw = max(kw, aw + dot + 10)
    hw = pad + badge + 46 + textw + pad
    W, H = 1200, 630
    s = 880.0 / hw
    body = ['<rect width="%d" height="%d" fill="%s"/>' % (W, H, NAVY)]
    body.append('<circle cx="1130" cy="315" r="430" fill="none" stroke="%s" stroke-width="2" opacity="0.10"/>' % LIME)
    body.append('<circle cx="1130" cy="315" r="330" fill="none" stroke="%s" stroke-width="2" opacity="0.07"/>' % LIME)
    body.append('<circle cx="40" cy="660" r="260" fill="none" stroke="%s" stroke-width="2" opacity="0.08"/>' % PINK)
    # embed via nested svg with viewBox
    lh = (badge + 2 * pad) * s
    body.append('<svg x="%.2f" y="%.2f" width="%.2f" height="%.2f" viewBox="0 0 %d %d">%s</svg>'
                % ((W - hw * s) / 2.0, 100, hw * s, lh, hw, badge + 2 * pad,
                   build_horizontal(dark=True).split('>', 1)[1].rsplit('</svg>', 1)[0]))
    tag = tagline_group('FIVE-A-SIDE FOOTBALL \u00b7 DHAKA', 30, LIME, W / 2.0, 520, tracking=0.2)
    body.append(tag)
    body.append('<rect x="%.2f" y="548" width="90" height="6" fill="%s"/>' % ((W - 90) / 2.0, PINK))
    return svg_doc(W, H, '\n  '.join(body))

# ---------------------------------------------------------------- write + render
files = {
    'kickoff-arena-logo-mark.svg': build_mark(ring=False),
    'kickoff-arena-logo-mark-dark.svg': build_mark(ring=True),
    'kickoff-arena-logo-vertical.svg': build_vertical(dark=True),
    'kickoff-arena-logo-vertical-light.svg': build_vertical(dark=False),
    'kickoff-arena-logo-horizontal.svg': build_horizontal(dark=True),
    'kickoff-arena-logo-horizontal-light.svg': build_horizontal(dark=False),
    'kickoff-arena-og-image.svg': build_og(),
}
renders = {
    'kickoff-arena-logo-mark-512.png': ('kickoff-arena-logo-mark.svg', 512, 512),
    'kickoff-arena-logo-mark-192.png': ('kickoff-arena-logo-mark.svg', 192, 192),
    'kickoff-arena-logo-mark-64.png': ('kickoff-arena-logo-mark.svg', 64, 64),
    'kickoff-arena-logo-vertical-1024.png': ('kickoff-arena-logo-vertical.svg', None, 1024),
    'kickoff-arena-logo-vertical-light-1024.png': ('kickoff-arena-logo-vertical-light.svg', None, 1024),
    'kickoff-arena-logo-horizontal-1600.png': ('kickoff-arena-logo-horizontal.svg', 1600, None),
    'kickoff-arena-logo-horizontal-light-1600.png': ('kickoff-arena-logo-horizontal-light.svg', 1600, None),
    'kickoff-arena-og-image-1200x630.png': ('kickoff-arena-og-image.svg', 1200, 630),
}
for name, svg in files.items():
    with open(os.path.join(OUT, name), 'w') as f:
        f.write(svg)
    print('svg', name, len(svg))
for name, (src, ow, oh) in renders.items():
    kw_ = {}
    if ow: kw_['output_width'] = ow
    if oh: kw_['output_height'] = oh
    cairosvg.svg2png(url=os.path.join(OUT, src), write_to=os.path.join(OUT, name), **kw_)
    print('png', name)

# ---------------------------------------------------------------- preview montage
def load(n):
    return Image.open(os.path.join(OUT, n)).convert('RGBA')

mark = load('kickoff-arena-logo-mark-512.png')
vd = load('kickoff-arena-logo-vertical-1024.png')
vl = load('kickoff-arena-logo-vertical-light-1024.png')
hd = load('kickoff-arena-logo-horizontal-1600.png')
hl = load('kickoff-arena-logo-horizontal-light-1600.png')
og = load('kickoff-arena-og-image-1200x630.png')

CARD_W, GAP = 640, 30
canvas = Image.new('RGB', (CARD_W * 3 + GAP * 4, 1660), '#3a3f4b')
d = ImageDraw.Draw(canvas)

def paste_fit(img, col, y, h_card, bg):
    x = GAP + col * (CARD_W + GAP)
    pad = 24
    scale = min((CARD_W - 2 * pad) / img.width, (h_card - 2 * pad) / img.height)
    img2 = img.resize((max(1, int(img.width * scale)), max(1, int(img.height * scale))), Image.LANCZOS)
    d.rectangle([x, y, x + CARD_W, y + h_card], fill=bg)
    canvas.paste(img2, (x + (CARD_W - img2.width) // 2, y + (h_card - img2.height) // 2), img2)

paste_fit(mark, 0, 20, 420, '#10182b')
paste_fit(mark, 1, 20, 420, '#ffffff')
paste_fit(og, 2, 20, 420, '#10182b')
paste_fit(vd, 0, 470, 700, '#10182b')
paste_fit(vl, 1, 470, 700, '#ffffff')
paste_fit(hd, 0, 1200, 340, '#10182b')
paste_fit(hl, 1, 1200, 340, '#ffffff')
canvas = canvas.crop((0, 0, CARD_W * 3 + GAP * 4, 1570))
canvas.save(os.path.join(OUT, '_preview.png'))
print('preview done', canvas.size)
