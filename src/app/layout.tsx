import type { Metadata, Viewport } from "next";
import { Anton, Nunito, Geist_Mono, Noto_Sans_Bengali } from "next/font/google";
import "./globals.css";
import "./theme.css";
import "./fc27.css";
import { Toaster } from "@/components/ui/sonner";
// boot contract — event names + timing constants shared with HomeClient and
// the owner session layer (see src/lib/boot.ts for the boot machine diagram)
import {
  VIEW_READY_EVENT, WELCOME_MIN_MS, WELCOME_FADE_MS, WELCOME_FAILSAFE_MS,
  BOOT_NET_POLLS, BOOT_NET_POLL_MS,
} from "@/lib/boot";

// "Matchday Noir" type system — condensed broadcast poster caps (Anton,
// the EA-style headline voice) over a rounded, friendly geometric UI face
// (Nunito). Geist Mono is kept for booking refs and tabular financial
// figures. Noto Sans Bengali ships the ৳ taka sign used across all BDT
// pricing in Bangladesh mode.
const anton = Anton({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

// Nunito & Noto Sans Bengali are VARIABLE fonts — declared without an
// explicit `weight` array on purpose: Next.js 16 then ships ONE variable
// file covering every weight. Listing weights makes the font loader fetch
// one static instance per weight, which trips its "queries have exactly
// one entry" import-map bug and 500s every route.
const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

const bengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  variable: "--font-bengali",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "KickOff Arena — Book Turf in 60 Seconds",
  description:
    "Zero-login turf booking with airline-style dynamic pricing, and an admin portal with full financial reporting — Uttara, Dhaka.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#151616",
};

// Last-resort blank-screen watchdog. React error boundaries cannot catch
// module-evaluation or chunk-loading failures; if the document finishes
// loading and the body stays empty for ~20s straight, inject a plain-DOM
// reload panel so the user NEVER faces an unexplained void. The panel is
// self-healing: the poll keeps running after injection, and the moment real
// content paints (e.g. a slow hydration finally finished) the panel removes
// itself and the watcher disarms. Slow first paints of a route — which now
// stream a branded loading shell — never trigger it because innerText is
// non-empty from the first streamed bytes.
const BOOT_NET = `(function(){if(typeof window==="undefined")return;var n=0,panel=null;var t=setInterval(function(){var b=document.body;if(!b)return;if(document.readyState==="loading")return;var empty=(b.innerText||"").trim().length===0;if(!empty){if(panel&&panel.parentNode){panel.parentNode.removeChild(panel);}panel=null;clearInterval(t);return;}n++;if(n>${BOOT_NET_POLLS}&&!panel){var d=document.createElement("div");d.id="kickoff-boot-net";d.style.cssText="position:fixed;inset:0;z-index:2147483647;background:#151616;color:#fff;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;text-align:center;padding:24px";d.innerHTML='<div style="max-width:420px"><img src="/logo-badge.png" alt="" style="width:56px;height:56px;margin:0 auto 14px;display:block" /><div style="font-size:20px;font-weight:800;margin-bottom:8px">KickOff Arena</div><div style="font-size:14px;opacity:.65;line-height:1.5;margin-bottom:20px">Still warming up. Nothing has painted yet — usually a one-off hiccup. This panel hides itself if the page wakes up.</div><button onclick="location.reload()" style="height:44px;padding:0 28px;border:0;border-radius:4px;background:#07f468;color:#0c0c0c;font-weight:800;font-size:14px;cursor:pointer">Reload KickOff Arena</button></div>';b.appendChild(d);panel=d;}},${BOOT_NET_POLL_MS});})();`;

// Deep-link cover (was BOOT_VIEW). The server always streams the LANDING
// page (the URL hash is invisible to it), so a cold load of /#owner or
// /#book used to flash a half-built frame before the real view swapped in.
// The old fix appended a splash panel to <body> from an inline script — but
// appending DOM mid-parse broke React's hydration walk on cold hash loads.
// The unified machine instead RE-THEMES the server-rendered #kickoff-welcome
// element in place (inline style + ws-owner class on the React-owned node —
// suppressHydrationWarning covers exactly that attribute), so there is still
// a branded cover before first paint, and hydration stays clean.

// Welcome splash for the LANDING view (plain "/" with no deep-link hash).
// The landing is the heaviest page — the 3D match scene, framer-motion and
// the booking widgets all ship in its bundle, so on a slow network the user
// first stares at a blank/partial lime page. The splash below is SERVER-
// RENDERED inside <body>, so the very first HTML stream already paints the
// full-screen navy animation (bouncing ball + wordmark + sweep bar) while
// the real landing streams and hydrates underneath. The tiny inline script
// right after it (a) hides the splash on every non-landing path, (b) re-themes
// it for deep links, and (c) lifts it once the view commits (VIEW_READY_EVENT
// — dispatched by HomeClient) AND it has been on screen at least ~1.6s on the
// landing, with a hard failsafe so it can never trap the user.
const WELCOME_CSS = `#kickoff-welcome{position:fixed;inset:0;z-index:2147483647;background:#151616;overflow:hidden;display:flex;align-items:center;justify-content:center}#kickoff-welcome .wsp{display:flex;flex-direction:column;align-items:center;user-select:none}#kickoff-welcome .wsp-stage{position:relative;width:120px;height:118px;margin-bottom:10px}#kickoff-welcome .wsp-ball{position:absolute;left:17px;bottom:12px;width:86px;height:86px;transform-origin:50% 100%;animation:wspb 1.15s cubic-bezier(.4,0,.6,1) infinite}#kickoff-welcome .wsp-shadow{position:absolute;left:22px;bottom:0;width:76px;height:12px;border-radius:50%;background:rgba(0,0,0,.5);animation:wspsh 1.15s cubic-bezier(.4,0,.6,1) infinite}#kickoff-welcome .wsp-word{font-family:var(--font-display),system-ui,-apple-system,'Segoe UI',sans-serif;font-size:30px;letter-spacing:.02em;color:#fff;text-transform:uppercase;animation:wsrise .7s ease both .15s}#kickoff-welcome .wsp-word b{color:#07f468;font-weight:400}#kickoff-welcome .wsp-bar{position:relative;width:190px;height:4px;border-radius:2px;background:rgba(255,255,255,.14);margin-top:22px;overflow:hidden;animation:wsrise .7s ease both .3s}#kickoff-welcome .wsp-bar i{position:absolute;top:0;bottom:0;width:46%;border-radius:2px;background:#07f468;animation:wsbar 1.1s ease-in-out infinite}#kickoff-welcome .wsp-tag{margin-top:14px;font-size:11px;font-weight:800;letter-spacing:.22em;text-transform:uppercase;color:rgba(255,255,255,.45);animation:wsrise .7s ease both .42s}#kickoff-welcome.ws-out{opacity:0;transform:scale(1.015);transition:opacity .55s ease,transform .55s ease}#kickoff-welcome.ws-gone{display:none}@keyframes wspb{0%,100%{transform:translateY(0) scale(1.06,.9)}42%{transform:translateY(-54px) scale(.97,1.05) rotate(6deg)}58%{transform:translateY(-54px) scale(.97,1.05) rotate(6deg)}}@keyframes wspsh{0%,100%{transform:scaleX(1);opacity:.5}42%,58%{transform:scaleX(.55);opacity:.22}}@keyframes wsrise{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}@keyframes wsbar{0%{left:-46%}100%{left:104%}}#kickoff-welcome.ws-owner .wsp-word{color:#f2f5fb}#kickoff-welcome.ws-owner .wsp-word b{color:#07f468}#kickoff-welcome.ws-owner .wsp-tag{color:rgba(143,162,201,.6)}#kickoff-welcome.ws-owner .wsp-bar{background:rgba(255,255,255,.14)}#kickoff-welcome.ws-owner .wsp-bar i{background:#07f468}#kickoff-welcome.ws-owner .wsp-shadow{background:rgba(0,0,0,.5)}@media (prefers-reduced-motion:reduce){#kickoff-welcome .wsp-ball,#kickoff-welcome .wsp-shadow,#kickoff-welcome .wsp-bar i{animation:none}#kickoff-welcome .wsp-bar i{left:8%;right:8%;width:auto}}`;

const WELCOME_ARM = `(function(){
if(typeof window==="undefined")return;
var s=document.getElementById("kickoff-welcome");
if(!s)return;
// non-landing ROUTES (real /owner etc.): the splash must never paint — this
// inline script runs before the first frame, so display:none is pre-paint
if(location.pathname!=="/"){s.style.display="none";return;}
var h=(location.hash||"").replace(/^#/,"");
var deep=(h==="owner"||h==="book");
var owner=(h==="owner");
// deep links: re-theme the server-painted splash IN PLACE for the
// destination canvas (both are Matchday Noir dark now; the owner variant
// just swaps the accent word to lime) — attribute-only mutation on the
// React-owned node, no injected DOM
if(deep){
  s.style.background="#151616";
  document.documentElement.style.background="#151616";
  if(owner){s.classList.add("ws-owner");}
}
var gone=false;
var kill=function(){
  if(gone)return;gone=true;
  document.documentElement.style.background="";
  s.classList.add("ws-out");
  setTimeout(function(){if(s.parentNode){s.classList.add("ws-gone");}},${WELCOME_FADE_MS});
};
var t0=Date.now();
if(deep){
  // deep links lift the cover the moment the real view commits (pre-paint);
  // window.load alone is too early — hydration may still be in flight
  window.addEventListener("${VIEW_READY_EVENT}",kill);
  setTimeout(kill,${WELCOME_FAILSAFE_MS}); // failsafe — never trap the user
}else{
  var onReady=function(){
    setTimeout(kill,Math.max(0,${WELCOME_MIN_MS}-(Date.now()-t0)));
  };
  if(document.readyState==="complete"){onReady();}
  else{window.addEventListener("load",onReady);}
  window.addEventListener("${VIEW_READY_EVENT}",onReady);
  setTimeout(onReady,${WELCOME_FAILSAFE_MS}); // failsafe — never trap the user
}
})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${anton.variable} ${nunito.variable} ${geistMono.variable} ${bengali.variable} antialiased bg-background text-foreground`}
        // inline so the taka-capable Bengali face always sits in the fallback
        // chain, whatever the stylesheet cascade does
        style={{
          fontFamily:
            "var(--font-nunito), var(--font-bengali), ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
        }}
      >
        <script dangerouslySetInnerHTML={{ __html: BOOT_NET }} />
        {/* server-rendered welcome splash — paints in the first HTML stream,
            before a single byte of the heavy landing bundle has loaded; the
            arm script below also re-themes it for #owner / #book deep links */}
        <div id="kickoff-welcome" suppressHydrationWarning aria-hidden="true">
          <style dangerouslySetInnerHTML={{ __html: WELCOME_CSS }} />
          <div className="wsp">
            <div className="wsp-stage">
              <img className="wsp-ball" src="/logo-badge.png" alt="" />
              <span className="wsp-shadow" />
            </div>
            <div className="wsp-word">KickOff <b>Arena</b></div>
            <div className="wsp-bar"><i /></div>
            <div className="wsp-tag">Warming up the turf</div>
          </div>
        </div>
        <script dangerouslySetInnerHTML={{ __html: WELCOME_ARM }} />
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
