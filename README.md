# F2T — Farm-to-Table & Transformation

**DevFest Sri Lanka 2026 (AI Kasthiram) · Track 2: Sustainability**

F2T is an AI-supervised, decentralized agricultural distribution and surplus transformation network built for Sri Lanka. It replaces exploitative middleman spreads with direct farm-to-hub pricing, reclaims empty return-leg (backhaul) lorry capacity, converts unsold/Grade-B produce into shelf-stable regional goods, and tracks last-mile delivery live on Google Maps.

> **Responsible AI Architecture:** **Google Gemini (`@google/genai`)** acts as a multimodal vision grader, multilingual SOP copilot, and tool-calling operational narrator—while deterministic TypeScript rules enforce hard **Farmer Cost-Floor** and **Consumer Fair-Cap** guardrails (`78%` direct farmer revenue share) plus weighted backhaul dispatch scoring.

## Demo Video (2m 56s)

- **Watch Demo Walkthrough:** https://youtu.be/YGLJQ5uHeTQ

---

## 24-Hour Closed-Loop Workflow

1. **Before 8:00 PM — Farmer Multimodal Intake (`/farmer`)**  
   Farmers upload a harvest photo and a note in **English, සිංහල, or தமிழ்**. Gemini Vision grades ripeness and quality into **Grade A (Direct Fresh)** vs **Grade B (Regional Micro-Processing)**.
2. **8:00 PM – 12:00 AM — Statistical Demand Forecasting & Fair Flash Market (`/market`)**  
   Deterministic elasticity, day-of-week seasonality, and weather impact signals compute transparent fair pricing locked strictly between the farmer's cost-floor (`min = floor / 0.78`) and an `18%+` discount below traditional retail. Consumers buy fresh produce, join the **Auto-Rescue Standing Pool**, or shop 24/7 farmer-made value-added goods.
3. **12:00 AM Cutoff — VIKI AI Reconciliation (`/supervisor`)**  
   - **Matched Fresh Orders** are dispatched via scored **Backhaul Lorries** returning empty toward **Colombo, Kandy, and Galle District Hubs** (prioritizing chilled vans, empty return trips, and low detour distance).
   - **Unordered Surplus & Grade-B Produce** divert automatically to **Regional Micro-Processing Centers** (Dambulla, Embilipitiya, Jaffna, Nuwara Eliya, Monaragala) to produce dehydrated banana chips, sun-dried mango strips, tomato chutney jam, cultured curd, and spice/fruit packs.
4. **6:00 AM – 11:00 AM — Morning Collection & Value-Added Processing (`/logistics` + `/farmer`)**  
   Backhaul lorries collect crates at regional pickup points while farmer processing units follow **Gemini-generated localized SOPs (EN / SI / TA)** and batch visual QC checks.
5. **Delivery Window — Live Hub Packing & Courier Tracking (`/track`)**  
   Orders progress through confirmation, pickup, District Hub packing, and courier dispatch with live GPS waypoint telemetry rendered on **Google Maps** (`24h` fresh delivery SLA target; `48–72h` for dehydrated value-added SKUs).

---

## 4-Role Account Portals (`/login`)

F2T includes HMAC-SHA256 signed session cookies (`f2t_session`) and API route role enforcement (`requireRole`) across four dedicated account types, with **1-click demo buttons** on `/login` (`demo123` for all demo accounts):

| Role | Demo Email | Default Portal | Core Capabilities |
| :--- | :--- | :--- | :--- |
| **1. Farmer / Producer** | `kamal@f2t.lk` | `/farmer` | Submit evening harvests, inspect Gemini grade breakdown, generate EN/SI/TA SOPs |
| **2. Consumer / Buyer** | `anushka@f2t.lk` | `/market` | Shop fresh flash deals & value-added goods, inspect `78%` farm payout split, track orders |
| **3. Logistics & Hub Partner** | `ruwan@f2t.lk` | `/logistics` | Manage backhaul lorry fleet, regional pickup status, District Hub dispatch & GPS feed |
| **4. Admin & Moderator** | `admin@f2t.lk` | `/supervisor` | Run VIKI function-calling AI queries, weather shock simulations, advance/reset cycle, moderate accounts |

---

## Setup & Running Locally

### Prerequisites
- **Node.js 22+** (required for built-in `node:sqlite`)
- Google AI Studio API Key ([aistudio.google.com](https://aistudio.google.com/))

### Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local
# Add GEMINI_API_KEY=... (and optional NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=... for full interactive Maps JS SDK)

# 3. Start the Next.js development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and visit `/login` to switch between all four portals in one click.

*(Built-in `node:sqlite` persists batches, orders, backhaul lorries, processing jobs, accounts, and VIKI AI telemetry automatically in `data/f2t.db`. Use **Reset Cycle** on `/` or `/supervisor` anytime to restore fresh seeded demo data.)*

---

## Environment Variables

| Variable | Required | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Yes (for live Gemini AI) | Google AI Studio key powering harvest vision grading, localized SOPs, QC, and VIKI function calling |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-3.5-flash-lite` with automatic failover across active Flash models |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | Optional | Enables interactive Google Maps JavaScript SDK in `/track` (falls back cleanly to Google Maps Pin Embed + HUD when unset) |
| `F2T_AUTH_SECRET` | Optional | Custom HMAC key for signing `f2t_session` cookies |

---

## Architecture Overview

- `src/app/` — App Router pages: Overview (`/`), 4-Role Auth (`/login`), Farmer Portal (`/farmer`), Direct Market (`/market`), Backhaul Logistics (`/logistics`), Live Tracking (`/track`), and VIKI AI Supervisor (`/supervisor`), backed by REST route handlers under `src/app/api/`.
- `src/lib/ai/` — `@google/genai` multimodal vision grader (`vision-grader.ts`), localized SOP & QC copilot (`processing-copilot.ts`), VIKI function-calling agent (`viki-agent.ts`), cycle supervisor (`supervisor.ts`), and model resilience helper (`gemini.ts`).
- `src/lib/stats/demand-pricing.ts` — Deterministic demand forecasting, seasonality/weather elasticity, and Farmer Cost-Floor / Consumer Fair-Cap guardrails.
- `src/lib/logistics/reconcile.ts` — Midnight reconciliation engine & multi-factor backhaul lorry matcher.
- `src/db/` — Zero-config `node:sqlite` schema, queries, and Sri Lankan regional dataset across 5 producing nodes and 3 District Hubs.

---

## Tech Stack

- **Framework:** Next.js `16.4.6` (App Router), React `19.3.0`, TypeScript `5`, Tailwind CSS `4.3.3`
- **AI & Maps:** Google Gemini (`@google/genai` `^3.6.1`), Google Maps JS SDK / Pin Embed
- **Persistence & Security:** Node SQLite (`node:sqlite`), HMAC-SHA256 signed cookies & scrypt password hashing
- **Built with:** Google Antigravity

---

## Post-Hackathon / V2 Roadmap

1. **Harvest-to-Demand Pre-Commitments:** Forward pre-harvest farmer intentions (`e.g. 500 kg beans next week`) matched against pre-committed restaurant, grocery, and household demand before picking begins.
2. **Per-Batch Rupee Unit-Economics Ledger:** Explicit batch-level LKR P&L reconciling collection fees, fuel/backhaul settlement, spoilage shrinkage, and verified farmer payout completion.
3. **Physical 500 kg Pilot:** End-to-end field pilot connecting Dambulla/Embilipitiya growers with Colombo District Hub deliveries to validate physical shrinkage, SLA windows (`24h fresh` vs `48–72h processed`), and real rupee settlements.
