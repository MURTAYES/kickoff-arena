// KickOff Arena — Logo Design Brief (docx)
// Cover: validated recipe R1 (Pure Paragraph Left) with the project's own brand palette.
/* eslint-disable @typescript-eslint/no-require-imports */
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  ImageRun, Header, Footer, PageNumber, NumberFormat,
  AlignmentType, HeadingLevel, WidthType, BorderStyle, ShadingType,
  TableLayoutType, SectionType,
} = require("docx");
const fs = require("fs");

// ---------------------------------------------------------------- palette (brand tokens)
const P = {
  bg: "10182B",            // navy — cover background
  titleColor: "FFFFFF",
  subtitleColor: "B8C2D4",
  metaColor: "93A0B8",
  footerColor: "68748C",
  accent: "A4DA2E",        // lime
  primary: "10182B",       // headings on white
  body: "1F2735",
  secondary: "5A6577",
  pink: "F02475",
  surface: "F4F7EC",       // lime-tinted box
  surfaceLine: "D9E6C0",
  tblHeaderBg: "10182B",
  tblHeaderText: "FFFFFF",
  tblInner: "D9DEE8",
};

const NB = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const noBorders = { top: NB, bottom: NB, left: NB, right: NB };
const allNoBorders = { top: NB, bottom: NB, left: NB, right: NB, insideHorizontal: NB, insideVertical: NB };

// ---------------------------------------------------------------- helpers (per design-system.md)
function estimateTextWidth(text, pt) {
  let w = 0;
  for (const ch of text) w += /[\u4e00-\u9fff]/.test(ch) ? pt * 20 : pt * 11;
  return w;
}

function splitTitleLinesLatin(title, maxWidthTwips, pt) {
  const words = title.split(/\s+/);
  const lines = [];
  let cur = "";
  for (const word of words) {
    const probe = cur ? cur + " " + word : word;
    if (estimateTextWidth(probe, pt) <= maxWidthTwips || !cur) cur = probe;
    else { lines.push(cur); cur = word; }
  }
  if (cur) lines.push(cur);
  // orphan prevention: merge a very short last line into the previous one
  if (lines.length > 1 && lines[lines.length - 1].length <= 3) {
    const last = lines.pop();
    lines[lines.length - 1] += " " + last;
  }
  return lines;
}

function calcTitleLayout(title, maxWidthTwips, preferredPt = 40, minPt = 24) {
  let titlePt = preferredPt;
  let lines = splitTitleLinesLatin(title, maxWidthTwips, titlePt);
  while (titlePt >= minPt && lines.length > 3) {
    titlePt -= 2;
    lines = splitTitleLinesLatin(title, maxWidthTwips, titlePt);
  }
  return { titlePt, titleLines: lines };
}

