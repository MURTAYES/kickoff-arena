<div align="center">
  <img src="public/logo-badge-dark.png" alt="KickOff Arena Logo" width="84" height="84" />
  <h1>KICKOFF <span style="color:#07F468;">ARENA</span></h1>
  <p><strong>Book in 60 seconds, hold free for 7, pay by bKash.</strong></p>
  <p>Floodlit 5-a-side turf booking &amp; venue control room for Uttara, Dhaka — zero-login checkout, dynamic pricing, 3D WebGL hero, and full financial reporting.</p>
  <p><a href="https://kickoff-arena-zeta.vercel.app/"><strong>Live Demo → kickoff-arena-zeta.vercel.app</strong></a></p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-16.1-151616?style=for-the-badge&logo=next.js&logoColor=07F468" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/Prisma-PostgreSQL-171A29?style=for-the-badge&logo=prisma&logoColor=07F468" alt="Prisma + PostgreSQL" />
    <img src="https://img.shields.io/badge/Three.js-WebGL-0C0C0C?style=for-the-badge&logo=three.js&logoColor=07F468" alt="Three.js" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-151616?style=for-the-badge&logo=tailwindcss&logoColor=07F468" alt="Tailwind CSS" />
  </p>

  <p>
    <img src="public/kickoff.gif" alt="KickOff Arena Preview" width="800" />
  </p>
</div>

---

## Core Features

### 60-Second Guest Booking
<img src="public/mockups/booking-flow.jpg" alt="60-Second Guest Booking" width="100%" />

### 3D Floodlit Matchday & Dynamic Pricing
<img src="public/mockups/dynamic-pricing.jpg" alt="3D Floodlit Matchday Hero" width="100%" />

### Owner Control Room (`/owner` & `/admin`)
<img src="public/mockups/owner-control.jpg" alt="Owner Control Room & Booking Flow" width="100%" />

### Food Corner POS & CA Finance
<img src="public/mockups/pos-finance.jpg" alt="Food Corner POS & Finance" width="100%" />

---

## Booking & Hold Flow

<img src="public/how-it-works.gif" alt="How to Book — Pick, Hold, Pay" width="100%" />

```mermaid
flowchart LR
    A["Pick Date & 60/90m Slot"] --> B["Dynamic Price Quote"]
    B --> C["Atomic 7-Min Hold\n(BookingSlot unique key)"]
    C -->|Expired| D["Auto-Release Slot"]
    C -->|Checkout| E["Pay Full or 30% Advance\n(bKash / Nagad / Card)"]
    E --> F["Confirmed Entry Pass\n+ Booking Reference"]
```

---

## Database Design

PostgreSQL (Neon) + Prisma (`prisma/schema.prisma`) — 11 models:

```mermaid
erDiagram
    Booking ||--|{ BookingSlot : "locks"
    CanteenSale ||--|{ CanteenSaleLine : "contains"
    CanteenItem ||--o{ CanteenSaleLine : "sold in"
```

| Domain | Models | Responsibility |
|---|---|---|
| **Booking** | `Booking`, `BookingSlot` | Reservations, payment mode, hold expiry, unique `(date, startMin)` lock |
| **Pricing** | `SlotConfig`, `SlotOverride`, `WeatherCache`, `Settings` | Weekday hours, price overrides, weather multipliers, global bounds |
| **POS** | `CanteenItem`, `CanteenSale`, `CanteenSaleLine` | Inventory, stock counts, sales & line items |
| **Finance** | `Expense`, `RecurringTemplate` | Running / Managing / CapEx expenses & recurring templates |

---

## Tech Stack

- **Core:** Next.js 16 (App Router, Turbopack), React 19, TypeScript 5
- **Data:** PostgreSQL (Neon) + Prisma 6 (`prisma/schema.prisma`)
- **UI & 3D:** Tailwind CSS v4, Framer Motion, Three.js (`@react-three/fiber`), Radix UI, Lucide
- **Auth:** `crypto.scryptSync` + HMAC-SHA256 bearer/cookie sessions (`src/lib/auth.ts`)

---

## Local Setup & Verification

```bash
npm install
npx prisma generate && npx prisma db push
npx next dev -p 3000
```

Create `.env` before running:
```env
DATABASE_URL="postgresql://user:pass@ep-xxx.aws.neon.tech/neondb?sslmode=require"
NEXT_PUBLIC_DEMO_MODE=true
OWNER_EMAIL=admin@kickoff.com.bd
OWNER_PASSWORD=your-strong-password
```

Open [http://localhost:3000](http://localhost:3000) (auto-seeds demo data on first request).

```bash
npx tsc --noEmit && npm run lint && node scripts/verify-fixes.mjs
```

---

<div align="center">
  <img src="public/logo-badge-dark.png" alt="KickOff Arena" width="40" height="40" />
  <p><strong>KICKOFF <span style="color:#07F468;">ARENA</span></strong> · Floodlit 5-a-Side Turf · Uttara, Dhaka · Open 6 AM – 11 PM</p>
</div>
