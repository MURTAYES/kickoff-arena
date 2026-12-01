"use client";

// Root-of-tree safety net — the only boundary that also covers the root
// layout itself. Must render its own <html>/<body>.

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          background: "#151616",
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          fontFamily: "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: 420,
            width: "100%",
            borderRadius: 4,
            border: "1px solid rgba(255,255,255,0.1)",
            background: "rgba(255,255,255,0.04)",
            padding: 28,
            textAlign: "center",
          }}
        >
          <img
            src="/logo-badge.png"
            alt=""
            style={{ width: 52, height: 52, margin: "0 auto", display: "block" }}
          />
          <h1 style={{ color: "#fff", fontSize: 20, marginTop: 16, marginBottom: 8 }}>
            KickOff Arena couldn&apos;t start
          </h1>
          <p style={{ color: "rgba(255,255,255,0.6)", fontSize: 14, lineHeight: 1.6, margin: 0 }}>
            {error.message || "A critical error stopped the app before it could render."}
          </p>
          <button
            onClick={reset}
            style={{
              marginTop: 24,
              height: 44,
              width: "100%",
              border: 0,
              borderRadius: 4,
              background: "#07F468",
              color: "#0C0C0C",
              fontWeight: 800,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            Reload KickOff Arena
          </button>
        </div>
      </body>
    </html>
  );
}
