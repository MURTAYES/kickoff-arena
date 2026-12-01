"use client";

/* eslint-disable react-hooks/immutability -- this file drives an imperative
   three.js game loop: the engine, floodlights, confetti and camera share one
   mutable control object that is written/read every frame. React Compiler's
   purity rules (meant for render state) don't apply to this WebGL channel. */

// WebGL hero scene — "Match Night", FC27 AUTHENTIC edition: a floodlit
// open-air cage inside a dark stadium bowl where two brand clubs — UTTARA FC
// (signature green) vs DHAKA XI (white with navy pinstripes) — actually play.
// The pitch is ringed by low bleacher stands (instanced silhouetted crowd,
// waving flags, cantilever roofs trimmed with a hairline of #07F468 LED) so
// the hero reads as a BROADCAST CAMERA looking into a venue, not a toy
// island. Four floodlight masts fire cool-white LED beams in a staggered
// flicker-on sequence; goals trigger confetti, a strobe, camera shake and a
// live FC27 score bug in the HUD. Every texture is generated procedurally on
// a <canvas> — no external assets.
// Design system: flat near-black canvas, signature green #07F468, navy
// #171A29, hairline borders, hot-pink accent — the FC27 palette end to end.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

/* three r183 deprecates THREE.Clock ("use THREE.Timer instead") — but the
   warning is printed by @react-three/fiber's internal loop, not by our code,
   and both libraries are already on their latest versions. Filter ONLY that
   exact message so the user's console stays clean; every other warning passes. */
if (typeof window !== "undefined") {
  const rawWarn = console.warn.bind(console);
  console.warn = (...args: unknown[]) => {
    const first = args[0];
    if (typeof first === "string" && first.includes("Clock: This module has been deprecated")) return;
    rawWarn(...args);
  };
}

/* ---------------- pitch / match constants ---------------- */

const PITCH = { hx: 2.85, hz: 2.0 }; // playable half extents (cage walls)
const GOAL = { lineX: 2.72, mouth: 0.6, height: 0.62, depth: 0.32 };
const BALL_R = 0.1;
const GRAVITY = 6.8;

const TEAM_COLORS = ["#e11d48", "#f2f4f8"]; // Uttara FC crimson vs Dhaka XI white
const TEAM_NAMES = ["UTTARA FC", "DHAKA XI"];

// formation anchors for team 0 (defends -x, attacks +x); team 1 mirrors x
const FORMATION: [number, number][] = [
  [-2.45, 0], // keeper — square on his line, in front of the goal frame
  [-1.55, -1.25], // defender L — wide channel
  [-1.55, 1.25], // defender R — wide channel
  [-0.55, -0.85], // attacker L
  [-0.45, 0.85], // attacker R
];

/* ---------------- procedural textures ---------------- */

function makePitchTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 704;
  const g = c.getContext("2d")!;
  // chalk inset from the carpet edge — the grass runoff a real venue leaves
  // between the touchline and the fence/floodlights (px)
  const ix = 90;
  const iz = 64;

  // --- 1. base carpet: deep midnight emerald turf so floodlights & white lines pop ---
  const base = g.createLinearGradient(0, 0, 0, c.height);
  base.addColorStop(0, "#123916");
  base.addColorStop(0.45, "#16441b");
  base.addColorStop(1, "#103213");
  g.fillStyle = base;
  g.fillRect(0, 0, c.width, c.height);

  // --- 2. organic mottling: large soft blotches of lighter/darker grass.
  //     Real turf is a patchwork — this kills any "one flat colour" feel. ---
  const blot = (x: number, y: number, r: number, rgb: string, a: number) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, `rgba(${rgb},${a})`);
    rg.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = rg;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  for (let i = 0; i < 120; i++) {
    const dark = Math.random() < 0.5;
    blot(
      Math.random() * c.width,
      Math.random() * c.height,
      55 + Math.random() * 150,
      dark ? "14,44,7" : "86,148,52",
      0.03 + Math.random() * 0.05,
    );
  }

  // --- 3. mow stripes as REFLECTANCE, not paint: alternating bands nudge
  //     brightness ~10% with feathered edges — reads like light lying on
  //     brushed grass, exactly how a striped pitch photographs ---
  const stripes = 12;
  const sw = c.width / stripes;
  for (let i = 0; i < stripes; i++) {
    const light = i % 2 === 0;
    const x0 = i * sw;
    const grad = g.createLinearGradient(x0 - sw * 0.3, 0, x0 + sw * 1.3, 0);
    grad.addColorStop(0, light ? "rgba(64,132,58,0)" : "rgba(6,20,8,0)");
    grad.addColorStop(0.5, light ? "rgba(64,132,58,0.12)" : "rgba(6,20,8,0.16)");
    grad.addColorStop(1, light ? "rgba(64,132,58,0)" : "rgba(6,20,8,0)");
    g.fillStyle = grad;
    g.fillRect(x0 - sw * 0.3, 0, sw * 1.6, c.height);
  }

  // --- 4. grass blades: three tonal passes of tiny angled strokes — a dark
  //     under-layer, a mid-tone mass and light-catching tips. At texture
  //     scale the ~15k strokes fuse into believable grass velvet. ---
  const blade = (x: number, y: number, h: number, col: string, wd: number) => {
    g.strokeStyle = col;
    g.lineWidth = wd;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (Math.random() - 0.5) * 1.8, y - h);
    g.stroke();
  };
  for (let i = 0; i < 8200; i++) {
    blade(
      Math.random() * c.width, Math.random() * c.height,
      1.6 + Math.random() * 2.6,
      `rgba(13,42,6,${0.06 + Math.random() * 0.07})`, 1.3,
    );
  }
  for (let i = 0; i < 4800; i++) {
    blade(
      Math.random() * c.width, Math.random() * c.height,
      1.8 + Math.random() * 3,
      `rgba(98,162,58,${0.05 + Math.random() * 0.06})`, 1.2,
    );
  }
  for (let i = 0; i < 2200; i++) {
    blade(
      Math.random() * c.width, Math.random() * c.height,
      1.6 + Math.random() * 2.4,
      `rgba(158,212,106,${0.04 + Math.random() * 0.05})`, 1.1,
    );
  }

  // --- 5. rubber-crumb speckle: the dark/light granule dust of an
  //     artificial-turf carpet (this IS a 5-a-side cage) ---
  for (let i = 0; i < 1500; i++) {
    const s = Math.random() < 0.85 ? 1 : 1.7;
    g.fillStyle = Math.random() < 0.62
      ? `rgba(10,26,7,${0.06 + Math.random() * 0.08})`
      : `rgba(178,184,148,${0.03 + Math.random() * 0.05})`;
    g.fillRect(Math.random() * c.width, Math.random() * c.height, s, s);
  }

  // --- 6. traffic wear: grass thins to a dull olive-brown sheen where the
  //     game actually happens — goalmouths, midfield spine, corners ---
  const wear = (cx: number, cy: number, rx: number, ry: number, a: number) => {
    g.save();
    g.translate(cx, cy);
    g.scale(1, ry / rx);
    const rg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    rg.addColorStop(0, `rgba(97,86,44,${a})`);
    rg.addColorStop(0.55, `rgba(97,86,44,${a * 0.45})`);
    rg.addColorStop(1, "rgba(97,86,44,0)");
    g.fillStyle = rg;
    g.beginPath();
    g.arc(0, 0, rx, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  wear(c.width / 2, c.height / 2, 175, 105, 0.09); // midfield spine
  wear(120, c.height / 2, 135, 78, 0.15); // left goalmouth
  wear(c.width - 120, c.height / 2, 135, 78, 0.15); // right goalmouth
  wear(ix + 30, iz + 30, 135, 74, 0.06); // corner traffic
  wear(c.width - ix - 30, c.height - iz - 30, 135, 74, 0.06);

  // --- 7. floodlight falloff vignette: bright under the lamps, darker at
  //     the far aprons — keeps the carpet seated in the night ---
  const vg = g.createRadialGradient(
    c.width / 2, c.height / 2, c.height * 0.24,
    c.width / 2, c.height / 2, c.width * 0.6,
  );
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(2,26,2,0.32)");
  g.fillStyle = vg;
  g.fillRect(0, 0, c.width, c.height);

  // --- 8. chalk markings: every line is TWO passes — a soft wide halo plus
  //     a crisp core — so the paint sits ON the grass instead of cutting it ---
  g.lineCap = "round";
  const chalk = (draw: () => void, core: number, halo: number) => {
    g.strokeStyle = "rgba(240,244,232,0.28)";
    g.lineWidth = halo;
    draw();
    g.strokeStyle = "rgba(248,250,242,0.8)";
    g.lineWidth = core;
    draw();
  };
  chalk(() => { g.strokeRect(ix, iz, c.width - 2 * ix, c.height - 2 * iz); }, 5.5, 10);
  chalk(() => {
    g.beginPath();
    g.moveTo(c.width / 2, iz);
    g.lineTo(c.width / 2, c.height - iz);
    g.stroke();
  }, 5.5, 10);
  // centre circle
  chalk(() => {
    g.beginPath();
    g.arc(c.width / 2, c.height / 2, 92, 0, Math.PI * 2);
    g.stroke();
  }, 5.5, 10);
  const spot = (x: number, y: number, r: number) => {
    g.fillStyle = "rgba(240,244,232,0.3)";
    g.beginPath(); g.arc(x, y, r + 2.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = "rgba(248,250,242,0.85)";
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  };
  spot(c.width / 2, c.height / 2, 6);
  // penalty areas + six-yard boxes
  chalk(() => { g.strokeRect(ix, c.height / 2 - 150, 148, 300); }, 5.5, 10);
  chalk(() => { g.strokeRect(c.width - ix - 148, c.height / 2 - 150, 148, 300); }, 5.5, 10);
  chalk(() => { g.strokeRect(ix, c.height / 2 - 92, 58, 184); }, 4.5, 9);
  chalk(() => { g.strokeRect(c.width - ix - 58, c.height / 2 - 92, 58, 184); }, 4.5, 9);
  spot(ix + 94, c.height / 2, 5);
  spot(c.width - ix - 94, c.height / 2, 5);
  // penalty arcs
  chalk(() => {
    g.beginPath();
    g.arc(ix + 148, c.height / 2, 64, -Math.PI / 2.6, Math.PI / 2.6);
    g.stroke();
  }, 5.5, 10);
  chalk(() => {
    g.beginPath();
    g.arc(c.width - ix - 148, c.height / 2, 64, Math.PI - Math.PI / 2.6, Math.PI + Math.PI / 2.6);
    g.stroke();
  }, 5.5, 10);
  // corner arcs
  for (const [x, y, a] of [
    [ix, iz, 0], [c.width - ix, iz, Math.PI / 2],
    [c.width - ix, c.height - iz, Math.PI], [ix, c.height - iz, -Math.PI / 2],
  ] as const) {
    chalk(() => {
      g.beginPath();
      g.arc(x, y, 26, a, a + Math.PI / 2);
      g.stroke();
    }, 4, 8);
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function makeBallTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f8fafc";
  g.fillRect(0, 0, c.width, c.height);

  const pent = (cx: number, cy: number, r: number, rot: number) => {
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = rot + (i * Math.PI * 2) / 5;
      const x = cx + r * Math.cos(a);
      const y = cy + r * Math.sin(a);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fillStyle = "#111827";
    g.fill();
  };
  // two staggered rows of pentagons wrap nicely around a sphere UV
  for (let i = 0; i < 4; i++) pent((i * c.width) / 4 + 32, c.height * 0.28, 27, 0.3);
  for (let i = 0; i < 4; i++) pent((i * c.width) / 4 + 128, c.height * 0.74, 27, -0.3);
  pent(c.width * 0.02, c.height * 0.5, 22, 0);
  pent(c.width * 0.98, c.height * 0.5, 22, 0);

  // faint seams
  g.strokeStyle = "rgba(17,24,39,0.18)";
  g.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    g.beginPath();
    g.moveTo((i * c.width) / 8, 0);
    g.bezierCurveTo((i * c.width) / 8 + 40, c.height * 0.4, (i * c.width) / 8 - 40, c.height * 0.6, (i * c.width) / 8, c.height);
    g.stroke();
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeNetTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.clearRect(0, 0, 64, 64);
  // fat bright cords on a coarse grid — the mesh must read from the hero seat
  g.strokeStyle = "rgba(255,255,255,0.98)";
  g.lineWidth = 4.5;
  for (let i = 0; i <= 64; i += 16) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2);
  return t;
}

function makeGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d")!;
  // Tight halo: dies out by 40% radius so four additive sprites can never
  // merge into a pale "sky" wash across the canvas — the lamp glow must hug
  // the floodlight head and nothing more.
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(244,250,255,1)");
  grad.addColorStop(0.22, "rgba(236,244,255,0.55)");
  grad.addColorStop(0.45, "rgba(230,240,255,0.16)");
  grad.addColorStop(1, "rgba(230,240,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function makePoolTexture(): THREE.CanvasTexture {
  // soft elliptical pool of COOL-WHITE LED light projected on the turf
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "rgba(238,246,255,0.6)");
  grad.addColorStop(0.35, "rgba(230,240,255,0.24)");
  grad.addColorStop(0.7, "rgba(230,240,255,0.06)");
  grad.addColorStop(1, "rgba(230,240,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

function makeBeamTexture(): THREE.CanvasTexture {
  // vertical falloff strip so volumetric LED beams fade toward the wide end
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "rgba(238,246,255,1)");
  grad.addColorStop(0.55, "rgba(238,246,255,0.45)");
  grad.addColorStop(1, "rgba(238,246,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 256);
  return new THREE.CanvasTexture(c);
}

function makeFaceTexture(): THREE.CanvasTexture {
  // micro face decal: brows, eyes with glints, a relaxed mouth
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.strokeStyle = "rgba(28,18,10,0.85)";
  g.lineWidth = 5;
  g.lineCap = "round";
  g.beginPath(); g.moveTo(34, 42); g.lineTo(54, 38); g.stroke();
  g.beginPath(); g.moveTo(74, 38); g.lineTo(94, 42); g.stroke();
  g.fillStyle = "#1c130a";
  g.beginPath(); g.ellipse(44, 57, 6.5, 7.5, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(84, 57, 6.5, 7.5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(255,255,255,0.92)";
  g.beginPath(); g.arc(46.5, 54.5, 1.9, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(86.5, 54.5, 1.9, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "rgba(70,34,18,0.75)";
  g.lineWidth = 4;
  g.beginPath(); g.moveTo(53, 87); g.quadraticCurveTo(64, 93, 75, 87); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* --- LED perimeter board tile: seamless when repeated along the board.
   FC27 dressing: near-black LED surface, signature-green brand type. --- */
function makeBoardTexture(main: string, sub: string, length: number, altMain?: string, altSub?: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  const hasAlt = Boolean(altMain && altSub);
  c.width = hasAlt ? 2048 : 1024;
  c.height = 96;
  const g = c.getContext("2d")!;
  g.fillStyle = "#0c0c0c";
  g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < c.height; y += 3) {
    g.fillStyle = `rgba(7,244,104,${0.015 + (y % 6) * 0.004})`;
    g.fillRect(0, y, c.width, 1);
  }
  const dia = (cx: number, cy: number, r: number, col: string) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(cx, cy - r);
    g.lineTo(cx + r * 0.7, cy);
    g.lineTo(cx, cy + r);
    g.lineTo(cx - r * 0.7, cy);
    g.closePath();
    g.fill();
  };
  const drawPanel = (cx: number, title: string, subtitle: string) => {
    g.textAlign = "center";
    g.textBaseline = "middle";
    (g as unknown as { letterSpacing?: string }).letterSpacing = "6px";
    g.fillStyle = "#07F468";
    g.font = "900 38px 'Archivo Black', 'Arial Black', sans-serif";
    g.fillText(title, cx, 33);
    (g as unknown as { letterSpacing?: string }).letterSpacing = "7px";
    g.fillStyle = "rgba(240,244,248,0.85)";
    g.font = "600 20px 'Nunito', 'Arial', sans-serif";
    g.fillText(subtitle, cx, 72);
  };
  dia(2, 48, 18, "#07F468");
  if (hasAlt) {
    dia(1024, 48, 18, "#07F468");
    dia(2046, 48, 18, "#07F468");
    drawPanel(512, main, sub);
    drawPanel(1536, altMain!, altSub!);
  } else {
    dia(1022, 48, 18, "#07F468");
    drawPanel(512, main, sub);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(hasAlt ? length / 4.6 : length / 2.3, 1);
  t.anisotropy = 8;
  return t;
}

/* --- knit jersey fabric: vertical ribbing + knit noise.
   FC27 club kits — home: signature green with darker green ribs and a
   navy contrast chest band; away: white with classic navy pinstripe pairs;
   gk0: all-navy with green rib flashes; gk1: hot-pink keeper kit. --- */
function makeJerseyTexture(kind: "home" | "away" | "gk0" | "gk1"): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  const base = { home: "#e11d48", away: "#f2f4f8", gk0: "#171A29", gk1: "#f02475" }[kind];
  g.fillStyle = base;
  g.fillRect(0, 0, c.width, c.height);
  // horizontal knit weave
  for (let y = 0; y < c.height; y += 3) {
    g.fillStyle = "rgba(255,255,255,0.032)";
    g.fillRect(0, y, c.width, 1);
  }
  // vertical knit ribs
  for (let x = 0; x < c.width; x += 8) {
    g.fillStyle =
      kind === "home" ? "rgba(120,12,38,0.35)"
      : kind === "away" ? "rgba(150,160,178,0.3)"
      : kind === "gk0" ? "rgba(7,244,104,0.16)"
      : "rgba(120,12,46,0.35)";
    g.fillRect(x, 0, 1.6, c.height);
  }
  if (kind === "home") {
    // navy contrast chest band + signature green piping
    g.fillStyle = "rgba(23,26,41,0.94)";
    g.fillRect(0, 96, c.width, 18);
    g.fillStyle = "rgba(7,244,104,0.85)";
    g.fillRect(0, 90, c.width, 3);
    g.fillRect(0, 117, c.width, 3);
  }
  if (kind === "away") {
    // navy pinstripe pairs, the classic away look
    for (let x = 10; x < c.width; x += 34) {
      g.fillStyle = "rgba(23,26,41,0.9)";
      g.fillRect(x, 0, 5, c.height);
      g.fillRect(x + 9, 0, 5, c.height);
    }
  }
  if (kind === "gk0") {
    // green shoulder flash on the navy keeper shirt
    g.fillStyle = "rgba(7,244,104,0.85)";
    g.fillRect(0, 0, c.width, 22);
  }
  if (kind === "gk1") {
    // white trim on the pink keeper kit
    g.fillStyle = "rgba(242,244,248,0.9)";
    g.fillRect(0, 0, c.width, 18);
    g.fillRect(0, 238, c.width, 18);
  }
  // knit speckle
  for (let i = 0; i < 500; i++) {
    g.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.04)";
    g.fillRect(Math.random() * c.width, Math.random() * c.height, 1.5, 1.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
}

/* --- tiny chest crest: KO monogram shield, drawn per team ---
   home: signature-green shield, navy KO, white star · away: white shield,
   navy KO, navy star — the brand badge both clubs share. */
function makeCrestTexture(team: 0 | 1): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 84;
  const g = c.getContext("2d")!;
  const star = (cx: number, cy: number, r: number, col: string) => {
    g.fillStyle = col;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 === 0 ? r : r * 0.45;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const x = cx + rr * Math.cos(a);
      const y = cy + rr * Math.sin(a);
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
  };
  const shield = () => {
    g.beginPath();
    g.moveTo(10, 20);
    g.lineTo(54, 20);
    g.lineTo(54, 46);
    g.quadraticCurveTo(54, 66, 32, 78);
    g.quadraticCurveTo(10, 66, 10, 46);
    g.closePath();
  };
  const ink = "#171A29";
  const field = team === 0 ? "#07F468" : "#f2f4f8";
  shield();
  g.fillStyle = field;
  g.fill();
  g.save();
  shield();
  g.clip();
  // tonal lower band so the badge is not one flat fill
  g.fillStyle = team === 0 ? "rgba(2,150,74,0.85)" : "rgba(23,26,41,0.12)";
  g.fillRect(10, 52, 44, 26);
  g.restore();
  g.strokeStyle = team === 0 ? "#171A29" : "#d4a017";
  g.lineWidth = 3;
  shield();
  g.stroke();
  g.fillStyle = ink;
  g.font = "900 26px 'Archivo Black', 'Arial Black', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("KO", 32, 38);
  star(32, 10, 6, team === 0 ? "#f2f4f8" : "#d4a017");
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------------- shared per-frame control channel ---------------- */

interface MatchCtrl {
  lit: [number, number, number, number]; // per-tower light level 0..1 (flicker baked in)
  ambient: number; // 0..1 floodlit ramp
  strobe: number; // 1 while goal strobe is active
  shake: number; // camera shake amplitude
  burst: {
    active: boolean; t: number; x: number; y: number; z: number; color: THREE.Color;
  };
}

function newCtrl(): MatchCtrl {
  return {
    lit: [0, 0, 0, 0],
    ambient: 0,
    strobe: 0,
    shake: 0,
    burst: { active: false, t: 0, x: 0, y: 0, z: 0, color: new THREE.Color("#ffffff") },
  };
}

/* ---------------- scene pieces ---------------- */

function PitchIsland({ pitchTex, glowTex }: { pitchTex: THREE.Texture; glowTex: THREE.Texture }) {
  return (
    <group>
      {/* turf-carpet edge — a whisper-thin grass skirt (9 cm at scene scale)
          in the same green family as the carpet, so the rim reads as grass
          meeting shadow — never a black plinth. The carpet floats on a soft
          pool of spill light instead. Wide enough to carry the runoff apron
          the floodlight towers stand on, outside the chalk boundary. */}
      <mesh position={[0, -0.045, 0]}>
        <boxGeometry args={[7.6, 0.09, 5.4]} />
        <meshStandardMaterial color="#255110" roughness={1} />
      </mesh>
      {/* turf apron — slightly darker grass rim around the carpet, like the
          worn edge of a real cage turf. The four towers and the LED boards
          live on this apron, beyond the white lines. */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <planeGeometry args={[7.6, 5.4]} />
        <meshStandardMaterial color="#2f5f14" roughness={1} />
      </mesh>
      {/* turf surface — the pitch texture doubles as a bump map so blades
          and crumb catch the floodlights as micro-relief, not flat paint */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
        <planeGeometry args={[6.6, 4.6]} />
        <meshStandardMaterial map={pitchTex} bumpMap={pitchTex} bumpScale={0.55} roughness={0.95} />
      </mesh>
      {/* under-shadow: a soft radial pool directly beneath the carpet —
          darker than the lime page so the island reads as FLOATING, seated
          on its own shadow rather than any plinth */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.42, -0.35]}>
        <circleGeometry args={[4.6, 48]} />
        <meshBasicMaterial
          map={glowTex}
          color="#4a6b12"
          transparent
          opacity={0.5}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

function GoalPost({ dir, netTex }: { dir: 1 | -1; netTex: THREE.Texture }) {
  const white = <meshStandardMaterial color="#f8fafc" roughness={0.35} />;
  return (
    <group position={[dir * GOAL.lineX, 0, 0]}>
      {/* posts */}
      <mesh position={[0, GOAL.height / 2, -GOAL.mouth]}>
        <cylinderGeometry args={[0.03, 0.03, GOAL.height, 8]} />
        {white}
      </mesh>
      <mesh position={[0, GOAL.height / 2, GOAL.mouth]}>
        <cylinderGeometry args={[0.03, 0.03, GOAL.height, 8]} />
        {white}
      </mesh>
      {/* crossbar */}
      <mesh position={[0, GOAL.height, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.03, 0.03, GOAL.mouth * 2, 8]} />
        {white}
      </mesh>
      {/* net — back, sides, top (fat cords + high opacity so the mesh reads) */}
      <mesh position={[dir * GOAL.depth, GOAL.height / 2, 0]} rotation={[0, dir * (Math.PI / 2), 0]}>
        <planeGeometry args={[GOAL.mouth * 2, GOAL.height]} />
        <meshBasicMaterial map={netTex} transparent opacity={0.8} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(dir * GOAL.depth) / 2, GOAL.height / 2, s * GOAL.mouth]}>
          <planeGeometry args={[GOAL.depth, GOAL.height]} />
          <meshBasicMaterial map={netTex} transparent opacity={0.66} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      ))}
      <mesh position={[(dir * GOAL.depth) / 2, GOAL.height, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[GOAL.depth, GOAL.mouth * 2]} />
        <meshBasicMaterial map={netTex} transparent opacity={0.58} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </group>
  );
}

/* -------- corner flags — one at each chalk corner of the boundary,
   pole leaning nowhere, brand-pink pennant facing the camera side -------- */

function CornerFlag({ x, z }: { x: number; z: number }) {
  // yaw the pennant so it reads from the hero seat regardless of corner
  const yaw = Math.atan2(-x, -z);
  return (
    <group position={[x, 0, z]} rotation={[0, yaw, 0]}>
      <mesh position={[0, 0.17, 0]}>
        <cylinderGeometry args={[0.011, 0.014, 0.34, 8]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.4} />
      </mesh>
      <mesh position={[0.075, 0.29, 0]} rotation={[0, 0, -0.08]}>
        <planeGeometry args={[0.15, 0.095]} />
        <meshStandardMaterial color="#f02475" roughness={0.7} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

/* -------- LED perimeter boards — the low hoardings ringing the turf, like
   the sponsor boards in every broadcast frame. Navy chassis + lime brand
   type with a seamless repeating tile; the far board scrolls slowly. */

function AdBoard({
  position, rotationY = 0, length, tex, scroll = false,
}: {
  position: [number, number, number];
  rotationY?: number;
  length: number;
  tex: THREE.Texture;
  scroll?: boolean;
}) {
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame((_, dt) => {
    if (scroll && mat.current?.map) {
      mat.current.map.offset.x = (mat.current.map.offset.x - dt * 0.012) % 1;
    }
  });
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0.095, 0]}>
        <boxGeometry args={[length, 0.16, 0.05]} />
        <meshBasicMaterial ref={mat} map={tex} />
      </mesh>
      {/* dark chassis so the board never reads as floating paper */}
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[length, 0.04, 0.075]} />
        <meshStandardMaterial color="#1a1f27" roughness={0.9} />
      </mesh>
    </group>
  );
}

/* -------- stadium bowl — the FC27 broadcast frame --------
   Low dark bleacher runs ring the turf behind the LED boards: stepped
   rows, a front fascia, a back wall and — on the far + end stands — a
   cantilever roof carrying a hairline of signature-green LED. The crowd is
   ONE InstancedMesh of silhouetted fans with sparse club-colour accents,
   so the whole bowl costs a single draw call. Everything stays SHORT and
   dark — the floodlit pitch is the hero, the bowl is the moody backdrop. */

type StandCfg = {
  position: [number, number, number];
  rotationY: number;
  length: number;
  rows: number;
  roof: boolean;
};

const STANDS: StandCfg[] = [
  { position: [0, 0, -3.42], rotationY: 0, length: 10.4, rows: 3, roof: true },
  // near side stays OPEN — the TV-camera side of every broadcast venue: ad
  // boards only, no stand walling off the hero seat
  { position: [-4.05, 0, 0], rotationY: Math.PI / 2, length: 7.2, rows: 3, roof: true },
  { position: [4.05, 0, 0], rotationY: -Math.PI / 2, length: 7.2, rows: 3, roof: true },
];

function StandRun({ position, rotationY = 0, length, rows, roof = false }: Omit<StandCfg, "rows"> & { rows: number }) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* stepped terraces — alternating near-black navy slabs */}
      {Array.from({ length: rows }).map((_, i) => {
        const h = 0.17 + i * 0.17;
        return (
          <mesh key={i} position={[0, h / 2, -0.2 - i * 0.34]}>
            <boxGeometry args={[length, h, 0.36]} />
            <meshStandardMaterial color={i % 2 === 0 ? "#161a26" : "#131620"} roughness={0.95} />
          </mesh>
        );
      })}
      {/* front fascia — the one navy band that catches the floodlight */}
      <mesh position={[0, 0.095, 0.015]}>
        <boxGeometry args={[length, 0.19, 0.05]} />
        <meshStandardMaterial color="#171a29" roughness={0.85} />
      </mesh>
      {/* back wall */}
      <mesh position={[0, 0.48 + rows * 0.085, -0.2 - (rows - 1) * 0.34 - 0.44]}>
        <boxGeometry args={[length, 0.85, 0.08]} />
        <meshStandardMaterial color="#171c2a" roughness={1} />
      </mesh>
      {roof && (
        <>
          {/* cantilever roof slab, tilted a touch toward the pitch */}
          <mesh position={[0, 1.36, -0.55]} rotation={[0.06, 0, 0]}>
            <boxGeometry args={[length, 0.05, 1.3]} />
            <meshStandardMaterial color="#0d1017" roughness={0.85} metalness={0.2} />
          </mesh>
          {/* hairline of signature-green LED along the roof edge — the FC27 trim */}
          <mesh position={[0, 1.32, 0.08]}>
            <boxGeometry args={[length * 0.96, 0.042, 0.042]} />
            <meshBasicMaterial color="#07F468" />
          </mesh>
        </>
      )}
    </group>
  );
}

function Crowd({ stands }: { stands: StandCfg[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  // seat layout + colours, computed once — one InstancedMesh for the whole bowl
  const seats = useMemo(() => {
    const list: { x: number; y: number; z: number; ry: number; s: number; c: THREE.Color }[] = [];
    const c = (hex: string) => new THREE.Color(hex);
    const roll = (): THREE.Color => {
      const r = Math.random();
      if (r < 0.56) return c(["#161a24", "#1d2230", "#242a3a", "#141722", "#10131c"][Math.floor(Math.random() * 5)]);
      if (r < 0.78) return c(["#2b3140", "#343b4c", "#3e4659", "#46424a"][Math.floor(Math.random() * 4)]);
      if (r < 0.88) return c("#1e3d2d");
      if (r < 0.94) return c("#4b202d");
      return c("#555c6e");
    };
    for (const st of stands) {
      const cos = Math.cos(st.rotationY);
      const sin = Math.sin(st.rotationY);
      for (let row = 0; row < st.rows; row++) {
        const zLoc = -0.2 - row * 0.34;
        const yLoc = 0.17 + row * 0.17 + 0.05;
        const n = Math.floor(st.length / 0.135);
        for (let k = 0; k < n; k++) {
          if (Math.random() < 0.24) continue; // empty seats keep it honest
          const xLoc = -st.length / 2 + 0.1 + k * 0.135 + (Math.random() - 0.5) * 0.03;
          list.push({
            x: st.position[0] + xLoc * cos + zLoc * sin,
            y: yLoc + Math.random() * 0.012,
            z: st.position[2] - xLoc * sin + zLoc * cos,
            ry: st.rotationY + (Math.random() - 0.5) * 0.5,
            s: 0.85 + Math.random() * 0.35,
            c: roll(),
          });
        }
      }
    }
    return list;
  }, [stands]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    seats.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.ry, 0);
      dummy.scale.set(s.s, s.s, s.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, s.c);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [seats, dummy]);

  return (
    <instancedMesh
      ref={ref}
      args={[undefined as unknown as THREE.BufferGeometry, undefined as unknown as THREE.Material, seats.length]}
      frustumCulled={false}
    >
      <boxGeometry args={[0.052, 0.08, 0.05]} />
      <meshStandardMaterial roughness={1} />
    </instancedMesh>
  );
}

/* little flags planted on the stand roofs, waving in the night breeze */
function WaveFlag({ position, color }: { position: [number, number, number]; color: string }) {
  const cloth = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (cloth.current) {
      cloth.current.rotation.y = Math.sin(clock.elapsedTime * 2.3 + position[0] * 7 + position[2] * 5) * 0.55;
    }
  });
  return (
    <group position={position}>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.008, 0.011, 0.6, 6]} />
        <meshStandardMaterial color="#3a3f46" roughness={0.6} metalness={0.4} />
      </mesh>
      <group ref={cloth} position={[0, 0.53, 0]}>
        <mesh position={[0.095, 0, 0]}>
          <planeGeometry args={[0.19, 0.12]} />
          <meshStandardMaterial color={color} roughness={0.8} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}

