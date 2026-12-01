import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  reactStrictMode: true,
  async redirects() {
    // Fresh alias for the admin portal. If a browser/webview ever cached a
    // broken copy of /owner, /admin is a brand-new URL that cannot be poisoned
    // by that cache — it 307s straight to the portal.
    return [{ source: "/admin", destination: "/owner", permanent: false }];
  },
  async headers() {
    // no-store for every document-ish destination. "document" covers top-level
    // navigations; "iframe"/"frame"/"embed" cover the preview shell, which
    // loads the app inside a cross-site iframe — a cached HTML there hydrates
    // against a newer bundle and produces useId mismatches or worse.
    const docDestinations = ["document", "iframe", "frame", "embed"];
    return docDestinations.map((value) => ({
      source: "/:path*",
      has: [{ type: "header" as const, key: "sec-fetch-dest", value }],
      headers: [
        { key: "Cache-Control", value: "no-store, must-revalidate" },
      ],
    }));
  },
};

export default nextConfig;