function calcCoverSpacing(params) {
  const {
    titleLineCount = 1, titlePt = 36, hasSubtitle = false,
    hasEnglishLabel = false, metaLineCount = 0,
    fixedHeight = 800, pageHeight = 16838,
    marginTop = 0, marginBottom = 0,
  } = params;
  const SAFETY = 1200;
  const usableHeight = pageHeight - marginTop - marginBottom - SAFETY;
  const titleHeight = titleLineCount * (titlePt * 23 + 200);
  const subtitleHeight = hasSubtitle ? (12 * 23 + 600) : 0;
  const englishLabelHeight = hasEnglishLabel ? (9 * 23 + 600) : 0;
  const metaHeight = metaLineCount * (10 * 23 + 100);
  const implicitParaHeight = 3 * 300;
  const contentHeight = titleHeight + subtitleHeight + englishLabelHeight +
                        metaHeight + fixedHeight + implicitParaHeight;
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

// ---------------------------------------------------------------- cover (Recipe R1)
function buildCoverR1(config) {
  const Pal = config.palette;
  const padL = 1200, padR = 800;
  const availableWidth = 11906 - padL - padR - 300;
  const { titlePt, titleLines } = calcTitleLayout(config.title, availableWidth, 40, 24);
  const titleSize = titlePt * 2;

  const spacing = calcCoverSpacing({
    titleLineCount: titleLines.length, titlePt,
    hasSubtitle: !!config.subtitle, hasEnglishLabel: !!config.englishLabel,
    metaLineCount: (config.metaLines || []).length,
    fixedHeight: 400,
  });

  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: Pal.accent, space: 12 };
  const children = [];

  children.push(new Paragraph({ spacing: { before: spacing.topSpacing } }));

  if (config.englishLabel) {
    children.push(new Paragraph({
      indent: { left: padL, right: padR }, spacing: { after: 500 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: Pal.accent, space: 8 } },
      children: [new TextRun({ text: config.englishLabel.split("").join("  "),
        size: 18, color: Pal.accent, font: { ascii: "Calibri", eastAsia: "SimHei" }, characterSpacing: 40 })],
    }));
  }

  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: "atLeast" },
      children: [new TextRun({ text: titleLines[i], size: titleSize, bold: true,
        color: Pal.titleColor, font: { eastAsia: "SimHei", ascii: "Arial" } })],
    }));
  }

  if (config.subtitle) {
    children.push(new Paragraph({
      indent: { left: padL }, spacing: { after: 800 },
      children: [new TextRun({ text: config.subtitle, size: 24, color: Pal.subtitleColor,
        font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }));
  }

  for (const line of (config.metaLines || [])) {
    children.push(new Paragraph({
      indent: { left: padL + 200 }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({ text: line, size: 24, color: Pal.metaColor,
        font: { eastAsia: "Microsoft YaHei", ascii: "Arial" } })],
    }));
  }

  children.push(new Paragraph({ spacing: { before: spacing.bottomSpacing } }));

  children.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: Pal.accent, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: config.footerLeft || "", size: 16, color: Pal.footerColor, font: { ascii: "Arial" } }),
      new TextRun({ text: "                                        " }),
      new TextRun({ text: config.footerRight || "", size: 16, color: Pal.footerColor, font: { ascii: "Arial" } }),
    ],
  }));

  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: "exact" },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: Pal.bg }, borders: noBorders,
        children,
      })],
    })],
  })];
}

// ---------------------------------------------------------------- body builders
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    keepNext: true,
    spacing: { before: 360, after: 160, line: 312 },
    children: [new TextRun({ text, bold: true, size: 30, color: P.primary,
      font: { ascii: "Calibri", eastAsia: "SimHei" } })],
  });
}

function body(text, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: opts.after !== undefined ? opts.after : 120 },
    children: [new TextRun({ text, size: 22, color: P.body, font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })],
  });
}

function bodyRuns(runs, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: opts.after !== undefined ? opts.after : 120 },
    children: runs,
  });
}

function run(text, extra = {}) {
  return new TextRun(Object.assign({ text, size: 22, color: P.body,
    font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } }, extra));
}

function bullet(text) {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { line: 312, after: 60 },
    children: [new TextRun({ text, size: 22, color: P.body, font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })],
  });
}

function tableTitle(text) {
  return new Paragraph({
    keepNext: true,
    spacing: { before: 120, after: 100, line: 312 },
    children: [new TextRun({ text, bold: true, size: 21, color: P.secondary,
      font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })],
  });
}

function dataTable(headers, rows, widths) {
  const mk = (text, isHeader, w, i) => new TableCell({
    width: { size: w, type: WidthType.PERCENTAGE },
    shading: isHeader ? { type: ShadingType.CLEAR, fill: P.tblHeaderBg } : undefined,
    margins: { top: 80, bottom: 80, left: 140, right: 140 },
    children: [new Paragraph({
      spacing: { line: 312 },
      children: [new TextRun({ text, bold: isHeader, size: 20,
        color: isHeader ? P.tblHeaderText : P.body,
        font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })],
    })],
  });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: P.accent },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: P.accent },
      left: NB, right: NB,
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: P.tblInner },
      insideVertical: NB,
    },
    rows: [
      new TableRow({ tableHeader: true, cantSplit: true,
        children: headers.map((t, i) => mk(t, true, widths[i], i)) }),
      ...rows.map(r => new TableRow({ cantSplit: true,
        children: r.map((t, i) => mk(t, false, widths[i], i)) })),
    ],
  });
}