/* -------- floodlight towers --------
   Built so the head can never read as a floating cut-out: the pole stands
   dead vertical out of a base plate, a short yoke arm carries the head, and
   the head itself is yawed to aim at the pitch centre and tilted down onto
   the turf. Pole, arm and housing are one rigid structure — no gaps. */

function Floodlight({
  position, glowTex, ctrl, index,
}: {
  position: [number, number, number];
  glowTex: THREE.Texture;
  ctrl: MatchCtrl;
  index: number;
}) {
  const face = useRef<THREE.MeshBasicMaterial>(null);
  const glowMat = useRef<THREE.SpriteMaterial>(null);
  const sprite = useRef<THREE.Sprite>(null);
  useFrame(() => {
    const v = Math.min(1.15, ctrl.lit[index]);
    if (face.current) {
      // dark slate → bright cool LED white — the four lamp faces must READ
      // against the dark bowl (a blinding spread is still capped by the tight
      // glow halo)
      face.current.color.setRGB(0.32 + 0.68 * v, 0.34 + 0.66 * v, 0.4 + 0.6 * v);
    }
    if (glowMat.current) glowMat.current.opacity = Math.min(1, v) * 0.5;
    if (sprite.current) {
      const s = 1.1 + v * 0.34; // clearly ON, never glaring
      sprite.current.scale.set(s, s, 1);
    }
  });
  // yaw the head so its lamp face (local +Z) looks at the pitch centre
  const yaw = Math.atan2(-position[0], -position[2]);
  return (
    <group position={position}>
      {/* base plate — anchors the pole into the turf edge */}
      <mesh position={[0, 0.035, 0]}>
        <cylinderGeometry args={[0.11, 0.145, 0.07, 12]} />
        <meshStandardMaterial color="#2b2f36" roughness={0.7} metalness={0.5} />
      </mesh>
      {/* pole — dead vertical, slightly tapered, steel grey */}
      <mesh position={[0, 1.17, 0]}>
        <cylinderGeometry args={[0.045, 0.07, 2.26, 10]} />
        <meshStandardMaterial color="#3a3f46" roughness={0.5} metalness={0.5} />
      </mesh>
      {/* head assembly — yawed toward centre, carried on a short yoke arm
          so pole → arm → housing read as one connected structure */}
      <group position={[0, 2.3, 0]} rotation={[0, yaw, 0]}>
        <mesh position={[0, 0.03, 0.08]}>
          <boxGeometry args={[0.075, 0.075, 0.2]} />
          <meshStandardMaterial color="#33373d" roughness={0.6} metalness={0.5} />
        </mesh>
        <group position={[0, 0.19, 0.16]} rotation={[-0.5, 0, 0]}>
          {/* housing */}
          <mesh>
            <boxGeometry args={[0.52, 0.24, 0.16]} />
            <meshStandardMaterial color="#22262c" roughness={0.65} metalness={0.35} />
          </mesh>
          {/* lamp face + glow */}
          <mesh position={[0, 0, 0.081]}>
            <planeGeometry args={[0.44, 0.16]} />
            <meshBasicMaterial ref={face} color="#23262e" />
          </mesh>
          <sprite ref={sprite} position={[0, 0, 0.15]} scale={[0.75, 0.75, 1]}>
            <spriteMaterial
              ref={glowMat}
              map={glowTex}
              color="#f2f8ff"
              transparent
              opacity={0}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </sprite>
        </group>
      </group>
    </group>
  );
}

