"use client";

// Press-and-hold payment button — the hold IS the confirmation gesture.
// While held, a sweep fills the pill and the label flips to "Confirming
// payment…"; release early and it rewinds. When the hold completes, the
// parent's pay() runs (gateway call → success pass). Keyboard users hold
// Space/Enter instead of the pointer.

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Lock, ShieldCheck } from "lucide-react";

const HOLD_MS = 1300;
const REWIND_MS = 220;

export default function HoldToPay({
  amount, onConfirm, disabled, confirming, className = "",
}: {
  amount: string;
  onConfirm: () => void;
  disabled?: boolean;
  confirming?: boolean;
  className?: string;
}) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const rafRef = useRef<number | null>(null);
  const t0Ref = useRef(0);
  const progRef = useRef(0);
  const firedRef = useRef(false);

  const stopLoop = () => {
    if (rafRef.current != null) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
  };

  const rewind = useCallback(() => {
    const start = progRef.current;
    if (start <= 0) return;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.max(0, 1 - (t - t0) / REWIND_MS);
      progRef.current = start * k;
      setProgress(progRef.current);
      if (k > 0 && !firedRef.current) rafRef.current = requestAnimationFrame(tick);
      else rafRef.current = null;
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const release = useCallback(() => {
    if (firedRef.current) return;
    stopLoop();
    setHolding(false);
    rewind();
  }, [rewind]);

  const begin = useCallback(() => {
    if (disabled || confirming) return;
    stopLoop();
    firedRef.current = false;
    t0Ref.current = performance.now() - progRef.current * HOLD_MS;
    setHolding(true);
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0Ref.current) / HOLD_MS);
      progRef.current = p;
      setProgress(p);
      if (p >= 1) {
        rafRef.current = null;
        firedRef.current = true;
        setHolding(false);
        onConfirm();
      } else {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [disabled, confirming, onConfirm]);

  // keyboard hold: Space / Enter act like the pointer
  const keyDown = (e: React.KeyboardEvent) => {
    if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); begin(); }
  };
  const keyUp = (e: React.KeyboardEvent) => {
    if (e.key === " " || e.key === "Enter") { e.preventDefault(); release(); }
  };

  useEffect(() => () => stopLoop(), []);

  const active = holding || progress > 0.02;

  return (
    <button
      type="button"
      disabled={disabled || confirming}
      onPointerDown={begin}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onKeyDown={keyDown}
      onKeyUp={keyUp}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={`Press and hold to pay ${amount}`}
      aria-live="polite"
      className={`co-cta co-hold ${className} ${active ? "co-hold-on" : ""} ${confirming ? "co-hold-confirming" : ""}`}
    >
      <span className="co-hold-fill" aria-hidden="true" style={{ width: `${Math.round(progress * 100)}%` }} />
      <span className="co-hold-label">
        {confirming ? (
          <><Loader2 className="h-4 w-4 animate-spin" /> Confirming payment…</>
        ) : active ? (
          <><ShieldCheck className="h-4 w-4" /> Keep holding — confirming…</>
        ) : (
          <><Lock className="h-4 w-4" /> Hold to pay {amount}</>
        )}
      </span>
    </button>
  );
}
