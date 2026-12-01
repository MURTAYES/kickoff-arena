// KickOff Arena — FC Trailer Production Plan & Script (.docx)
// R1 cover (DS-1 Deep Sea) + TOC + body. English document.
/* eslint-disable @typescript-eslint/no-require-imports */
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  Header, Footer, PageNumber, NumberFormat, AlignmentType, HeadingLevel,
  WidthType, BorderStyle, ShadingType, SectionType, TableOfContents,
  PageBreak, TableLayoutType,
} = require("docx");
const fs = require("fs");

// ---------- palette (DS-1 Deep Sea) ----------
const PAL = {
  bg: "0B1C2C", accent: "529286",
  cover: { titleColor: "FFFFFF", subtitleColor: "B0B8C0", metaColor: "90989F", footerColor: "687078" },
  table: { headerBg: "529286", headerText: "FFFFFF", accentLine: "529286", innerLine: "BECFCC", surface: "E8ECEB" },
  h1: "0B1C2C", h2: "2F6E64", body: "1A2430", secondary: "5B6B7D",
};

const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: NB, bottom: NB, left: NB, right: NB };
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB, insideHorizontal: NB, insideVertical: NB };

const EN = { ascii: "Times New Roman", eastAsia: "SimHei" };
const EN2 = { ascii: "Times New Roman", eastAsia: "Microsoft YaHei" };

// ---------- cover helpers (from design-system.md) ----------
function splitTitleLines(title, charsPerLine) {
  if (title.length <= charsPerLine) return [title];
  const breakAfter = new Set([..."，。、；：！？", ..."的与和及之在于为", ..."-_—–·/", ..." \t"]);
  const lines = [];
  let remaining = title;
  while (remaining.length > charsPerLine) {
    let breakAt = -1;
    for (let i = charsPerLine; i >= Math.floor(charsPerLine * 0.6); i--) {
      if (i < remaining.length && breakAfter.has(remaining[i - 1])) { breakAt = i; break; }
    }
    if (breakAt === -1) {
      const limit = Math.min(remaining.length, Math.ceil(charsPerLine * 1.3));
      for (let i = charsPerLine + 1; i < limit; i++) {
        if (breakAfter.has(remaining[i - 1])) { breakAt = i; break; }
      }
    }
    if (breakAt === -1) breakAt = charsPerLine;
    lines.push(remaining.slice(0, breakAt).trim());
    remaining = remaining.slice(breakAt).trim();
  }
  if (remaining) lines.push(remaining);
  if (lines.length > 1 && lines[lines.length - 1].length <= 2) {
    const last = lines.pop();
    lines[lines.length - 1] += last;
  }
  return lines;
}

function calcTitleLayout(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  // English chars are ~half CJK width; use pt*11 per char
  const charsPerLine = (pt) => Math.floor(maxWidthTwips / (pt * 11));
  let titlePt = preferredPt, lines;
  while (titlePt >= minPt) {
    const cpl = charsPerLine(titlePt);
    if (cpl < 2) { titlePt -= 2; continue; }
    lines = splitTitleLines(title, cpl);
    if (lines.length <= 3) break;
    titlePt -= 2;
  }
  if (!lines || lines.length > 3) {
    lines = splitTitleLines(title, charsPerLine(minPt));
    titlePt = minPt;
  }
  return { titlePt, titleLines: lines };
}

function calcCoverSpacing(params) {
  const { titleLineCount = 1, titlePt = 36, hasSubtitle = false, hasEnglishLabel = false,
    metaLineCount = 0, fixedHeight = 800, pageHeight = 16838, marginTop = 0, marginBottom = 0 } = params;
  const SAFETY = 1200;
  const usableHeight = pageHeight - marginTop - marginBottom - SAFETY;
  const titleHeight = titleLineCount * (titlePt * 23 + 200);
  const subtitleHeight = hasSubtitle ? (12 * 23 + 600) : 0;
  const englishLabelHeight = hasEnglishLabel ? (9 * 23 + 600) : 0;
  const metaHeight = metaLineCount * (10 * 23 + 100);
  const implicitParaHeight = 3 * 300;
  const contentHeight = titleHeight + subtitleHeight + englishLabelHeight + metaHeight + fixedHeight + implicitParaHeight;
  const remainingSpace = usableHeight - contentHeight;
  const safeRemaining = Math.max(remainingSpace, 400);
  const FOOTER_MIN = 800;
  const rawTop = Math.floor(safeRemaining * 0.45);
  const rawBottom = Math.floor(safeRemaining * 0.45);
  const bottomSpacing = Math.max(rawBottom, FOOTER_MIN);
  const topSpacing = Math.max(rawTop - Math.max(0, FOOTER_MIN - rawBottom), 400);
  const midSpacing = Math.max(safeRemaining - topSpacing - bottomSpacing, 0);
  return { topSpacing, midSpacing, bottomSpacing };
}