function LightsRig({ ctrl }: { ctrl: MatchCtrl }) {
  const amb = useRef<THREE.AmbientLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const dir = useRef<THREE.DirectionalLight>(null);
  const spotA = useRef<THREE.SpotLight>(null);
  const spotB = useRef<THREE.SpotLight>(null);
  const spotC = useRef<THREE.SpotLight>(null);
  const spotD = useRef<THREE.SpotLight>(null);
  const rim = useRef<THREE.SpotLight>(null);
  // Each corner light gets its OWN aim point deep inside its own quadrant.
  // Previously all four aimed at (0,0,0), so the cones stacked onto the centre
  // circle and read as one harsh hot spot with dark edges. Quadrant aims +
  // wide cones + low decay tile the whole pitch in soft, even light.
  const targets = useMemo(() => {
    const mk = (x: number, z: number) => {
      const o = new THREE.Object3D();
      o.position.set(x, 0, z);
      return o;
    };
    // order matches spotA..D: front-left, front-right, back-left, back-right
    return [mk(-1.6, 0.95), mk(1.6, 0.95), mk(-1.5, -0.85), mk(1.5, -0.85)];
  }, []);
  useFrame(() => {
    const a = ctrl.ambient;
    // Soft match-night balance: carry most of the illumination on DIFFUSE
    // lights (ambient/hemi/dir — no hard edges, no blown highlights) and let
    // the four floodlight spots layer broad, cool-white coverage on top. Wide
    // cones (≈60°), penumbra 1.0 and decay ≈1.0 keep every pool broad, never
    // harsh — the FC27 broadcast exposure with a luminous carpet.
    if (amb.current) amb.current.intensity = 0.12 + 0.2 * a;
    if (hemi.current) hemi.current.intensity = 0.2 + 0.3 * a;
    if (dir.current) dir.current.intensity = 0.24 + 0.32 * a;
    const boost = 1 + ctrl.strobe * 0.18;
    if (spotA.current) spotA.current.intensity = 42 * a * boost;
    if (spotB.current) spotB.current.intensity = 42 * a * boost;
    if (spotC.current) spotC.current.intensity = 26 * a * boost;
    if (spotD.current) spotD.current.intensity = 26 * a * boost;
    if (rim.current) rim.current.intensity = 28 * a;
  });
  return (
    <>
      <ambientLight ref={amb} intensity={0.12} />
      <hemisphereLight ref={hemi} args={["#d9f27e", "#4d7a10", 0.2]} />
      <directionalLight ref={dir} position={[6, 11, 5]} intensity={0.26} color="#ffffff" />
      {/* explicit targets must live in the scene graph for matrixWorld updates */}
      <primitive object={targets[0]} />
      <primitive object={targets[1]} />
      <primitive object={targets[2]} />
      <primitive object={targets[3]} />
      {/* four floodlight pools — one per mast head, each aimed at its own
          quadrant. ~60° cones overlap gently across the whole pitch. FC27
          broadcast look: cool-white LED light, never warm sodium. */}
      <spotLight ref={spotA} target={targets[0]} position={[-3.25, 2.5, 2.32]} angle={1.02} penumbra={1} intensity={0} distance={30} decay={1.05} color="#eaf2ff" />
      <spotLight ref={spotB} target={targets[1]} position={[3.25, 2.5, 2.32]} angle={1.02} penumbra={1} intensity={0} distance={30} decay={1.05} color="#eaf2ff" />
      <spotLight ref={spotC} target={targets[2]} position={[-3.25, 2.5, -2.32]} angle={1.05} penumbra={1} intensity={0} distance={30} decay={1.1} color="#eaf2ff" />
      <spotLight ref={spotD} target={targets[3]} position={[3.25, 2.5, -2.32]} angle={1.05} penumbra={1} intensity={0} distance={30} decay={1.1} color="#eaf2ff" />
      {/* cool navy-emerald horizon rim from behind */}
      <spotLight ref={rim} position={[0, 6.5, -7.5]} angle={0.9} penumbra={1} intensity={0} distance={28} decay={1.4} color="#244666" />
    </>
  );
}

/* visible proof of lighting: an additive pool of light on the turf + a
   volumetric beam from each tower head down to its pool. Both breathe with
   ctrl.lit so the flicker-on moment reads instantly. */
function LightPool({ x, z, ctrl, index, size = 3.6 }: { x: number; z: number; ctrl: MatchCtrl; index: number; size?: number }) {
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const tex = useMemo(() => makePoolTexture(), []);
  useFrame(() => {
    const v = ctrl.lit[index];
    if (mat.current) mat.current.opacity = Math.min(1, v) * 0.06;
  });
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.035, z]}>
      <planeGeometry args={[size, size * 0.8]} />
      <meshBasicMaterial ref={mat} map={tex} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
    </mesh>
  );
}

function LightBeam({
  from, to, ctrl, index, width = 1.05,
}: {
  from: [number, number, number];
  to: [number, number, number];
  ctrl: MatchCtrl;
  index: number;
  width?: number;
}) {
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const beamTex = useMemo(() => makeBeamTexture(), []);
  const { geo, mid, quat } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dirV = b.clone().sub(a);
    const len = dirV.length();
    const geo = new THREE.CylinderGeometry(0.1, width, len, 14, 1, true);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dirV.normalize(),
    );
    return { geo, mid, quat };
  }, [from, to, width]);
  useFrame(({ clock }) => {
    const v = ctrl.lit[index];
    const flick = 0.92 + Math.sin(clock.elapsedTime * 21 + index * 3) * 0.08;
    if (mat.current) mat.current.opacity = Math.min(1, v) * 0.042 * flick;
  });
  return (
    <mesh geometry={geo} position={mid} quaternion={quat}>
      <meshBasicMaterial ref={mat} map={beamTex} color="#e8f1ff" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
    </mesh>
  );
}

function Confetti({ ctrl }: { ctrl: MatchCtrl }) {
  const N = 150;
  const points = useRef<THREE.Points>(null);
  const mat = useRef<THREE.PointsMaterial>(null);
  const bufs = useMemo(() => ({
    positions: new Float32Array(N * 3),
    colors: new Float32Array(N * 3),
    vels: new Float32Array(N * 3),
  }), []);
  const { positions, colors, vels } = bufs;
  const white = useMemo(() => new THREE.Color("#ffffff"), []);
  const lime = useMemo(() => new THREE.Color("#07F468"), []);

  // (re)seed velocities + colors whenever a new burst is armed —
  // this hook is declared first so it runs before the updater below
  const lastActive = useRef(false);
  useFrame(() => {
    const b = ctrl.burst;
    if (b.active && !lastActive.current) {
      for (let i = 0; i < N; i++) {
        const j = i * 3;
        const a = Math.random() * Math.PI * 2;
        const sp = 0.9 + Math.random() * 1.7;
        vels[j] = Math.cos(a) * sp;
        vels[j + 1] = 1.6 + Math.random() * 2.1;
        vels[j + 2] = Math.sin(a) * sp;
        const r = Math.random();
        const col = r < 0.55 ? b.color : r < 0.8 ? white : lime;
        colors[j] = col.r; colors[j + 1] = col.g; colors[j + 2] = col.b;
      }
      b.t = 0;
      if (points.current) {
        const colAttr = points.current.geometry.getAttribute("color") as THREE.BufferAttribute;
        colAttr.array = colors;
        colAttr.needsUpdate = true;
      }
    }
    lastActive.current = b.active;
  });

  useFrame((_, dtRaw) => {
    const b = ctrl.burst;
    if (!points.current || !mat.current) return;
    if (!b.active) {
      points.current.visible = false;
      return;
    }
    b.t += Math.min(dtRaw, 0.05);
    if (b.t > 2.1) {
      b.active = false;
      points.current.visible = false;
      return;
    }
    points.current.visible = true;
    mat.current.opacity = Math.max(0, 1 - b.t / 2.0);
    const posAttr = points.current.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) {
      const j = i * 3;
      positions[j] = b.x + vels[j] * b.t;
      positions[j + 1] = Math.max(0.02, b.y + vels[j + 1] * b.t - 3.2 * b.t * b.t);
      positions[j + 2] = b.z + vels[j + 2] * b.t;
    }
    posAttr.array = positions;
    posAttr.needsUpdate = true;
  });

  return (
    <points ref={points} visible={false} position={[0, 0, 0]}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial ref={mat} size={0.075} vertexColors transparent opacity={1} depthWrite={false} sizeAttenuation />
    </points>
  );
}

