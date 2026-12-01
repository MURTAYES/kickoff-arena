// Streaming loading shell for the home route. Next streams this HTML the
// moment the document opens, so even a cold dev-compile of the route shows
// branded content instantly — and the blank-screen watchdog (layout.tsx)
// disarms itself because innerText is no longer empty.

export default function HomeLoading() {
  return (
    <div className="min-h-screen bg-[#151616] flex items-center justify-center p-6">
      <div className="flex flex-col items-center gap-4">
        <div className="relative h-16 w-16">
          <div className="absolute inset-0 rounded-full border-4 border-white/10 border-t-[#07F468] animate-spin" />
          <img src="/logo-badge.png" alt="KickOff Arena logo" className="absolute inset-0 m-auto h-10 w-10" />
        </div>
        <p className="font-display text-sm tracking-[0.18em] text-white/60">
          WARMING UP THE TURF
        </p>
      </div>
    </div>
  );
}
