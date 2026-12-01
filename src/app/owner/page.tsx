"use client";

import OwnerView from "@/components/turf/OwnerView";
import SafeView from "@/components/turf/SafeView";

// Real /owner URL for the admin portal. A full page load is the most reliable
// way into the dashboard: no SPA state, no hash events, nothing that can
// silently no-op. #owner on the home page keeps working as a deep link too.
export default function OwnerPage() {
  return (
    <SafeView>
      <OwnerView onBackToBooking={() => { window.location.href = "/#book"; }} />
    </SafeView>
  );
}