/* ---------------- match engine ---------------- */

interface PlayerRT {
  team: 0 | 1;
  isGK: boolean;
  anchor: THREE.Vector3;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  kickCd: number;
  face: number;
}

/** Per-frame animation channel written by MatchEngine, read by each PlayerModel. */
interface PlayerAnim {
  speed: number; // current planar speed (units/s)
  kickT: number; // 1 → 0 kick swing progress (0 = idle)
  celebrate: number; // 1 while this player's team is celebrating a goal
}

const SHIRT_NUMBERS = [1, 4, 5, 8, 10]; // GK, DEF, DEF, MID, FWD

type Phase = "dark" | "play" | "goal" | "kickoff";

function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

const TOWER_ON = [0.55, 0.85, 1.15, 1.45]; // staggered flicker-on times

function MatchEngine({
  ctrl, still, onGoal, playerRefs, ballRef, ballShadowRef, anims,
}: {
  ctrl: MatchCtrl;
  still: boolean;
  onGoal: (team: 0 | 1) => void;
  playerRefs: { current: (THREE.Group | null)[] };
  ballRef: { current: THREE.Mesh | null };
  ballShadowRef: { current: THREE.Mesh | null };
  anims: PlayerAnim[];
}) {
  const onGoalRef = useRef(onGoal);
  useEffect(() => { onGoalRef.current = onGoal; }, [onGoal]);

  const m = useMemo(() => {
    const players: PlayerRT[] = [];
    for (let team = 0 as 0 | 1; team <= 1; team++) {
      FORMATION.forEach(([fx, fz], i) => {
        const dir = team === 0 ? 1 : -1;
        players.push({
          team,
          isGK: i === 0,
          anchor: new THREE.Vector3(fx * dir, 0, fz),
          pos: new THREE.Vector3(fx * dir, 0, fz),
          vel: new THREE.Vector3(),
          kickCd: 0,
          face: team === 0 ? Math.PI / 2 : -Math.PI / 2,
        });
      });
    }
    return {
      t: 0,
      phase: "dark" as Phase,
      phaseT: 0,
      stallT: 0,
      shake: 0,
      shots: 0,
      kickLock: 0,
      players,
      ball: { p: new THREE.Vector3(0, BALL_R, 0), v: new THREE.Vector3() },
      scorer: 0 as 0 | 1,
    };
  }, []);

  // dev telemetry — lets the sandbox verify shot/goal cadence, harmless in prod
  useEffect(() => {
    (window as unknown as { __match?: unknown }).__match = m;
  }, [m]);

  const startKickoff = () => {
    m.phase = "kickoff";
    m.phaseT = 0;
    m.ball.p.set(0, BALL_R, 0);
    m.ball.v.set(0, 0, 0);
  };

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    m.t += dt;

    /* ---- floodlit warm-up: towers flicker on one by one, then the match ---- */
    if (still) {
      for (let i = 0; i < 4; i++) ctrl.lit[i] = 1;
      ctrl.ambient = 1;
    } else if (m.phase === "dark") {
      let allOn = true;
      for (let i = 0; i < 4; i++) {
        const ft = m.t - TOWER_ON[i];
        if (ft < 0) { ctrl.lit[i] = 0; allOn = false; }
        else if (ft < 0.55) {
          // electric flicker: random stutter then settle
          ctrl.lit[i] = Math.random() < ft / 0.55 ? 0.55 + Math.random() * 0.45 : 0.05;
          allOn = false;
        } else ctrl.lit[i] = 1;
      }
      ctrl.ambient = THREE.MathUtils.clamp((m.t - 0.7) / 1.5, 0, 1);
      if (allOn && m.t > 2.1) { m.phase = "play"; m.phaseT = 0; }
    } else {
      for (let i = 0; i < 4; i++) ctrl.lit[i] = Math.min(1.15, ctrl.lit[i] + dt * 4);
      ctrl.ambient = Math.min(1, ctrl.ambient + dt);
    }
    ctrl.strobe = m.phase === "goal" && m.phaseT < 0.9 ? (Math.sin(m.phaseT * 30) > 0 ? 1 : 0) : 0;

    if (still) return;

    /* ---- phase updates ---- */
    if (m.phase === "goal") {
      m.phaseT += dt;
      // ball settles into the net
      const b = m.ball;
      b.v.y -= GRAVITY * dt;
      b.v.multiplyScalar(1 - Math.min(1, 5 * dt));
      b.p.addScaledVector(b.v, dt);
      const side = m.scorer === 0 ? 1 : -1;
      b.p.x = THREE.MathUtils.clamp(b.p.x, side * GOAL.lineX, side * (GOAL.lineX + GOAL.depth - BALL_R));
      b.p.z = THREE.MathUtils.clamp(b.p.z, -GOAL.mouth + BALL_R, GOAL.mouth - BALL_R);
      if (b.p.y < BALL_R) { b.p.y = BALL_R; b.v.y = 0; b.v.x *= 0.9; b.v.z *= 0.9; }
      if (m.phaseT > 2.45) startKickoff();
    } else if (m.phase === "kickoff") {
      m.phaseT += dt;
      const k = 1 - Math.pow(0.004, dt);
      for (const p of m.players) {
        p.pos.lerp(p.anchor, k);
        p.vel.set(0, 0, 0);
      }
      if (m.phaseT > 1.05) { m.phase = "play"; m.phaseT = 0; m.stallT = 0; }
    } else if (m.phase === "play") {
      updatePlay(dt);
    }

    /* ---- decay camera shake ---- */
    m.shake = Math.max(0, m.shake - dt * 0.22);
    ctrl.shake = m.shake;

    /* ---- write visuals ---- */
    m.players.forEach((p, i) => {
      const g = playerRefs.current[i];
      const a = anims[i];
      if (!g || !a) return;
      const speed = p.vel.length();
      let jumpY = 0;
      if (m.phase === "goal" && p.team === m.scorer && !p.isGK) {
        jumpY = Math.abs(Math.sin(m.phaseT * 7 + i * 1.3)) * 0.18;
      } else if (m.phase === "play") {
        jumpY = Math.abs(Math.sin(m.t * 9 + i * 2.1)) * Math.min(0.045, speed * 0.03); // running bob
      }
      g.position.set(p.pos.x, jumpY, p.pos.z);
      g.rotation.y = p.face;
      // drive the articulated limb animation
      a.speed = speed;
      a.celebrate = m.phase === "goal" && p.team === m.scorer && !p.isGK ? 1 : 0;
      a.kickT = Math.max(0, a.kickT - dt * 2.2);
    });

    const b = m.ball;
    if (ballRef.current) {
      ballRef.current.position.copy(b.p);
      // roll the ball along its velocity
      const sp = Math.hypot(b.v.x, b.v.z);
      if (sp > 0.01) {
        ballRef.current.rotation.z -= (b.v.x * dt) / BALL_R * 0.35;
        ballRef.current.rotation.x += (b.v.z * dt) / BALL_R * 0.35;
      }
    }
    if (ballShadowRef.current) {
      ballShadowRef.current.position.set(b.p.x, 0.016, b.p.z);
      const h = THREE.MathUtils.clamp(b.p.y - BALL_R, 0, 1);
      const s = 1 - h * 0.45;
      ballShadowRef.current.scale.set(s, s, 1);
      (ballShadowRef.current.material as THREE.MeshBasicMaterial).opacity = 0.48 - h * 0.22;
    }
  });

  function updatePlay(dt: number) {
    const ball = m.ball;

    /* -- pick chasers: two closest outfielders per team -- */
    const chase: boolean[][] = [new Array(5).fill(false), new Array(5).fill(false)];
    for (let team = 0; team <= 1; team++) {
      const idxs = m.players
        .map((p, i) => ({ p, i }))
        .filter(({ p }) => p.team === team && !p.isGK)
        .sort((a, b) => a.p.pos.distanceTo(ball.p) - b.p.pos.distanceTo(ball.p))
        .slice(0, 2)
        .map(({ i }) => i);
      idxs.forEach((i) => { chase[team][i % 5] = true; });
    }

    /* -- steering -- */
    for (let i = 0; i < m.players.length; i++) {
      const p = m.players[i];
      const teamIdx = i % 5;
      let target: THREE.Vector3;
      if (p.isGK) {
        // stand IN FRONT of the goal line (lineX 2.72) — never inside the net
        const gx = p.team === 0 ? -2.45 : 2.45;
        target = new THREE.Vector3(gx, 0, THREE.MathUtils.clamp(ball.p.z * 0.3, -0.5, 0.5));
      } else if (chase[p.team][teamIdx]) {
        target = ball.p.clone().setY(0);
      } else {
        // hold formation, shade toward the ball, gentle idle drift
        target = p.anchor.clone();
        target.x += Math.sin(m.t * 0.5 + i * 1.7) * 0.14;
        target.z += Math.cos(m.t * 0.42 + i * 2.3) * 0.14;
        target.addScaledVector(ball.p.clone().setY(0).sub(p.anchor), 0.22);
        // stay roughly in own half
        const lim = p.team === 0 ? 0.4 : -0.4;
        if (p.team === 0) target.x = Math.min(target.x, lim);
        else target.x = Math.max(target.x, lim);
      }
      target.z = THREE.MathUtils.clamp(target.z, -PITCH.hz + 0.12, PITCH.hz - 0.12);
      target.x = THREE.MathUtils.clamp(target.x, -PITCH.hx + 0.1, PITCH.hx - 0.1);

      const toT = target.clone().sub(p.pos).setY(0);
      const dist = toT.length();
      const accel = p.isGK ? 4 : chase[p.team][teamIdx] ? 7 : 4;
      if (dist > 0.04) p.vel.addScaledVector(toT.normalize(), accel * dt);
      p.vel.multiplyScalar(1 - Math.min(1, 3.2 * dt)); // drag
      const maxSp = p.isGK ? 0.8 : chase[p.team][teamIdx] ? 1.6 : 1.15;
      if (p.vel.length() > maxSp) p.vel.setLength(maxSp);
      p.pos.addScaledVector(p.vel, dt);
      p.pos.x = THREE.MathUtils.clamp(p.pos.x, -PITCH.hx + 0.08, PITCH.hx - 0.08);
      p.pos.z = THREE.MathUtils.clamp(p.pos.z, -PITCH.hz + 0.08, PITCH.hz - 0.08);
      if (p.isGK) {
        // hard wall on the goal line — the keeper can never back into the net
        const lim = GOAL.lineX - 0.22;
        if (p.team === 0) p.pos.x = Math.max(p.pos.x, -lim);
        else p.pos.x = Math.min(p.pos.x, lim);
      }
      p.kickCd -= dt;

      // face movement (or the ball when idle)
      if (p.vel.lengthSq() > 0.02) {
        p.face = lerpAngle(p.face, Math.atan2(p.vel.x, p.vel.z), 1 - Math.pow(0.001, dt));
      } else {
        p.face = lerpAngle(p.face, Math.atan2(ball.p.x - p.pos.x, ball.p.z - p.pos.z), 1 - Math.pow(0.02, dt));
      }
    }

    /* -- separation between players -- */
    for (let i = 0; i < m.players.length; i++) {
      for (let j = i + 1; j < m.players.length; j++) {
        const a = m.players[i], b2 = m.players[j];
        const d = a.pos.distanceTo(b2.pos);
        if (d < 0.3 && d > 0.001) {
          const push = a.pos.clone().sub(b2.pos).setY(0).normalize().multiplyScalar((0.3 - d) * 2 * dt);
          a.pos.add(push);
          b2.pos.sub(push);
        }
      }
    }

    /* -- kicking -- */
    m.kickLock = Math.max(0, m.kickLock - dt);
    if (ball.p.y < 0.3 && m.kickLock === 0) {
      for (let pi = 0; pi < m.players.length; pi++) {
        const p = m.players[pi];
        if (p.kickCd > 0) continue;
        const reach = p.isGK ? 0.2 : 0.32;
        const d = Math.hypot(ball.p.x - p.pos.x, ball.p.z - p.pos.z);
        if (d > reach) continue;
        p.kickCd = 0.6 + Math.random() * 0.45;
        const attackDir = p.team === 0 ? 1 : -1;
        const goalX = attackDir * GOAL.lineX;
        // attacking third → shoot almost always; deeper → mix in passes
        const inAttackThird = attackDir * p.pos.x > 1.1;
        const shootChance = inAttackThird ? 0.9 : 0.62;

        if (p.isGK) {
          // keeper clearance upfield
          const tz = (Math.random() - 0.5) * 2.4;
          const dir = new THREE.Vector3(attackDir * 1.8 - ball.p.x, 0, tz - ball.p.z).normalize();
          ball.v.set(dir.x * (3.4 + Math.random()), 1.1 + Math.random() * 0.6, dir.z * (3.4 + Math.random()));
        } else if (Math.random() > shootChance) {
          // pass to the most advanced teammate
          const mates = m.players.filter((q) => q.team === p.team && q !== p && !q.isGK);
          mates.sort((a, b2) => (b2.pos.x - a.pos.x) * attackDir);
          const mate = mates[0];
          const dir = mate.pos.clone().add(new THREE.Vector3(attackDir * 0.3, 0, (Math.random() - 0.5) * 0.5)).sub(ball.p).setY(0).normalize();
          const pow = 2.8 + Math.random() * 1.3;
          ball.v.set(dir.x * pow, 0.6 + Math.random() * 0.6, dir.z * pow);
        } else {
          // shot — aimed at the corners, past the keeper
          const gkZ = (p.team === 0 ? m.players[5] : m.players[0]).pos.z;
          let tz = (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.22);
          if (Math.abs(tz - gkZ) < 0.18) tz = -Math.sign(gkZ || 1) * (0.3 + Math.random() * 0.2);
          const dir = new THREE.Vector3(goalX - ball.p.x, 0, tz - ball.p.z).normalize();
          const pow = 4.4 + Math.random() * 1.8;
          ball.v.set(dir.x * pow, 0.3 + Math.random() * 0.6, dir.z * pow);
        }
        m.shots++;
        anims[pi].kickT = 1; // trigger the leg swing
        m.kickLock = p.isGK ? 0.35 : 0.3; // let the ball leave the boot before anyone else touches it
        break; // one kick per frame
      }
    }

    /* -- ball physics -- */
    ball.v.y -= GRAVITY * dt;
    ball.p.addScaledVector(ball.v, dt);

    if (ball.p.y < BALL_R) {
      ball.p.y = BALL_R;
      if (Math.abs(ball.v.y) > 0.5) ball.v.y = -ball.v.y * 0.52;
      else ball.v.y = 0;
      ball.v.x *= 0.9;
      ball.v.z *= 0.9;
    }
    if (ball.p.y <= BALL_R + 0.001) {
      const f = 1 / (1 + 1.4 * dt);
      ball.v.x *= f;
      ball.v.z *= f;
    }

    // side walls
    if (Math.abs(ball.p.z) > PITCH.hz - BALL_R) {
      ball.p.z = Math.sign(ball.p.z) * (PITCH.hz - BALL_R);
      ball.v.z *= -0.72;
      ball.v.x *= 0.92;
    }

    // goal detection (before end walls)
    const inMouth = Math.abs(ball.p.z) < GOAL.mouth - BALL_R * 0.4 && ball.p.y < GOAL.height;
    if (Math.abs(ball.p.x) > GOAL.lineX - BALL_R && inMouth && m.phase === "play") {
      const scorer = ball.p.x > 0 ? 0 : 1; // team 0 attacks +x
      m.scorer = scorer as 0 | 1;
      m.phase = "goal";
      m.phaseT = 0;
      m.shake = 0.13;
      const b = ctrl.burst;
      b.active = true;
      b.t = 0;
      b.x = THREE.MathUtils.clamp(ball.p.x, -2.9, 2.9);
      b.y = 0.75;
      b.z = THREE.MathUtils.clamp(ball.p.z, -0.5, 0.5);
      b.color.set(TEAM_COLORS[scorer]);
      onGoalRef.current(m.scorer);
      return;
    }

    // end walls (outside the goal mouth)
    if (Math.abs(ball.p.x) > PITCH.hx - BALL_R) {
      ball.p.x = Math.sign(ball.p.x) * (PITCH.hx - BALL_R);
      ball.v.x *= -0.72;
      ball.v.z *= 0.92;
    }

    // anti-stall: nudge a dead ball back into play
    if (ball.v.lengthSq() < 0.02) {
      m.stallT += dt;
      if (m.stallT > 2.6) {
        m.stallT = 0;
        ball.v.set((Math.random() - 0.5) * 3, 0.8, (Math.random() - 0.5) * 3);
      }
    } else m.stallT = 0;
  }

  return null;
}

