"""Replace the Reserve & Pay (co-*) style block in guest.css with the
Match Day checkout design: white mega-frame popup, navy order match-card,
light lime form panels, pink pill CTA. Flat solids + hairlines only."""
from pathlib import Path

p = Path("/home/z/my-project/src/components/turf/guest/guest.css")
css = p.read_text()

start_marker = "/* ============================================================\n   Reserve & Pay"
end_marker = "/* ==== redesigned slot ticket cards ==== */"
i = css.index(start_marker)
j = css.index(end_marker)

new_block = """/* ============================================================
   Reserve & Pay — popup dialog, Match Day edition. A white
   mega-frame (the booking page's own card language) holding a navy
   order match-card on the left and pale-lime form panels on the
   right. Flat solids + hairlines, pink pill CTA, lime hold bar —
   no glass panels, no gradient text, no glow blobs.
   Mobile: bottom sheet with a sticky pay bar.
   ============================================================ */
.co-room {
  background: rgba(15, 23, 6, 0.55);
  backdrop-filter: blur(4px);
}

/* the dialog panel — white mega-frame */
.co-pop {
  background: #ffffff;
  box-shadow: 0 32px 80px rgba(15, 23, 6, 0.45), 0 2px 0 rgba(255, 255, 255, 0.6) inset;
}

/* dialog header strip */
.co-pop-head {
  padding: 0.8rem 1rem;
  border-bottom: 1.5px solid #e9f2d4;
  background: transparent;
}
@media (min-width: 640px) {
  .co-pop-head { padding: 0.9rem 1.5rem; }
}
.co-title {
  font-family: var(--font-display, sans-serif);
  font-size: 1.02rem;
  color: #17210d;
  text-align: center;
  white-space: nowrap;
}
.co-title span { color: #f02475; }
.co-back {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  height: 2.2rem;
  padding: 0 0.85rem 0 0.55rem;
  border-radius: 999px;
  border: 1.5px solid #dbe6c2;
  background: #f4fae2;
  color: #41521a;
  font-size: 0.74rem;
  font-weight: 800;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.15s ease, color 0.15s ease;
}
.co-back:hover { background: #ecf7cf; color: #17210d; }
.co-clock {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  flex-shrink: 0;
  padding: 0.32rem 0.7rem;
  border-radius: 999px;
  background: #10182b;
  color: #c8e56f;
  font-family: var(--font-geist-mono, ui-monospace, monospace);
  font-size: 0.78rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.co-clock-hot {
  background: #f02475;
  color: #ffffff;
}

/* ---------- two-column body ---------- */
.co-page {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.8rem;
  align-items: start;
}
@media (min-width: 1024px) {
  .co-page {
    grid-template-columns: minmax(0, 46fr) minmax(0, 54fr);
    gap: 1rem;
  }
}
.co-col {
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  min-width: 0;
}

/* LEFT — navy order match-card (reference match panels) */
.co-order {
  border-radius: 20px;
  background: #101a2e;
  border: 1px solid #232d47;
  padding: 1.05rem 1.1rem 1.15rem;
  color: #f2f5fb;
  box-shadow: 0 16px 34px rgba(10, 16, 30, 0.22);
}

/* RIGHT — pale-lime form panel */
.co-light {
  border-radius: 18px;
  background: #fbfdf5;
  border: 1.5px solid #e3eecb;
  padding: 1rem 1.1rem 1.1rem;
}

/* kickers — uppercase poster labels, colour by surface */
.co-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.co-kicker {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.66rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #5d7223;
}
.co-kicker svg { color: #f02475; }
.co-order .co-kicker { color: #8fa2c9; }
.co-order .co-kicker svg { color: #a4da2e; }

.co-ref {
  font-family: var(--font-geist-mono, ui-monospace, monospace);
  font-size: 0.64rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: #8fa2c9;
}

.co-date {
  margin-top: 0.45rem;
  font-size: 1.08rem;
  font-weight: 800;
  color: #f2f5fb;
}
.co-slotlist {
  margin-top: 0.65rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}
.co-slot {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: 12px;
  background: #0d1526;
  border: 1px solid #232d47;
  padding: 0.5rem 0.65rem;
}
.co-slot-ic {
  display: grid;
  place-items: center;
  width: 1.45rem;
  height: 1.45rem;
  border-radius: 7px;
  background: #a4da2e;
  color: #17210d;
  flex-shrink: 0;
}
.co-slot-time {
  font-family: var(--font-geist-mono, ui-monospace, monospace);
  font-size: 0.82rem;
  font-weight: 700;
  color: #f2f5fb;
  font-variant-numeric: tabular-nums;
}
.co-slot-dur {
  font-size: 0.62rem;
  font-weight: 700;
  color: #c8e56f;
  background: rgba(164, 218, 46, 0.14);
  padding: 0.14rem 0.5rem;
  border-radius: 999px;
}
.co-slot-price {
  margin-left: auto;
  font-weight: 800;
  color: #f2f5fb;
  font-variant-numeric: tabular-nums;
}
.co-dash {
  margin-top: 0.75rem;
  border-top: 1.5px dashed #2a3552;
}
.co-total {
  margin-top: 0.55rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 0.68rem;
  font-weight: 700;
  color: #8fa2c9;
}
.co-total b {
  font-size: 1.5rem;
  font-weight: 800;
  color: #a4da2e;
  font-variant-numeric: tabular-nums;
}

/* trust chips — quiet facts on pale lime */
.co-trust {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.co-trust span {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  border-radius: 999px;
  background: #f4fae2;
  border: 1.5px solid #dbe6c2;
  padding: 0.34rem 0.7rem;
  font-size: 0.64rem;
  font-weight: 700;
  color: #41521a;
}
.co-trust svg { color: #f02475; }

/* hold banner — solid lime (hot: solid pink) */
.co-holdbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  border-radius: 16px;
  background: linear-gradient(160deg, #a4da2e 0%, #8fc81c 60%, #7dbb14 100%);
  box-shadow: 0 12px 26px rgba(96, 160, 6, 0.3), 0 1px 0 rgba(255, 255, 255, 0.4) inset;
  padding: 0.8rem 1rem;
  color: #17210d;
}
.co-holdbar-l { min-width: 0; }
.co-holdbar-title {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.76rem;
  font-weight: 800;
  color: #17210d;
}
.co-holdbar p {
  margin-top: 0.25rem;
  font-size: 0.7rem;
  font-weight: 600;
  color: rgba(23, 33, 13, 0.68);
  line-height: 1.45;
}
.co-count {
  flex-shrink: 0;
  font-family: var(--font-geist-mono, ui-monospace, monospace);
  font-size: 1.8rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: #17210d;
  font-variant-numeric: tabular-nums;
}
.co-holdbar-hot {
  background: #f02475;
  box-shadow: 0 12px 26px rgba(240, 36, 117, 0.35);
}
.co-holdbar-hot .co-holdbar-title { color: #ffffff; }
.co-holdbar-hot p { color: rgba(255, 255, 255, 0.82); }
.co-holdbar-hot .co-count { color: #ffffff; }

/* fields — white inputs with olive hairline */
.co-fields {
  margin-top: 0.55rem;
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.55rem;
}
@media (min-width: 480px) {
  .co-fields { grid-template-columns: 1fr 1fr; }
  .co-fields .co-hint { grid-column: 1 / -1; }
}
.co-hint {
  font-size: 0.66rem;
  font-weight: 600;
  color: #7c8f56;
}
.co-input {
  height: 2.75rem;
  border-radius: 12px;
  border: 1.5px solid #dbe6c2 !important;
  background: #ffffff !important;
  color: #17210d !important;
  font-weight: 700;
}
.co-input::placeholder { color: #a9b77e; }
.co-input:focus {
  border-color: #a4da2e !important;
  box-shadow: 0 0 0 3px rgba(164, 218, 46, 0.2) !important;
}

/* pay-method tiles — white tiles, brand chip + label */
.co-methods {
  margin-top: 0.55rem;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.45rem;
}
.co-m {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.38rem;
  height: 4.3rem;
  border-radius: 14px;
  border: 1.5px solid #e3eecb;
  background: #ffffff;
  cursor: pointer;
  opacity: 0.72;
  transition: opacity 0.15s ease, border-color 0.15s ease, background 0.15s ease;
}
.co-m:hover {
  opacity: 1;
  border-color: #c6d9a0;
}
.co-m-on {
  opacity: 1;
  border-color: #f02475 !important;
  background: #fdf2f7;
}
.co-m-ic {
  display: grid;
  place-items: center;
  width: 1.7rem;
  height: 1.7rem;
  border-radius: 8px;
  color: #ffffff;
  flex-shrink: 0;
}
.co-m-label {
  font-size: 0.7rem;
  font-weight: 800;
  color: #17210d;
}

/* payment plan — two pale option cards, pink selection */
.co-plans {
  margin-top: 0.55rem;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}
.co-plan {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.18rem;
  border-radius: 14px;
  border: 1.5px solid #e3eecb;
  background: #ffffff;
  padding: 0.7rem 0.8rem;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.co-plan:hover { border-color: #c6d9a0; }
.co-plan-on {
  border-color: #f02475 !important;
  background: #fdf2f7;
}
.co-plan-name {
  font-size: 0.68rem;
  font-weight: 700;
  color: #5d7223;
}
.co-plan-on .co-plan-name { color: #c81e50; }
.co-plan-amt {
  font-size: 1.12rem;
  font-weight: 800;
  color: #17210d;
  font-variant-numeric: tabular-nums;
}
.co-plan-sub {
  font-size: 0.64rem;
  font-weight: 600;
  color: #7c8f56;
}

/* CTA — solid brand pink pill */
.co-cta {
  height: 3.1rem;
  border-radius: 999px;
  background: #f02475;
  color: #ffffff;
  font-size: 0.95rem;
  font-weight: 800;
  box-shadow: 0 12px 26px rgba(240, 36, 117, 0.4), 0 1px 0 rgba(255, 255, 255, 0.25) inset;
  transition: background 0.15s ease, transform 0.15s ease;
}
.co-cta:active:not(:disabled) { transform: scale(0.98); }
.co-cta:disabled { opacity: 0.7; cursor: default; }
.co-cta:hover:not(:disabled) { background: #dd1a67; }
.co-cancel {
  font-size: 0.74rem;
  font-weight: 700;
  color: #7c8f56;
  background: none;
  border: 0;
  padding: 0;
  cursor: pointer;
  width: fit-content;
}
.co-cancel:hover { color: #f02475; }

@media (max-width: 380px) {
  .co-title { font-size: 0.84rem; }
  .co-methods { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .co-plans { grid-template-columns: 1fr; }
}

@media (prefers-reduced-motion: reduce) {
  .co-room, .co-pop { transition: none !important; animation: none !important; }
}

"""

css = css[:i] + new_block + css[j:]
p.write_text(css)
print("co-* block replaced:", len(new_block), "chars; file now", len(css), "chars")
