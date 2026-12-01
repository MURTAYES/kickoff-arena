// ============================================================================
// STATE MACHINE REGISTRY — the map of every explicit state machine in the app.
//
// Agents and developers: START HERE. Every flow whose state used to be an
// implicit bundle of booleans/string literals is now a typed machine — a
// discriminated state union + a pure event reducer with guarded transitions,
// documented with a state diagram at the top of its file. Side effects
// (fetch/toast/timers) stay in the components; reducers are pure and
// exhaustive (an event without a transition is a compile error).
//
// WHY HAND-ROLLED, NOT XSTATE: zero dependencies (no bundle/risk cost), the
// types ARE the documentation (agents read unions fluently), and exhaustive
// switches give the same compile-time guarantees as statechart tools for the
// handful of flows this app actually has.
//
// ── THE MACHINES ────────────────────────────────────────────────────────────
//
// 1. BOOKING FLOW (guest checkout)          → ./booking-flow.ts
//    phases: browsing → reserving → holding → paying → confirmed
//    consumers: GuestView.tsx
//    kills: countdown-vs-payment race, poll-wipes-selection bug
//
// 2. AUTH FLOW (owner session)              → ./auth-flow.ts
//    phases: checking → signed-out ⇄ submitting → signed-in
//    consumers: OwnerView.tsx
//    kills: late-resolve race (watchdog vs slow /session), loggingIn overlap
//
// 3. SCHEDULE UI (owner dialogs)            → ./schedule-ui.ts
//    dialog: closed | walkin | block | detail  +  busy: action | null
//    consumers: OwnerSchedule.tsx
//    kills: stale selectedCell after Esc, six mutations sharing one boolean
//
// 4. ASYNC DATA (owner panel fetches)       → ./use-async-data.ts
//    phases: loading(prev?) → ready | error(prev?)
//    consumers: OwnerDashboard, OwnerExport, OwnerExpenses, OwnerCanteen
//    kills: silent-catch infinite spinners; adds retry to every panel
//
// 5. SAVE STATE (pricing rules editor)      → OwnerPricing.tsx (local)
//    phases: clean → dirty → saving → clean
//    kills: refreshTick silently overwriting unsaved edits
//
// ── STATUS VOCABULARIES (data lifecycles, not UI machines) ──────────────────
// Booking/slot/cell/payment/enums + the single Booking→Cell mapping live in
// src/lib/state.ts. If you are adding a status literal ANYWHERE, it goes
// there first.
//
// ── BOOT/SPLASH (root layout ↔ shell handshake) ─────────────────────────────
// Event names, timing constants and the boot diagram live in src/lib/boot.ts.
//
// ── STILL INTENTIONALLY IMPLICIT (fine as-is, don't machine-ify) ────────────
// • Form fields (names, phones, amounts) — data entry, not lifecycle
// • shadcn Accordion/Dialog internals, sonner toasts — library machines
// • Landing scroll/parallax + StatCounter rAF — continuous animation
// • TurfScene MatchEngine phase ("dark|play|goal|kickoff") — per-frame 3D
//   animation loop, documented in TurfScene.tsx
// • recharts hover/tooltip — internal to the chart library
// ============================================================================

export * from "./booking-flow";
export * from "./auth-flow";
export * from "./schedule-ui";
export * from "./use-async-data";