/* ---------------- articulated player model ---------------- */

interface PlayerKit {
  jersey: THREE.MeshStandardMaterial[];
  gk: THREE.MeshStandardMaterial[];
  crest: [THREE.Texture, THREE.Texture];
  collar: THREE.MeshStandardMaterial[];
  collarTrim: THREE.MeshStandardMaterial[];
  shorts: THREE.MeshStandardMaterial[];
  gkShorts: THREE.MeshStandardMaterial[];
  socks: THREE.MeshStandardMaterial[];
  sockTrim: THREE.MeshStandardMaterial[];
  boots: THREE.MeshStandardMaterial[];
  bootTrim: THREE.MeshStandardMaterial[];
  skin: THREE.MeshStandardMaterial[];
  hair: THREE.MeshStandardMaterial[];
  glove: THREE.MeshStandardMaterial;
}

/**
 * Properly proportioned low-poly footballer: tapered jersey torso with
 * shoulders and a neck, head with three hair styles and skin-tone variety,
 * two-segment arms (jersey sleeve upper + skin forearm, elbows pumping),
 * hip/knee jointed legs with knee-high socks and laced boots. Limbs are
 * driven from the PlayerAnim channel written by MatchEngine — the run
 * cycle scales with actual speed, kicks swing the shooting leg through
 * hip and knee, celebrations punch both arms skyward.
 */