function buildCoverR1(config) {
  const P = config.palette;
  const padL = 1200, padR = 800;
  const availableWidth = 11906 - padL - padR - 300;
  const { titlePt, titleLines } = calcTitleLayout(config.title, availableWidth, 40, 24);
  const titleSize = titlePt * 2;
  const spacing = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!config.subtitle, hasEnglishLabel: !!config.englishLabel,
    metaLineCount: (config.metaLines || []).length, fixedHeight: 400,
  });
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: P.accent, space: 12 };
  const children = [];
  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }));
  if (config.englishLabel) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: P.accent, space: 8 } },
      children: [new TextRun({ text: config.englishLabel.split("").join("  "),
        size: 18, color: P.accent, font: { ascii: "Calibri", eastAsia: "SimHei" }, characterSpacing: 40 })],
    }));
  }
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: titleLines[i], size: titleSize, bold: true,
        color: P.cover.titleColor, font: { eastAsia: "SimHei", ascii: "Arial" } })],
    }));
  }
  if (config.subtitle) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 800 },
      children: [new TextRun({ text: config.subtitle, size: 24, color: P.cover.subtitleColor,
        font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }));
  }
  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      indent: { left: padL + 200, right: padR }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({ text: line, size: 24, color: P.cover.metaColor,
        font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }));
  }
  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }));
  children.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: P.accent, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: config.footerLeft || "", size: 16, color: P.cover.footerColor, font: { ascii: "Arial" } }),
      new TextRun({ text: "                                        " }),
      new TextRun({ text: config.footerRight || "", size: 16, color: P.cover.footerColor, font: { ascii: "Arial" } }),
    ],
  }));
  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: P.bg }, borders: noBorders,
        children,
      })],
    })],
  })];
}

// ---------- body helpers ----------
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 360, after: 160, line: 312 },
    children: [new TextRun({ text, bold: true, size: 32, color: PAL.h1, font: EN })],
  });
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120, line: 312 },
    children: [new TextRun({ text, bold: true, size: 28, color: PAL.h2, font: EN })],
  });
}
function body(text, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: 120 },
    children: [new TextRun({ text, size: 24, color: PAL.body, font: EN2, ...opts })],
  });
}
function bodyRuns(runs) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: 120 },
    children: runs.map(r => new TextRun({ size: 24, color: PAL.body, font: EN2, ...r })),
  });
}
function tableTitle(text) {
  return new Paragraph({
    keepNext: true,
    spacing: { before: 160, after: 80, line: 312 },
    children: [new TextRun({ text, bold: true, size: 21, color: PAL.h2, font: EN2 })],
  });
}
function cell(text, { header = false, w = 20, fill = null, boldTxt = false } = {}) {
  return new TableCell({
    children: [new Paragraph({
      spacing: { line: 276 },
      children: [new TextRun({
        text, size: header ? 21 : 20, bold: header || boldTxt,
        color: header ? PAL.table.headerText : PAL.body, font: EN2,
      })],
    })],
    shading: header
      ? { type: ShadingType.CLEAR, fill: PAL.table.headerBg }
      : (fill ? { type: ShadingType.CLEAR, fill } : undefined),
    margins: { top: 60, bottom: 60, left: 120, right: 120 },
    width: { size: w, type: WidthType.PERCENTAGE },
  });
}
function dataTable(headers, rows, widths) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 2, color: PAL.table.accentLine },
      bottom: { style: BorderStyle.SINGLE, size: 2, color: PAL.table.accentLine },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: PAL.table.innerLine },
      insideVertical: NB,
    },
    rows: [
      new TableRow({
        tableHeader: true, cantSplit: true,
        children: headers.map((t, i) => cell(t, { header: true, w: widths[i] })),
      }),
      ...rows.map((r, ri) => new TableRow({
        cantSplit: true,
        children: r.map((t, i) => cell(t, { w: widths[i], fill: ri % 2 ? PAL.table.surface : null })),
      })),
    ],
  });
}

