"use client";

// Master schedule — control-room edition: color-coded calendar (Paid Online /
// Partial Advance / Walk-In Cash / Maintenance), slot drill-down with
// multiplier audit, manual walk-in entry, maintenance blocking (PRD §5.1).

import { useCallback, useEffect, useReducer, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, ChevronLeft, ChevronRight, Hammer, Banknote, Smartphone, CreditCard, CalendarX2, Coins, Pin, Clock, Plus, Minus, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { bdt, minToLabel, niceDate, PAYMENT_METHODS } from "@/lib/format";
import { ownerFetch } from "@/lib/owner-client";
import { cellStatusOf, VENUE_PAYMENT_METHODS, type CellStatus, type VenuePaymentMethod } from "@/lib/state";
import {
  scheduleUiReducer, initialScheduleUi, cellOf, detailOf, walkinOpenOf, blockOpenOf,
  type ScheduleCell, type ScheduleBooking, type ScheduleAction,
} from "@/state/schedule-ui";
import { BkashMark, NagadMark, CardMark } from "./guest/PayLogos";

// real brand marks on the walk-in collection buttons
const PAY_MARKS: Record<string, React.ComponentType<{ className?: string }>> = {
  BKASH: BkashMark,
  NAGAD: NagadMark,
  CARD: CardMark,
};

// grid shapes come from the schedule UI machine (src/state/schedule-ui.ts):
// ScheduleCell (one grid tile) and ScheduleBooking (drill-down payload).
interface Schedule { date: string; openHour: number; closeHour: number; grid: ScheduleCell[]; bookings: ScheduleBooking[] }

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(t.getUTCDate()).padStart(2, "0")}`;
}

// status → line icon so every cell reads at a glance without the legend.
// Keyed by CellStatus — adding a status without an icon is a compile error.
const CELL_ICON: Record<CellStatus, LucideIcon> = {
  "paid-online": CreditCard,
  "partial-advance": Coins,
  walkin: Banknote,
  pending: Clock,
  maintenance: Hammer,
  open: Plus,
  past: Minus,
};

const CELL_STYLES: Record<CellStatus, string> = {
  "paid-online": "adb-cell adb-paid",
  "partial-advance": "adb-cell adb-advance",
  walkin: "adb-cell adb-walkin",
  pending: "adb-cell adb-hold",
  maintenance: "adb-cell adb-maint",
  open: "adb-cell adb-open",
  past: "adb-cell adb-past",
};

const LEGEND = [
  { key: "paid-online", label: "Paid Online", dot: "adb-dot-paid" },
  { key: "partial-advance", label: "Partial Advance", dot: "bg-[#f6a723]" },
  { key: "walkin", label: "Walk-In Cash/POS", dot: "adb-dot-walkin" },
  { key: "pending", label: "Hold — being booked", dot: "adb-dot-hold" },
  { key: "maintenance", label: "Maintenance", dot: "adb-dot-maint" },
  { key: "open", label: "Open slot", dot: "adb-dot-open" },
];

export default function SchedulePanel({ refreshTick }: { refreshTick: number }) {
  const today = new Date(Date.now() + 360 * 60_000).toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [anchor, setAnchor] = useState(today);
  const [sched, setSched] = useState<Schedule | null>(null);
  const [loading, setLoading] = useState(true);

  // ── schedule UI machine (src/state/schedule-ui.ts) ──
  // exactly ONE dialog at a time (closed | walkin | block | detail), and
  // `busy` names the mutation in flight instead of one shared boolean.
  const [ui, sendUi] = useReducer(scheduleUiReducer, initialScheduleUi);
  const dialog = ui.dialog;
  const busy = ui.busy !== null; // same name the JSX always used
  const selectedCell = cellOf(ui);
  const detail = detailOf(ui);
  const walkinOpen = walkinOpenOf(ui);
  const blockOpen = blockOpenOf(ui);

  // walk-in form
  const [wName, setWName] = useState("");
  const [wPhone, setWPhone] = useState("");
  const [wMethod, setWMethod] = useState<VenuePaymentMethod>("CASH");
  const [wAmount, setWAmount] = useState<string>("");
  // admin price pin
  const [pinPrice, setPinPrice] = useState<string>("");

  const load = useCallback(() => {
    setLoading(true);
    ownerFetch(`/api/owner/schedule?date=${date}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: Schedule) => setSched(d))
      .catch(() => toast.error("Failed to load schedule"))
      .finally(() => setLoading(false));
  }, [date]);

  useEffect(load, [load, refreshTick]);

  // BST wall clock — drives the "on the turf now" ping on today's grid
  const nowMinBST = (() => {
    const d = new Date(Date.now() + 360 * 60_000);
    return d.getUTCHours() * 60 + d.getUTCMinutes();
  })();

  const openCell = (c: ScheduleCell) => {
    const b = c.bookingId ? sched?.bookings.find((x) => x.id === c.bookingId) : null;
    if (b) {
      sendUi({ type: "OPEN_DETAIL", booking: b });
      return;
    }
    if (c.status === "open" || c.status === "past") {
      sendUi({ type: "OPEN_WALKIN", cell: c });
      setWAmount(String(c.price ?? 0));
      setPinPrice(String(c.price ?? 0));
      return;
    }
  };

  const savePin = async () => {
    if (dialog.kind !== "walkin" || !sched) return;
    const cell = dialog.cell;
    const price = Number(pinPrice);
    if (!price || price <= 0) {
      toast.error("Enter a price in taka");
      return;
    }
    sendUi({ type: "BUSY_START", action: "pin" });
    try {
      const r = await ownerFetch("/api/owner/override", {
        method: "POST",
        body: JSON.stringify({ date: sched.date, startMin: cell.startMin, price }),
      });
      if (!r.ok) {
        toast.error("Could not set price");
        return;
      }
      toast.success(`Price pinned — ${cell.label} now ৳${Math.round(price)}`, { description: "Dynamic pricing is bypassed for this slot until you remove it." });
      sendUi({ type: "CLOSE" });
      load();
    } finally {
      sendUi({ type: "BUSY_END" });
    }
  };

  const submitWalkin = async () => {
    if (dialog.kind !== "walkin" || !sched) return;
    const cell = dialog.cell;
    if (!wName.trim() || !wPhone.trim()) {
      toast.error("Guest name and phone are required");
      return;
    }
    sendUi({ type: "BUSY_START", action: "walkin" });
    try {
      const r = await ownerFetch("/api/owner/walkin", {
        method: "POST",
        body: JSON.stringify({
          date: sched.date,
          startMins: [cell.startMin],
          durationMins: 60,
          guestName: wName,
          guestPhone: wPhone,
          paymentMethod: wMethod,
          amountPaid: wAmount === "" ? undefined : Number(wAmount),
        }),
      });
      const d = await r.json();
      if (!r.ok) {
        toast.error(d.error ?? "Could not save walk-in");
        return;
      }
      toast.success(`Walk-in booked • ${d.ref}`, { description: d.pendingBalance > 0 ? `Collect ${bdt(d.pendingBalance)} at the venue` : "Fully paid" });
      sendUi({ type: "CLOSE" });
      setWName(""); setWPhone("");
      load();
    } finally {
      sendUi({ type: "BUSY_END" });
    }
  };

  const act = async (action: ScheduleAction, bookingId?: string, extra?: Record<string, unknown>) => {
    sendUi({ type: "BUSY_START", action });
    try {
      const r = await ownerFetch("/api/owner/booking-action", {
        method: "POST",
        body: JSON.stringify({ action, bookingId, ...extra }),
      });
      const d = await r.json();
      if (!r.ok) {
        toast.error(d.error ?? "Action failed");
        return false;
      }
      return true;
    } finally {
      sendUi({ type: "BUSY_END" });
    }
  };

  const collectBalance = async (b: ScheduleBooking) => {
    if (await act("collect", b.id)) {
      toast.success(`Balance collected for ${b.ref}`);
      sendUi({ type: "CLOSE" });
      load();
    }
  };

  const cancelBooking = async (b: ScheduleBooking) => {
    if (await act("cancel", b.id, { refundNote: "Refund initiated from Admin Portal" })) {
      toast.success(`${b.ref} cancelled`, { description: "Slot freed — refund initiated via original payment method." });
      sendUi({ type: "CLOSE" });
      load();
    }
  };

  const unblock = async (b: ScheduleBooking) => {
    if (await act("unblock", b.id)) {
      toast.success("Maintenance block removed");
      sendUi({ type: "CLOSE" });
      load();
    }
  };

  const blockSlot = async () => {
    if (dialog.kind !== "block" || !sched) return;
    const cell = dialog.cell;
    if (await act("block", undefined, { date: sched.date, startMins: [cell.startMin], durationMins: 60, note: "Maintenance blocked" })) {
      toast.success("Slot blocked for maintenance");
      sendUi({ type: "CLOSE" });
      load();
    }
  };

  // legend counts — through the ONE Booking→CellStatus mapping (lib/state.ts)
  const counts = sched
    ? sched.bookings.reduce<Record<string, number>>((acc, b) => {
        const k = cellStatusOf(b);
        acc[k] = (acc[k] ?? 0) + 1;
        return acc;
      }, {})
    : {};

  // share of today's slots already taken (anything not open/past-free counts as busy)
  const busySlots = sched?.grid.filter((c) => !["open", "past"].includes(c.status)).length ?? 0;
  const occupancy = sched?.grid.length ? Math.round((busySlots / sched.grid.length) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* ============ banner — night-turf photo poster with the week strip ============ */}
      <div className="ad-sched-hero">
        <img src="/turf-night.png" alt="" aria-hidden="true" className="ad-sched-hero-img" />
        <div aria-hidden="true" className="ad-sched-hero-grad" />
        <div className="relative p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="fc-display uppercase text-white text-[1.35rem] sm:text-[1.7rem] leading-[0.95]">
                Master<br />schedule
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 print-hide">
              <button onClick={() => setAnchor(addDays(anchor, -7))} aria-label="Previous week" className="ad-sched-nav"><ChevronLeft className="h-4 w-4" /></button>
              <button onClick={() => { setDate(today); setAnchor(today); }} className="ad-sched-today">Today</button>
              <button onClick={() => setAnchor(addDays(anchor, 7))} aria-label="Next week" className="ad-sched-nav"><ChevronRight className="h-4 w-4" /></button>
              <Input
                type="date" value={date} aria-label="Jump to date"
                onChange={(e) => { const v = e.target.value || today; setDate(v); setAnchor(v); }}
                className="ad-input w-40 h-9 text-[13px]"
              />
            </div>
          </div>

          {/* 7-day strip — same pill language as the booking page */}
          <div className="mt-4 grid grid-cols-7 gap-1.5 max-w-md" role="listbox" aria-label="Pick a day">
            {Array.from({ length: 7 }, (_, i) => addDays(anchor, i)).map((d) => {
              const [y, mm, dd] = d.split("-").map(Number);
              const dt = new Date(Date.UTC(y, mm - 1, dd));
              const dow = dt.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
              const isSel = d === date;
              return (
                <button key={d} role="option" aria-selected={isSel} onClick={() => setDate(d)} className="ad-datepill" data-active={isSel}>
                  <span className="ad-datepill-dow">{d === today ? "Today" : dow}</span>
                  <span className="ad-datepill-day">{dd}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Day board — lime ticket band up top, solid match tiles below (reference:
          TICKET TABLE lime panel + vivid poster blocks) */}
      <div className="ad-card overflow-hidden">
        <div className="adb-band px-4 sm:px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
            <div className="min-w-0">
              <p className="ad-eyebrow !text-[#0C0C0C]/60">Day board</p>
              <h3 className="fc-display uppercase text-[1.4rem] sm:text-[1.7rem] leading-[0.95] text-[#0C0C0C] mt-1">
                {sched ? niceDate(sched.date) : "…"}
              </h3>
              <p className="text-[12px] font-bold text-[#0C0C0C]/65 mt-1.5">Tap any slot for details, walk-ins or maintenance.</p>
            </div>
            <div className="shrink-0 text-right">
              <div className="fc-display leading-none text-[#0C0C0C] text-[2rem] sm:text-[2.3rem]">
                {occupancy}<span className="text-[1.05rem]">%</span>
              </div>
              <div className="h-2.5 w-32 sm:w-40 rounded-[3px] bg-white/50 overflow-hidden mt-2 ml-auto" role="img" aria-label={`${occupancy}% of slots booked`}>
                <div className="h-full rounded-[3px] bg-[#0C0C0C]" style={{ width: `${occupancy}%` }} />
              </div>
              <p className="text-[11px] font-black uppercase tracking-[0.08em] text-[#0C0C0C]/65 mt-1.5">
                {busySlots} of {sched?.grid.length ?? 0} slots booked
              </p>
            </div>
          </div>
        </div>

        {/* Ticket table — solid pills on the lime panel, ghost outlines for played */}
        <div className="adb-board px-4 sm:px-5 py-4">
        {loading && !sched ? (
          <div className="flex justify-center py-14"><Loader2 className="h-7 w-7 animate-spin text-[#0C0C0C]/50" /></div>
        ) : (
          <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {sched?.grid.map((c) => {
            const b = c.bookingId ? sched.bookings.find((x) => x.id === c.bookingId) : null;
            const Ic = CELL_ICON[c.status] ?? Plus;
            const isNow = sched.date === today && c.startMin <= nowMinBST && nowMinBST < c.startMin + 60;
            return (
              <button
                key={c.startMin}
                onClick={() => openCell(c)}
                className={`${CELL_STYLES[c.status] ?? CELL_STYLES.open}${isNow ? " adb-now" : ""}`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="adb-time">{c.label}</span>
                  <span className="flex items-center gap-1 shrink-0">
                    {isNow && (
                      <span className="relative flex h-1.5 w-1.5" aria-label="On the turf now">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#f02475] opacity-75" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#f02475]" />
                      </span>
                    )}
                    <Ic className="h-3 w-3 opacity-70" />
                  </span>
                </div>
                {b ? (
                  <>
                    <div className="text-[14px] font-extrabold truncate mt-1.5">{b.guestName}</div>
                    {b.pendingBalance > 0 && <span className="adb-due mt-1.5">due {bdt(b.pendingBalance)}</span>}
                  </>
                ) : c.status === "past" ? (
                  <div className={`text-[12px] font-bold mt-1 ${isNow ? "text-[#f02475]" : "opacity-70"}`}>{isNow ? "on the turf" : "played"}</div>
                ) : (
                  <div className="mt-1 inline-flex items-center gap-1">
                    {c.pinned && <Pin className="h-3 w-3 opacity-70" />}
                    <span className="adb-price">{bdt(c.price ?? 0)}</span>
                  </div>
                )}
              </button>
            );
          })}
          </div>

          {/* Legend — flat dot + label + count on the ticket table */}
          <div className="mt-3.5 pt-3 border-t border-[#0C0C0C]/15 flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {LEGEND.map((l) => (
              <span key={l.key} className="inline-flex items-center gap-1.5 text-[12px] font-extrabold text-[#0C0C0C]/80">
                <span className={`adb-dot ${l.dot}`} /> {l.label}
                {counts[l.key] ? <b className="text-[#0C0C0C]">×{counts[l.key]}</b> : null}
              </span>
            ))}
          </div>
          </>
        )}
        </div>
      </div>

      {/* Walk-in dialog — OPEN_WALKIN / OPEN_BLOCK / CLOSE all live in the
          schedule UI machine; Esc & backdrop route through onOpenChange */}
      <Dialog open={walkinOpen} onOpenChange={(o) => !o && sendUi({ type: "CLOSE" })}>
        <DialogContent className="ad-dialog max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-[#E7E7E3]">Log walk-in booking</DialogTitle>
            <DialogDescription className="text-[#C2C2BE]">
              {selectedCell && sched && <>{niceDate(sched.date)} · {selectedCell.label}</>}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="w-name" className="ad-label">Guest / group name *</Label>
              <Input id="w-name" value={wName} onChange={(e) => setWName(e.target.value)} placeholder="e.g. Rakib Hasan" className="ad-input mt-1" />
            </div>
            <div>
              <Label htmlFor="w-phone" className="ad-label">Phone *</Label>
              <Input id="w-phone" value={wPhone} onChange={(e) => setWPhone(e.target.value)} placeholder="+880 1XXX-XXXXXX" inputMode="tel" className="ad-input mt-1" />
            </div>
            <div>
              <Label className="ad-label">Collection method</Label>
              <div className="grid grid-cols-4 gap-1.5 mt-1">
                {VENUE_PAYMENT_METHODS.map((id) => {
                  const Icon = id === "CASH" ? Banknote : Smartphone;
                  const Mark = PAY_MARKS[id];
                  const label = id === "CASH" ? "Cash" : id === "BKASH" ? "bKash" : id === "NAGAD" ? "Nagad" : "Card";
                  return (
                    <button key={id} onClick={() => setWMethod(id)} aria-pressed={wMethod === id}
                      className={`rounded-[4px] py-2 text-[12px] font-black flex flex-col items-center gap-0.5 transition-all ${wMethod === id ? "bg-[#f02475] text-white" : "bg-[#131313] text-[#C2C2BE] border border-[#2E2E2E] hover:bg-[#131313]"}`}>
                      {Mark ? <Mark className="h-[18px] w-8" /> : <Icon className="h-4 w-4" />} {label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <Label htmlFor="w-amt" className="ad-label">Amount collected (৳) — dynamic price {bdt(selectedCell?.price ?? 0)}</Label>
              <Input id="w-amt" value={wAmount} onChange={(e) => setWAmount(e.target.value)} inputMode="numeric" className="ad-input mt-1" />
              {selectedCell && wAmount !== "" && Number(wAmount) < (selectedCell.price ?? 0) && (
                <p className="text-[12px] font-bold text-[#e3c078] mt-1 flex items-center gap-1">
                  <Coins className="h-3 w-3" /> {bdt((selectedCell.price ?? 0) - Number(wAmount))} will be pending at the venue.
                </p>
              )}
            </div>
            <div className="ad-strip bg-[rgba(7,244,104,0.08)] border-[rgba(7,244,104,0.3)]">
              <Label htmlFor="w-pin" className="ad-label flex items-center gap-1.5"><Pin className="h-3.5 w-3.5 text-[#C2C2BE]" /> Set price for this slot (৳)</Label>
              <div className="flex gap-2 mt-1">
                <Input id="w-pin" value={pinPrice} onChange={(e) => setPinPrice(e.target.value)} inputMode="numeric" className="ad-input flex-1" />
                <button type="button" disabled={busy} onClick={savePin} className="ad-btn ad-btn-navy">Pin price</button>
              </div>
              <p className="text-[11px] font-semibold text-[#A3A4A0] mt-1.5">Fixed price for this slot — overrides the dynamic formula until removed.</p>
            </div>
            <div className="flex gap-2">
              <button disabled={busy} onClick={submitWalkin} className="ad-btn ad-btn-pink flex-1">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Confirm walk-in
              </button>
              <button disabled={busy} onClick={() => { if (dialog.kind === "walkin") sendUi({ type: "OPEN_BLOCK", cell: dialog.cell }); }} className="ad-btn ad-btn-ghost">
                <Hammer className="h-4 w-4" /> Block instead
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Block confirm dialog — chained from the walk-in dialog, same cell */}
      <Dialog open={blockOpen} onOpenChange={(o) => !o && sendUi({ type: "CLOSE" })}>
        <DialogContent className="ad-dialog max-w-xs">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[#E7E7E3]"><Hammer className="h-4 w-4" /> Block for maintenance?</DialogTitle>
            <DialogDescription className="text-[#C2C2BE]">
              {selectedCell && sched && <>Blocks {selectedCell.label} on {niceDate(sched.date)} — guests cannot book it while blocked.</>}
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2">
            <button disabled={busy} onClick={blockSlot} className="ad-btn ad-btn-navy flex-1">Yes, block it</button>
            <button onClick={() => sendUi({ type: "CLOSE" })} className="ad-btn ad-btn-ghost">Cancel</button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Booking ticket — lime stub (status + guest + slot) over a navy body
          with only the numbers and the actions; same ticket language as the board */}
      <Dialog open={!!detail} onOpenChange={(o) => !o && sendUi({ type: "CLOSE" })}>
        <DialogContent className="ad-dialog max-w-sm max-h-[90vh] overflow-y-auto ad-scroll !p-0 !overflow-hidden" aria-describedby={undefined}>
          {detail && (
            <>
              <DialogTitle className="sr-only">
                {detail.status === "MAINTENANCE" ? "Maintenance block" : `Booking ${detail.ref}`}
              </DialogTitle>
            {detail.status === "MAINTENANCE" ? (
              <div className="adb-ticket">
                <div className="adb-stub px-5 py-4">
                  <p className="ad-eyebrow !text-[#07F468]">Maintenance</p>
                  <h3 className="fc-display uppercase text-[1.3rem] leading-none text-white mt-1">
                    {detail.slots.length > 0
                      ? minToLabel(detail.slots[0].startMin, detail.slots[detail.slots.length - 1].durationMins)
                      : "Blocked"}
                  </h3>
                  <p className="text-[12px] font-bold text-white/70 mt-1.5">{niceDate(detail.date)}</p>
                </div>
                <div className="p-5 space-y-3">
                  <div>
                    <div className="adb-flabel">Reason</div>
                    <div className="text-base font-extrabold text-[#E7E7E3] mt-0.5">{detail.guestName}</div>
                  </div>
                  <button disabled={busy} onClick={() => unblock(detail)} className="ad-btn ad-btn-navy w-full">
                    <CalendarX2 className="h-4 w-4" /> Remove block
                  </button>
                </div>
              </div>
            ) : (
              <div className="adb-ticket">
                <div className="adb-stub px-5 py-4">
                  <p className="ad-eyebrow !text-[#07F468]">
                    {detail.advanceOnly ? "Partial advance" : detail.channel === "WALKIN" ? "Walk-in" : "Paid online"}
                  </p>
                  <h3 className="fc-display uppercase text-[1.45rem] leading-none text-white mt-1 truncate">
                    {detail.guestName}
                  </h3>
                  <p className="text-[12.5px] font-bold text-white/70 mt-1.5">
                    {detail.slots.length > 0
                      ? minToLabel(detail.slots[0].startMin, detail.slots[detail.slots.length - 1].durationMins)
                      : ""} · {niceDate(detail.date)}
                  </p>
                </div>

                <div className="p-5 space-y-4">
                  {/* phone + how they paid */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-[14px] font-bold text-[#A3A4A0]">{detail.guestPhone || "—"}</div>
                    <span className="adb-paychip">
                      {(() => {
                        const Mark = PAY_MARKS[detail.paymentMethod];
                        return Mark ? <Mark className="h-[15px] w-[26px]" /> : detail.paymentMethod === "CASH" ? <Banknote className="h-4 w-4" /> : null;
                      })()}
                      {PAYMENT_METHODS[detail.paymentMethod]?.label ?? detail.paymentMethod ?? "—"}
                    </span>
                  </div>

                  {/* money tiles — the two numbers that matter, scoreboard style */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="adb-money">
                      <div className="text-[11px] font-black uppercase tracking-[0.08em] text-[#07F468]">Paid</div>
                      <div className="fc-display text-[1.45rem] leading-none text-white mt-1.5">{bdt(detail.amountPaid)}</div>
                    </div>
                    <div className={`adb-money ${detail.pendingBalance > 0 ? "adb-money-due" : ""}`}>
                      <div className={`text-[11px] font-black uppercase tracking-[0.08em] ${detail.pendingBalance > 0 ? "text-white/85" : "text-white/55"}`}>Due at venue</div>
                      <div className="fc-display text-[1.45rem] leading-none text-white mt-1.5">{bdt(detail.pendingBalance)}</div>
                    </div>
                  </div>

                  {/* per-slot prices only when the booking spans several slots */}
                  {detail.slots.length > 1 && (
                    <div className="flex flex-wrap gap-1.5">
                      {detail.slots.map((s) => (
                        <span key={s.startMin} className="adb-slotchip">
                          {minToLabel(s.startMin, s.durationMins)} · <b>{bdt(s.price)}</b>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-col gap-2 pt-1">
                    {detail.pendingBalance > 0 && (
                      <button disabled={busy} onClick={() => collectBalance(detail)} className="ad-btn ad-btn-pink">
                        <Coins className="h-4 w-4" /> Collect {bdt(detail.pendingBalance)}
                      </button>
                    )}
                    <button disabled={busy} onClick={() => cancelBooking(detail)} className="ad-btn ad-btn-ghost !text-[#e5484d] hover:!bg-[rgba(229,72,77,0.12)] hover:!text-[#E7E7E3]">
                      <CalendarX2 className="h-4 w-4" /> Cancel &amp; refund
                    </button>
                  </div>
                </div>
              </div>
            )
            }
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
