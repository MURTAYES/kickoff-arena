"use client";

// Owner-route safety net: the admin portal must never be a blank screen.
// Offers a soft retry and two hard navigations that work without JS state.

export default function OwnerError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#151616] flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-[4px] border border-white/10 bg-[#0C0C0C] p-7 text-center">
        <img src="/logo-badge.png" alt="KickOff Arena logo" className="mx-auto h-12 w-12" />
        <h1 className="fc-display text-xl text-white mt-4">Control Room hit a snag</h1>
        <p className="text-sm text-white/60 mt-2 leading-relaxed break-words">
          {error.message || "An unexpected error stopped the admin portal."}
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            onClick={reset}
            className="h-11 rounded-[4px] bg-[#07F468] text-[#0C0C0C] font-extrabold text-sm hover:bg-[#0ab751] transition-colors"
          >
            Try again
          </button>
          <a
            href="/owner"
            className="h-11 rounded-[4px] bg-[#f02475] text-white font-extrabold text-sm flex items-center justify-center hover:bg-[#dd1a67] transition-colors"
          >
            Full reload
          </a>
          <a
            href="/"
            className="h-11 rounded-[4px] border border-white/15 text-white font-extrabold text-sm flex items-center justify-center hover:bg-white/10 transition-colors"
          >
            Back to booking site
          </a>
        </div>
      </div>
    </div>
  );
}