function pageFooter() {
  return new Footer({ children: [new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: PAL.secondary, font: EN2 })],
  })]});
}
function pageHeader() {
  return new Header({ children: [new Paragraph({
    alignment: AlignmentType.RIGHT,
    border: { bottom: { style: BorderStyle.SINGLE, size: 2, color: PAL.table.innerLine, space: 4 } },
    children: [new TextRun({ text: "KickOff Arena FC Trailer — Production Plan & Script", size: 16, color: PAL.secondary, font: EN2 })],
  })]});
}

// ---------- content ----------
const shotRows = [
  ["0:00–3.7", "1–2", "Logo card", "Slow push-in, 1.0 to 1.07", "KICKOFF ARENA / 5-A-SIDE DHAKA", "Sub-bass logo hits, crowd fade-in"],
  ["3.7–7.5", "3–4", "Stadium b-roll", "Dolly-in 1.0 to 1.17", "—", "Crowd swell, riser, pulse kicks enter"],
  ["7.5–9.3", "5", "Ball hero close-up", "Push-in 1.0 to 1.16", "THE LAST LINE / NO GIVEAWAYS.", "Impact, low breath, drums silent"],
  ["9.3–9.8", "6a", "Spain kit card", "Punch 1.06 to 1.10", "SPAIN / MATCHDAY KIT", "Saw stab + impact"],
  ["9.8–11.25", "6b", "France kit card", "Punch 1.06 to 1.10", "FRANCE / MATCHDAY KIT", "Saw stab + impact"],
  ["11.25–13.1", "7", "Arena wide (dark)", "Push-in 1.0 to 1.16", "GOOOAL. / TOP BINS 81:53", "Chord slam, boom"],
  ["13.1–15.0", "8", "Ticker + stats bar", "Pan right at 1.14", "2,400+ SLOTS. EVERY MONTH.", "Kick pulse, snare roll starts"],
  ["15.0–16.9", "9", "Booking flow card", "Push-in 1.0 to 1.12", "BOOK IN 60 SECONDS.", "Riser 2 bars into drop"],
  ["16.9–18.75", "10", "Reserve & Pay popup", "Punch 1.0 to 1.18", "RESERVE & PAY.", "DROP 1 + white flash"],
  ["18.75–20.6", "11", "Locked ticket close", "Push-in 1.0 to 1.13", "YOUR SLOT, LOCKED. / 7-MIN HOLD", "Kick + bass pattern"],
  ["20.6–22.5", "12", "Hold-to-pay popup", "Push-in 1.0 to 1.11", "HOLD. PAY.", "Clap backbeat"],
  ["22.5–24.4", "13", "Booking confirmed modal", "Punch 1.05 to 1.18", "BOOKED. / SMS + WHATSAPP", "Stab accent"],
  ["24.4–26.25", "14", "Mobile booking phone", "Push-in 1.0 to 1.10", "TURF IN YOUR POCKET.", "Groove continues"],
  ["26.25–28.1", "15", "Revenue radar", "Push-in 1.0 to 1.13", "OWN THE GAME.", "White flash, mid stab"],
  ["28.1–29.9", "16", "Bubble scatter", "Pan right at 1.15", "EVERY HOUR. EVERY BUBBLE.", "Hats build"],
  ["30.0–31.9", "17", "Collections treemap", "Punch 1.0 to 1.17", "WHERE THE MONEY SITS.", "DROP 2 + white flash"],
  ["31.9–35.6", "18–19", "Master schedule board", "Pan right at 1.12", "EVERY MATCH. ONE BOARD.", "Bigger drop, bass octave"],
  ["35.6–37.5", "20", "Paid ticket receipt", "Push-in 1.0 to 1.14", "PAID IN FULL. / BKASH", "Groove"],
  ["37.5–39.4", "21", "Payment-method bars", "Push-in 1.0 to 1.12", "REVENUE, VISIBLE.", "Mini riser"],
  ["39.4–41.25", "22", "CA reporting header", "Pull-back 1.16 to 1.0", "EXPORT THE PACK.", "Groove"],
  ["41.25–44.8", "23–24", "Mobile trio (hero, popup, dashboard)", "1-beat punches", "THE HOOK / TAP. HOLD. PLAY. / OWNER ON THE GO", "Accelerating snare roll, big riser"],
  ["44.8–46.7", "25", "Flash montage (6 cuts)", "0.5-beat punches", "Stadium, BOOKED., logo, flashes", "End-card impact slam"],
  ["46.7–55.8", "26–30", "End card", "Slow push 1.0 to 1.06, fade-out", "KICKOFF ARENA / BOOK YOUR SLOT.", "Outro pulse, crowd tail"],
];

