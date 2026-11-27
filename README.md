# F2T — Farm-to-Table & Transformation

**DevFest AI Kasthiram (Sri Lanka 2026) · Track 2: Sustainability**

F2T is an AI-supervised, decentralized agricultural marketplace and surplus transformation network built for Sri Lanka. It eliminates exploitative middleman spreads, reduces seasonal post-harvest wastage toward zero, and lowers transport emissions through empty return-leg (backhaul) lorry routing.

## 24-Hour Closed-Loop Workflow

1. **Before 8:00 PM — Farmer Multimodal Intake (`/farmer`)**  
   Farmers upload a harvest photo and a note in **Sinhala, Tamil, or English**. **Gemini Vision (`@google/genai`)** grades ripeness/quality into **Grade A (Direct Fresh)** vs **Grade B (Regional Micro-Processing)**.
2. **8:00 PM – 12:00 AM — Statistical Demand Forecasting & Fair Flash Market (`/market`)**  
   A deterministic TypeScript statistical model combines seasonality, weather alerts, and price elasticity with **Responsible AI Guardrails** (hard Farmer Cost-Floor + Consumer Fair-Cap). Customers order direct fresh produce or join the **Auto-Rescue Standing Pool**, alongside 24/7 regional farmer-made value-added goods.
3. **12:00 AM Cutoff — VIKI AI Reconciliation (`/supervisor`)**  
   - **Matched Fresh Orders** are dispatched to scored **Backhaul Lorries** (commercial trucks returning empty toward Colombo, Kandy, and Galle hubs) and dedicated cooperative vehicles.
   - **Unordered Fresh Surplus & Grade-B Produce** are automatically diverted to **Regional Farmer-Operated Micro-Processing Units** (banana chips, sun-dried mango strips, tomato chutney jam, dehydrated papaya cubes).
4. **6:00 AM – 11:00 AM — Morning Collection & Processing (`/logistics` + `/farmer`)**  
   Farmers drop QR-tagged crates at regional collection points; backhaul lorries haul them to District Hubs while processing units follow **Gemini-generated localized SOPs (EN / සිංහල / தமிழ்)** and visual QC checks.
5. **Before 6:00 PM — District Hub Packing & Delivery**  
   Fresh direct orders and value-added products reach consumers within 24 hours of harvest, updating the live Sustainability Impact Ledger.

## Setup & Running Locally

```bash
# 1. Create your environment file and add your Google AI Studio key
cp .env.example .env.local
# Edit .env.local -> GEMINI_API_KEY=your_key_here

# 2. Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).  
*(Built-in Node SQLite persists all batches, orders, backhaul lorries, processing jobs, and VIKI AI logs automatically in `data/f2t.db`. Use **Reset Cycle** on the Overview or VIKI Supervisor page anytime during demo rehearsals.)*

## Architecture Overview

- `src/lib/ai/` — `@google/genai` multimodal vision grader, localized processing SOP copilot, visual QC checker, and VIKI cycle supervisor.
- `src/lib/stats/demand-pricing.ts` — Statistical demand elasticity, seasonality, weather adjustment, and Responsible AI farmer cost-floor guardrails.
- `src/lib/logistics/reconcile.ts` — Midnight reconciliation & multi-factor backhaul lorry route scorer.
- `src/db/` — Zero-config `node:sqlite` database and seeded Sri Lankan regional agricultural dataset.
- `src/app/` — Overview (`/`), Farmer Portal (`/farmer`), Direct Market (`/market`), Backhaul Logistics (`/logistics`), and VIKI AI Supervisor (`/supervisor`).
