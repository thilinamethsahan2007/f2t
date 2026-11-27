"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Bell,
  CheckCircle2,
  Clock,
  MapPin,
  Navigation,
  Package,
  Radio,
  Search,
  Truck,
} from "lucide-react";
import { CycleBanner } from "@/components/CycleBanner";
import { LiveDeliveryMap } from "@/components/LiveDeliveryMap";
import { RoleGate } from "@/components/RoleGate";
import { useF2TState } from "@/lib/use-f2t-state";
import { OrderTrackingStatus } from "@/lib/types";

const ORDER_STEPS: { key: OrderTrackingStatus; label: string; sub: string }[] = [
  { key: "CONFIRMED", label: "Confirmed", sub: "Market & Auto-Rescue" },
  {
    key: "IN_TRANSIT_TO_HUB",
    label: "Picked from Farmer",
    sub: "Lorry Departed",
  },
  {
    key: "PACKED_AT_HUB",
    label: "Arrived District Hub",
    sub: "Hub QC & Packed",
  },
  {
    key: "OUT_FOR_DELIVERY",
    label: "Out for Delivery",
    sub: "Live Google Map",
  },
  { key: "DELIVERED", label: "Delivered", sub: "Before 6:00 PM" },
];

function TrackingContent() {
  const searchParams = useSearchParams();
  const initialCode = searchParams.get("code") ?? "";
  const initialTab = searchParams.get("plate") ? "vehicles" : "orders";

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

  const [tab, setTab] = useState<"orders" | "vehicles">(initialTab);
  const [searchQuery, setSearchQuery] = useState(
    initialCode || searchParams.get("plate") || ""
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedLorryId, setSelectedLorryId] = useState<string | null>(null);
  const [autoDriving, setAutoDriving] = useState(false);

  const filteredOrders = useMemo(() => {
    if (!snapshot) return [];
    const q = searchQuery.toLowerCase().trim();
    if (!q) return snapshot.orders;
    return snapshot.orders.filter(
      (o) =>
        o.trackingCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.itemName.toLowerCase().includes(q) ||
        (o.assignedLorryPlate ?? "").toLowerCase().includes(q)
    );
  }, [snapshot, searchQuery]);

  const filteredLorries = useMemo(() => {
    if (!snapshot) return [];
    const q = searchQuery.toLowerCase().trim();
    if (!q) return snapshot.lorries;
    return snapshot.lorries.filter(
      (l) =>
        l.plateNumber.toLowerCase().includes(q) ||
        l.driverName.toLowerCase().includes(q) ||
        l.originRegion.toLowerCase().includes(q) ||
        l.destinationHub.toLowerCase().includes(q)
    );
  }, [snapshot, searchQuery]);

  const activeOrder =
    filteredOrders.find((o) => o.id === selectedOrderId) ??
    filteredOrders[0] ??
    null;

  const activeLorry =
    filteredLorries.find((l) => l.id === selectedLorryId) ??
    filteredLorries[0] ??
    null;

  const activeOrderId = activeOrder?.id ?? null;
  const activeOrderStatus = activeOrder?.status ?? null;

  // Auto-drive courier GPS smoothly every 2.2 seconds when enabled
  useEffect(() => {
    if (!autoDriving || !activeOrderId || activeOrderStatus === "DELIVERED") {
      return;
    }

    const timer = setInterval(async () => {
      try {
        const res = await fetch("/api/logistics/lorry", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "MOVE_DELIVERY_COURIER",
            orderId: activeOrderId,
          }),
        });
        const data = await res.json();
        if (data.snapshot) setSnapshot(data.snapshot);
        if (data.order?.status === "DELIVERED") {
          setAutoDriving(false);
        }
      } catch {
        setAutoDriving(false);
      }
    }, 2200);

    return () => clearInterval(timer);
  }, [autoDriving, activeOrderId, activeOrderStatus, setSnapshot]);

  if (loading || !snapshot) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-600">
        Loading Live Order &amp; Vehicle Tracker...
      </div>
    );
  }

  const canOperateLogistics =
    snapshot.currentUser?.role === "LOGISTICS" ||
    snapshot.currentUser?.role === "ADMIN";

  const updateLorryAction = async (payload: Record<string, unknown>) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/logistics/lorry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Tracking update failed");
      if (data.snapshot) setSnapshot(data.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <RoleGate
      currentUser={snapshot.currentUser}
      allowedRoles={["CONSUMER", "LOGISTICS", "ADMIN"]}
      portalTitle="Live Order & Vehicle Tracking"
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

      {/* Search & Mode Toggle */}
      <section className="flex flex-col gap-4 rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700">
            <Navigation className="h-3.5 w-3.5" />
            <span>Customer Notifications · Hub Telemetry · Google Maps</span>
          </div>
          <h1 className="mt-0.5 text-xl font-extrabold text-slate-900">
            Live Order &amp; Backhaul Vehicle Tracker
          </h1>
          <p className="text-xs text-slate-500">
            Receive alerts when lorries pick up from farmers, arrive at District Hubs, and watch the final courier live on Google Maps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[240px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search F2T-ORD-... or Plate (WP LG-4821)..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setTab("orders")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 cursor-pointer ${
                tab === "orders"
                  ? "bg-emerald-700 text-white shadow-sm"
                  : "text-slate-600"
              }`}
            >
              <Package className="h-3.5 w-3.5" />
              <span>Orders ({filteredOrders.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("vehicles")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 cursor-pointer ${
                tab === "vehicles"
                  ? "bg-sky-700 text-white shadow-sm"
                  : "text-slate-600"
              }`}
            >
              <Truck className="h-3.5 w-3.5" />
              <span>Vehicles ({filteredLorries.length})</span>
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* TAB 1: ORDER TRACKER */}
      {tab === "orders" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Order List */}
          <div className="space-y-2.5 lg:col-span-4">
            {filteredOrders.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
                No orders match &quot;{searchQuery}&quot;.
              </div>
            ) : (
              filteredOrders.map((order) => {
                const selected = activeOrder?.id === order.id;
                return (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => {
                      setAutoDriving(false);
                      setSelectedOrderId(order.id);
                    }}
                    className={`w-full rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                      selected
                        ? "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/20"
                        : "border-slate-200 bg-white hover:border-emerald-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-extrabold text-emerald-800">
                        {order.trackingCode}
                      </span>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                        {order.status}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-bold text-slate-900">
                      {order.itemName} · {order.quantity} {order.unitLabel}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600">
                      {order.customerName} · {order.districtHub} Hub
                    </div>
                    {order.latestNotification && (
                      <div className="mt-2 line-clamp-2 rounded-lg bg-slate-50 px-2 py-1 text-[11px] text-slate-600 border border-slate-100">
                        🔔 {order.latestNotification}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Right: Notification Alert + 5-Stage Progress + Uber-Style Google Map */}
          <div className="lg:col-span-8">
            {activeOrder && (
              <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-sm space-y-5">
                {/* Latest Customer Notification Toast */}
                <div className="flex items-start gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-950">
                  <div className="rounded-xl bg-emerald-600 p-2 text-white shrink-0">
                    <Bell className="h-4 w-4" />
                  </div>
                  <div className="flex-1">
                    <div className="font-bold uppercase tracking-wider text-[10px] text-emerald-700">
                      Latest Customer Notification · {activeOrder.trackingCode}
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-emerald-950">
                      {activeOrder.latestNotification ||
                        "Order confirmed and queued for morning dispatch."}
                    </div>
                  </div>
                </div>

                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-xl font-extrabold text-slate-900">
                      {activeOrder.itemName} × {activeOrder.quantity}{" "}
                      {activeOrder.unitLabel}
                    </h2>
                    <div className="mt-1 text-xs text-slate-600">
                      Customer: <strong>{activeOrder.customerName}</strong> ·
                      District Hub: <strong>{activeOrder.districtHub}</strong>
                      {activeOrder.assignedLorryPlate && (
                        <>
                          {" "}
                          · Lorry:{" "}
                          <strong className="text-sky-700">
                            {activeOrder.assignedLorryPlate}
                          </strong>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-100 px-3.5 py-2 text-right">
                    <div className="flex items-center justify-end gap-1 text-[11px] font-bold text-slate-700">
                      <Clock className="h-3.5 w-3.5" /> Delivery Window
                    </div>
                    <div className="text-xs font-semibold text-slate-900">
                      {activeOrder.etaWindow}
                    </div>
                  </div>
                </div>

                {/* 5-Stage Horizontal Stepper */}
                <div className="grid grid-cols-5 gap-2">
                  {ORDER_STEPS.map((st, idx) => {
                    const activeIdx = ORDER_STEPS.findIndex(
                      (s) => s.key === activeOrder.status
                    );
                    const completed = idx <= activeIdx;
                    const isCurrent = idx === activeIdx;

                    return (
                      <div key={st.key} className="text-center">
                        <div
                          className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${
                            completed
                              ? "bg-emerald-600 text-white shadow-sm"
                              : "bg-slate-100 text-slate-400"
                          } ${isCurrent ? "ring-4 ring-emerald-200" : ""}`}
                        >
                          {completed ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            idx + 1
                          )}
                        </div>
                        <div
                          className={`mt-1.5 text-[11px] font-bold ${
                            completed ? "text-slate-900" : "text-slate-400"
                          }`}
                        >
                          {st.label}
                        </div>
                        <div className="text-[10px] text-slate-500 hidden sm:block">
                          {st.sub}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Milestone Controls for Logistics / Admin */}
                {canOperateLogistics && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                    <span className="font-bold text-slate-700 mr-1">
                      Dispatch / Hub Update:
                    </span>
                    {(
                      [
                        {
                          key: "IN_TRANSIT_TO_HUB",
                          label: "1. Picked from Farmer",
                        },
                        {
                          key: "PACKED_AT_HUB",
                          label: "2. Arrived at District Hub",
                        },
                        {
                          key: "OUT_FOR_DELIVERY",
                          label: "3. Out for Delivery (Live Map)",
                        },
                        { key: "DELIVERED", label: "4. Delivered" },
                      ] as const
                    ).map((btn) => (
                      <button
                        key={btn.key}
                        type="button"
                        disabled={busy || activeOrder.status === btn.key}
                        onClick={() => {
                          if (btn.key !== "OUT_FOR_DELIVERY") setAutoDriving(false);
                          updateLorryAction({
                            action: "ADVANCE_ORDER_STATUS",
                            orderId: activeOrder.id,
                            orderStatus: btn.key,
                          });
                        }}
                        className={`rounded-lg border px-2.5 py-1 font-semibold transition-colors cursor-pointer disabled:opacity-45 ${
                          btn.key === "OUT_FOR_DELIVERY"
                            ? "border-emerald-600 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                            : "border-slate-300 bg-white text-slate-700 hover:border-emerald-600"
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* UBER-STYLE GOOGLE MAPS LIVE LAST-MILE TRACKING */}
                {(activeOrder.status === "OUT_FOR_DELIVERY" ||
                  activeOrder.status === "DELIVERED") &&
                  activeOrder.lastMile && (
                    <LiveDeliveryMap
                      districtHub={activeOrder.districtHub}
                      lastMile={activeOrder.lastMile}
                      orderStatus={activeOrder.status}
                      autoDriving={autoDriving}
                      busy={busy}
                      canControlDelivery={canOperateLogistics}
                      onToggleAutoDrive={() => setAutoDriving((v) => !v)}
                      onStepCourier={() =>
                        updateLorryAction({
                          action: "MOVE_DELIVERY_COURIER",
                          orderId: activeOrder.id,
                        })
                      }
                    />
                  )}

                {/* Timestamped Checkpoints */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                    Full Audit &amp; Notification Timeline
                  </h3>
                  <div className="space-y-3 border-l-2 border-emerald-200 pl-4">
                    {[...(activeOrder.trackingEvents ?? [])]
                      .reverse()
                      .map((ev, i) => (
                        <div key={i} className="relative text-xs">
                          <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-emerald-600 ring-2 ring-white" />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-slate-900">
                              {ev.stage} · {ev.location}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {new Date(ev.timestamp).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                          <p className="mt-0.5 text-slate-600">{ev.note}</p>
                          <div className="text-[10px] text-slate-400">
                            Verified by: {ev.actor}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: VEHICLE TRACKER */}
      {tab === "vehicles" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-5">
            {filteredLorries.map((lorry) => {
              const selected = activeLorry?.id === lorry.id;
              return (
                <button
                  key={lorry.id}
                  type="button"
                  onClick={() => setSelectedLorryId(lorry.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                    selected
                      ? "border-sky-600 bg-sky-50/70 ring-2 ring-sky-500/20"
                      : "border-slate-200 bg-white hover:border-sky-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-slate-900">
                      {lorry.plateNumber}
                    </span>
                    <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[10px] font-bold text-sky-900">
                      {lorry.status} ({lorry.routeProgressPct ?? 0}%)
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-sky-800">
                    {lorry.originRegion} → {lorry.destinationHub} Hub
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Driver: {lorry.driverName} · Load: {lorry.assignedLoadKg}/
                    {lorry.capacityKg} kg
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full bg-sky-600 transition-all"
                      style={{ width: `${lorry.routeProgressPct ?? 0}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7">
            {activeLorry && (
              <div className="rounded-2xl border border-sky-900/10 bg-white p-6 shadow-sm space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl font-extrabold text-slate-900">
                        {activeLorry.plateNumber}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          activeLorry.isBackhaul
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {activeLorry.isBackhaul ? "BACKHAUL" : "DEDICATED"}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                      <MapPin className="h-3.5 w-3.5 text-sky-700" />
                      <span>
                        <strong>{activeLorry.originRegion}</strong> →{" "}
                        <strong>{activeLorry.destinationHub} Hub</strong> ·
                        Driver: {activeLorry.driverName}
                      </span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-sky-50 px-3.5 py-2 text-right">
                    <div className="text-[11px] font-bold text-sky-800">
                      Hub Arrival ETA
                    </div>
                    <div className="text-xs font-semibold text-sky-950">
                      {activeLorry.etaText}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-slate-950 p-4 text-white space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-sky-300">
                      <Radio className="h-3.5 w-3.5 animate-pulse" />
                      {activeLorry.currentCheckpoint}
                    </span>
                    <span className="font-mono font-bold text-emerald-300">
                      {activeLorry.routeProgressPct ?? 0}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-400 to-sky-400 transition-all duration-300"
                      style={{ width: `${activeLorry.routeProgressPct ?? 0}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>{activeLorry.originRegion} Pickup</span>
                    <span>Highway Corridor</span>
                    <span>{activeLorry.destinationHub} Hub Dock</span>
                  </div>
                </div>

                {canOperateLogistics && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy || activeLorry.status === "IN_TRANSIT"}
                      onClick={() =>
                        updateLorryAction({
                          action: "UPDATE_STATUS",
                          lorryId: activeLorry.id,
                          status: "IN_TRANSIT",
                        })
                      }
                      className="rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-45 cursor-pointer"
                    >
                      1. Depart Farm (Notify Picked Up)
                    </button>
                    <button
                      type="button"
                      disabled={busy || activeLorry.status === "ARRIVED_HUB"}
                      onClick={() =>
                        updateLorryAction({
                          action: "PING_CHECKPOINT",
                          lorryId: activeLorry.id,
                        })
                      }
                      className="rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-45 cursor-pointer"
                    >
                      2. Ping Highway Midpoint GPS
                    </button>
                    <button
                      type="button"
                      disabled={busy || activeLorry.status === "ARRIVED_HUB"}
                      onClick={() =>
                        updateLorryAction({
                          action: "UPDATE_STATUS",
                          lorryId: activeLorry.id,
                          status: "ARRIVED_HUB",
                        })
                      }
                      className="rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-45 cursor-pointer"
                    >
                      3. Arrive at District Hub (Notify Customers)
                    </button>
                  </div>
                )}

                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                    Vehicle Telemetry Log
                  </h3>
                  <div className="space-y-3 border-l-2 border-sky-200 pl-4">
                    {[...(activeLorry.checkpoints ?? [])]
                      .reverse()
                      .map((cp, idx) => (
                        <div key={idx} className="relative text-xs">
                          <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-sky-600 ring-2 ring-white" />
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900">
                              {cp.stage} · {cp.location}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {new Date(cp.timestamp).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                          <p className="mt-0.5 text-slate-600">{cp.note}</p>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
    </RoleGate>
  );
}

export default function TrackPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-600">
          Loading Live Tracker...
        </div>
      }
    >
      <TrackingContent />
    </Suspense>
  );
}