const scriptRows = [
  ["Cold open", "Black frame, logo slams in with two sub-bass hits, kicker GULSHAN DHAKA 5-A-SIDE, pink rule, tagline THE TURF'S GAME"],
  ["The stadium", "Floodlit night arena b-roll, crowd bed swells, riser climbs two bars"],
  ["Hero breath", "Ball on floodlit turf; drums drop out for one bar; NO GIVEAWAYS."],
  ["Kit slams", "SPAIN and FRANCE cards hit alternate saw stabs at 0.94 s each"],
  ["The goal", "Pink GOOOAL. over the darkened 3D arena, scoreboard reading 81:53"],
  ["The service", "Ticker marquee and stats bar (2,400+ slots, 60s booking, 7-min hold, 4 rails)"],
  ["Booking drop", "RESERVE & PAY popup punches in exactly on drop 1; white flash accent"],
  ["The flow", "Locked ticket, hold-to-pay button, GOOOAL booking-confirmed modal in rhythm"],
  ["Owner mode", "Radar, scatter, treemap and payment bars framed as a stats broadcast"],
  ["The board", "Master schedule board owns two bars of drop 2; PAID IN FULL receipt close-up"],
  ["Pocket arena", "Three phone cards on 1-beat cuts: hero, popup, owner dashboard"],
  ["Finale", "Accelerating flash montage into the KICKOFF ARENA end card and BOOK YOUR SLOT."],
];

// ---------- assemble ----------
const coverConfig = {
  title: "KickOff Arena FC Trailer",
  subtitle: "Shooting plan, camera grammar and beat-synced script for the 55.8-second launch trailer",
  englishLabel: "PROMO VIDEO PRODUCTION",
  metaLines: [
    "Reference: EA SPORTS FC 27 Official Reveal Trailer (YouTube, July 2026)",
    "Deliverable: 1920 x 1080, 30 fps, H.264 + AAC, 55.8 s",
    "Music: original synthesized trailer score at 128 BPM",
    "Date: November 17, 2026",
  ],
  footerLeft: "KICKOFF ARENA · GULSHAN, DHAKA",
  footerRight: "NOVEMBER 2026",
  palette: PAL,
};

