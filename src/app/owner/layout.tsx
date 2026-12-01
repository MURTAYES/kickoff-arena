import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "KickOff Arena — Admin portal",
};

// CRITICAL fallback CSS, inlined into the document (never a separate chunk,
// so it cannot 404 through a proxy or arrive late). The app's body is now the
// FC27 AUTHENTIC canvas; if the owner.css chunk ever fails to load, the admin
// portal used to render as light text on an unpainted body — an apparently
// blank screen. These rules pin the route dark and keep the login card
// presentable with ZERO stylesheets. Values mirror the owner.css tokens
// (near-black canvas #151616, flat #0C0C0C panels, hairlines, solid buttons)
// and must stay in sync with it.
const CRITICAL = `
html, body { background: #151616 !important; }
.ad-root {
  min-height: 100vh;
  color: #e7e7e3;
  background: #151616;
}
.ad-login {
  width: 100%;
  max-width: 400px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #0c0c0c;
  padding: 1.9rem 1.7rem 1.7rem;
}
.ad-login-brand { display: flex; align-items: center; gap: 0.8rem; }
.ad-login-form { margin-top: 1.4rem; }
.ad-root .ad-label { display: block; font-size: 11px; font-weight: 700; color: #afafaf; margin-bottom: 4px; }
.ad-root .ad-input {
  width: 100%;
  height: 2.75rem;
  border-radius: 4px;
  border: 1px solid #2e2e2e;
  background: #131313;
  color: #e7e7e3;
  font-size: 0.9rem;
  font-weight: 600;
  padding: 0 0.8rem;
  outline: none;
}
.ad-root .ad-input:focus { border-color: rgba(7, 244, 104, 0.65); }
.ad-root .ad-input::placeholder { color: #8c8d8a; }
.ad-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border: none;
  cursor: pointer;
  border-radius: 4px;
  font-weight: 800;
  font-size: 0.875rem;
  transition: background 0.15s ease;
}
.ad-btn-pink { background: #f02475; color: #fff; }
.ad-btn-pink:hover { background: #dd1a67; }
`;

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CRITICAL }} />
      {children}
    </>
  );
}
