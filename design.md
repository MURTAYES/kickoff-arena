# KickOff Arena — "FC27 AUTHENTIC" Design System

> Extracted 1:1 from the live EA SPORTS FC 27 official site
> (ea.com/games/ea-sports-fc/fc-27) — real CSS bundles, real font files,
> real pixel-sampled colors from the reference screenshots.
> Every visual decision on the landing page must trace back to this file.

---

## 0. Provenance (how these values were obtained)

- Font stylesheet fetched from the site: `https://www.ea.com/fonts/fc-27/fonts.css`
  → three custom **Cruyff Sans** faces (named after Johan Cruyff):
  `cruyffsansregular` (Condensed Regular 400), `cruyffsanscondensed`
  (Condensed Medium 500), `cruyffsansexpanded` (Expanded Heavy 900).
- Body font: EA's own **ElectronicArts Text** (Regular/Bold woff2 served from
  `/fonts/ElectronicArts/`). All six woff2 files are vendored in `public/fonts/`.
- Type scale + line-heights + letter-spacing taken verbatim from the site's
  `fc-27_font_tokens` CSS block (D1–D3, H1–H6 tokens below).
- Colors pixel-sampled from the user's three reference screenshots and
  cross-checked against the site's `--drop-color-*` tokens:
  signature green `#07F468` (button fill + hero facets + accent text),
  page dark `#151616`, band grey `#3F403F`, footer `#2A2B2A`,
  header navy-black `#171A29`, light ink `#E7E7E3`, muted `#AFAFAF`.

---

## 1. Design Philosophy & Vibe

1. **The World's Game, flat and loud.** FC27's site is near-black flat canvas
   (`#151616`) with hairline-separated full-bleed bands, huge white expanded
   uppercase headlines and ONE electric green (`#07F468`) carrying every
   interactive affordance. No gradients on surfaces, no mega shadows, no
   glassmorphism — flatness IS the craft.
2. **Faceted geometry.** Angular clip-path polygons slice through green bands
   and hero backdrops — always flat solid greens at two or three values
   (`#07F468`, `#1CF575`, `#97FCC1`), never gradients.
3. **Type does the hierarchy.** Expanded-Heavy 900 caps for display headlines;
   Condensed 400 caps with `2.5px` tracking for labels/nav/kickers; small calm
   EA-Text body. Three voices, nothing else.
4. **Buttons are tools, not toys.** Small radius (`4px`), flat fill, bold
   sentence-case labels, darker-solid press states. Outline variant = 1px
   light border on transparent.
5. **Motion feel.** Fast and confident: 0.2–0.45s ease-out entrances, no
   bouncing scale hovers on buttons (color swap only), marquee + reveal
   animations stay subtle.

## 2. Color System

| Token | Hex | Usage |
| --- | --- | --- |
| `--fc-green` | `#07F468` | Signature green — CTAs, accent text, eyebrows, active states, marquee diamonds |
| `--fc-green-hover` | `#0AB751` | Solid button hover/pressed (site-verified darker green) |
| `--fc-green-soft` | `#1CF575` | Facet slice variant (features-page hero green) |
| `--fc-green-pale` | `#97FCC1` | Lightest facet slice / subtle tint fills |
| `--fc-bg` | `#151616` | Page canvas + section bands (dominant dark) |
| `--fc-black` | `#0C0C0C` | Deepest band (hero backdrop, image Wells) |
| `--fc-band` | `#3F403F` | Alternate band grey ("STEP INTO THE GROUNDS" band) |
| `--fc-footer` | `#2A2B2A` | Footer background |
| `--fc-header` | `#171A29` | Global header navy-black (ea.com masthead) |
| `--fc-ink` | `#E7E7E3` | Primary text (EA neutral-50 family) |
| `--fc-ink-dim` | `#AFAFAF` | Secondary text |
| `--fc-ink-faint` | `#8C8D8A` | Tertiary/legal text |
| `--fc-line` | `rgba(255,255,255,0.10)` | Hairline borders everywhere |
| Live/danger (3D scene HUD only) | unchanged | The match scene keeps its own palette |