function PlayerModel({
  idx, team, isGK, anim, kit, numTex, faceTex, heightScale, spawn, groupRef,
}: {
  idx: number;
  team: 0 | 1;
  isGK: boolean;
  anim: PlayerAnim;
  kit: PlayerKit;
  numTex: THREE.Texture;
  faceTex: THREE.Texture;
  heightScale: number;
  spawn: [number, number, number];
  groupRef: (el: THREE.Group | null) => void;
}) {
  const thighL = useRef<THREE.Group>(null);
  const thighR = useRef<THREE.Group>(null);
  const shinL = useRef<THREE.Group>(null);
  const shinR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const foreL = useRef<THREE.Group>(null);
  const foreR = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const runPhase = useRef(idx * 1.7); // desync cycles across the squad

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const speed = anim.speed;
    const runAmt = Math.min(1, speed / 1.4);
    runPhase.current += dt * (3 + speed * 9);
    const s = Math.sin(runPhase.current);
    const c = Math.cos(runPhase.current);

    // kick swing (progress 1 → 0): right leg snaps forward, knee then boot
    const kick = anim.kickT;
    const kickSwing = kick > 0.001 ? Math.sin((1 - kick) * Math.PI) : 0;

    if (thighL.current && thighR.current && shinL.current && shinR.current) {
      const swing = s * 0.85 * runAmt;
      thighR.current.rotation.x = swing * (1 - kickSwing) - kickSwing * 1.5;
      thighL.current.rotation.x = -swing * (1 - kickSwing) + kickSwing * 0.25;
      shinR.current.rotation.x = Math.max(0, -s) * 1.15 * runAmt * (1 - kickSwing) + kickSwing * 1.15;
      shinL.current.rotation.x = Math.max(0, s) * 1.15 * runAmt;
    }
    if (armL.current && armR.current) {
      if (anim.celebrate > 0.5) {
        // both arms punched into the air, little pump
        const pump = Math.sin(runPhase.current * 3) * 0.12;
        armL.current.rotation.x = -0.25 + pump;
        armR.current.rotation.x = -0.25 - pump;
        armL.current.rotation.z = 2.45;
        armR.current.rotation.z = -2.45;
        if (foreL.current) foreL.current.rotation.x = -0.15;
        if (foreR.current) foreR.current.rotation.x = -0.15;
      } else {
        armL.current.rotation.x = -s * 0.75 * runAmt;
        armR.current.rotation.x = s * 0.75 * runAmt;
        armL.current.rotation.z = 0.14 + c * 0.03;
        armR.current.rotation.z = -0.14 - c * 0.03;
        // elbows stay flexed and pump against the arm swing
        if (foreL.current) foreL.current.rotation.x = -0.5 - runAmt * 0.55 - s * 0.28;
        if (foreR.current) foreR.current.rotation.x = -0.5 - runAmt * 0.55 + s * 0.28;
      }
    }
    if (torso.current) {
      // lean into sprints, subtle idle breathing, slight counter-rotation
      torso.current.rotation.x = 0.05 + runAmt * 0.16 + Math.sin(runPhase.current * 0.6) * 0.015;
      torso.current.rotation.z = s * 0.045 * runAmt;
      torso.current.rotation.y = s * 0.06 * runAmt;
    }
  });

  const jerseyMat = isGK ? kit.gk[team] : kit.jersey[team];
  const shortsMat = isGK ? kit.gkShorts[team] : kit.shorts[team];
  const sleeveMat = jerseyMat; // outfield sleeves match the shirt; GK long sleeves
  const skinMat = kit.skin[(idx * 3 + 1) % kit.skin.length];
  const hairMat = kit.hair[idx % kit.hair.length];
  const hairStyle = idx % 3; // 0 buzz-cut, 1 short cap, 2 afro
  const armSkin = isGK ? sleeveMat : skinMat; // keepers wear full sleeves

  return (
    <group ref={groupRef} position={spawn} scale={heightScale}>
      {/* grounded contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]}>
        <circleGeometry args={[0.19, 20]} />
        <meshBasicMaterial color="#050a04" transparent opacity={0.52} depthWrite={false} />
      </mesh>

      <group ref={torso} position={[0, 0.3, 0]}>
        {/* shorts + hips */}
        <mesh position={[0, 0.03, 0]}>
          <cylinderGeometry args={[0.084, 0.092, 0.1, 12]} />
          <primitive object={shortsMat} attach="material" />
        </mesh>
        {/* torso — tapered jersey, wider at the chest than the waist */}
        <mesh position={[0, 0.185, 0]}>
          <cylinderGeometry args={[0.096, 0.079, 0.21, 14]} />
          <primitive object={jerseyMat} attach="material" />
        </mesh>
        {/* shoulder yoke */}
        <mesh position={[0, 0.282, 0]} scale={[1.16, 0.66, 0.86]}>
          <sphereGeometry args={[0.093, 14, 12]} />
          <primitive object={jerseyMat} attach="material" />
        </mesh>
        {/* shirt number on the back */}
        <mesh position={[0, 0.2, -0.094]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.13, 0.13]} />
          <meshBasicMaterial map={numTex} transparent depthWrite={false} />
        </mesh>
        {/* team crest on the chest + broadcast-style front number */}
        <mesh position={[0.045, 0.242, 0.094]}>
          <planeGeometry args={[0.048, 0.06]} />
          <meshBasicMaterial map={kit.crest[team]} transparent depthWrite={false} />
        </mesh>
        <mesh position={[0, 0.204, 0.096]}>
          <planeGeometry args={[0.072, 0.072]} />
          <meshBasicMaterial map={numTex} transparent opacity={0.92} depthWrite={false} />
        </mesh>
        {/* knit collar + trim ring at the neck */}
        <mesh position={[0, 0.312, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.047, 0.012, 8, 16]} />
          <primitive object={kit.collar[team]} attach="material" />
        </mesh>
        <mesh position={[0, 0.323, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.038, 0.006, 8, 14]} />
          <primitive object={kit.collarTrim[team]} attach="material" />
        </mesh>

        {/* neck + head — slightly oval so it reads human, not a ball */}
        <mesh position={[0, 0.338, 0]}>
          <cylinderGeometry args={[0.03, 0.034, 0.05, 10]} />
          <primitive object={skinMat} attach="material" />
        </mesh>
        <mesh position={[0, 0.402, 0.004]} scale={[0.97, 1.05, 0.97]}>
          <sphereGeometry args={[0.074, 16, 14]} />
          <primitive object={skinMat} attach="material" />
        </mesh>
        {/* face — brows, eyes, mouth on a tiny decal plane */}
        <mesh position={[0, 0.407, 0.0805]}>
          <planeGeometry args={[0.095, 0.095]} />
          <meshBasicMaterial map={faceTex} transparent depthWrite={false} />
        </mesh>
        {/* hair — three styles so the squad doesn't look cloned */}
        {hairStyle === 0 && (
          <mesh position={[0, 0.428, -0.004]} scale={[1.03, 0.72, 1.03]}>
            <sphereGeometry args={[0.074, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2.2]} />
            <primitive object={hairMat} attach="material" />
          </mesh>
        )}
        {hairStyle === 1 && (
          <mesh position={[0, 0.424, -0.008]} scale={[1.06, 0.86, 1.06]}>
            <sphereGeometry args={[0.074, 12, 10, 0, Math.PI * 2, 0, Math.PI / 1.8]} />
            <primitive object={hairMat} attach="material" />
          </mesh>
        )}
        {hairStyle === 2 && (
          <group>
            <mesh position={[0, 0.44, -0.004]} scale={[1.05, 0.8, 1.05]}>
              <sphereGeometry args={[0.074, 12, 10, 0, Math.PI * 2, 0, Math.PI / 1.9]} />
              <primitive object={hairMat} attach="material" />
            </mesh>
            <mesh position={[0, 0.482, -0.006]}>
              <sphereGeometry args={[0.055, 10, 8]} />
              <primitive object={hairMat} attach="material" />
            </mesh>
          </group>
        )}

        {/* arms — shoulder pivot, elbow pivot, sleeve + skin + hand */}
        <group ref={armL} position={[-0.121, 0.262, 0]}>
          <mesh position={[0, -0.062, 0]}>
            <capsuleGeometry args={[0.031, 0.075, 3, 8]} />
            <primitive object={sleeveMat} attach="material" />
          </mesh>
          <group ref={foreL} position={[0, -0.115, 0]}>
            <mesh position={[0, -0.05, 0]}>
              <capsuleGeometry args={[0.024, 0.062, 3, 8]} />
              <primitive object={armSkin} attach="material" />
            </mesh>
            <mesh position={[0, -0.104, 0.004]}>
              <sphereGeometry args={[0.028, 8, 8]} />
              <primitive object={isGK ? kit.glove : armSkin} attach="material" />
            </mesh>
          </group>
        </group>
        <group ref={armR} position={[0.121, 0.262, 0]}>
          <mesh position={[0, -0.062, 0]}>
            <capsuleGeometry args={[0.031, 0.075, 3, 8]} />
            <primitive object={sleeveMat} attach="material" />
          </mesh>
          <group ref={foreR} position={[0, -0.115, 0]}>
            <mesh position={[0, -0.05, 0]}>
              <capsuleGeometry args={[0.024, 0.062, 3, 8]} />
              <primitive object={armSkin} attach="material" />
            </mesh>
            <mesh position={[0, -0.104, 0.004]}>
              <sphereGeometry args={[0.028, 8, 8]} />
              <primitive object={isGK ? kit.glove : armSkin} attach="material" />
            </mesh>
          </group>
        </group>

        {/* legs — hip pivot, knee pivot, knee-high sock, laced boot */}
        <group ref={thighL} position={[-0.052, 0.005, 0]}>
          <mesh position={[0, -0.035, 0]}>
            <capsuleGeometry args={[0.047, 0.045, 3, 8]} />
            <primitive object={shortsMat} attach="material" />
          </mesh>
          <mesh position={[0, -0.08, 0]}>
            <capsuleGeometry args={[0.044, 0.1, 3, 8]} />
            <primitive object={skinMat} attach="material" />
          </mesh>
          <group ref={shinL} position={[0, -0.16, 0]}>
            <mesh position={[0, -0.058, 0]}>
              <capsuleGeometry args={[0.034, 0.075, 3, 8]} />
              <primitive object={kit.socks[team]} attach="material" />
            </mesh>
            {/* sock trim ring at the top of the sock */}
            <mesh position={[0, -0.03, 0]}>
              <cylinderGeometry args={[0.037, 0.037, 0.018, 10]} />
              <primitive object={kit.sockTrim[team]} attach="material" />
            </mesh>
            {/* boot with a toe-cap forward and a brand trim stripe */}
            <mesh position={[0, -0.128, 0.024]}>
              <boxGeometry args={[0.056, 0.034, 0.118]} />
              <primitive object={kit.boots[team]} attach="material" />
            </mesh>
            <mesh position={[0, -0.144, 0.024]}>
              <boxGeometry args={[0.058, 0.012, 0.122]} />
              <primitive object={kit.bootTrim[team]} attach="material" />
            </mesh>
          </group>
        </group>
        <group ref={thighR} position={[0.052, 0.005, 0]}>
          <mesh position={[0, -0.035, 0]}>
            <capsuleGeometry args={[0.047, 0.045, 3, 8]} />
            <primitive object={shortsMat} attach="material" />
          </mesh>
          <mesh position={[0, -0.08, 0]}>
            <capsuleGeometry args={[0.044, 0.1, 3, 8]} />
            <primitive object={skinMat} attach="material" />
          </mesh>
          <group ref={shinR} position={[0, -0.16, 0]}>
            <mesh position={[0, -0.058, 0]}>
              <capsuleGeometry args={[0.034, 0.075, 3, 8]} />
              <primitive object={kit.socks[team]} attach="material" />
            </mesh>
            {/* sock trim ring at the top of the sock */}
            <mesh position={[0, -0.03, 0]}>
              <cylinderGeometry args={[0.037, 0.037, 0.018, 10]} />
              <primitive object={kit.sockTrim[team]} attach="material" />
            </mesh>
            <mesh position={[0, -0.128, 0.024]}>
              <boxGeometry args={[0.056, 0.034, 0.118]} />
              <primitive object={kit.boots[team]} attach="material" />
            </mesh>
            <mesh position={[0, -0.144, 0.024]}>
              <boxGeometry args={[0.058, 0.012, 0.122]} />
              <primitive object={kit.bootTrim[team]} attach="material" />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

/* ---------------- camera ---------------- */

function CameraRig({ still, ctrl }: { still: boolean; ctrl: MatchCtrl }) {
  const target = useMemo(() => new THREE.Vector3(), []);
  const size = useThree((s) => s.size);
  // NOTE: this compares the CANVAS width, not the viewport — the hero column
  // is ~630px wide on a 1280px desktop, so the cutoff must sit below that
  // or desktop silently renders the mobile framing
  const wide = size.width >= 500;
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const px = still ? 0 : state.pointer.x;
    const py = still ? 0 : state.pointer.y;
    const sh = ctrl.shake;
    // FC27 broadcast seat: a touch lower and closer than before — the dark
    // bowl now fills the upper frame behind the floodlit carpet, foreground
    // stand heads anchor the bottom edge. Idle sway + pointer parallax kept.
    const dist = wide ? 8.9 : 9.7;
    const height = wide ? 3.8 : 4.2;
    target.set(
      px * (wide ? 0.3 : 0.2) + Math.sin(t * 47) * sh,
      height + py * 0.3 + Math.cos(t * 53) * sh * 0.5,
      dist
    );
    state.camera.position.lerp(target, 1 - Math.pow(0.0015, dt));
    state.camera.lookAt(0, wide ? 0.7 : 0.55, 0);
  });
  return null;
}

/* ---------------- scene composition ---------------- */

