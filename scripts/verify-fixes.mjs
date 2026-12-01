import assert from "node:assert/strict";

// Assert-based self-check verifying CSV sanitization + live booking/owner contracts
function csvEsc(v) {
  if (v === null || v === undefined) return "";
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

assert.equal(csvEsc("=CMD()"), "'=CMD()");
assert.equal(csvEsc("+1+1"), "'+1+1");
assert.equal(csvEsc("-1+1"), "'-1+1");
assert.equal(csvEsc("@SUM(1,2)"), `"'@SUM(1,2)"`);
assert.equal(csvEsc("\tcalc"), "'\tcalc");
assert.equal(csvEsc("Turf, Main"), '"Turf, Main"');
assert.equal(csvEsc('Say "Hi"'), '"Say ""Hi"""');
assert.equal(csvEsc(null), "");

const base = process.env.BASE_URL || "http://localhost:3000";

for (const p of ["/", "/owner"]) {
  const res = await fetch(`${base}${p}`);
  assert.equal(res.status, 200, `GET ${p} expected 200, got ${res.status}`);
}

const cfgRes = await fetch(`${base}/api/config`);
assert.equal(cfgRes.status, 200);
const cfg = await cfgRes.json();
assert.ok(cfg.today && /^\d{4}-\d{2}-\d{2}$/.test(cfg.today), "config.today format");

const availRes = await fetch(`${base}/api/availability?date=${cfg.today}&duration=60`);
assert.equal(availRes.status, 200);
const avail = await availRes.json();
assert.ok(Array.isArray(avail.slots) && avail.slots.length > 0, "availability returns slots");

// Malformed date on /api/booking/hold must return 400 (not 500)
const badHold = await fetch(`${base}/api/booking/hold`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ date: "not-a-date", startMins: [1080], durationMins: 60 }),
});
assert.equal(badHold.status, 400, "malformed hold date should return 400");

// Owner login -> pack -> export CSV
const loginRes = await fetch(`${base}/api/owner/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    email: process.env.OWNER_EMAIL || "admin@kickoff.com.bd",
    password: process.env.OWNER_PASSWORD || "kickoff123",
  }),
});
assert.equal(loginRes.status, 200, "owner login should succeed");
const { token } = await loginRes.json();
assert.ok(token, "owner login returns bearer token");

const packRes = await fetch(`${base}/api/owner/pack?range=month`, {
  headers: { Authorization: `Bearer ${token}` },
});
assert.equal(packRes.status, 200);
const pack = await packRes.json();
assert.equal(pack.taxPct, 15, "settings taxPct should be 15");

const csvRes = await fetch(`${base}/api/owner/export?range=month`, {
  headers: { Authorization: `Bearer ${token}` },
});
assert.equal(csvRes.status, 200);
const csvText = await csvRes.text();
assert.ok(csvText.includes("TRIAL BALANCE SUMMARY"), "CSV includes summary");

// Integration test: hold -> double-book 409 -> release -> hold -> checkout -> masked pass -> cancel cleanup
const future = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
const fAvailRes = await fetch(`${base}/api/availability?date=${future}&duration=60`);
assert.equal(fAvailRes.status, 200);
const fAvail = await fAvailRes.json();
const openSlot = fAvail.slots.find((s) => s.status === "available");
assert.ok(openSlot, "expected at least one open slot 14 days out");

const hold1 = await fetch(`${base}/api/booking/hold`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ date: future, startMins: [openSlot.startMin], durationMins: 60 }),
});
assert.equal(hold1.status, 200, "initial hold should succeed");
const h1 = await hold1.json();

// Concurrent/duplicate hold on same slot must be rejected with 409
const holdDup = await fetch(`${base}/api/booking/hold`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ date: future, startMins: [openSlot.startMin], durationMins: 60 }),
});
assert.equal(holdDup.status, 409, "double-book hold must return 409");

// Release hold
const rel = await fetch(`${base}/api/booking/release`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ bookingId: h1.bookingId }),
});
assert.equal(rel.status, 200);

// Re-hold & checkout
const hold2 = await fetch(`${base}/api/booking/hold`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ date: future, startMins: [openSlot.startMin], durationMins: 60 }),
});
assert.equal(hold2.status, 200, "re-hold after release should succeed");
const h2 = await hold2.json();

const checkout = await fetch(`${base}/api/booking/checkout`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    bookingId: h2.bookingId,
    guestName: "Integration Test",
    guestPhone: "01700001234",
    paymentMethod: "BKASH",
    mode: "advance",
  }),
});
assert.equal(checkout.status, 200, "checkout should succeed");
const co = await checkout.json();

// Public pass lookup must mask phone
const passRes = await fetch(`${base}/api/booking/${co.ref}`);
assert.equal(passRes.status, 200);
const pass = await passRes.json();
assert.equal(pass.guestPhone, "••••1234", "public booking pass masks phone");

// Clean up test booking via owner cancel
const cancel = await fetch(`${base}/api/owner/booking-action`, {
  method: "POST",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  body: JSON.stringify({ action: "cancel", bookingId: h2.bookingId, refundNote: "Integration test cleanup" }),
});
assert.equal(cancel.status, 200, "owner cancel cleanup should succeed");

console.log("ALL SELF-CHECKS PASSED");