Semantic: green = action/live-positive; black `#0C0C0C` = premium surfaces on
green bands; white = text on dark; dark text `#0C0C0C` on green bands.

## 3. Typography

Vendored faces (public/fonts/, loaded via `src/app/fc27.css`):

| Family | File | Weight | Role |
| --- | --- | --- | --- |
| `cruyffsansexpanded` | CruyffSansExpanded-Heavy.woff2 | 900 | Display headlines (H1/H2 mega caps) |
| `cruyffsansregular` | CruyffSansCondensed-Regular.woff2 | 400 | Nav, eyebrows, card titles, labels |
| `cruyffsanscondensed` | CruyffSansCondensed-Medium.woff2 | 500 | Button labels, emphasized labels |
| `electronicartstext` | ElectronicArtsText-Regular/Bold.woff2 | 400/700 | Body copy, FAQ answers |

Site-verbatim rules (from `fc-27_font_tokens`):

- **Display**: uppercase, weight 900, `line-height:120%`, `letter-spacing:0`.
  D1 50px · D2 44px · D3 38px (desktop xl).
- **Headings/labels**: uppercase, weight 400, `line-height:120%`,
  `letter-spacing:2.5px`. H1 36 · H2 30 · H3 24 · H4 22 · H5 20 · H6 18.
- **Body**: EA Text 400, `line-height:140%`, letter-spacing 0; sizes 14–16px.
- **Buttons**: bold, `line-height:100%`, sentence case ("Sign in", "Buy Now").
- ৳ taka sign: EA Text has no Bengali glyph → fallback chain always ends in
  `Noto Sans Bengali`.

## 4. Spacing, Grid, Radius, Elevation

- Container: full-bleed bands; content `max-w-6xl/7xl`, gutters `px-4 sm:px-6`.
- Section rhythm: generous vertical padding (`pt-20 pb-16` desktop), hairline
  `border-top` between bands instead of shadows.
- Radius scale (site tokens 1/2/4px): buttons + inputs `4px`, cards `4px`,
  images `0–4px`. The old 1.25rem+ rounded personality is GONE on landing.
- Elevation: flat. No shadows except floating overlays (booking popup, dock).
- Facet polygons: `clip-path: polygon(...)` solid fills, 8–24deg skews.

## 5. Component Patterns

- **Header**: solid `#171A29` bar, full width, logo far left, condensed caps
  nav links, small green solid button far right. Scrolled: same fill + bottom
  hairline. (FC27 "Sign in" pattern.)
- **Primary button (`.btn-fc`)**: `#07F468` fill, `#0C0C0C` bold label,
  radius 4px, height 40–56px, hover `#0AB751`, active pressed.
- **Outline button (`.btn-fc-outline`)**: transparent, 1px `rgba(255,255,255,0.65)`
  border, `#E7E7E3` label, hover `rgba(255,255,255,0.12)` fill.
- **On-green button (`.btn-fc-dark`)**: `#0C0C0C` fill, white label (FC27's
  "black on green" band pattern).
- **Eyebrow (`.fc-eyebrow`)**: condensed 400 caps, 13px, tracking 2.5px,
  green `#07F468`, with short green rule before text (site's label pattern).
- **Cards**: flat `#1E1F1E`-family surface or image-top tiles, 4px radius,
  hairline border, condensed caps title, EA-Text body, no hover lift —
  border brightens only.
- **Stat numbers**: expanded 900, green; labels condensed caps grey.
- **Footer**: `#2A2B2A`, hairline rows, condensed caps link row, legal line
  in `#8C8D8A`.

## 6. Signature Details

1. Green faceted hero slices behind/around content (thin angular ribbons).
2. Marquee strip: dark band, condensed caps items, green `◆` separators.
3. Green hairline scroll-progress bar at the very top (was lime gradient).
4. Section headings CENTERED expanded mega caps (FC27 "FEATURES"/"NEWS"
   pattern) with grey EA-Text subline under.
5. Buttons never bounce — flat color press only. Cards never tilt.
6. The 3D match scene keeps its own HUD/palette untouched (it IS the content).