// ---------------------------------------------------------------- image (aspect preserved: 2040x1570)
const imgPath = "/home/z/my-project/download/logo/kickoff-arena-logo-preview.png";
const imgBuf = fs.readFileSync(imgPath);
const IMG_W = 2040, IMG_H = 1570;
const dispW = 540;
const dispH = Math.round(dispW * IMG_H / IMG_W); // 415

// ---------------------------------------------------------------- body content
const bodyChildren = [];

// 1
bodyChildren.push(h1("1. Project Snapshot"));
bodyChildren.push(body("KickOff Arena is a five-a-side football turf booking platform for Dhaka, Bangladesh. Guests pick a slot on a live availability grid, hold it, and pay in BDT through a bold reservation popup; turf owners run the business from a separate dashboard with revenue charts, a receipt-style schedule board, expenses and reports. The visual language of the product is already fixed: a flat, lime-on-navy sport dashboard with scoreboard-style microcopy (BOOK. HOLD. PAY. GOAL. PAID.) and zero tolerance for generic template decoration."));
bodyChildren.push(body("The logo is the front door of that world. It must read as floodlit street football with a product-grade finish: energetic and athletic, but engineered and flat, closer to a night-league team crest or an EA FC broadcast graphic than to a corporate consulting mark or a playful cartoon badge."));

// 2
bodyChildren.push(h1("2. Brand Personality"));
bodyChildren.push(body("Six words define the personality: athletic, fast, floodlit, confident, flat, engineered. The brand speaks in scoreboard language — short, uppercase, punctuated. Its reference points are modern football broadcast graphics, esports team crests and contemporary sports-dashboard interfaces, filtered through the street-football culture of Dhaka."));
bodyChildren.push(body("The mark should feel like it belongs on a jersey, a floodlit gate sign and a phone home-screen at the same time. It must never feel corporate-dull, never playful-childish, and never decorative for its own sake. If a proposed concept needs a gradient or a glow to look alive, it is the wrong concept."));

// 3
bodyChildren.push(h1("3. Audience and Placement"));
bodyChildren.push(body("The audience is split: players aged roughly 16 to 30 who book night slots from their phones, and turf owners who monitor the business daily. Both see the logo constantly, in very different sizes and contexts."));
bodyChildren.push(body("Concretely, the logo lives as: the app icon and browser favicon at 16 to 64 px; the navbar wordmark inside the product; the header of printed receipts and booking confirmations; the owner dashboard entry; social media avatars and 1200 x 630 link-preview cards; the end card of promotional videos; and, later, physical applications such as gate signage and jersey crests. This is why the brief demands a mark that stays legible when tiny, works natively on dark navy as well as on white, and survives single-color printing."));

// 4
bodyChildren.push(h1("4. Color System"));
bodyChildren.push(body("The product UI already ships with these exact tokens, so the logo must match them hex-for-hex. Lime on navy is the signature pairing of the brand; pink is reserved for peak-energy moments and is always a small dose; white carries the ball and negative space. All fills are perfectly flat."));
bodyChildren.push(tableTitle("Table 1 — Brand color tokens (non-negotiable)"));
bodyChildren.push(dataTable(
  ["Token", "Hex", "Role in the logo", "Rules"],
  [
    ["Lime", "#A4DA2E", "Primary accent: pitch lines, wordmark tier 2, badge ring", "Never used as small text on white"],
    ["Navy", "#10182B", "Base: badge fill, wordmark tier 1 on light backgrounds", "Signature background color"],
    ["Pink", "#F02475", "Energy accent: kick trail, full-stop square", "Small doses only, max one element"],
    ["White", "#FFFFFF", "Ball, negative space, tier 1 on navy", "Pure white, never off-white"],
  ],
  [14, 14, 40, 32]
));
bodyChildren.push(body("There are no other colors. Gradients of any kind are excluded; if a tint is ever needed, it must be an opacity step of these four values, not a new hue.", { after: 160 }));

