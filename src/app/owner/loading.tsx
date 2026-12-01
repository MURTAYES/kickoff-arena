// Streaming loading shell for the admin portal. Guarantees visible branded
// content within the first streamed bytes, even while Turbopack compiles the
// route cold — the "page took too long" net never sees an empty body here.

export default function OwnerLoading() {
  return (
    <div className="min-h-screen bg-[#151616] flex items-center justify-center p-6">
      <div className="flex flex-col items-center gap-4">
        <div className="relative h-16 w-16">
          <div className="absolute inset-0 rounded-full border-4 border-white/10 border-t-[#07F468] animate-spin" />
          <img src="/logo-badge.png" alt="KickOff Arena logo" className="absolute inset-0 m-auto h-10 w-10" />
        </div>
        <p className="fc-head text-[11px] text-white/50">
          OPENING CONTROL ROOM
        </p>
      </div>
    </div>
  );
}