const bodyChildren = [
  h1("1. Reference Analysis: The FC Reveal Trailer Grammar"),
  body("The reference edit is the EA SPORTS FC 27 Official Reveal Trailer published on the EA SPORTS FC YouTube channel on July 23, 2026. It follows the reveal formula EA has used across the FC era: a cold open built from darkness and stadium ambience, dramatic floodlit hero shots of the cover star, feature names slammed on screen as giant kinetic uppercase type, and an accelerating gameplay montage before the logo end card. The trailer's own marketing leans on short, declarative phrases such as THE WORLD'S GAME, and its structure is engineered so the first second already shows movement."),
  body("Three craft rules make it cinematic rather than promotional. First, audio drives the picture: the electronic score runs at a steady tempo and every cut lands on a beat, with risers climbing into drops and impact booms on every type slam. Second, typography is treated as a character: feature names appear full-frame, condensed and uppercase, held just long enough to read and then replaced by the next hit. Third, the cut rate accelerates: long atmospheric pushes early, then progressively shorter shots until the finale flashes feel like strobe cuts. A Creative Boom breakdown of the FC 26 campaign trailer by Uncommon describes the same qualities as cinematic swagger and a deliberate blur between imagination and game engine, which confirms this grammar is the studio's house style."),
  body("One practical rule from Red Bull's FC editing guide summarizes the discipline used here: hook viewers in the first second, cut out all dead time, and let the audio drive the pacing. The KickOff Arena trailer adopts all three: the logo appears within the first 40 frames, no shot lasts longer than two bars except the end card, and the entire 55.8-second edit is locked to a 128 BPM grid where one beat equals 0.469 seconds and one bar equals 1.875 seconds."),

  h1("2. Creative Translation to KickOff Arena"),
  body("The website already owns the ingredients an FC trailer needs. The programmatic 3D turf arena plays the stadium, complete with floodlight towers, corner flags, a live scoreboard and Spain and France kit players. The booking flow plays the gameplay: date picker, slot grid, the Reserve & Pay popup with its lime ticket, barcode stub, payment rails and the press-and-hold payment that resolves into a GOOOAL booking-confirmed card. The owner suite plays the stats broadcast: revenue radar, bubble scatter, collections treemap, payment-method bars, the master schedule board and CA reporting."),
  tableTitle("Table 1 — FC trailer element to KickOff Arena equivalent"),
  dataTable(
    ["FC 27 element", "KickOff Arena equivalent", "Where it appears"],
    [
      ["Night stadium, floodlights", "3D turf arena + floodlit stadium b-roll", "Bars 3–4, flash montage"],
      ["Cover-star hero shots", "Ball close-up, kit players, scoreboard", "Bars 5–7"],
      ["Feature type slams", "BOOK IN 60 SECONDS / RESERVE & PAY", "Bars 8–10"],
      ["Gameplay montage", "Booking flow and hold-to-pay sequence", "Bars 11–14"],
      ["Stats broadcast", "Radar, scatter, treemap, schedule board", "Bars 15–21"],
      ["End card with logo", "KICKOFF ARENA + BOOK YOUR SLOT.", "Bars 25–30"],
    ],
    [30, 42, 28]
  ),
  body("Colour discipline follows the product's own design tokens: navy 0B1C2C as the dark stage, lime A4DA2E for primary slams, pink F02475 for goal moments, and white for supporting type. The 3D hero frames are chroma-keyed off the lime page background and re-lit on a navy radial gradient, which converts bright product screenshots into night-stadium atmosphere without touching the product itself."),

  h1("3. Shot List, Camera and Transitions"),
  body("The edit contains 23 editorial cuts plus six flash frames inside the finale montage. Camera motion is built with ffmpeg zoompan on 2560 x 1440 stills rendered down to 1920 x 1080, which leaves headroom for pushes up to 1.18x without softening. Three motion archetypes are used: the dolly push-in (linear or eased for hero shots), the accelerating punch-in (power curve, ease 1.4 to 2.2, for slams and drops), and the horizontal pan for wide UI boards. Transitions are hard cuts on the beat grid; white flash frames of two frames each accent the three structural drops, and only the cold open and end card use fades."),
  tableTitle("Table 2 — Shot-by-shot edit grid (30 fps, 128 BPM)"),
  dataTable(
    ["Timecode", "Bars", "Shot", "Camera move", "On-screen type", "Sound cue"],
    shotRows,
    [12, 8, 18, 18, 24, 20]
  ),
  body("The finale montage at 44.8 s deserves a note: six shots of two to fourteen frames each (stadium, booked modal, white, logo, lime, ball) collapse the whole film into two seconds while the end-card impact lands at 45.0 s. This is the FC trailer's signature move of summarising the film as a flash before the logo resolves.", {}),

  h1("4. The Script"),
  body("The trailer runs without narration; every line is on-screen type and the voice is carried by the score and sound design. The script below is the beat-sheet the edit was built from — it doubles as the caption sheet for social cutdowns. All claims are the product's own: 60-second booking, 7-minute free hold, bKash and Nagad rails, SMS and WhatsApp receipts, and the Gulshan, Dhaka location."),
  tableTitle("Table 3 — Beat sheet and on-screen copy"),
  dataTable(
    ["Movement", "Content"],
    scriptRows,
    [22, 78]
  ),
  body("End card copy, in order: KICKOFF ARENA, GULSHAN · DHAKA · OPEN 6 AM – 11 PM, BOOK YOUR SLOT., and the footer line 60-SECOND BOOKING · 7-MIN FREE HOLD · BKASH & NAGAD. The card holds for nine seconds over an outro pulse and crowd tail, then fades to black.", {}),

  h1("5. Sound Design and Score"),
  body("The 56-second score was composed and rendered programmatically rather than licensed, so the edit owns it outright. It runs at 128 BPM in A minor and mirrors the picture: a cold-open drone with sub-bass logo hits, a crowd bed that swells under the stadium push, a two-bar breath for the ball hero, saw-chord stabs under the kit slams, a snare-roll build into drop 1 at 16.875 s, a second, bigger drop at 30.0 s, an accelerating riser into the 45.0 s impact, and a heartbeat outro under the end card. Kick, sub, saw stabs, hats, claps, risers, impacts and crowd noise are all synthesized; a sidechain pump at 0.469-second intervals keeps the bed breathing under the drops. Impact booms coincide with every type slam, and the mix peaks at full scale with a mean level of minus 12.5 dB LUFS-equivalent."),

  h1("6. Post-Production Pipeline and Delivery"),
  body("The pipeline is fully scripted and reproducible. Frames were captured with a headless browser at 2560 x 1440 (mobile at 390 x 844) and two atmospheric b-roll stills were generated for the stadium and ball shots. A Python compositor crops, chroma-keys and re-lights each shot onto navy stage canvases and draws the FC-style type cards with italic condensed uppercase, kickers, scanlines and corner ticks. An assembler then renders each shot as a zoompan segment, concatenates them on the beat grid, applies the grade (contrast 1.06, saturation 1.17, vignette, temporal film grain, light sharpen) and muxes the score with an audio fade at 53.3 s. The final master is 55.8 s, 36.8 MB at 5.3 Mbps with faststart for instant web playback."),
  tableTitle("Table 4 — Deliverables"),
  dataTable(
    ["File", "Purpose"],
    [
      ["kickoff-arena-fc-trailer.mp4", "Master trailer, 1920 x 1080 / 30 fps / 55.8 s"],
      ["kickoff-arena-trailer-poster.jpg", "End-card poster frame for embeds and thumbnails"],
      ["kickoff-arena-fc-trailer-share-copy.txt", "Post copy, captions and hashtags for social"],
    ],
    [42, 58]
  ),
  body("Suggested usage: the full 55.8-second cut for YouTube and the website, the 41.25–46.7 s finale block as a 5-second teaser loop for stories, and the booking-drop section (16.9–24.4 s) as a vertical cutdown for Reels and TikTok. Because every cut sits on the music grid, any middle section can be lifted without re-editing audio.", {}),
];