// 5
bodyChildren.push(h1("5. Style and Typography Direction"));
bodyChildren.push(body("Recommended construction: a geometric badge built from top-down pitch geometry — boundary rectangle, halfway line, centre circle, corner arcs — with a football on the centre spot, optionally energized by a small motion accent such as a pink kick trail. Around it, a stacked wordmark in condensed bold capitals with a slight forward shear (8 to 12 degrees) that gives the letterforms broadcast-graphics speed."));
bodyChildren.push(body("Typography direction: a condensed bold grotesque from the Oswald / Archivo Narrow / Nimbus Sans Narrow class, set ALL-CAPS in two tiers. Tier one (KICKOFF) is tight and dominant; tier two (ARENA) is tracked wider, set in lime on dark backgrounds, and may be followed by a small pink square used as a full stop. Stroke weights stay even and optically balanced; counters stay open so the wordmark survives embossing, engraving and one-color print."));
bodyChildren.push(body("Every proposal must pass the silhouette test: rendered as a single flat black shape on white, with no color at all, the mark and wordmark must still be instantly recognizable."));

// 6
bodyChildren.push(h1("6. Hard No's (Anti-Slop Rules)"));
bodyChildren.push(body("The following are outright rejections, not preferences. A concept containing any of them is discarded without further review:"));
bodyChildren.push(bullet("No gradients anywhere — including gradient text, gradient badges and glossy highlights."));
bodyChildren.push(bullet("No purple-blue AI-slop palettes; the palette in Table 1 is exhaustive."));
bodyChildren.push(bullet("No glassmorphism, frosted blur, inner glow or neon glow."));
bodyChildren.push(bullet("No 3D bevels, extrusion, skeuomorphic stitching or drop shadows."));
bodyChildren.push(bullet("No stock clip-art footballs, generic swooshes or watermark-style silhouettes."));
bodyChildren.push(bullet("No emoji, no mascots, no cartoon faces."));
bodyChildren.push(bullet("No script, rounded-childish or thin-weight fonts; the wordmark is always bold condensed caps."));
bodyChildren.push(bullet("No busy detail that dies at 16 px (tiny stars, text rings, fine gradients of tone)."));
bodyChildren.push(bullet("No Dribbble-template badge layouts; the composition must be specific to this brand."));
bodyChildren.push(bullet("No photographic elements; the logo is pure flat vector.", { after: 160 }));

// 7
bodyChildren.push(h1("7. Deliverables and File Naming"));
bodyChildren.push(body("The final delivery is a small, complete kit. Every SVG must have text converted to outlines so it renders identically everywhere with no font dependency, and all exports use the exact brand hex values."));
bodyChildren.push(tableTitle("Table 2 — Required assets"));
bodyChildren.push(dataTable(
  ["Asset", "Formats", "Notes"],
  [
    ["Mark only (badge/icon)", "SVG + PNG 512 / 192 / 64", "Must be legible at 16 px favicon size"],
    ["Vertical lockup", "SVG + PNG, dark and light variants", "Badge above two-tier wordmark"],
    ["Horizontal lockup", "SVG + PNG, dark and light variants", "Badge left of wordmark, for navbar and cards"],
    ["Social card", "PNG 1200 x 630", "Navy background, lockup plus tagline"],
    ["Source files", "Editable SVG (outlined)", "Flat vector only, no embedded rasters"],
  ],
  [30, 32, 38]
));
bodyChildren.push(body("File naming follows kickoff-arena-logo-* (for example kickoff-arena-logo-horizontal.svg, kickoff-arena-logo-mark-512.png), with -light suffixed variants for white backgrounds.", { after: 160 }));

// 8
bodyChildren.push(h1("8. Working Draft Baseline"));
bodyChildren.push(body("A functional draft already exists in this exact direction, produced in-house and shown below. Treat it as proof of direction, not final art: the designer is free to refine it — better letterforms, better ball construction, better proportions — or to propose alternatives, as long as every constraint in sections 4, 5 and 6 is respected."));
bodyChildren.push(new Paragraph({
  alignment: AlignmentType.CENTER,
  spacing: { before: 120, after: 60 },
  children: [new ImageRun({ data: imgBuf, transformation: { width: dispW, height: dispH }, type: "png" })],
}));
bodyChildren.push(new Paragraph({
  alignment: AlignmentType.CENTER,
  spacing: { after: 160, line: 312 },
  children: [new TextRun({ text: "Figure 1 — Current working draft: badge mark, vertical and horizontal lockups, dark and light variants", size: 19, color: P.secondary,
    font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })],
}));

