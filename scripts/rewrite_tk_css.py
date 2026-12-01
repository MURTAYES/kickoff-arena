"""Rewrite the Reserve & Pay (tk-*) CSS block in guest.css.

Replaces lines 123..799 (1-indexed) — the old "matchday ticket office"
checkout styles — with the new focused single-card checkout styles.
Everything before line 123 and from line 801 (slot ticket cards) is kept.
"""
from pathlib import Path

CSS = Path("/home/z/my-project/src/components/turf/guest/guest.css")
lines = CSS.read_text().splitlines(keepends=True)

# sanity checks on the splice boundaries
assert lines[122].startswith("/* ===="), f"line 123 unexpected: {lines[122]!r}"
assert lines[798].rstrip() == "}", f"line 799 unexpected: {lines[798]!r}"
assert "redesigned slot ticket cards" in lines[800], f"line 801 unexpected: {lines[800]!r}"

NEW_BLOCK = """/* ============================================================
   Reserve & Pay — focused single-card checkout ("night office").
   A deep navy room with a faint chalk grid and pink/lime glows.
   ONE white card carries the whole flow vertically: order rows →
   fields → method tiles → segmented plan → a single pink CTA.
   Staggered entrances, sliding segmented thumb, animated totals.
   ============================================================ */
.tk-room {
  background:
    radial-gradient(860px 460px at 8% -8%, rgba(240, 36, 117, 0.14), transparent 60%),
    radial-gradient(900px 520px at 100% 6%, rgba(125, 206, 10, 0.1), transparent 62%),
    repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.04) 0 2px, transparent 2px 110px),
    repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.03) 0 2px, transparent 2px 110px),
    #0e1526;
}

/* centered single column */
.tk-stage {
  width: min(100%, 460px);
  margin: 0 auto;
  display: flex;
  flex-direction: column;
}

.tk-card {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  border-radius: 26px;
  background: #ffffff;
  padding: 1.15rem 1.15rem 1.25rem;
  box-shadow:
    0 34px 80px rgba(4, 8, 18, 0.55),
    0 2px 0 rgba(255, 255, 255, 0.7) inset;
}

/* header — kicker + ref chip */
.tk-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
}
.tk-ref {
  font-family: var(--font-geist-mono, ui-monospace, monospace);
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: #5d7223;
  background: #f3f9e4;
  border-radius: 999px;
  padding: 0.3rem 0.65rem;
}
.tk-kicker {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.62rem;
  font-weight: 900;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #5d7223;
}
.tk-kicker::before {
  content: "";
  width: 14px;
  height: 3px;
  border-radius: 999px;
  background: #f02475;
}

/* order rows */
.tk-rows {
  display: flex;
  flex-direction: column;
  gap: 0.42rem;
  border-radius: 18px;
  background: #f7fbe9;
  padding: 0.8rem 0.9rem;
}
.tk-row {
  display: flex;
  align-items: baseline;
  gap: 0.55rem;
  font-size: 0.86rem;
  font-weight: 800;
  color: #17210d;
}
.tk-row-day {
  align-items: center;
  padding-bottom: 0.15rem;
}
.tk-row-time {
  min-width: 5.6rem;
  font-variant-numeric: tabular-nums;
}
.tk-row-dur {
  font-size: 0.66rem;
  font-weight: 800;
  color: #8a9b5c;
}
.tk-row-price {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}
.tk-total {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-top: 0.25rem;
  border-top: 2px dashed rgba(23, 33, 13, 0.12);
  padding-top: 0.55rem;
  font-size: 0.72rem;
  font-weight: 900;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #5d7223;
}
.tk-total b {
  font-family: var(--font-display, sans-serif);
  font-size: 1.3rem;
  letter-spacing: 0;
  text-transform: none;
  color: #17210d;
}

/* fields — side by side when they fit */
.tk-fields {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.55rem;
}
@media (min-width: 480px) {
  .tk-fields { grid-template-columns: 1fr 1fr; }
}
.tk-input {
  height: 2.9rem;
  border-radius: 14px;
  border: 1.5px solid rgba(23, 33, 13, 0.14);
  background: #fbfdf3;
  color: #17210d;
  font-weight: 700;
}
.tk-input::placeholder {
  color: rgba(23, 33, 13, 0.35);
  font-weight: 600;
}
.tk-input:focus {
  border-color: #7dce0a;
  box-shadow: 0 0 0 3px rgba(125, 206, 10, 0.22);
}

/* pay-method tiles */
.tk-methods {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.5rem;
}
.tk-m {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  height: 4.2rem;
  border-radius: 16px;
  border: 1.5px solid rgba(23, 33, 13, 0.12);
  background: #fbfdf3;
  cursor: pointer;
  transition: border-color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
}
.tk-m:hover {
  border-color: rgba(23, 33, 13, 0.3);
  transform: translateY(-2px);
}
.tk-m-on {
  transform: translateY(-2px);
  box-shadow: 0 12px 24px rgba(23, 33, 13, 0.14);
}
.tk-m-ic {
  display: grid;
  place-items: center;
  width: 1.8rem;
  height: 1.8rem;
  border-radius: 10px;
  color: #ffffff;
  flex-shrink: 0;
}
.tk-m-label {
  font-size: 0.72rem;
  font-weight: 900;
  color: #17210d;
}
.tk-m-check {
  position: absolute;
  top: -7px;
  right: -7px;
  display: grid;
  place-items: center;
  width: 1.3rem;
  height: 1.3rem;
  border-radius: 999px;
  background: #161e30;
  color: #a8e04a;
  border: 2px solid #ffffff;
}

/* payment plan — segmented toggle with a sliding thumb */
.tk-seg {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  background: #f3f9e4;
  border-radius: 999px;
  padding: 4px;
}
.tk-seg-thumb {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 4px;
  width: calc(50% - 4px);
  border-radius: 999px;
  background: #161e30;
  box-shadow: 0 8px 18px rgba(22, 30, 48, 0.28);
}
.tk-seg-opt {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  height: 2.5rem;
  border: 0;
  background: none;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 800;
  color: #5d7223;
  cursor: pointer;
  transition: color 0.2s ease;
  white-space: nowrap;
  padding: 0 0.4rem;
}
.tk-seg-opt b {
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}
.tk-seg-opt.tk-seg-on { color: #ffffff; }

/* the ONE pay button */
.tk-pay {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.tk-cta {
  height: 3.3rem;
  border-radius: 999px;
  background: #f02475;
  color: #ffffff;
  font-size: 0.98rem;
  font-weight: 900;
  letter-spacing: 0.01em;
  position: relative;
  overflow: hidden;
  box-shadow: 0 16px 34px rgba(240, 36, 117, 0.4);
  transition: background 0.15s ease, transform 0.15s ease;
}
.tk-cta:hover {
  background: #dd1a67;
  transform: translateY(-1px);
}
.tk-cta:active {
  transform: translateY(0) scale(0.99);
}
.tk-cta:disabled {
  opacity: 0.8;
}
.tk-cancel {
  font-size: 0.74rem;
  font-weight: 800;
  color: rgba(23, 33, 13, 0.45);
  background: none;
  border: 0;
  padding: 0;
  cursor: pointer;
  width: fit-content;
}
.tk-cancel:hover {
  color: #f02475;
}

/* ticket-office top strip (dark) */
.tk-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
}
.tk-back {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  height: 2.25rem;
  padding: 0 0.9rem 0 0.55rem;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  color: #ffffff;
  font-size: 0.74rem;
  font-weight: 900;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.15s ease, transform 0.15s ease;
}
.tk-back:hover {
  background: rgba(255, 255, 255, 0.22);
  transform: translateX(-1px);
}
.tk-title {
  font-family: var(--font-display, sans-serif);
  font-size: 1.02rem;
  letter-spacing: 0.06em;
  color: #ffffff;
  text-align: center;
}
.tk-title span { color: #ff5c94; }
.tk-clock {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  flex-shrink: 0;
  padding: 0.34rem 0.75rem;
  border-radius: 999px;
  background: rgba(125, 206, 10, 0.18);
  color: #c9f06a;
  font-family: var(--font-geist-mono, ui-monospace, monospace);
  font-size: 0.78rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.tk-clock-hot {
  background: #f02475;
  color: #ffffff;
  animation: tk-hot 1.1s ease-in-out infinite;
}
@keyframes tk-hot {
  50% { box-shadow: 0 10px 30px rgba(240, 36, 117, 0.5); }
}

@media (max-width: 380px) {
  .tk-methods {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (prefers-reduced-motion: reduce) {
  .tk-clock-hot {
    animation: none !important;
  }
  .tk-cta,
  .tk-m,
  .tk-back {
    transition: none !important;
    transform: none !important;
  }
}
"""

new_lines = lines[:122] + [NEW_BLOCK] + lines[800:]
CSS.write_text("".join(new_lines))
print(f"OK — guest.css rewritten: {len(new_lines)} lines (was {len(lines)})")