const doc = new Document({
  styles: {
    default: {
      document: {
        run: { font: EN2, size: 24, color: PAL.body },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: EN, size: 32, bold: true, color: PAL.h1 },
        paragraph: { spacing: { before: 360, after: 160, line: 312 }, outlineLevel: 0 },
      },
      heading2: {
        run: { font: EN, size: 28, bold: true, color: PAL.h2 },
        paragraph: { spacing: { before: 240, after: 120, line: 312 }, outlineLevel: 1 },
      },
    },
  },
  sections: [
    {
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: buildCoverR1(coverConfig),
    },
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 },
          pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN },
        },
      },
      footers: { default: pageFooter() },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 480, after: 360 },
          children: [new TextRun({ text: "Table of Contents", bold: true, size: 32, font: EN, color: PAL.h1 })],
        }),
        new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-3" }),
        new Paragraph({
          spacing: { before: 200 },
          children: [new TextRun({
            text: "Note: This Table of Contents is generated via field codes. To ensure page number accuracy after editing, please right-click the TOC and select \"Update Field.\"",
            italics: true, size: 18, color: "888888", font: EN2,
          })],
        }),
      ],
    },
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: { width: 11906, height: 16838 },
          margin: { top: 1440, bottom: 1440, left: 1701, right: 1417 },
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL },
        },
      },
      headers: { default: pageHeader() },
      footers: { default: pageFooter() },
      children: bodyChildren,
    },
  ],
});

Packer.toBuffer(doc).then(buf => {
  fs.writeFileSync("/home/z/my-project/download/kickoff-arena-fc-trailer-production-plan.docx", buf);
  console.log("docx written");
});
