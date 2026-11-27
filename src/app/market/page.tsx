"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Leaf,
  Minus,
  Package,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBasket,
  ShoppingCart,
  Sparkles,
  Trash2,
} from "lucide-react";
import { CycleBanner } from "@/components/CycleBanner";
import { RoleGate } from "@/components/RoleGate";
import { useF2TState } from "@/lib/use-f2t-state";
import { DistrictHubKey, ProduceCategory } from "@/lib/types";

type MarketFilter = "ALL" | ProduceCategory | "VALUE_ADDED_ONLY";

interface CartLine {
  key: string;
  orderType: "FRESH_FLASH" | "VALUE_ADDED";
  itemId: string;
  name: string;
  unitLabel: string;
  unitPriceLkr: number;
  farmerSharePerUnitLkr: number;
  traditionalRetailPerUnitLkr: number;
  co2PerUnitKg: number;
  quantity: number;
  maxAvailable: number;
}

export default function MarketPage() {
  const {
    snapshot,
    setSnapshot,
    loading,
    busy,
    setBusy,
    error,
    setError,
    refresh,
    advanceCycle,
  } = useF2TState();

  const [customerName, setCustomerName] = useState("Anushka Fernando");
  const [districtHub, setDistrictHub] = useState<DistrictHubKey>("COLOMBO");
  const [filter, setFilter] = useState<MarketFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [cart, setCart] = useState<CartLine[]>([]);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (loading || !snapshot) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-600">
        Loading Fair Marketplace...
      </div>
    );
  }

  const addToCart = (line: Omit<CartLine, "key">) => {
    const key = `${line.orderType}:${line.itemId}`;
    setError(null);
    setSuccessMsg(null);
    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) =>
          c.key === key
            ? {
                ...c,
                quantity: Math.min(c.maxAvailable, c.quantity + line.quantity),
              }
            : c
        );
      }
      return [...prev, { ...line, key }];
    });
  };

  const updateCartQty = (key: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((c) => c.key !== key));
      return;
    }
    setCart((prev) =>
      prev.map((c) =>
        c.key === key
          ? { ...c, quantity: Math.min(c.maxAvailable, nextQty) }
          : c
      )
    );
  };

  const handleCheckoutCart = async () => {
    if (cart.length === 0) return;
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/market/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "PLACE_CART_ORDER",
          customerName,
          districtHub,
          items: cart.map((c) => ({
            orderType: c.orderType,
            itemId: c.itemId,
            quantity: c.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Checkout failed");
      if (data.snapshot) setSnapshot(data.snapshot);
      setSuccessMsg(
        `Confirmed ${cart.length} item(s) for ${customerName} — packing at ${districtHub} Hub for before 6:00 PM delivery!`
      );
      setCart([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
    } finally {
      setBusy(false);
    }
  };

  const toggleAutoRescue = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/market/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "TOGGLE_AUTO_RESCUE",
          autoRescueEnabled: !snapshot.autoRescueEnabled,
        }),
      });
      const data = await res.json();
      if (data.snapshot) setSnapshot(data.snapshot);
    } finally {
      setBusy(false);
    }
  };

  const q = searchQuery.toLowerCase().trim();
  const filteredFresh =
    filter === "VALUE_ADDED_ONLY"
      ? []
      : snapshot.batches.filter((b) => {
          const catMatch = filter === "ALL" || b.category === filter;
          const textMatch =
            !q ||
            b.cropLabel.toLowerCase().includes(q) ||
            b.region.toLowerCase().includes(q) ||
            b.farmerName.toLowerCase().includes(q);
          return catMatch && textMatch;
        });

  const filteredVa = snapshot.valueAddedProducts.filter((p) => {
    const catMatch =
      filter === "ALL" ||
      filter === "VALUE_ADDED_ONLY" ||
      p.category === filter;
    const textMatch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.region.toLowerCase().includes(q) ||
      p.producerCoop.toLowerCase().includes(q);
    return catMatch && textMatch;
  });

  const cartTotals = cart.reduce(
    (acc, item) => {
      acc.totalLkr += item.unitPriceLkr * item.quantity;
      acc.farmerLkr += item.farmerSharePerUnitLkr * item.quantity;
      acc.tradLkr += item.traditionalRetailPerUnitLkr * item.quantity;
      acc.co2Kg += item.co2PerUnitKg * item.quantity;
      return acc;
    },
    { totalLkr: 0, farmerLkr: 0, tradLkr: 0, co2Kg: 0 }
  );
  const cartSavingsLkr = Math.max(0, cartTotals.tradLkr - cartTotals.totalLkr);

  return (
    <RoleGate
      currentUser={snapshot.currentUser}
      allowedRoles={["CONSUMER", "ADMIN"]}
      portalTitle="Direct Consumer Market"
      onAuthUpdated={refresh}
    >
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <CycleBanner
        currentPhase={snapshot.cyclePhase}
        geminiConfigured={snapshot.geminiConfigured}
        geminiModel={snapshot.geminiModel}
        onSelectPhase={
          snapshot.currentUser?.role === "ADMIN"
            ? (phase) => advanceCycle(phase)
            : undefined
        }
        busy={busy}
      />

      {/* Buyer Controls & Auto-Rescue Banner */}
      <section className="flex flex-col gap-4 rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-emerald-700">
            <Clock className="h-3.5 w-3.5" />
            <span>8:00 PM – 12:00 AM Flash Window + 24/7 Value-Added Goods</span>
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Direct Farmer Market &amp; Value-Added Co-op Store
          </h1>
          <p className="text-xs text-slate-600">
            Shop vegetables, fruits, dairy/livestock, and farmer-made surplus goods with full price transparency.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600">
              Buyer Name
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="mt-1 rounded-xl border border-slate-300 px-3 py-1.5 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600">
              Delivery District Hub
            </label>
            <select
              value={districtHub}
              onChange={(e) => setDistrictHub(e.target.value as DistrictHubKey)}
              className="mt-1 rounded-xl border border-slate-300 px-3 py-1.5 text-sm focus:border-emerald-600 focus:outline-none"
            >
              {snapshot.hubs.map((h) => (
                <option key={h.key} value={h.key}>
                  {h.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={toggleAutoRescue}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
              snapshot.autoRescueEnabled
                ? "bg-emerald-100 text-emerald-900 ring-1 ring-emerald-400"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              Auto-Rescue Pool: {snapshot.autoRescueEnabled ? "ON" : "OFF"}
            </span>
          </button>
        </div>
      </section>

      {/* Category Filter Chips + Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/10 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: "ALL", label: "All Market" },
              { key: "VEGETABLE", label: "🥬 Vegetables" },
              { key: "FRUIT", label: "🍎 Fruits" },
              { key: "LIVESTOCK_DAIRY", label: "🐄 Livestock & Dairy" },
              { key: "VALUE_ADDED_ONLY", label: "🏭 Value-Added Goods" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                filter === tab.key
                  ? "bg-emerald-700 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-emerald-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search crop, dairy, or region..."
            className="w-full rounded-xl border border-slate-300 pl-8 pr-3 py-1.5 text-xs focus:border-emerald-600 focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Marketplace Listings */}
        <div className="space-y-6 lg:col-span-8">
          {/* Fresh Direct Harvests */}
          {filteredFresh.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <ShoppingBasket className="h-5 w-5 text-emerald-700" />
                  <span>Tonight&apos;s Fresh Direct ({filteredFresh.length})</span>
                </h2>
                <span className="text-[11px] font-medium text-slate-500">
                  Delivered via {districtHub} Hub &lt; 6 PM
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredFresh.map((b) => {
                  const availableKg = Math.max(0, b.gradeAKg - b.orderedKg);
                  const savingsPct = Math.max(
                    5,
                    Math.round(
                      ((b.traditionalRetailPrice - b.fairPricePerKg) /
                        b.traditionalRetailPrice) *
                        100
                    )
                  );
                  const qty =
                    quantities[b.id] ?? Math.min(10, Math.max(1, availableKg));

                  return (
                    <div
                      key={b.id}
                      className="flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                              {b.category} · {b.region}
                            </span>
                            <h3 className="mt-1.5 text-base font-bold text-slate-900">
                              {b.cropLabel}
                            </h3>
                            <div className="text-[11px] text-slate-500">
                              {b.farmerName} · {b.variety}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-xl font-extrabold text-emerald-700">
                              Rs. {b.fairPricePerKg}
                              <span className="text-xs font-medium text-slate-500">
                                /{b.unitLabel}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              <span className="line-through">
                                Rs. {b.traditionalRetailPrice}
                              </span>{" "}
                              <span className="font-bold text-emerald-700">
                                (-{savingsPct}%)
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Transparent Price Split Bar */}
                        <div className="mt-3 space-y-1">
                          <div className="flex justify-between text-[10px] font-semibold">
                            <span className="text-emerald-800">
                              Producer: Rs. {b.farmerPayoutPerKg}/{b.unitLabel} (78%)
                            </span>
                            <span className="text-slate-500">
                              Hub &amp; Backhaul 14% · Ops 8%
                            </span>
                          </div>
                          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div className="w-[78%] bg-emerald-600" />
                            <div className="w-[14%] bg-sky-500" />
                            <div className="w-[8%] bg-amber-500" />
                          </div>
                        </div>

                        <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] text-slate-600">
                          <span className="rounded bg-slate-100 px-2 py-0.5">
                            Left: <strong>{availableKg} {b.unitLabel}</strong>
                          </span>
                          <span className="rounded bg-slate-100 px-2 py-0.5">
                            Shelf life: <strong>{b.shelfLifeHours}h</strong>
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                        <input
                          type="number"
                          min={1}
                          max={Math.max(1, availableKg)}
                          value={qty}
                          onChange={(e) =>
                            setQuantities((prev) => ({
                              ...prev,
                              [b.id]: Number(e.target.value),
                            }))
                          }
                          className="w-20 rounded-xl border border-slate-300 px-2.5 py-1.5 text-sm font-semibold"
                        />
                        <span className="text-xs text-slate-500">{b.unitLabel}</span>
                        <button
                          type="button"
                          disabled={busy || availableKg <= 0}
                          onClick={() =>
                            addToCart({
                              orderType: "FRESH_FLASH",
                              itemId: b.id,
                              name: `${b.cropLabel} (Fresh Direct)`,
                              unitLabel: b.unitLabel,
                              unitPriceLkr: b.fairPricePerKg,
                              farmerSharePerUnitLkr: b.farmerPayoutPerKg,
                              traditionalRetailPerUnitLkr: b.traditionalRetailPrice,
                              co2PerUnitKg: 0.9,
                              quantity: Math.min(qty, availableKg),
                              maxAvailable: availableKg,
                            })
                          }
                          className="ml-auto inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>{availableKg <= 0 ? "Booked" : "Add to Cart"}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Value-Added Products */}
          {filteredVa.length > 0 && (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Package className="h-5 w-5 text-amber-600" />
                <span>
                  Regional Farmer-Crafted Value-Added Goods ({filteredVa.length})
                </span>
              </h2>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredVa.map((p) => {
                  const qty = quantities[p.id] ?? 2;
                  return (
                    <div
                      key={p.id}
                      className="flex flex-col justify-between rounded-2xl border border-amber-500/25 bg-white p-4 shadow-sm"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-amber-800">
                          <span>
                            {p.category} · {p.region} CO-OP
                          </span>
                          {p.qcVerified && (
                            <span className="inline-flex items-center gap-0.5 text-emerald-700">
                              <ShieldCheck className="h-3.5 w-3.5" /> QC Verified
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 text-base font-bold text-slate-900">
                          {p.name}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                          {p.description}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                          <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-900 font-medium">
                            {p.farmerRevenueSharePct}% to Producers
                          </span>
                          <span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-800 font-medium">
                            Rescues {p.rawSurplusRescuedKgPerPack}kg surplus/pack
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 border-t border-slate-100 pt-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-lg font-extrabold text-slate-900">
                            Rs. {p.priceLkr}{" "}
                            <span className="text-xs font-normal text-slate-500">
                              / {p.packWeightGrams}g
                            </span>
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {p.stockPacks} packs left
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            max={Math.max(1, p.stockPacks)}
                            value={qty}
                            onChange={(e) =>
                              setQuantities((prev) => ({
                                ...prev,
                                [p.id]: Number(e.target.value),
                              }))
                            }
                            className="w-16 rounded-lg border border-slate-300 px-2 py-1.5 text-xs font-semibold"
                          />
                          <button
                            type="button"
                            disabled={busy || p.stockPacks <= 0}
                            onClick={() =>
                              addToCart({
                                orderType: "VALUE_ADDED",
                                itemId: p.id,
                                name: `${p.name} (${p.packWeightGrams}g)`,
                                unitLabel: "packs",
                                unitPriceLkr: p.priceLkr,
                                farmerSharePerUnitLkr: Math.round(
                                  (p.priceLkr * p.farmerRevenueSharePct) / 100
                                ),
                                traditionalRetailPerUnitLkr: Math.round(
                                  p.priceLkr * 1.28
                                ),
                                co2PerUnitKg: Number(
                                  (p.rawSurplusRescuedKgPerPack * 0.9).toFixed(1)
                                ),
                                quantity: Math.min(qty, p.stockPacks),
                                maxAvailable: p.stockPacks,
                              })
                            }
                            className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-amber-600 px-3 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Add to Cart</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Right: Sticky Multi-Item Fair-Trade Cart Panel */}
        <aside className="lg:col-span-4">
          <div className="sticky top-20 rounded-2xl border border-emerald-900/15 bg-white p-5 shadow-md space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-emerald-700" />
                <h2 className="text-base font-extrabold text-slate-900">
                  Fair-Trade Cart ({cart.length})
                </h2>
              </div>
              <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                {districtHub} HUB
              </span>
            </div>

            {cart.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">
                Your basket is empty. Add fresh produce, dairy, or regional value-added packs to calculate your live farmer &amp; CO₂ impact!
              </div>
            ) : (
              <>
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {cart.map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-bold text-slate-900">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Rs. {item.unitPriceLkr}/{item.unitLabel} ·{" "}
                          <strong>
                            Rs. {(item.unitPriceLkr * item.quantity).toLocaleString()}
                          </strong>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty(item.key, item.quantity - 1)
                          }
                          className="rounded-lg bg-slate-100 p-1 hover:bg-slate-200 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-7 text-center font-bold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty(item.key, item.quantity + 1)
                          }
                          className="rounded-lg bg-slate-100 p-1 hover:bg-slate-200 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.key, 0)}
                          className="ml-1 rounded-lg p-1 text-rose-500 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Live Cart Impact Summary */}
                <div className="rounded-xl bg-emerald-950 p-3.5 text-xs text-white space-y-1.5">
                  <div className="flex justify-between text-sm font-extrabold">
                    <span>Cart Total</span>
                    <span>Rs. {cartTotals.totalLkr.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-emerald-300 font-semibold">
                    <span>Direct to Producers (78%)</span>
                    <span>Rs. {cartTotals.farmerLkr.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-amber-300 font-semibold">
                    <span>You Save vs Middleman Retail</span>
                    <span>Rs. {cartSavingsLkr.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-sky-300 font-semibold border-t border-white/10 pt-1.5">
                    <span>CO₂e Emissions Prevented</span>
                    <span>{cartTotals.co2Kg.toFixed(1)} kg CO₂</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCheckoutCart}
                  className="w-full rounded-xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white shadow hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                >
                  {busy
                    ? "Dispatching Orders..."
                    : "Confirm & Dispatch (< 6:00 PM)"}
                </button>
              </>
            )}
          </div>
        </aside>
      </div>

      {/* Live Orders Ledger */}
      <section className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Leaf className="h-4 w-4 text-emerald-700" />
          <span>
            Confirmed Orders &amp; Before-6:00 PM Hub Dispatch ({snapshot.orders.length})
          </span>
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-4">Tracking ID</th>
                <th className="py-2 pr-4">Customer</th>
                <th className="py-2 pr-4">Item</th>
                <th className="py-2 pr-4">Channel</th>
                <th className="py-2 pr-4">Hub</th>
                <th className="py-2 pr-4">Total</th>
                <th className="py-2 pr-4">Producer Share</th>
                <th className="py-2 pr-4">CO₂ Saved</th>
                <th className="py-2">Live Status &amp; Notification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {snapshot.orders.map((o) => (
                <tr key={o.id}>
                  <td className="py-2.5 pr-4">
                    <Link
                      href={`/track?code=${encodeURIComponent(o.trackingCode)}`}
                      className="font-mono font-bold text-emerald-700 underline hover:text-emerald-900"
                    >
                      {o.trackingCode}
                    </Link>
                  </td>
                  <td className="py-2.5 pr-4 font-semibold text-slate-900">
                    {o.customerName}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-700">
                    {o.itemName} × {o.quantity} {o.unitLabel}
                  </td>
                  <td className="py-2.5 pr-4">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                      {o.orderType}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 font-medium text-sky-700">
                    {o.districtHub}
                  </td>
                  <td className="py-2.5 pr-4 font-bold">
                    Rs. {o.totalLkr.toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-4 font-bold text-emerald-700">
                    Rs. {o.farmerShareLkr.toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-4 text-emerald-700">
                    {o.co2SavedKg} kg
                  </td>
                  <td className="py-2.5">
                    <Link
                      href={`/track?code=${encodeURIComponent(o.trackingCode)}`}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-200"
                    >
                      {o.status === "OUT_FOR_DELIVERY"
                        ? "Live Map · Out for Delivery"
                        : o.status}
                    </Link>
                    {o.latestNotification && (
                      <div className="mt-0.5 max-w-[220px] truncate text-[10px] text-slate-500">
                        {o.latestNotification}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
    </RoleGate>
  );
}
