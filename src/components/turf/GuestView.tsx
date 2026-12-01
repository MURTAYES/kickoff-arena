"use client";

// Guest booking flow v4 — "FC27 AUTHENTIC" (design.md): the same design
// language as the landing — ONE blurred night-turf backdrop fixed behind the
// whole page (fc-bg in fc27.css), flat near-black translucent panels, 4px
// radii, hairlines, signature green #07F468, Cruyff/ElectronicArtsText type
// voices. Flow logic (PRD §3) untouched: date scroller → slot grid with live
// dynamic prices → 7-minute hold countdown → mock gateway pay → printable
// pass. Zero login.

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin, CloudRain, Sun, Lock, Loader2, CheckCircle2, Copy, ChevronLeft,
  ChevronDown, Printer, RotateCcw, Zap, Clock, TrendingDown, TrendingUp,
  CalendarDays, Sunrise, Sunset, Moon, X, Ticket,
} from "lucide-react";
import { minToLabel, bdt, niceDate, PAYMENT_METHODS } from "@/lib/format";
import type { SlotStatus } from "@/lib/state";
import {
  bookingFlowReducer, initialBookingFlow, isAdjacentRun,
  holdOf, passOf, selectionOf, checkoutOpenOf,
  type BookingFlowEvent, type FlowHold, type FlowPass,
} from "@/state/booking-flow";
import HoldToPay from "./guest/HoldToPay";
import FcHeader from "./FcHeader";
import LoginModal from "./owner/LoginModal";
import GoalBurst from "./guest/GoalBurst";
import { BkashMark, NagadMark, RocketMark, CardMark } from "./guest/PayLogos";
import "./guest/guest.css";

interface Weather { rainProb: number; tempC: number; condition: string }
interface Slot {
  startMin: number; label: string; basePrice: number; price: number;
  status: SlotStatus;
  badge: { type: "discount" | "surge"; label: string; pct: number } | null;
}
interface Config {
  turfName: string; location: string; tagline: string; ownerPhone: string;
  advanceEnabled: boolean; advancePercent: number; openHour: number; closeHour: number;
  today: string; weather: Weather;
}
// hold/pass shapes live in the flow machine (src/state/booking-flow.ts):
// FlowHold = the 7-minute hold quote, FlowPass = the confirmed booking.

function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

