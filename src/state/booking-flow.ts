// ============================================================================
// BOOKING FLOW — the explicit state machine behind the guest booking page.
//
// Before this machine, the flow lived as 6 loosely-coupled useStates in
// GuestView (selected / hold / checkoutOpen / confirmed / placingHold /
// paying) whose only valid combinations were enforced by render guards.
// Two real races slipped through that encoding:
//   1. the 7-minute countdown could fire "expired" WHILE the mock gateway
//      call was in flight — releasing the hold out from under an in-flight
//      checkout, showing a false "Reservation expired" toast and then still
//      landing on the success pass;
//   2. the 30s availability poll filtered the selection down to slots whose
//      server status is "available" — but once the user placed a hold, THEIR
//      OWN slots report "held", so the poll silently emptied the selection
//      while the checkout dialog was open.
// Both are now structural: the machine cannot represent "expired while
// paying", and the poll consults the machine before pruning.
//
// STATE DIAGRAM (phases; `selected` rides along in every phase):
//
//   browsing ──HOLD_REQUEST──▶ reserving
//   browsing/reserving ──SELECT_SLOT / REMOVE_SLOT / CLEAR_SELECTION──▶ (same phase)
//   reserving ──HOLD_PLACED──▶ holding        (selected re-synced from the hold)
//   reserving ──HOLD_FAILED───▶ browsing      (selection kept)
//   holding   ──PAY_START─────▶ paying        (guard: only from holding)
//   holding   ──HOLD_RELEASED──▶ browsing     ("Cancel & release" / back to slots)
//   holding   ──HOLD_EXPIRED───▶ browsing     (timer hit 0; never while paying)
//   paying    ──PAY_SUCCEEDED─▶ confirmed     (selection cleared)
//   paying    ──PAY_RETRY─────▶ holding       (gateway said no; hold may live)
//   paying    ──PAY_EXPIRED───▶ browsing      (server returned 410: hold gone)
//   confirmed ──PASS_DISMISSED─▶ browsing
//
// INVARIANTS (enforced by the reducer, not by render guards):
//   • hold exists ⟺ phase ∈ {holding, paying}
//   • checkout dialog open ⟺ phase ∈ {holding, paying}
//   • success pass visible ⟺ phase = confirmed (and selection is empty)
//   • PAY_START from paying is a no-op  → no double gateway calls
//   • HOLD_EXPIRED from paying is a no-op → no mid-payment release
//   • selected always mirrors hold.slots while a hold exists
// The component keeps ALL side effects (fetch/toast) out of the reducer;
// expiry/release ordering lives in GuestView's effects, guarded by the phase.
// ============================================================================

export interface FlowHold {
  bookingId: string;
  ref: string;
  totalQuoted: number;
  expiresAt: string;
  holdMinutes: number;
  slots: { startMin: number; durationMins: number; price: number }[];
}

export interface FlowPass {
  ref: string;
  date: string;
  guestName: string;
  guestPhone: string;
  totalQuoted: number;
  amountPaid: number;
  pendingBalance: number;
  paymentMethod: string;
  advanceOnly: boolean;
  receiptSent: boolean;
  slots: { startMin: number; durationMins: number; price: number }[];
}

export type BookingFlowState =
  | { phase: "browsing"; selected: number[] }
  | { phase: "reserving"; selected: number[] }
  | { phase: "holding"; hold: FlowHold; selected: number[] }
  | { phase: "paying"; hold: FlowHold; selected: number[] }
  | { phase: "confirmed"; pass: FlowPass; selected: [] };

export type BookingFlowEvent =
  | { type: "SELECT_SLOT"; startMin: number; durationMins: number }
  | { type: "REMOVE_SLOT"; startMin: number; durationMins: number }
  | { type: "CLEAR_SELECTION" }
  | { type: "SELECTION_PRUNED"; keep: number[] }
  | { type: "HOLD_REQUEST" }
  | { type: "HOLD_PLACED"; hold: FlowHold }
  | { type: "HOLD_FAILED" }
  | { type: "PAY_START" }
  | { type: "PAY_SUCCEEDED"; pass: FlowPass }
  | { type: "PAY_RETRY" }
  | { type: "PAY_EXPIRED" }
  | { type: "HOLD_EXPIRED" }
  | { type: "HOLD_RELEASED" }
  | { type: "PASS_DISMISSED" };

export const initialBookingFlow: BookingFlowState = { phase: "browsing", selected: [] };

/** A click on `startMin` extends the run only when it touches either end
 *  (slots are contiguous blocks of `durationMins`). Shared by the reducer
 *  and the component's "Pick consecutive slots" toast check. */
export function isAdjacentRun(selected: number[], startMin: number, durationMins: number): boolean {
  if (selected.length === 0) return true;
  const min = Math.min(...selected);
  const max = Math.max(...selected);
  return startMin === min - durationMins || startMin === max + durationMins;
}