// 9
bodyChildren.push(h1("9. Copy-Paste Design Prompt"));
bodyChildren.push(body("The distilled brief below can be sent to the designer verbatim, or pasted into any AI design tool as-is. Everything else in this document is the rationale behind it; if the prompt and the document ever conflict, sections 4 to 6 win."));

const promptText = "Design a primary logo for KickOff Arena, a five-a-side football turf booking platform based in Dhaka, Bangladesh. Players book floodlit night slots on artificial turf; the product is a bold, flat, sport-dashboard interface with scoreboard-style uppercase microcopy. Create a geometric badge mark built from top-down pitch geometry (boundary lines, halfway line, centre circle, corner arcs) with a football on the centre spot, paired with a stacked wordmark in condensed bold ALL-CAPS with a slight forward italic shear: KICKOFF tight and dominant, ARENA tracked wide beneath it, optionally closed by a small pink square full stop. Use exactly four flat colors: lime #A4DA2E and navy #10182B as the signature pairing, pink #F02475 as a single small high-energy accent, white for the ball and negative space. Strictly no gradients, no gradient text, no purple-blue palettes, no glassmorphism, no shadows, no 3D, no clip-art, no emoji, no swooshes. The mark must stay recognizable at 16 px favicon size, work on navy and on white backgrounds, survive single-color printing on receipts, and feel like a night-league team crest with broadcast-graphic energy. Deliver: mark-only icon, vertical and horizontal lockups in dark-background and light-background variants, a 1200 x 630 social card, and editable SVG sources with all text converted to outlines, plus PNG exports at 512, 192 and 64 px.";

bodyChildren.push(new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  borders: {
    top: NB, bottom: NB, right: NB,
    left: { style: BorderStyle.SINGLE, size: 18, color: P.accent },
    insideHorizontal: NB, insideVertical: NB,
  },
  rows: [new TableRow({
    cantSplit: true,
    children: [new TableCell({
      shading: { type: ShadingType.CLEAR, fill: P.surface },
      margins: { top: 160, bottom: 160, left: 220, right: 220 },
      children: [new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { line: 312 },
        children: [new TextRun({ text: promptText, size: 21, color: P.body,
          font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })],
      })],
    })],
  })],
}));

bodyChildren.push(body("When reviewing proposals, score them against three gates only: color fidelity to Table 1, the anti-slop rules in section 6, and the 16 px legibility test. A concept that passes all three gates and carries the night-league energy of section 2 is a winning concept.", { after: 0 }));

// ---------------------------------------------------------------- document
const doc = new Document({
  styles: {
    default: {
      document: {
        run: { font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" }, size: 22, color: P.body },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: { ascii: "Calibri", eastAsia: "SimHei" }, size: 30, bold: true, color: P.primary },
        paragraph: { spacing: { before: 360, after: 160, line: 312 } },
      },
    },
  },
  sections: [
    {
      properties: {
        page: { size: { width: 11906, height: 16838 }, margin: { top: 0, bottom: 0, left: 0, right: 0 } },
      },
      children: buildCoverR1({
        title: "Logo Design Brief",
        subtitle: "What kind of logo suits KickOff Arena — and exactly how to build it",
        englishLabel: "KICKOFF ARENA",
        metaLines: [
          "Project: KickOff Arena — five-a-side turf booking (Dhaka, BDT)",
          "Audience: Players 16-30 · Turf owners and operators",
          "Prepared by: KickOff Arena product team",
          "Date: November 21, 2026 · Version 1.0",
        ],
        footerLeft: "KICKOFF ARENA",
        footerRight: "BRAND AND IDENTITY · V1.0",
        palette: P,
      }),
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
      headers: {
        default: new Header({
          children: [new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: "KickOff Arena — Logo Design Brief", size: 16, color: P.secondary,
              font: { ascii: "Calibri", eastAsia: "Microsoft YaHei" } })],
          })],
        }),
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: P.secondary,
              font: { ascii: "Calibri" } })],
          })],
        }),
      },
      children: bodyChildren,
    },
  ],
});

Packer.toBuffer(doc).then(buf => {
  fs.writeFileSync("/home/z/my-project/download/kickoff-arena-logo-design-brief.docx", buf);
  console.log("DOCX written:", buf.length, "bytes");
});
