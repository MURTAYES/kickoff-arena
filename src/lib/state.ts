// ============================================================================
// STATUS VOCABULARIES — the single source of truth for every lifecycle string
// in the app. Before this module existed, the same lifecycles were spelled
// out independently in four places (Prisma comments, pricing.ts, the schedule
// API route, OwnerSchedule's legend) and drifted. Every status literal a
// component or route needs MUST come from here.
//
// NOTE ON PERSISTENCE: the Prisma schema stores `status` as a plain String
// column because SQLite does not support Prisma enums. These TS unions are
// therefore the compile-time guarantee — keep DB writes inside these unions.
// ============================================================================

/** Lifecycle of a Booking row (prisma Booking.status).
 *
 *  (does not exist) ──hold──▶ PENDING (expiresAt = now + 7 min)
 *  PENDING   ──checkout──▶ CONFIRMED          (guarded update where status=PENDING)
 *  PENDING   ──timer/lazy purge──▶ row deleted  (expiry is physical deletion,
 *                                             there is no persisted EXPIRED state)
 *  PENDING|CONFIRMED ──cancel──▶ CANCELLED    (slot rows deleted, slotsSummary kept)
 *  CONFIRMED ──collect──▶ CONFIRMED           (amountPaid=total, pendingBalance=0)
 *  (none)    ──block──▶ MAINTENANCE           (maintenance is a Booking row)
 *  MAINTENANCE ──unblock──▶ row deleted
 *  (none)    ──walk-in──▶ CONFIRMED           (channel=WALKIN, possibly partial pay)
 */
export const BOOKING_STATUSES = ["PENDING", "CONFIRMED", "CANCELLED", "MAINTENANCE"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** How a booking was created (prisma Booking.channel). */
export const BOOKING_CHANNELS = ["ONLINE", "WALKIN", "MAINTENANCE"] as const;
export type BookingChannel = (typeof BOOKING_CHANNELS)[number];

/** Guest-facing status of one priced slot (pricing.ts → availability API).
 *  Derived from Booking rows + wall clock; never persisted itself. */
export const SLOT_STATUSES = ["available", "booked", "held", "past", "blocked"] as const;
export type SlotStatus = (typeof SLOT_STATUSES)[number];

/** Owner schedule grid cell status (owner/schedule API + legend).
 *  Derived from Booking rows; the mapping lives in cellStatusOf() below —
 *  the ONE place that translates BookingStatus → CellStatus. */
export const CELL_STATUSES = [
  "open", "paid-online", "partial-advance", "walkin", "pending", "maintenance", "past",
] as const;
export type CellStatus = (typeof CELL_STATUSES)[number];

/** All payment rails the venue can settle with (prisma Booking.paymentMethod). */
export const PAYMENT_METHODS_ALL = ["BKASH", "NAGAD", "ROCKET", "CARD", "CASH", "POS"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS_ALL)[number];

/** Rails offered on the guest checkout (online gateway mock). */
export const ONLINE_PAYMENT_METHODS = ["BKASH", "NAGAD", "ROCKET", "CARD"] as const;
export type OnlinePaymentMethod = (typeof ONLINE_PAYMENT_METHODS)[number];

/** Rails offered on the walk-in desk dialog (venue collections). */
export const VENUE_PAYMENT_METHODS = ["CASH", "BKASH", "NAGAD", "CARD"] as const;
export type VenuePaymentMethod = (typeof VENUE_PAYMENT_METHODS)[number];

/** Expense category split (prisma Expense.category). */
export const EXPENSE_CATEGORIES = ["RUNNING", "MANAGING", "UPGRADE"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

// ----------------------------------------------------------------------------
// Payment state — three Booking fields (amountPaid / pendingBalance /
// advanceOnly) jointly encode "how settled is this booking". This helper is
// the explicit machine over that encoding:
//   amountPaid=0, due>0   → "unpaid"  (pay-at-venue walk-in)
//   amountPaid>0, due>0   → "partial" (advance paid online, rest at gate)
//   due=0                 → "paid"    (fully settled)
// "collect" is the transition that normalizes any state into "paid".
// ----------------------------------------------------------------------------
export type PaymentState = "paid" | "partial" | "unpaid";

export function paymentStateOf(b: { amountPaid: number; pendingBalance: number }): PaymentState {
  if (b.pendingBalance > 0) return b.amountPaid > 0 ? "partial" : "unpaid";
  return "paid";
}

// ----------------------------------------------------------------------------
// cellStatusOf — the ONE translation Booking → schedule grid cell. Used by
// the schedule API route (server) AND the owner schedule legend (client);
// before this helper both sites spelled the mapping out and could drift.
// ----------------------------------------------------------------------------
export function cellStatusOf(b: { status: string; channel: string; advanceOnly: boolean }): CellStatus {
  if (b.status === "MAINTENANCE") return "maintenance";
  if (b.status === "PENDING") return "pending";
  if (b.advanceOnly) return "partial-advance";
  if (b.channel === "WALKIN") return "walkin";
  return "paid-online";
}

/** Type guard for strings arriving over the wire (API payloads). */
export function isBookingStatus(v: string): v is BookingStatus {
  return (BOOKING_STATUSES as readonly string[]).includes(v);
}