function isContiguous(list: number[], durationMins: number): boolean {
  const sorted = [...list].sort((a, b) => a - b);
  return sorted.every((v, i) => i === 0 || v - sorted[i - 1] === durationMins);
}

export function bookingFlowReducer(state: BookingFlowState, event: BookingFlowEvent): BookingFlowState {
  switch (event.type) {
    // ---- selection (browsing / reserving only — the grid is unreachable
    // behind the checkout dialog and the pass, so later phases ignore it)
    case "SELECT_SLOT": {
      if (state.phase !== "browsing" && state.phase !== "reserving") return state;
      const { startMin, durationMins } = event;
      if (state.selected.includes(startMin)) {
        return { ...state, selected: state.selected.filter((x) => x !== startMin) };
      }
      if (isAdjacentRun(state.selected, startMin, durationMins)) {
        return { ...state, selected: [...state.selected, startMin].sort((a, b) => a - b) };
      }
      // non-adjacent tap collapses the run to the new slot (component toasts)
      return { ...state, selected: [startMin] };
    }
    case "REMOVE_SLOT": {
      if (state.phase !== "browsing" && state.phase !== "reserving") return state;
      const rest = state.selected.filter((x) => x !== event.startMin);
      if (rest.length <= 1) return { ...state, selected: rest };
      if (isContiguous(rest, event.durationMins)) {
        return { ...state, selected: [...rest].sort((a, b) => a - b) };
      }
      // removing a middle slot breaks the block — keep the latest slot only
      return { ...state, selected: [Math.max(...rest)] };
    }
    case "CLEAR_SELECTION": {
      if (state.phase === "browsing" || state.phase === "reserving") {
        return { ...state, selected: [] };
      }
      return state;
    }
    case "SELECTION_PRUNED": {
      if (state.phase !== "browsing" && state.phase !== "reserving") return state;
      const keep = new Set(event.keep);
      const next = state.selected.filter((sm) => keep.has(sm));
      return next.length === state.selected.length ? state : { ...state, selected: next };
    }

    // ---- hold lifecycle
    case "HOLD_REQUEST":
      return state.phase === "browsing" && state.selected.length > 0
        ? { phase: "reserving", selected: state.selected }
        : state;
    case "HOLD_PLACED":
      if (state.phase !== "reserving") return state;
      // the hold is the new truth for which slots are pinned to this guest
      return {
        phase: "holding",
        hold: event.hold,
        selected: event.hold.slots.map((s) => s.startMin).sort((a, b) => a - b),
      };
    case "HOLD_FAILED":
      return state.phase === "reserving" ? { phase: "browsing", selected: state.selected } : state;

    // ---- payment lifecycle
    case "PAY_START":
      // guard makes a double gateway call impossible (HoldToPay also guards)
      return state.phase === "holding" ? { phase: "paying", hold: state.hold, selected: state.selected } : state;
    case "PAY_SUCCEEDED":
      // a late success for a DIFFERENT hold is stale — ignore it
      if (state.phase !== "paying" && state.phase !== "holding") return state;
      if (state.hold.ref !== event.pass.ref) return state;
      return { phase: "confirmed", pass: event.pass, selected: [] };
    case "PAY_RETRY":
      return state.phase === "paying" ? { phase: "holding", hold: state.hold, selected: state.selected } : state;
    case "PAY_EXPIRED":
      return state.phase === "paying" ? { phase: "browsing", selected: state.selected } : state;

    // ---- expiry / release (timer + cancel button; never valid mid-payment)
    case "HOLD_EXPIRED":
      return state.phase === "holding" ? { phase: "browsing", selected: state.selected } : state;
    case "HOLD_RELEASED":
      return state.phase === "holding" ? { phase: "browsing", selected: state.selected } : state;

    // ---- pass
    case "PASS_DISMISSED":
      return state.phase === "confirmed" ? { phase: "browsing", selected: [] } : state;

    default:
      return assertNeverEvent(event);
  }
}

function assertNeverEvent(e: never): never {
  // Exhaustiveness guard: adding an event without a transition above is a
  // compile error, not a silent no-op.
  throw new Error(`Unhandled booking flow event: ${JSON.stringify(e)}`);
}

// ---- derived readers — the component consumes these instead of peeking at
// the union, so JSX keeps reading the same names it always did -------------

export function holdOf(s: BookingFlowState): FlowHold | null {
  return s.phase === "holding" || s.phase === "paying" ? s.hold : null;
}

export function passOf(s: BookingFlowState): FlowPass | null {
  return s.phase === "confirmed" ? s.pass : null;
}

export function selectionOf(s: BookingFlowState): number[] {
  return s.selected;
}

export function checkoutOpenOf(s: BookingFlowState): boolean {
  return s.phase === "holding" || s.phase === "paying";
}
