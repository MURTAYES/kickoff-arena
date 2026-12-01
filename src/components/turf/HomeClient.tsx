"use client";

// Root client shell: swaps between the 3D landing page, the zero-login guest
// booking flow and the owner portal. The view lives in the URL hash so owners
// can bookmark #owner, guests can jump straight to #book, and everyone else
// lands on the marketing page by default. Admin entry is a POPUP: the lock
// buttons open the sign-in dialog in place, and the view only swaps to the
// control room once the popup has authenticated. The portal is ALSO reachable
// as a real /owner route (full page load) for direct visits and bookmarks.

import { useCallback, useLayoutEffect, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import LandingPage from "./LandingPage";
import SafeView from "./SafeView";
import { VIEW_READY_EVENT } from "@/lib/boot";

const GuestView = dynamic(() => import("./GuestView"));
const OwnerView = dynamic(() => import("./OwnerView"));

type View = "landing" | "guest" | "owner";

function viewFromHash(): View {
  if (typeof window === "undefined") return "landing";
  const h = window.location.hash.replace(/^#/, "");
  if (h === "owner") return "owner";
  if (h === "book") return "guest";
  return "landing";
}

export default function HomeClient() {
  const [view, setView] = useState<View>("landing");

  // The BOOT_VIEW inline script (root layout) covers cold loads of #owner /
  // #book with a navy splash so the pre-hydration landing stream never
  // flashes through. The moment ANY real view is committed we announce it —
  // useLayoutEffect so the splash lifts before the browser paints the new
  // view (no blank frame between splash-out and view-in).
  useLayoutEffect(() => {
    window.dispatchEvent(new Event(VIEW_READY_EVENT));
  }, [view]);

  // sync with location.hash (#book / #owner / section anchors on the landing)
  useEffect(() => {
    const apply = () => setView(viewFromHash());
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, []);

  // Navigate by flipping React state FIRST — the UI must never depend on a
  // hashchange event firing (assigning an identical hash fires none).
  const go = useCallback((v: View, hash: string) => {
    setView(v);
    const target = hash ? `#${hash}` : "";
    try {
      if (window.location.hash !== target) window.location.hash = hash;
    } catch {
      /* sandboxed embedder blocked hash write — view already switched */
    }
    window.scrollTo({ top: 0 });
  }, []);

  const goBook = useCallback(() => go("guest", "book"), [go]);
  const goLanding = useCallback(() => go("landing", ""), [go]);
  // Admin portal switches views INSIDE the same document after the login
  // POPUP authenticated — no full navigation, so a proxy/gateway can never
  // 401 or black-screen the hop. The real /owner URL keeps working for
  // direct visits and bookmarks (it springs the same popup when signed out).
  const goOwner = useCallback(() => go("owner", "owner"), [go]);

  return (
    <SafeView>
      {/* View transition is PURE CSS (`view-swap` in globals.css): the incoming
          view fades/rises in via a keyframes animation that only defines the
          FROM state. If animation is throttled or disabled the element simply
          sits at its natural opacity:1 — a JS-driven opacity:0 wrapper here
          could previously freeze mid-swap and leave a mounted view invisible
          (the "admin black screen"). Never gate view visibility on JS again. */}
      <div key={view} className="view-swap relative" data-view-root="on">
        {view === "owner" ? (
          <OwnerView onBackToBooking={goBook} />
        ) : view === "guest" ? (
          <GuestView onBack={goLanding} onOwner={goOwner} />
        ) : (
          <LandingPage onBook={goBook} onOwner={goOwner} />
        )}
      </div>
    </SafeView>
  );
}