function fmtHour(h: number): string {
  return `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;
}

function fmtMin(minOfDay: number): string {
  const h = Math.floor(minOfDay / 60) % 24;
  const m = minOfDay % 60;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

const SLOT_GROUPS = [
  { id: "morning", label: "Morning", icon: Sunrise, hours: [6, 7, 8, 9, 10, 11] },
  { id: "afternoon", label: "Afternoon", icon: Sun, hours: [12, 13, 14, 15, 16] },
  { id: "evening", label: "Evening", icon: Sunset, hours: [17, 18, 19] },
  { id: "night", label: "Night", icon: Moon, hours: [20, 21, 22, 23] },
] as const;

// Bangladesh MFS/gateway payment rails (checkout step 2) — real brand marks
const METHOD_META = [
  { id: "BKASH", label: "bKash", color: "#e2136e", Mark: BkashMark },
  { id: "NAGAD", label: "Nagad", color: "#f6921e", Mark: NagadMark },
  { id: "ROCKET", label: "Rocket", color: "#8c3494", Mark: RocketMark },
  { id: "CARD", label: "Card", color: "#161e30", Mark: CardMark },
] as const;

// deterministic confetti pieces for the booking pass (no hydration randomness)
const CONFETTI = [
  { l: 6, d: 0.0, c: "#07F468", dx: -34, r: 210 }, { l: 14, d: 0.25, c: "#f02475", dx: 22, r: -180 },
  { l: 23, d: 0.1, c: "#97FCC1", dx: 40, r: 160 }, { l: 31, d: 0.4, c: "#0C0C0C", dx: -28, r: -220 },
  { l: 40, d: 0.0, c: "#07F468", dx: 30, r: 190 }, { l: 48, d: 0.3, c: "#1CF575", dx: -40, r: -150 },
  { l: 56, d: 0.15, c: "#e7e7e3", dx: 26, r: 240 }, { l: 64, d: 0.05, c: "#07F468", dx: -22, r: -200 },
  { l: 72, d: 0.35, c: "#97FCC1", dx: 34, r: 170 }, { l: 80, d: 0.1, c: "#0C0C0C", dx: -36, r: -230 },
  { l: 88, d: 0.2, c: "#1CF575", dx: 24, r: 200 }, { l: 95, d: 0.45, c: "#f02475", dx: -30, r: -160 },
  { l: 18, d: 0.5, c: "#97FCC1", dx: 44, r: 140 }, { l: 44, d: 0.55, c: "#f02475", dx: -46, r: -190 },
  { l: 68, d: 0.6, c: "#07F468", dx: 38, r: 150 }, { l: 90, d: 0.5, c: "#0C0C0C", dx: -42, r: 220 },
] as const;

function ConfettiBurst() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[32px]">
      {CONFETTI.map((p, i) => (
        <motion.span
          key={i}
          className="absolute top-2 h-2.5 w-1.5 rounded-[3px]"
          style={{ left: `${p.l}%`, background: p.c }}
          initial={{ y: -24, x: 0, opacity: 1, rotate: 0 }}
          animate={{ y: 420, x: p.dx, opacity: [1, 1, 0.9, 0], rotate: p.r }}
          transition={{ duration: 1.7 + p.d, delay: 0.15 + p.d * 0.5, ease: [0.2, 0.6, 0.7, 1] }}
        />
      ))}
    </div>
  );
}

export default function GuestView({ onBack, onOwner }: { onBack?: () => void; onOwner?: () => void }) {
  // ── view data (not lifecycle — plain state is right here) ──
  const [config, setConfig] = useState<Config | null>(null);
  const [date, setDate] = useState<string>("");
  const [duration, setDuration] = useState<60 | 90>(60);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [occupancy, setOccupancy] = useState(0);
  const [loading, setLoading] = useState(true);

  // ── booking flow machine (src/state/booking-flow.ts) ──
  // browsing → reserving → holding → paying → confirmed. The phases below
  // used to be six loose useStates whose invalid combinations were only
  // excluded by render guards; the reducer now owns every transition.
  const [flow, dispatch] = useReducer(bookingFlowReducer, initialBookingFlow);
  const holdRef = useRef<FlowHold | null>(null);
  const send = useCallback(
    (e: BookingFlowEvent) => {
      // mirror the hold into a ref the moment an event is queued — the 30s
      // availability poll and the countdown tick read it from long-lived
      // callbacks that would otherwise see a stale phase
      if (e.type === "HOLD_PLACED") holdRef.current = e.hold;
      if (e.type === "PAY_SUCCEEDED" || e.type === "HOLD_EXPIRED" || e.type === "HOLD_RELEASED") holdRef.current = null;
      dispatch(e);
    },
    [dispatch],
  );

  // ── form fields (data entry, not lifecycle) ──
  const [showPast, setShowPast] = useState(false);
  // Admin entry — the login page is a POPUP (user direction): every admin
  // button here springs the sign-in dialog; only a successful sign-in
  // swaps to the control room.
  const [loginOpen, setLoginOpen] = useState(false);
  const openLogin = () => setLoginOpen(true);
  const loginSuccess = () => {
    setLoginOpen(false);
    onOwner?.();
  };
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [method, setMethod] = useState<"BKASH" | "NAGAD" | "ROCKET" | "CARD">("BKASH");
  const [mode, setMode] = useState<"full" | "advance">("full");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // derived flow reads — the JSX keeps using the same names as before
  const selected = selectionOf(flow);
  const hold = holdOf(flow);
  const checkoutOpen = checkoutOpenOf(flow);
  const confirmed = passOf(flow);
  const placingHold = flow.phase === "reserving";
  const paying = flow.phase === "paying";

  // initial config
  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((c: Config) => {
        setConfig(c);
        setDate(c.today);
        setWeather(c.weather);
      });
  }, []);

  // availability (refetch on date/duration + poll every 30s)
  const loadAvailability = useCallback(() => {
    if (!date) return;
    setLoading(true);
    fetch(`/api/availability?date=${date}&duration=${duration}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.slots) {
          setSlots(d.slots);
          setWeather(d.weather);
          setOccupancy(d.occupancyPct);
          // Drop selection of slots that are no longer available — but NEVER
          // while our own hold is open: our slots legitimately report status
          // "held" then, and pruning would silently wipe the checkout's
          // selection out from under the guest. holdRef mirrors the machine.
          if (!holdRef.current) {
            const keep: number[] = d.slots.filter((s: Slot) => s.status === "available").map((s: Slot) => s.startMin);
            send({ type: "SELECTION_PRUNED", keep });
          }
        }
      })
      .finally(() => setLoading(false));
  }, [date, duration, send]);

  useEffect(() => {
    loadAvailability();
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(loadAvailability, 30_000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [loadAvailability]);

  // countdown + expiry — one 1s tick, structured like the original: the very
  // first tick() runs synchronously while placing the hold (left ≈ 420s), so
  // expiry can only ever fire from a LATER tick when the wall clock actually
  // hit zero (an effect reading the secondsLeft STATE would see the stale 0
  // from before the hold existed and expire instantly). The release never
  // fires under an in-flight payment: payingRef/releasingRef are set
  // synchronously at click time, and the reducer's HOLD_EXPIRED guard (only
  // from "holding") is the second line of defence.
  const payingRef = useRef(false);
  const releasingRef = useRef(false);
  useEffect(() => {
    if (!hold) {
      setSecondsLeft(0);
      return;
    }
    const release = () => {
      if (releasingRef.current || payingRef.current) return;
      releasingRef.current = true;
      fetch("/api/booking/release", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bookingId: hold.bookingId }) })
        .catch(() => {})
        .finally(() => {
          releasingRef.current = false;
        });
      toast.error("Reservation expired", { description: "Your 7-minute hold ended and the slots were released." });
      send({ type: "HOLD_EXPIRED" });
      loadAvailability();
    };
    const tick = () => {
      const left = Math.max(0, Math.floor((new Date(hold.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) release();
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [hold, send, loadAvailability]);

  const mmss = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(secondsLeft % 60).padStart(2, "0")}`;

  // date scroller anchors at today
  const scrollDates = useMemo(() => (config ? Array.from({ length: 14 }, (_, i) => addDays(config.today, i)) : []), [config?.today]);

  const total = useMemo(() => selected.reduce((a, sm) => a + (slots.find((s) => s.startMin === sm)?.price ?? 0), 0), [selected, slots]);
  const baseTotal = useMemo(() => selected.reduce((a, sm) => a + (slots.find((s) => s.startMin === sm)?.basePrice ?? 0), 0), [selected, slots]);
  const savings = baseTotal - total;

  const selList = useMemo(
    () => [...selected].sort((a, b) => a - b).map((sm) => slots.find((s) => s.startMin === sm)).filter((s): s is Slot => Boolean(s)),
    [selected, slots],
  );

  // ---- time awareness (BST client clock) ----
  const isToday = config ? date === config.today : false;
  const dhakaHour = useMemo(() => new Date(Date.now() + 360 * 60_000).getUTCHours(), []);
  const dhakaMin = useMemo(() => new Date(Date.now() + 360 * 60_000).getUTCMinutes(), []);
  const nowMin = dhakaHour * 60 + dhakaMin;

  // past slots (or booked slots that already ended) collapse into one strip;
  // the rest renders as match cards
  const pastSlots = useMemo(
    () => slots.filter((s) => s.status === "past" || (s.status === "booked" && s.startMin + duration <= nowMin)),
    [slots, duration, nowMin],
  );
  const activeSlots = useMemo(
    () => slots.filter((s) => !(s.status === "past" || (s.status === "booked" && s.startMin + duration <= nowMin))),
    [slots, duration, nowMin],
  );

  // slots grouped by time of day, groups without slots dropped
  const groups = useMemo(
    () => SLOT_GROUPS
      .map((g) => ({ ...g, slots: activeSlots.filter((s) => (g.hours as readonly number[]).includes(Math.floor(s.startMin / 60))) }))
      .filter((g) => g.slots.length > 0),
    [activeSlots],
  );

  // best-value slot (drives the "Best value" chip on the grid)
  const cheapest = useMemo(() => {
    const av = slots.filter((s) => s.status === "available");
    if (av.length === 0) return null;
    return av.reduce((a, b) => (b.price < a.price ? b : a));
  }, [slots]);

  // the hour currently being played on the turf
  const liveSlot = isToday
    ? slots.find((s) => Math.floor(s.startMin / 60) === dhakaHour)
    : undefined;

  const toggleSlot = (sm: number) => {
    const slot = slots.find((s) => s.startMin === sm);
    if (!slot || slot.status !== "available") return;
    // toast when the tap breaks the contiguous-block rule (the reducer owns
    // the actual collapse — isAdjacentRun is the one shared predicate)
    if (selected.length > 0 && !isAdjacentRun(selected, sm, duration)) {
      toast.info("Pick consecutive slots", { description: "Multi-slot bookings must be one continuous block." });
    }
    send({ type: "SELECT_SLOT", startMin: sm, durationMins: duration });
  };

  const removeSel = (sm: number) => {
    send({ type: "REMOVE_SLOT", startMin: sm, durationMins: duration });
  };

  const placeHold = async () => {
    if (flow.phase !== "browsing" || !selected.length) return;
    send({ type: "HOLD_REQUEST" });
    try {
      const r = await fetch("/api/booking/hold", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, startMins: selected, durationMins: duration }),
      });
      const d: unknown = await r.json();
      if (!r.ok) {
        const msg = (d as { error?: string } | null)?.error ?? "Could not reserve slots";
        toast.error(msg);
        send({ type: "HOLD_FAILED" });
        loadAvailability();
        return;
      }
      // default to the full payment — the advance option stays one tap away,
      // but nobody should pay a partial amount without noticing
      setMode("full");
      send({ type: "HOLD_PLACED", hold: d as FlowHold });
    } catch {
      // network failure — selection survives, the guest can simply retry
      send({ type: "HOLD_FAILED" });
    }
  };

  const releaseHold = () => {
    if (hold) {
      // fire-and-forget — the machine has already moved on; the server's
      // lazy purge is the safety net if this request ever failed
      fetch("/api/booking/release", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ bookingId: hold.bookingId }) }).catch(() => {});
      loadAvailability();
    }
    send({ type: "HOLD_RELEASED" });
  };

  const pay = async () => {
    if (flow.phase !== "holding" || !hold) return;
    if (!name.trim() || !phone.trim()) {
      toast.error("Please enter your name and mobile number");
      return;
    }
    // Set BEFORE any await: the countdown tick must never release this hold
    // out from under the in-flight checkout (the reducer's PAY_* guards are
    // the second line of defence). Cleared in finally.
    payingRef.current = true;
    send({ type: "PAY_START" });
    try {
      // simulated gateway latency
      await new Promise((r) => setTimeout(r, 1400));
      const r = await fetch("/api/booking/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: hold.bookingId, guestName: name, guestPhone: phone, guestEmail: "", paymentMethod: method, mode }),
      });
      const d: unknown = await r.json();
      if (!r.ok) {
        toast.error((d as { error?: string } | null)?.error ?? "Payment failed");
        if (r.status === 410) {
          // the server deleted an expired hold — machine drops to browsing
          send({ type: "PAY_EXPIRED" });
          loadAvailability();
        } else {
          // gateway refused but the hold may still be alive — back to the form
          send({ type: "PAY_RETRY" });
        }
        return;
      }
      send({ type: "PAY_SUCCEEDED", pass: d as FlowPass });
      loadAvailability();
      toast.success("Payment received — slots confirmed!");
    } catch {
      // network hiccup — hold kept, the guest can retry the payment
      send({ type: "PAY_RETRY" });
    } finally {
      payingRef.current = false;
    }
  };
  if (!config || !date) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#151616]">
        <div className="flex flex-col items-center gap-3">
          <div className="relative h-14 w-14">
            <div className="absolute inset-0 rounded-full border-4 border-white/10 border-t-[#07F468] animate-spin" />
            <div className="absolute inset-0 grid place-items-center fc-display text-base text-white">K</div>
          </div>
          <p className="fc-head text-[11px] text-white/50">WARMING UP THE TURF</p>
        </div>
      </div>
    );
  }

  // ---------- shared checkout body (full-screen Reserve & Pay page) ----------
  const advanceAmount = hold ? Math.round((hold.totalQuoted * config.advancePercent) / 100 / 10) * 10 : 0;
  const payNow = mode === "advance" ? advanceAmount : hold?.totalQuoted ?? 0;
  const payBtn = (cls: string) => (
    <HoldToPay
      className={cls}
      amount={bdt(payNow)}
      disabled={!name.trim() || !phone.trim()}
      confirming={paying}
      onConfirm={pay}
    />
  );

  // ---------- shared checkout body — two-column "Reserve & Pay" (restored
  // layout from the pre-redesign version: order left, details right) rendered
  // inside a popup dialog instead of a full-screen takeover ----------
  const checkoutForm = (
    <div className="co-page">
      {/* ============ LEFT — match-ticket order stub ============ */}
      <div className="co-col">
        <div className="co-ticket">
          <div className="co-ticket-top">
            <div className="co-panel-head">
              <span className="co-kicker">
                <Ticket className="h-3.5 w-3.5" /> Your slots
              </span>
              {hold && <span className="co-ref" title="Quote reference">{hold.ref}</span>}
            </div>
            <p className="co-date">{niceDate(date)}</p>
            <div className="co-slotlist">
              {hold?.slots.map((s) => (
                <div className="co-slot" key={s.startMin}>
                  <span className="co-slot-ic"><Zap className="h-3 w-3" /></span>
                  <span className="co-slot-time">{fmtMin(s.startMin)}</span>
                  <span className="co-slot-dur">{s.durationMins} min</span>
                  <span className="co-slot-price">{bdt(s.price)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* perforation — punched holes on the popup surface */}
          <div className="co-perf" aria-hidden="true">
            <span className="co-perf-dot" />
            <span className="co-perf-dot" />
          </div>

          <div className="co-ticket-stub">
            <div className="co-barcode" aria-hidden="true" />
            <div className="co-total">
              <span>
                Total · {hold?.slots.length ?? 0} slot{hold && hold.slots.length > 1 ? "s" : ""} ·{" "}
                {hold ? minToLabel(Math.min(...hold.slots.map((s) => s.startMin)), hold.slots.reduce((a, s) => a + s.durationMins, 0)) : "—"}
              </span>
              <b>{bdt(hold?.totalQuoted ?? 0)}</b>
            </div>
          </div>
        </div>
      </div>

      {/* ============ RIGHT — details & payment ============ */}
      <div className="co-col">
        <div className={`co-holdbar ${secondsLeft < 120 ? "co-holdbar-hot" : ""}`}>
          <div className="co-holdbar-l">
            <span className="co-holdbar-title"><Lock className="h-3.5 w-3.5" /> Slots locked for you</span>
            <p>Finish before the timer — they release automatically after.</p>
          </div>
          <span className="co-count" role="timer">{mmss}</span>
        </div>

        <div className="co-light">
          <p className="co-kicker">Your details</p>
          <div className="co-fields">
            <Input id="g-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" className="co-input" />
            <Input
              id="g-phone" value={phone} onChange={(e) => setPhone(e.target.value)}
              placeholder="01XXXXXXXXX" inputMode="tel" autoComplete="tel"
              className="co-input" onKeyDown={(e) => e.key === "Enter" && pay()}
            />
          </div>
        </div>

        <div className="co-light">
          <p className="co-kicker">Payment method</p>
          <div className="co-methods" role="group" aria-label="Payment method">
            {METHOD_META.map(({ id, label, color, Mark }) => {
              const active = method === id;
              return (
                <button
                  key={id} type="button" onClick={() => setMethod(id)} aria-pressed={active}
                  className={`co-m ${active ? "co-m-on" : ""}`}
                  style={active ? { borderColor: color, background: `${color}10` } : undefined}
                >
                  <Mark className="co-m-logo" />
                  <span className="co-m-label" style={active ? { color } : undefined}>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {config?.advanceEnabled && (
          <div className="co-light">
            <p className="co-kicker">Payment plan</p>
            <div className="co-plans" role="group" aria-label="Payment amount">
              <button type="button" onClick={() => setMode("full")} aria-pressed={mode === "full"} className={`co-plan ${mode === "full" ? "co-plan-on" : ""}`}>
                <span className="co-plan-name">Pay in full</span>
                <span className="co-plan-amt">{bdt(hold?.totalQuoted ?? 0)}</span>
              </button>
              <button type="button" onClick={() => setMode("advance")} aria-pressed={mode === "advance"} className={`co-plan ${mode === "advance" ? "co-plan-on" : ""}`}>
                <span className="co-plan-name">{config.advancePercent}% now · rest at venue</span>
                <span className="co-plan-amt">{bdt(advanceAmount)}</span>
                <span className="co-plan-sub">{bdt((hold?.totalQuoted ?? 0) - advanceAmount)} due on arrival</span>
              </button>
            </div>
          </div>
        )}

        <div className="hidden lg:flex lg:flex-col lg:gap-2.5">
          {payBtn("co-cta w-full")}
          <button onClick={releaseHold} className="co-cancel mx-auto">Cancel &amp; release slots</button>
        </div>
      </div>
    </div>
  );

  // ---------- booking summary pieces (docked bar, all sizes) ----------
  const selLabel = `${selected.length} slot${selected.length > 1 ? "s" : ""} • ${selected.length ? minToLabel(Math.min(...selected), duration * selected.length) : ""}`;

  // date pill (shared by the mobile scroller and the sidebar grid)
  const DatePill = ({ d, i, compact = false }: { d: string; i: number; compact?: boolean }) => {
    const [y, m, dd] = d.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, dd));
    const dow = dt.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
    const isSel = d === date;
    return (
      <button
        role="option" aria-selected={isSel}
        onClick={() => { setDate(d); send({ type: "CLEAR_SELECTION" }); setShowPast(false); }}
        className={`shrink-0 rounded-[4px] text-center transition-all duration-200 ${
          compact ? "w-full py-2" : "w-16 py-2.5"
        } ${
          isSel
            ? "bg-[#07F468] text-[#0C0C0C] -translate-y-0.5 shadow-[0_8px_18px_rgba(7,244,104,0.28)]"
            : "bg-white/[0.05] text-white ring-1 ring-white/10 hover:-translate-y-0.5 hover:bg-white/10"
        }`}
      >
        <div className={`fc-head text-[8.5px] ${isSel ? "text-[#0C0C0C]/70" : "text-[#8C8D8A]"}`}>{i === 0 ? "Today" : dow}</div>
        <div className={`fc-display leading-tight ${compact ? "text-base" : "text-lg"}`}>{dd}</div>
        {!compact && <div className={`fc-head text-[8.5px] ${isSel ? "text-[#0C0C0C]/70" : "text-[#8C8D8A]"}`}>{dt.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}</div>}
      </button>
    );
  };

  return (
    <div className="fc27-guest relative min-h-screen bg-[#151616] flex flex-col pt-14">
      {/* ============ FULL-PAGE BLURRED BACKDROP — the same one-blurry-photo
          pattern as the landing (fc-bg in fc27.css); every panel below is a
          translucent near-black card floating above it ============ */}
      <div className="fc-bg" aria-hidden="true">
        <img
          src="/landing-bg.jpg"
          alt=""
          width={1600}
          height={914}
          decoding="async"
        />
        <div className="fc-bg-scrim" />
      </div>

      {/* ============ Top nav — THE one masthead, shared with the landing
          (FcHeader): fixed solid-navy bar, KO badge + expanded wordmark ============ */}
      <FcHeader
        onBrand={onBack}
        actions={
          <>
            {onBack && (
              <button
                onClick={onBack}
                className="btn-fc btn-fc-outline h-9 whitespace-nowrap px-3.5 text-[12.5px] sm:px-4 sm:text-[13px]"
              >
                Home
              </button>
            )}
            {onOwner && (
              <button
                onClick={openLogin}
                aria-label="Admin portal — owner login and dashboard"
                title="Admin portal"
                className="flex h-9 w-9 items-center justify-center rounded-[4px] border border-white/25 text-white/75 transition hover:border-[#07F468]/70 hover:text-[#07F468]"
              >
                <Lock className="h-4 w-4" />
              </button>
            )}
          </>
        }
      />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative z-10 flex-1 w-full max-w-7xl mx-auto p-2 sm:p-4"
      >
        {/* ============ FC27 matchday panel — translucent near-black card
            floating on the blurred backdrop, hairline frame, 4px radius ============ */}
        <div className="rounded-[4px] border border-white/10 bg-[#0C0C0C]/70 p-2.5 sm:p-3.5">
          <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-3 lg:gap-4">

            {/* ================= LEFT SIDEBAR ================= */}
            <aside className="order-2 lg:order-1 flex lg:flex-col gap-3 min-w-0 print-hide" aria-label="Booking sidebar">

              {/* turf identity card — flat signature green brand block */}
              <motion.div
                initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15, duration: 0.45 }}
                className="relative overflow-hidden rounded-[4px] bg-[#07F468] p-4 text-[#0C0C0C] shadow-[0_14px_30px_rgba(7,244,104,0.22)] min-w-[220px] flex-1 lg:flex-none"
              >
                <div aria-hidden className="shard absolute -top-8 -right-8 h-24 w-24 bg-[#0C0C0C]/[0.10] [clip-path:polygon(0_0,100%_14%,72%_100%,0_86%)]" />
                <div className="flex items-center gap-3 relative">
                  <img src="/logo-badge-dark.png" alt="KickOff Arena mark" className="h-12 w-12 shrink-0 drop-shadow-[0_2px_6px_rgba(12,12,12,0.35)]" />
                  <div className="min-w-0">
                    <p className="fc-display text-sm leading-tight">KICKOFF ARENA</p>
                    <p className="fc-head mt-1 text-[9px] text-[#0C0C0C]/70">Floodlit 5-a-side · Uttara</p>
                  </div>
                </div>
              </motion.div>

              {/* PICK YOUR DAY — calendar (desktop) */}
              <motion.div
                initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.22, duration: 0.45 }}
                className="hidden lg:block rounded-[4px] border border-white/10 bg-[#0C0C0C]/80 p-4"
              >
                <div className="flex items-center justify-between">
                  <h2 className="fc-head text-[12px] text-white">PICK YOUR DAY</h2>
                  <CalendarDays className="h-4 w-4 text-[#07F468]" />
                </div>
                <div className="mt-3 grid grid-cols-7 gap-1" role="listbox" aria-label="Pick a date">
                  {scrollDates.map((d, i) => <DatePill key={d} d={d} i={i} compact />)}
                </div>
              </motion.div>
            </aside>

            {/* ================= MAIN COLUMN ================= */}
            <main className="order-1 lg:order-2 min-w-0">

              {/* ---- hero banner: matchday artwork + Ken Burns drift, FC27
                  flat dark overlays — text floats on the photo like the
                  reference hero ---- */}
              <motion.section
                initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.08, duration: 0.5 }}
                className="relative overflow-hidden rounded-[4px] bg-[#0C0C0C]/80 border border-white/10 shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
              >
                <img
                  src="/book-hero.png" alt="Footballer striking the ball"
                  className="hero-kenburns absolute inset-0 h-full w-full object-cover object-[70%_center] sm:object-center"
                />
                <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#0C0C0C]/92 via-[#0C0C0C]/45 to-transparent" />
                <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0C0C0C]/75 via-transparent to-transparent" />

                {/* faceted green ribbon — the FC27 geometric signature */}
                <div aria-hidden className="fc-facet left-[-4%] bottom-[-12%] h-[36%] w-[22%] bg-[#07F468] opacity-[0.14]" />

                {/* bouncing ball accent */}
                <div aria-hidden="true" className="hero-ball absolute right-[16%] bottom-[14%] hidden sm:block">
                  <span className="hero-ball-core" />
                </div>

                {/* top control pills — HUD chips on the broadcast banner */}
                <div className="relative flex items-center justify-between gap-2 p-3 sm:p-4">
                  <div className="flex items-center gap-2 min-w-0">
                    {onBack && (
                      <button onClick={onBack} aria-label="Back to home" className="shrink-0 flex h-9 w-9 items-center justify-center rounded-[4px] bg-[#07F468] text-[#0C0C0C] transition hover:bg-[#0ab751]">
                        <ChevronLeft className="h-4.5 w-4.5" />
                      </button>
                    )}
                    <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-white/15 bg-[#0C0C0C]/70 px-3 py-1.5 fc-head text-[9px] text-white backdrop-blur">
                      <MapPin className="h-3 w-3 text-[#07F468]" /> <span className="truncate max-w-[150px] sm:max-w-none">{config.location}</span>
                    </span>
                    <span className="hidden sm:inline-flex items-center gap-1.5 rounded-[4px] border border-white/15 bg-[#0C0C0C]/70 px-3 py-1.5 fc-head text-[9px] text-white backdrop-blur">
                      <Clock className="h-3 w-3 text-[#07F468]" /> {fmtHour(config.openHour)} – {fmtHour(config.closeHour)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 rounded-[4px] border border-white/15 bg-[#0C0C0C]/70 px-3 py-1.5 fc-head text-[9px] text-white backdrop-blur">
                      {weather && weather.rainProb > 40 ? <CloudRain className="h-3 w-3 text-[#07F468]" /> : <Sun className="h-3 w-3 text-[#07F468]" />}
                      {weather?.tempC}°C · {weather?.rainProb}% rain
                    </span>
                    {onOwner && (
                      <button onClick={openLogin} aria-label="Admin portal" className="flex h-9 w-9 items-center justify-center rounded-[4px] border border-white/15 bg-[#0C0C0C]/70 text-white backdrop-blur transition hover:border-[#07F468]/60 hover:text-[#07F468]">
                        <Lock className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* brand copy */}
                <div className="relative px-4 pb-5 sm:px-6 sm:pb-7 pt-1">
                  <p className="fc-eyebrow">Floodlit 5-a-side · Uttara, Dhaka</p>
                  <h1 className="fc-display mt-3 text-2xl leading-[1.02] text-white sm:text-4xl lg:text-[2.6rem] [text-shadow:0_4px_0_rgba(0,0,0,0.45)]">
                    Your game.<br />Your glory.
                  </h1>
                </div>
              </motion.section>

              {/* ---- mobile date scroller ---- */}
              <div
                className="date-scroll mt-3 flex gap-2 overflow-x-auto thin-scroll -mx-1 px-1 py-1 lg:hidden"
                role="listbox" aria-label="Pick a date"
              >
                {scrollDates.map((d, i) => <DatePill key={d} d={d} i={i} />)}
              </div>

              {/* ---- control bar: date, duration, occupancy ---- */}
              <motion.div
                initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.4 }}
                className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-[4px] border border-white/10 bg-[#0C0C0C]/80 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-9 w-9 items-center justify-center rounded-[4px] bg-white/5 ring-1 ring-white/10 shrink-0">
                    <CalendarDays className="h-4 w-4 text-[#07F468]" />
                  </span>
                  <div className="fc-display text-[13px] leading-tight text-white">{niceDate(date)}</div>
                </div>
                <div className="flex items-center gap-2.5">
                  {/* occupancy meter */}
                  <div className="hidden sm:flex items-center gap-2">
                    <div className="h-2 w-24 overflow-hidden rounded-full bg-white/10">
                      <motion.div
                        className="h-full rounded-full bg-[#07F468]"
                        initial={{ width: 0 }} animate={{ width: `${occupancy}%` }} transition={{ duration: 0.8, ease: "easeOut" }}
                      />
                    </div>
                  </div>
                  <div className="flex rounded-[4px] bg-white/5 p-1 ring-1 ring-white/10" role="group" aria-label="Slot duration">
                    {([60, 90] as const).map((d) => (
                      <button
                        key={d}
                        onClick={() => { setDuration(d); send({ type: "CLEAR_SELECTION" }); }}
                        className={`px-3.5 py-1.5 text-xs font-bold rounded-[3px] transition-all ${duration === d ? "bg-[#07F468] text-[#0C0C0C]" : "text-[#AFAFAF] hover:text-white"}`}
                      >
                        {d} min
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>

              {/* ---- ON THE TURF NOW — pulsing live strip ---- */}
              <AnimatePresence initial={false}>
                {isToday && liveSlot && (
                  <motion.div
                    key="live-strip"
                    initial={{ opacity: 0, y: -8, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: "auto" }}
                    exit={{ opacity: 0, y: -8, height: 0 }}
                    transition={{ duration: 0.35, ease: "easeOut" }}
                    className="overflow-hidden"
                  >
                    <div className="live-strip mt-3 flex items-center gap-3 rounded-[4px] px-4 py-2.5">
                      <span className="live-strip-dot" aria-hidden="true" />
                      <span className="fc-head text-[10px] text-white">
                        ON THE TURF NOW · {liveSlot.label}
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ---- earlier today — collapsed strip replaces the grey wall ---- */}
              <AnimatePresence initial={false}>
                {isToday && pastSlots.length > 0 && (
                  <motion.div
                    key="past-strip"
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    transition={{ delay: 0.25, duration: 0.4 }}
                    className="mt-3 overflow-hidden rounded-[4px] border border-white/10 bg-[#0C0C0C]/80"
                  >
                    <button
                      onClick={() => setShowPast((v) => !v)}
                      aria-expanded={showPast}
                      className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left"
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-[3px] bg-white/5">
                        <Clock className="h-3.5 w-3.5 text-[#8C8D8A]" />
                      </span>
                      <span className="fc-head text-[10px] text-white/50">
                        Earlier today · {pastSlots.length} played
                      </span>
                      <motion.span animate={{ rotate: showPast ? 180 : 0 }} transition={{ duration: 0.25 }} className="ml-auto text-white/30">
                        <ChevronDown className="h-4 w-4" />
                      </motion.span>
                    </button>
                    <AnimatePresence initial={false}>
                      {showPast && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.3, ease: "easeInOut" }}
                          className="overflow-hidden"
                        >
                          <div className="flex flex-wrap gap-1.5 px-4 pb-3">
                            {pastSlots.map((s) => (
                              <span key={s.startMin} className="past-chip">
                                {s.label.split(" – ")[0]} · {bdt(s.price)}
                              </span>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ---- slot groups as poster-style match cards ---- */}
              {loading && slots.length === 0 ? (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-[116px] rounded-[4px] bg-white/[0.05] animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="mt-3 space-y-5">
                  {groups.map((g, gi) => {
                    const freeCount = g.slots.filter((s) => s.status === "available").length;
                    const Icon = g.icon;
                    return (
                      <motion.section
                        key={g.id}
                        initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.28 + gi * 0.07, duration: 0.4 }}
                      >
                        {/* group header */}
                        <div className="flex items-center gap-2.5 mb-2.5 px-1">
                          <span className="flex items-center justify-center h-9 w-9 rounded-[4px] bg-white/5 ring-1 ring-white/10 shrink-0">
                            <Icon className="h-4 w-4 text-[#07F468]" />
                          </span>
                          <div className="min-w-0">
                            <div className="fc-head text-[12px] leading-tight text-white">{g.label}</div>
                            <div className="fc-head text-[8.5px] text-[#8C8D8A]">
                              <span className={freeCount > 0 ? "text-[#07F468]" : "text-white/30"}>{freeCount} free</span>
                            </div>
                          </div>
                          <div className="flex-1 h-px bg-white/10" aria-hidden />
                        </div>

                        {/* poster-style slot cards */}
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {g.slots.map((s, si) => {
                            const isSel = selected.includes(s.startMin);
                            const disabled = s.status !== "available";
                            const cheap = !disabled && cheapest?.startMin === s.startMin;
                            const tParts = s.label.split(" – ")[0].split(" ");
                            const tStart = tParts[0] ?? "";
                            const tMeridiem = tParts.slice(1).join(" ");
                            // where this slot sits inside the venue's opening day (mini timeline)
                            const dayTotal = config ? (config.closeHour - config.openHour) * 60 : 1020;
                            const leftPct = config ? Math.min(100, Math.max(0, ((s.startMin - config.openHour * 60) / dayTotal) * 100)) : 0;
                            const widthPct = Math.min(100 - leftPct, (duration / dayTotal) * 100);
                            return (
                              <motion.button
                                key={s.startMin}
                                initial={{ opacity: 0, y: 16, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ delay: 0.3 + gi * 0.07 + Math.min(si * 0.04, 0.28), type: "spring", stiffness: 340, damping: 26 }}
                                whileHover={disabled ? undefined : { y: -4 }}
                                whileTap={disabled ? undefined : { scale: 0.965 }}
                                onClick={() => toggleSlot(s.startMin)}
                                disabled={disabled}
                                aria-label={`${s.label}, ${s.status === "available" ? `${bdt(s.price)}` : s.status}`}
                                className={`slot-card group relative flex flex-col justify-between gap-2 overflow-hidden rounded-[4px] p-4 pl-5 text-left ${
                                  isSel
                                    ? "slot-sel bg-[#07F468] text-[#0C0C0C] shadow-[0_14px_30px_rgba(7,244,104,0.22)]"
                                    : s.status === "available" ? "slot-live bg-[#0C0C0C]/80 text-white border border-white/10 hover:border-white/30"
                                    : s.status === "held" ? "slot-held bg-[#f59e0b]/[0.08] text-[#fbbf24] border-2 border-dashed border-[#f59e0b]/50"
                                    : s.status === "blocked" ? "slot-blocked bg-white/[0.03] text-[#8C8D8A] border border-white/10"
                                    : s.status === "booked" ? "slot-gone bg-black/40 text-[#8C8D8A] border border-white/[0.07]"
                                    : "slot-gone bg-black/30 text-[#8C8D8A]/70 border border-white/[0.06]"
                                }`}
                              >
                                {/* status accent rail */}
                                <span
                                  aria-hidden
                                  className={`slot-rail ${
                                    isSel ? "bg-[#0C0C0C]/80"
                                    : s.status === "available" ? "slot-rail-live"
                                    : s.status === "held" ? "bg-[#f59e0b]"
                                    : s.status === "blocked" ? "bg-white/20"
                                    : "bg-white/10"
                                  }`}
                                />
                                {/* shine sweep on hover — bookable cards only */}
                                {!disabled && <span aria-hidden className="slot-shine" />}

                                {cheap && (
                                  <motion.span
                                    initial={{ scale: 0, y: 8 }} animate={{ scale: 1, y: 0 }}
                                    transition={{ type: "spring", stiffness: 420, damping: 16, delay: 0.55 }}
                                    className="absolute -top-2 right-4 z-10 rounded-[3px] bg-[#07F468] px-2.5 py-0.5 fc-head text-[8.5px] text-[#0C0C0C] shadow"
                                  >
                                    Best value
                                  </motion.span>
                                )}

                                {/* head — big time + meridiem chip, status chip */}
                                <div className="relative flex items-start justify-between gap-2">
                                  <div className="flex items-baseline gap-1.5">
                                    <span className="fc-display text-[26px] leading-none tracking-tight">{tStart}</span>
                                    <span className={`fc-head text-[10px] ${isSel ? "text-[#0C0C0C]/70" : "text-[#8C8D8A]"}`}>
                                      {tMeridiem}
                                    </span>
                                  </div>
                                  <span className={`flex h-7 items-center gap-1.5 rounded-[3px] px-2.5 fc-head text-[8.5px] ${
                                    isSel ? "bg-[#0C0C0C] text-[#07F468]" : s.status === "available" ? "bg-[#07F468]/10 text-[#07F468]" : "bg-white/[0.06] text-[#8C8D8A]"
                                  }`}>
                                    {isSel ? (
                                      <>
                                        <CheckCircle2 className="h-3 w-3" /> Picked
                                      </>
                                    ) : (
                                      <>
                                        {s.status === "available" && (
                                          <span className="relative flex h-1.5 w-1.5">
                                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#07F468] opacity-75" />
                                            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#07F468]" />
                                          </span>
                                        )}
                                        {s.status === "available" ? "open" : s.status}
                                      </>
                                    )}
                                  </span>
                                </div>

                                {/* day-position timeline — where this hour sits in the arena day */}
                                <div className="slot-track relative" aria-hidden="true">
                                  <motion.span
                                    initial={{ scaleX: 0, opacity: 0 }}
                                    animate={{ scaleX: 1, opacity: 1 }}
                                    transition={{ delay: 0.5 + gi * 0.07 + Math.min(si * 0.04, 0.28), duration: 0.5, ease: "easeOut" }}
                                    style={{ left: `${leftPct}%`, width: `${widthPct}%`, transformOrigin: "left" }}
                                    className={`absolute inset-y-0 rounded-full ${
                                      isSel ? "bg-[#0C0C0C]/80"
                                      : s.status === "available" ? "bg-[#07F468]"
                                      : s.status === "held" ? "bg-[#f59e0b]/70"
                                      : "bg-white/15"
                                    }`}
                                  />
                                </div>

                                {/* price + badge / stamp — the card closes with the number */}
                                <div className="relative mt-auto flex items-end justify-between gap-2">
                                  <div className="flex flex-wrap items-baseline gap-x-1.5">
                                    <AnimatePresence mode="popLayout" initial={false}>
                                      <motion.span
                                        key={s.price}
                                        initial={{ y: 9, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -9, opacity: 0 }}
                                        transition={{ duration: 0.18 }}
                                        className={`fc-display text-[22px] leading-none ${isSel ? "text-[#0C0C0C]" : disabled ? "opacity-45" : "text-white"}`}
                                      >
                                        {bdt(s.price)}
                                      </motion.span>
                                    </AnimatePresence>
                                    {s.price !== s.basePrice && (
                                      <span className={`text-[10.5px] line-through font-semibold ${isSel ? "text-[#0C0C0C]/60" : "text-white/30"}`}>
                                        {bdt(s.basePrice)}
                                      </span>
                                    )}
                                  </div>
                                  {!disabled && s.badge && (
                                    <span className={`inline-flex items-center gap-1 fc-head text-[8.5px] rounded-[3px] px-2 py-0.5 ${
                                      s.badge.type === "discount" ? "bg-[#07F468] text-[#0C0C0C]" : "bg-[#f59e0b] text-white"
                                    } ${isSel ? "ring-1 ring-[#0C0C0C]/30" : ""}`}>
                                      {s.badge.type === "discount" ? <TrendingDown className="h-2.5 w-2.5" /> : <TrendingUp className="h-2.5 w-2.5" />}
                                      {s.badge.type === "discount" ? `−${s.badge.pct}%` : `+${s.badge.pct}%`}
                                    </span>
                                  )}
                                  {disabled && (s.status === "booked" || s.status === "past") && (
                                    <span className="slot-stamp">{s.status === "past" ? "Played" : "Sold out"}</span>
                                  )}
                                  {disabled && s.status === "held" && (
                                    <span className="inline-flex items-center gap-1 fc-head text-[8.5px] rounded-[3px] px-2 py-0.5 bg-[#f59e0b]/20 text-[#fbbf24]">
                                      Held
                                    </span>
                                  )}
                                </div>
                              </motion.button>
                            );
                          })}
                        </div>
                      </motion.section>
                    );
                  })}
                  {groups.length === 0 && !loading && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
                      className="rounded-[4px] border border-white/10 bg-[#0C0C0C]/80 p-8 text-center"
                    >
                      <p className="fc-display text-lg text-white">Fully booked — try another day.</p>
                    </motion.div>
                  )}
                </div>
              )}
            </main>
          </div>
        </div>
      </motion.div>

      {/* ============ Overlays — portaled to <body> ============
          The view tree is full of transformed/animated ancestors, and ANY
          transformed ancestor turns position:fixed into "absolute to that
          ancestor" (the checkout once scrolled away instead of covering
          the viewport). Portaling the overlays to <body> makes fixed
          positioning behave, always. */}
      {typeof document !== "undefined" && createPortal(
        <>
      {/* ============ Docked booking bar (all sizes) ============ */}
      <AnimatePresence>
        {selected.length > 0 && !checkoutOpen && !confirmed && (
          <motion.div
            initial={{ y: 90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 90, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 26 }}
            className="fixed bottom-0 inset-x-0 z-30 print-hide"
          >
            <div className="mx-auto max-w-2xl p-3">
              <div className="rounded-[4px] border border-white/10 bg-[#171A29]/95 p-3 pl-4 flex items-center justify-between gap-3 shadow-[0_20px_50px_rgba(0,0,0,0.55)]">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 overflow-x-auto thin-scroll pb-1">
                    {selList.slice(0, 3).map((s) => (
                      <span key={s.startMin} className="inline-flex shrink-0 items-center gap-1.5 rounded-[3px] bg-white/10 py-1 pl-2.5 pr-1 text-[11px] font-bold text-white">
                        {s.label.split(" – ")[0]}
                        <button
                          onClick={() => removeSel(s.startMin)}
                          aria-label={`Remove ${s.label}`}
                          className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-white/15 hover:bg-[#f02475]"
                        >
                          <X />
                        </button>
                      </span>
                    ))}
                    {selList.length > 3 && (
                      <span className="inline-flex shrink-0 rounded-[3px] bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/75">
                        +{selList.length - 3} more
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-2">
                    <span className="fc-display text-lg leading-tight text-white">{bdt(total)}</span>
                    {savings > 0 && <span className="text-[11px] font-bold text-[#07F468]">saving {bdt(savings)}</span>}
                    <span className="hidden sm:inline text-[11px] font-semibold text-white/55 truncate">{selLabel}</span>
                  </div>
                </div>
                <button
                  onClick={placeHold}
                  disabled={placingHold}
                  className="btn-fc btn-fc-solid h-11 shrink-0 rounded-[4px] px-6 text-[14px]"
                >
                  {placingHold ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />} Reserve &amp; pay
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============ Reserve & Pay — popup dialog (restored two-column
          checkout, no full-page takeover; backdrop click does nothing so a
          stray tap can't lose a paid hold) ============ */}
      <AnimatePresence>
        {checkoutOpen && hold && (
          <motion.div
            key="checkout"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="co-room fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:p-4 print-hide"
            role="dialog" aria-modal="true" aria-label="Reserve and pay checkout"
          >
            <motion.div
              initial={{ y: 60, scale: 0.98, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 26 }}
              className="co-pop relative w-full sm:max-w-4xl max-h-[94svh] sm:max-h-[88vh] flex flex-col rounded-t-[10px] sm:rounded-[4px]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* dialog header — back, title, gate clock. The back label is a
                  span so guest.css can drop it to icon-only on narrow phones
                  (the row must never overflow a 360px viewport). */}
              <div className="co-pop-head shrink-0 flex items-center justify-between gap-3">
                <button onClick={releaseHold} className="co-back" aria-label="Back to slots">
                  <ChevronLeft className="h-4 w-4" />
                  <span className="co-back-label">Back to slots</span>
                </button>
                <p className="co-title">
                  Reserve <span>&amp;</span> Pay
                </p>
                <span className={`co-clock ${secondsLeft < 120 ? "co-clock-hot" : ""}`} role="timer">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" /> {mmss}
                </span>
              </div>

              <motion.div
                initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05, duration: 0.3, ease: "easeOut" }}
                className="flex-1 overflow-y-auto px-4 sm:px-6 pb-5 pt-4 sm:pt-5 thin-scroll"
              >
                {checkoutForm}
              </motion.div>

              {/* mobile sticky pay bar — the dialog footer on small screens */}
              <div className="shrink-0 border-t border-white/10 bg-[#0C0C0C] px-4 py-3 lg:hidden">
                {payBtn("co-cta w-full")}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============ Confirmation + booking pass ============ */}
      <AnimatePresence>
        {confirmed && (
          <motion.div
            key="pass"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/70 flex items-end sm:items-center justify-center print-hide"
            onClick={() => send({ type: "PASS_DISMISSED" })}
          >
            <motion.div
              initial={{ y: 60, scale: 0.96 }} animate={{ y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 240, damping: 22 }}
              className="relative bg-[#171A29] border border-white/10 w-full max-w-md rounded-t-[10px] sm:rounded-[4px] p-5 pb-8 max-h-[92vh] overflow-y-auto thin-scroll shadow-[0_30px_70px_rgba(0,0,0,0.6)]"
              onClick={(e) => e.stopPropagation()}
            >
              <ConfettiBurst />
              <div className="relative text-center">
                <GoalBurst />
                <h2 className="fc-display text-xl mt-1 text-white">Booking confirmed!</h2>
                <p className="text-xs font-semibold text-[#AFAFAF] mt-1">
                  Receipt sent via SMS &amp; WhatsApp to {confirmed.guestPhone}
                  {confirmed.receiptSent ? " ✓" : ""}
                </p>
              </div>

              {/* The pass — printable. FC27 flat: solid signature-green face,
                  dark ink, dashed tear edge. */}
              <div className="print-area relative">
                <motion.div
                  initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.4 }}
                  className="mt-4 rounded-[4px] border-2 border-dashed border-[#0C0C0C]/40 bg-[#07F468] p-4 text-[#0C0C0C] shadow-[0_16px_36px_rgba(7,244,104,0.25)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="fc-head text-[9px] text-[#0C0C0C]/75">{config.turfName} • Entry Pass</span>
                    <Badge className="rounded-[3px] bg-[#0C0C0C]/15 text-[#0C0C0C] border-0">{PAYMENT_METHODS[confirmed.paymentMethod]?.label ?? confirmed.paymentMethod}{confirmed.advanceOnly ? " • Advance" : ""}</Badge>
                  </div>
                  <div className="mt-2 fc-display text-3xl tracking-wider text-[#0C0C0C]">{confirmed.ref}</div>
                  <div className="mt-2 text-sm font-bold text-[#0C0C0C]">{niceDate(confirmed.date)}</div>
                  <div className="text-sm font-semibold text-[#0C0C0C]/80">
                    {minToLabel(Math.min(...confirmed.slots.map((s) => s.startMin)), Math.max(...confirmed.slots.map((s) => s.durationMins)) * confirmed.slots.length)}
                  </div>
                  <Separator className="my-3 bg-[#0C0C0C]/30" />
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div>
                      <div className="text-[10px] uppercase font-bold text-[#0C0C0C]/65">Quoted</div>
                      <div className="font-bold">{bdt(confirmed.totalQuoted)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-bold text-[#0C0C0C]/65">Paid now</div>
                      <div className="font-bold">{bdt(confirmed.amountPaid)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-bold text-[#0C0C0C]/65">At venue</div>
                      <div className={`font-bold ${confirmed.pendingBalance > 0 ? "underline decoration-2 underline-offset-2" : "text-[#0C0C0C]/65"}`}>{bdt(confirmed.pendingBalance)}</div>
                    </div>
                  </div>
                  <div className="mt-3 text-[11px] font-semibold text-[#0C0C0C]/85">
                    {confirmed.guestName} • Show this Booking ID at the gate. Cancellations via the venue ({config.ownerPhone}).
                  </div>
                </motion.div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 print-hide">
                <button onClick={() => window.print()} className="btn-fc btn-fc-outline h-10 rounded-[4px] px-4 text-[13px]">
                  <Printer className="h-4 w-4" /> Save / Print pass
                </button>
                <button
                  className="btn-fc btn-fc-outline h-10 rounded-[4px] px-4 text-[13px]"
                  onClick={() => { navigator.clipboard.writeText(confirmed.ref); toast.success("Booking ID copied"); }}
                >
                  <Copy className="h-4 w-4" /> Copy ID
                </button>
              </div>
              <button
                className="btn-fc btn-fc-solid w-full mt-2 h-11 rounded-[4px] text-[14px] print-hide"
                onClick={() => { send({ type: "PASS_DISMISSED" }); window.location.hash = ""; }}
              >
                <RotateCcw className="h-4 w-4" /> Book another slot
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
        </>,
        document.body
      )}

      {/* ============ Footer — #2A2B2A hairline rows (ea.com legal footer) ============ */}
      <footer className="relative z-30 mt-auto border-t border-white/10 bg-[#2A2B2A] print-hide">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-semibold text-[#8C8D8A]">
          <span>© {new Date().getFullYear()} {config.turfName}</span>
          <div className="flex items-center gap-4">
            {onBack && <button onClick={onBack} className="font-bold text-[#07F468] hover:underline">Home</button>}
            {onOwner && <button onClick={openLogin} className="font-bold text-[#07F468] hover:underline">Admin portal</button>}
          </div>
        </div>
      </footer>

      {/* ============ Owner sign-in POPUP — springs over this view; the
          dashboard swap happens only after a successful sign-in ============ */}
      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onAuthenticated={loginSuccess}
        turfName={config?.turfName ?? "Admin Portal"}
      />
    </div>
  );
}
