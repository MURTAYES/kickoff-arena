// ============================================================================
// AUTH FLOW — the owner session machine (OwnerView shell).
//
// History: the machine once encoded "checking" + "submitting" + guards to
// defeat (1) a late-resolve race where a slow /session answer yanked the
// user into the dashboard mid-login, and (2) an overlapping loggingIn flag.
//
// Since "login page will be pop up page", the interactive login lives
// ENTIRELY inside the login popup (components/turf/owner/LoginModal.tsx):
// the modal owns the in-flight UI (fields, spinner, failures), so the shell
// machine only tracks session continuity and the final transition. The old
// submit-phase bugs are structurally impossible now — there is no shell
// submit phase left to race against.
//
// STATE DIAGRAM:
//
//   checking ──SESSION_RESUMED────▶ signed-in   (stored token validated)
//   checking ──SESSION_INVALID────▶ signed-out  (server said no; token cleared)
//   checking ──SESSION_CHECK_FAILED▶ signed-out (network error)
//   checking ──WATCHDOG_FIRED─────▶ signed-out  (3.5s stall failsafe)
//   signed-out ──LOGIN_SUCCEEDED──▶ signed-in   (login popup stored a token)
//   signed-in ──SIGNED_OUT───────▶ signed-out   (logout / 401 broadcast)
//
// Guards that keep the old bugs dead:
//   • SESSION_* / WATCHDOG_FIRED: only out of "checking" → no late-resolve
//     yank; a stale answer that arrives after the watchdog is dropped.
//   • LOGIN_SUCCEEDED: only from "signed-out" → a session PROBE can never
//     sign anyone in; only a real popup login (token stored) can.
// ============================================================================

export type AuthState =
  | { phase: "checking" }
  | { phase: "signed-out" }
  | { phase: "signed-in" };

export type AuthEvent =
  | { type: "SESSION_RESUMED" }
  | { type: "SESSION_INVALID" }
  | { type: "SESSION_CHECK_FAILED" }
  | { type: "WATCHDOG_FIRED" }
  | { type: "LOGIN_SUCCEEDED" }
  | { type: "SIGNED_OUT" };

export const initialAuthState: AuthState = { phase: "checking" };

export function authReducer(state: AuthState, event: AuthEvent): AuthState {
  switch (event.type) {
    // session probe outcomes — ONLY valid out of "checking"
    case "SESSION_RESUMED":
      return state.phase === "checking" ? { phase: "signed-in" } : state;
    case "SESSION_INVALID":
    case "SESSION_CHECK_FAILED":
    case "WATCHDOG_FIRED":
      return state.phase === "checking" ? { phase: "signed-out" } : state;

    // the login popup completed a real sign-in (token already stored)
    case "LOGIN_SUCCEEDED":
      return state.phase === "signed-out" ? { phase: "signed-in" } : state;

    // logout / expired broadcast — valid from any live phase
    case "SIGNED_OUT":
      return state.phase === "signed-in" ? { phase: "signed-out" } : state;

    default:
      return assertNeverAuth(event);
  }
}

function assertNeverAuth(e: never): never {
  throw new Error(`Unhandled auth event: ${JSON.stringify(e)}`);
}
