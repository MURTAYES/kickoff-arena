// ============================================================================
// SCHEDULE UI — the owner schedule panel's dialog + busy machine.
//
// Previously four independent useStates encoded the dialog state:
// `selectedCell`, `detail`, `walkinOpen`, `blockOpen` — with these defects:
//   • invalid combinations were reachable (Esc from the walk-in dialog left
//     selectedCell populated; "Block instead" chained two booleans);
//   • exactly ONE dialog could be open at a time, but nothing enforced it;
//   • `busy` was a single boolean shared by SIX different mutations (walk-in
//     save, price pin, block, cancel, collect, unblock) — any spinner in any
//     dialog disabled every other action.
// The dialog is now a tagged union (exactly one open, always carrying its
// own context) and busy names the action in flight.
//
// STATE DIAGRAM (dialog):
//
//   closed ──OPEN_DETAIL(cell's booking)──▶ detail
//   closed ──OPEN_WALKIN(open/past cell)──▶ walkin
//   walkin ──OPEN_BLOCK──────────▶ block   ("Block instead" — same cell)
//   any ──CLOSE──▶ closed                  (Esc, backdrop, Cancel, success)
//
// busy: null | action — one mutation in flight at a time; BUSY_START replaces
// (modal dialogs make overlap impossible), BUSY_END clears.
// ============================================================================

import type { CellStatus } from "@/lib/state";

export interface ScheduleCell {
  startMin: number;
  label: string;
  status: CellStatus;
  bookingId?: string;
  ref?: string;
  guestName?: string;
  price?: number;
  pinned?: boolean;
}

export interface ScheduleBooking {
  id: string;
  ref: string;
  date: string;
  status: string;
  channel: string;
  guestName: string;
  guestPhone: string;
  guestEmail?: string | null;
  totalQuoted: number;
  amountPaid: number;
  pendingBalance: number;
  paymentMethod: string;
  advanceOnly: boolean;
  slots: { startMin: number; durationMins: number; price: number }[];
  multipliers: unknown;
}

export type ScheduleDialog =
  | { kind: "closed" }
  | { kind: "walkin"; cell: ScheduleCell }
  | { kind: "block"; cell: ScheduleCell }
  | { kind: "detail"; booking: ScheduleBooking };

/** Every mutation the panel can perform — busy names it, one at a time. */
export type ScheduleAction = "walkin" | "pin" | "block" | "cancel" | "collect" | "unblock";

export interface ScheduleUiState {
  dialog: ScheduleDialog;
  busy: ScheduleAction | null;
}

export type ScheduleUiEvent =
  | { type: "OPEN_DETAIL"; booking: ScheduleBooking }
  | { type: "OPEN_WALKIN"; cell: ScheduleCell }
  | { type: "OPEN_BLOCK"; cell: ScheduleCell }
  | { type: "CLOSE" }
  | { type: "BUSY_START"; action: ScheduleAction }
  | { type: "BUSY_END" };

export const initialScheduleUi: ScheduleUiState = { dialog: { kind: "closed" }, busy: null };

export function scheduleUiReducer(state: ScheduleUiState, event: ScheduleUiEvent): ScheduleUiState {
  switch (event.type) {
    case "OPEN_DETAIL":
      return { ...state, dialog: { kind: "detail", booking: event.booking } };
    case "OPEN_WALKIN":
      return { ...state, dialog: { kind: "walkin", cell: event.cell } };
    case "OPEN_BLOCK":
      return { ...state, dialog: { kind: "block", cell: event.cell } };
    case "CLOSE":
      return { ...state, dialog: { kind: "closed" } };
    case "BUSY_START":
      return { ...state, busy: event.action };
    case "BUSY_END":
      return { ...state, busy: null };
    default:
      return assertNeverScheduleUi(event);
  }
}

function assertNeverScheduleUi(e: never): never {
  throw new Error(`Unhandled schedule UI event: ${JSON.stringify(e)}`);
}

// ---- derived readers -------------------------------------------------------

export const walkinOpenOf = (s: ScheduleUiState): boolean => s.dialog.kind === "walkin";
export const blockOpenOf = (s: ScheduleUiState): boolean => s.dialog.kind === "block";
export function detailOf(s: ScheduleUiState): ScheduleBooking | null {
  return s.dialog.kind === "detail" ? s.dialog.booking : null;
}
export function cellOf(s: ScheduleUiState): ScheduleCell | null {
  return s.dialog.kind === "walkin" || s.dialog.kind === "block" ? s.dialog.cell : null;
}