function Scene({ still, onGoal, ctrl }: { still: boolean; onGoal: (team: 0 | 1) => void; ctrl: MatchCtrl }) {
  const group = useRef<THREE.Group>(null);
  const pitchTex = useMemo(() => makePitchTexture(), []);
  const ballTex = useMemo(() => makeBallTexture(), []);
  const netTex = useMemo(() => makeNetTexture(), []);
  const glowTex = useMemo(() => makeGlowTexture(), []);
  const faceTex = useMemo(() => makeFaceTexture(), []);
  // stadium dressing: LED perimeter boards ringing the turf
  const boardFar = useMemo(() => makeBoardTexture("KICKOFF ARENA", "MATCH NIGHT · BOOK YOUR SLOT", 6.9, "400 LUX TURF", "UTTARA · SECTOR 14"), []);
  const boardNear = useMemo(() => makeBoardTexture("KICKOFF ARENA", "UTTARA · SECTOR 14", 6.9, "400 LUX TURF", "BOOK IN 60 SECONDS"), []);
  const boardSide = useMemo(() => makeBoardTexture("KICKOFF ARENA", "5-A-SIDE · DHAKA", 5.4), []);
  const ballRef = useRef<THREE.Mesh>(null);
  const ballShadowRef = useRef<THREE.Mesh>(null);
  const playerRefs = useRef<(THREE.Group | null)[]>([]);
  const anims = useMemo<PlayerAnim[]>(() => Array.from({ length: 10 }, () => ({ speed: 0, kickT: 0, celebrate: 0 })), []);

  // shared kit materials — FC27 club kits: UTTARA FC green vs DHAKA XI white
  // pinstripes, navy GK with green flash vs hot-pink GK (the brand accent).
  const kit = useMemo<PlayerKit>(() => {
    const std = (color: string, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness });
    const knit = (kind: "home" | "away" | "gk0" | "gk1") =>
      new THREE.MeshStandardMaterial({ map: makeJerseyTexture(kind), roughness: 0.55 });
    return {
      jersey: [knit("home"), knit("away")],
      gk: [knit("gk0"), knit("gk1")],
      crest: [makeCrestTexture(0), makeCrestTexture(1)],
      collar: [std("#0C0C0C", 0.5), std("#171A29", 0.5)],
      collarTrim: [std("#07F468", 0.5), std("#07F468", 0.5)], // brand trim both clubs
      shorts: [std("#171A29", 0.65), std("#171A29", 0.65)], // navy shorts both sides
      gkShorts: [std("#0C0C0C", 0.65), std("#0C0C0C", 0.65)],
      socks: [std("#e11d48", 0.7), std("#f2f4f8", 0.7)], // crimson socks / white socks
      sockTrim: [std("#171A29", 0.6), std("#171A29", 0.6)],
      boots: [std("#131313", 0.45), std("#f2f4f8", 0.5)], // black boots / white boots
      bootTrim: [std("#e11d48", 0.5), std("#171A29", 0.5)],
      skin: ["#c68863", "#a96b3f", "#8a5433", "#e3a877", "#b57a4d"].map((c) => std(c, 0.85)),
      hair: [std("#191410", 0.9), std("#2b1c10", 0.9), std("#3a2313", 0.9)],
      glove: std("#f2f4f8", 0.7),
    };
  }, []);

  // shirt-number decals (painted on tiny canvases, one per player) —
  // white numbers on the green home shirts, navy on the white away shirts
  const numTex = useMemo(() => Array.from({ length: 10 }, (_, i) => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = i < 5 ? "rgba(255,255,255,0.96)" : "rgba(23,26,41,0.95)";
    g.font = "900 86px 'Archivo Black', 'Arial Black', sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(String(SHIRT_NUMBERS[i % 5]), 64, 70);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }), []);

  // the diorama lives in its own hero column (text sits beside it in the
  // page grid) — lifted slightly so the island + shadow pool centre on the
  // canvas instead of sinking below it
  const size = useThree((s) => s.size);
  const wide = size.width >= 500;
  const xOff = 0;
  const yOff = wide ? 0 : -0.3;

  useFrame((state) => {
    if (group.current) {
      // gentler idle swing — the towers now stand further out, so the sway is
      // trimmed to keep every pole inside the canvas while the scene reads big
      group.current.rotation.y = still ? 0 : Math.sin(state.clock.elapsedTime * 0.09) * 0.05;
    }
  });

  return (
    <group ref={group} position={[xOff, yOff, 0]}>
      <PitchIsland pitchTex={pitchTex} glowTex={glowTex} />

      {/* goals */}
      <GoalPost dir={1} netTex={netTex} />
      <GoalPost dir={-1} netTex={netTex} />

      {/* four corner flags — planted on the chalk corners of the boundary */}
      <CornerFlag x={-2.72} z={-1.88} />
      <CornerFlag x={2.72} z={-1.88} />
      <CornerFlag x={-2.72} z={1.88} />
      <CornerFlag x={2.72} z={1.88} />

      {/* floodlight towers — framed outside the corners so poles don't slice across the pitch */}
      <Floodlight position={[-3.25, 0.02, -2.32]} glowTex={glowTex} ctrl={ctrl} index={0} />
      <Floodlight position={[3.25, 0.02, -2.32]} glowTex={glowTex} ctrl={ctrl} index={1} />
      <Floodlight position={[-3.25, 0.02, 2.32]} glowTex={glowTex} ctrl={ctrl} index={2} />
      <Floodlight position={[3.25, 0.02, 2.32]} glowTex={glowTex} ctrl={ctrl} index={3} />

      <LightPool x={-1.6} z={0.95} ctrl={ctrl} index={2} />
      <LightPool x={1.6} z={0.95} ctrl={ctrl} index={3} />
      <LightPool x={-1.5} z={-0.85} ctrl={ctrl} index={0} size={3.1} />
      <LightPool x={1.5} z={-0.85} ctrl={ctrl} index={1} size={3.1} />
      <LightBeam from={[-3.25, 2.42, 2.32]} to={[-1.6, 0, 0.95]} ctrl={ctrl} index={2} width={0.95} />
      <LightBeam from={[3.25, 2.42, 2.32]} to={[1.6, 0, 0.95]} ctrl={ctrl} index={3} width={0.95} />
      <LightBeam from={[-3.25, 2.42, -2.32]} to={[-1.5, 0, -0.85]} ctrl={ctrl} index={0} width={0.85} />
      <LightBeam from={[3.25, 2.42, -2.32]} to={[1.5, 0, -0.85]} ctrl={ctrl} index={1} width={0.85} />

      {/* LED perimeter boards ring the turf on all four sides (near-black LED
          + signature-green brand type); the far board scrolls like real
          stadium LEDs. Behind them the dark stadium bowl rises. */}
      <AdBoard position={[0, 0, -2.62]} length={6.9} tex={boardFar} scroll />
      <AdBoard position={[0, 0, 2.62]} length={6.9} tex={boardNear} />
      <AdBoard position={[-3.2, 0, 0]} rotationY={Math.PI / 2} length={5.4} tex={boardSide} />
      <AdBoard position={[3.2, 0, 0]} rotationY={-Math.PI / 2} length={5.4} tex={boardSide} />

      {/* ============ stadium bowl — dark bleachers, instanced crowd, roofs ============ */}
      {STANDS.map((s, i) => (
        <StandRun key={i} position={s.position} rotationY={s.rotationY} length={s.length} rows={s.rows} roof={s.roof} />
      ))}
      <Crowd stands={STANDS} />
      {/* flags on the far roofline — green, white, pink */}
      <WaveFlag position={[-3.6, 1.38, -3.1]} color="#07F468" />
      <WaveFlag position={[-1.7, 1.38, -3.1]} color="#e8ecf2" />
      <WaveFlag position={[1.7, 1.38, -3.1]} color="#f02475" />
      <WaveFlag position={[3.6, 1.38, -3.1]} color="#07F468" />

      {/* two brand clubs — UTTARA FC green vs DHAKA XI white, fully articulated */}
      {Array.from({ length: 10 }).map((_, i) => {
        const team = (i < 5 ? 0 : 1) as 0 | 1;
        const pIdx = i % 5;
        const dir = team === 0 ? 1 : -1;
        // varied heights so the squad doesn't look cloned; keepers a touch taller
        const hs = 0.94 + ((i * 37) % 9) / 100 + (pIdx === 0 ? 0.03 : 0);
        return (
          <PlayerModel
            key={i}
            idx={i}
            team={team}
            isGK={pIdx === 0}
            anim={anims[i]}
            kit={kit}
            numTex={numTex[i]}
            faceTex={faceTex}
            heightScale={hs}
            spawn={[FORMATION[pIdx][0] * dir, 0, FORMATION[pIdx][1]]}
            groupRef={(el) => { playerRefs.current[i] = el; }}
          />
        );
      })}

      {/* match ball */}
      <mesh ref={ballRef} position={[0, BALL_R, 0]}>
        <sphereGeometry args={[BALL_R, 24, 24]} />
        <meshStandardMaterial map={ballTex} roughness={0.42} />
      </mesh>
      <mesh ref={ballShadowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0]}>
        <circleGeometry args={[0.12, 20]} />
        <meshBasicMaterial color="#050a04" transparent opacity={0.48} depthWrite={false} />
      </mesh>

      <Confetti ctrl={ctrl} />
      <MatchEngine
        ctrl={ctrl}
        still={still}
        onGoal={onGoal}
        playerRefs={playerRefs}
        ballRef={ballRef}
        ballShadowRef={ballShadowRef}
        anims={anims}
      />
      <LightsRig ctrl={ctrl} />
    </group>
  );
}

/* ---------------- HUD + canvas ---------------- */

function fmtClock(s: number): string {
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export default function TurfScene() {
  const still =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [goalEvt, setGoalEvt] = useState<{ team: 0 | 1; key: number } | null>(null);
  const goalTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [clock, setClock] = useState(0);
  const ctrl = useMemo(() => newCtrl(), []);

  // match clock — loops every 90 virtual minutes
  useEffect(() => {
    if (still) return;
    const iv = setInterval(() => setClock((c) => (c + 1) % 5400), 1000);
    return () => clearInterval(iv);
  }, [still]);

  const handleGoal = useCallback((team: 0 | 1) => {
    setScore((s) => (team === 0 ? [s[0] + 1, s[1]] : [s[0], s[1] + 1]));
    setGoalEvt({ team, key: Date.now() });
    // one managed timer: a second goal inside 2.1s resets the banner instead
    // of two bare timers racing to clear each other early; unmount clears it
    if (goalTimerRef.current) clearTimeout(goalTimerRef.current);
    goalTimerRef.current = setTimeout(() => setGoalEvt(null), 2100);
  }, []);

  useEffect(() => () => {
    if (goalTimerRef.current) clearTimeout(goalTimerRef.current);
  }, []);

  return (
    <>
      <Canvas
        camera={{ position: [0, 4.1, 9.2], fov: 50 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => { gl.toneMappingExposure = 1.05; }}
        style={{ position: "absolute", inset: 0 }}
        aria-hidden="true"
      >
        <fog attach="fog" args={["#0f131d", 10, 26]} />
        <Scene still={still} onGoal={handleGoal} ctrl={ctrl} />
        <CameraRig still={still} ctrl={ctrl} />
      </Canvas>

      {/* live scoreboard HUD */}
      <div className="match-scoreboard" aria-hidden="true">
        <div className="sb-top">
          <span className="sb-live"><span className="sb-dot" /> Live</span>
          <span className="sb-clock">{fmtClock(clock)}</span>
        </div>
        <div className="sb-row">
          <span className="sb-team"><span className="sb-kit" style={{ background: TEAM_COLORS[0] }} /> {TEAM_NAMES[0]}</span>
          <span className="sb-score" key={`${score[0]}-${score[1]}`}>{score[0]} : {score[1]}</span>
          <span className="sb-team">{TEAM_NAMES[1]} <span className="sb-kit" style={{ background: TEAM_COLORS[1] }} /></span>
        </div>
      </div>

      {/* goal celebration overlay */}
      {goalEvt && (
        <>
          <div key={`b${goalEvt.key}`} className={`goal-banner ${goalEvt.team === 0 ? "gb-home" : "gb-away"}`}>
            GOAL!
          </div>
          <div key={`f${goalEvt.key}`} className="goal-flash" />
        </>
      )}
    </>
  );
}

