import type { CSSProperties } from "react";

/* Shared recharts tooltip skin — the owner "FC27 AUTHENTIC" design system.
   The hover card must read as one of the flat .ad-card surfaces: near-black
   fill #0C0C0C, hairline rgba-white border, 4px radius, ElectronicArts-style
   ink hierarchy (white label, dim items). It must NEVER fall back to a light
   "white card" (the pre-FC27 light skin) — owner.css additionally hardens
   .recharts-default-tooltip so a chart that forgets {...TIP} still cannot
   render a light hover card on the dark canvas.

   Usage: spread {...TIP} on every <Tooltip>. Treemap needs the <Tooltip> as a
   CHILD of <Treemap> (recharts picks it up via findChildByType). */

export const TOOLTIP_CARD: CSSProperties = {
  backgroundColor: "#0C0C0C",
  border: "1px solid rgba(255,255,255,0.14)",
  borderRadius: 4,
  fontSize: 12,
  color: "#E7E7E3",
  boxShadow: "0 12px 32px rgba(0, 0, 0, 0.5)",
  padding: "9px 12px",
};

export const TIP = {
  contentStyle: TOOLTIP_CARD,
  labelStyle: { color: "#FFFFFF", fontWeight: 700, marginBottom: 2 },
  itemStyle: { color: "#AFAFAF", paddingTop: 2, paddingBottom: 2 },
};
