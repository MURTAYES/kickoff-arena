// ============================================================================
// BOOT CONTRACT — the cold-start handshake between the root layout's inline
// scripts (server-rendered, run before hydration) and the client shell
// (HomeClient). Before this module the event name and timing constants were
// hard-coded strings in three files — an invisible contract. Now both sides
// import the same literals and the protocol is written down.
//
// THE BOOT MACHINE (one watchdog + one splash, all server-rendered):
//
// 1. BOOT_NET watchdog (inline script, layout.tsx)
//    disarmed ──body empty >20s──▶ panel-shown ──content paints──▶ disarmed
//    (a plain-DOM reload panel; self-removes the moment anything paints)
//
// 2. WELCOME splash (server-rendered DOM + arm script, layout.tsx)
//    off ──(non-landing route)──▶ hidden (display:none pre-paint)
//    landing "/"            : visible ──load / VIEW_READY + ≥1.6s──▶ fading ──620ms──▶ gone
//    deep link "#book"      : visible (navy) ──VIEW_READY / 9s──▶ fading ──▶ gone
//    deep link "#owner"     : visible (lime, ws-owner) ──VIEW_READY / 9s──▶ fading ──▶ gone
//    Deep links RE-THEME the React-owned splash element in place (inline
//    style + class only — never inject DOM nodes mid-parse, that breaks
//    hydration). HomeClient dispatches VIEW_READY via useLayoutEffect on
//    EVERY view commit — before paint, so no blank frame can appear between
//    splash-out and view-in.
// ============================================================================

/** Fired by HomeClient whenever a real view has committed (pre-paint). */
export const VIEW_READY_EVENT = "kickoff:view-ready";

/** Fired by owner-client.ts on a 401 with a stored token; OwnerView listens. */
export const AUTH_EXPIRED_EVENT = "kickoff:auth-expired";

/** Minimum time the welcome splash stays on screen (perceived polish). */
export const WELCOME_MIN_MS = 1600;

/** Welcome splash fade-out duration (ws-out transition, keep in sync with CSS). */
export const WELCOME_FADE_MS = 620;

/** Hard failsafe — no splash may ever trap the user (landing AND deep links). */
export const WELCOME_FAILSAFE_MS = 9000;

/** BOOT_NET watchdog: how long a fully empty body may persist (polls × 500ms). */
export const BOOT_NET_POLLS = 40;
export const BOOT_NET_POLL_MS = 500;
