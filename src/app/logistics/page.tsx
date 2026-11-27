"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import {
  CheckCircle2,
  MapPin,
  Navigation,
  PackageCheck,
  PlusCircle,
  Truck,
} from "lucide-react";
import { CycleBanner } from "@/components/CycleBanner";
import { RoleGate } from "@/components/RoleGate";
import { useF2TState } from "@/lib/use-f2t-state";
import { BackhaulLorry, DistrictHubKey, RegionKey } from "@/lib/types";

export default function LogisticsPage() {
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

  const [driverName, setDriverName] = useState("Chamara Bandara");
  const [plateNumber, setPlateNumber] = useState("WP LK-8492");
  const [vehicleType, setVehicleType] =
    useState<BackhaulLorry["vehicleType"]>("COVERED_CHILL");
  const [originRegion, setOriginRegion] = useState<RegionKey>("DAMBULLA");
  const [destinationHub, setDestinationHub] =
    useState<DistrictHubKey>("COLOMBO");
  const [isBackhaul, setIsBackhaul] = useState(true);
  const [originalCargoNote, setOriginalCargoNote] = useState(
    "Delivered supermarket dry goods to Dambulla; empty return trip to Colombo"
  );
  const [capacityKg, setCapacityKg] = useState(1200);
  const [departureWindow, setDepartureWindow] = useState("06:45 AM");
  const [detourKm, setDetourKm] = useState(4);

  if (loading || !snapshot) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-slate-600">
        Loading Backhaul Logistics...
      </div>
    );
  }

  const handleRegisterLorry = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/logistics/lorry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REGISTER_LORRY",
          driverName,
          plateNumber,
          vehicleType,
          originRegion,
          destinationHub,
          isBackhaul,
          originalCargoNote,
          capacityKg,
          departureWindow,
          detourKm,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lorry registration failed");
      if (data.snapshot) setSnapshot(data.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to register lorry");
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateStatus = async (
    lorryId: string,
    status: BackhaulLorry["status"]
  ) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/logistics/lorry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "UPDATE_STATUS", lorryId, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Status update failed");
      if (data.snapshot) setSnapshot(data.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update lorry");
    } finally {
      setBusy(false);
    }
  };

  return (
    <RoleGate
      currentUser={snapshot.currentUser}
      allowedRoles={["LOGISTICS", "ADMIN"]}
      portalTitle="Logistics, Backhaul & Hub Operations"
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

      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Register Returning Backhaul Lorry */}
        <section className="lg:col-span-4">
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <div className="rounded-lg bg-sky-100 p-2 text-sky-800">
                <PlusCircle className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-base font-bold text-slate-900">
                  Register Return-Leg / Dedicated Lorry
                </h1>
                <p className="text-xs text-slate-500">
                  Earn extra income hauling F2T crates on empty return trips.
                </p>
              </div>
            </div>

            <form onSubmit={handleRegisterLorry} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Driver Name
                  </label>
                  <input
                    type="text"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Plate Number
                  </label>
                  <input
                    type="text"
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Pickup Region
                  </label>
                  <select
                    value={originRegion}
                    onChange={(e) =>
                      setOriginRegion(e.target.value as RegionKey)
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    {snapshot.regions.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Destination Hub
                  </label>
                  <select
                    value={destinationHub}
                    onChange={(e) =>
                      setDestinationHub(e.target.value as DistrictHubKey)
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    {snapshot.hubs.map((h) => (
                      <option key={h.key} value={h.key}>
                        {h.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Capacity (kg)
                  </label>
                  <input
                    type="number"
                    min={200}
                    max={5000}
                    value={capacityKg}
                    onChange={(e) => setCapacityKg(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Departure
                  </label>
                  <input
                    type="text"
                    value={departureWindow}
                    onChange={(e) => setDepartureWindow(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Detour (km)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={detourKm}
                    onChange={(e) => setDetourKm(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Vehicle Body Type
                </label>
                <select
                  value={vehicleType}
                  onChange={(e) =>
                    setVehicleType(
                      e.target.value as BackhaulLorry["vehicleType"]
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="COVERED_CHILL">Covered / Insulated Chill</option>
                  <option value="BOX_VAN">Enclosed Box Van</option>
                  <option value="VENTILATED_CANVAS">Ventilated Canvas Lorry</option>
                </select>
              </div>

              <label className="flex items-center gap-2 rounded-xl bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isBackhaul}
                  onChange={(e) => setIsBackhaul(e.target.checked)}
                  className="h-4 w-4 accent-emerald-700"
                />
                <span>
                  Returning Empty (Backhaul) — Priority AI Matching (+45 score)
                </span>
              </label>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Trip Context Note
                </label>
                <textarea
                  rows={2}
                  value={originalCargoNote}
                  onChange={(e) => setOriginalCargoNote(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-sky-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-sky-800 disabled:opacity-60 cursor-pointer"
              >
                Register Lorry for Midnight Dispatch
              </button>
            </form>
          </div>
        </section>

        {/* Right: Fleet Manifests & District Hub SLA */}
        <section className="space-y-4 lg:col-span-8">
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-emerald-700" />
                <h2 className="text-lg font-bold text-slate-900">
                  Registered Backhaul &amp; Dedicated Fleet ({snapshot.lorries.length})
                </h2>
              </div>
              {snapshot.currentUser?.role === "ADMIN" ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => advanceCycle("MIDNIGHT_RECONCILE")}
                  className="rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                >
                  Run 12:00 AM AI Dispatch Match
                </button>
              ) : (
                <span className="rounded-xl bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                  VIKI Auto-Dispatches at 12:00 AM
                </span>
              )}
            </div>

            <div className="mt-4 space-y-3">
              {snapshot.lorries.map((lorry) => {
                const loadPct = Math.min(
                  100,
                  Math.round((lorry.assignedLoadKg / lorry.capacityKg) * 100)
                );
                const assignedBatches = snapshot.batches.filter(
                  (b) => b.assignedLorryId === lorry.id
                );

                return (
                  <div
                    key={lorry.id}
                    className="rounded-2xl border border-slate-200 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-extrabold text-slate-900">
                            {lorry.plateNumber}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              lorry.isBackhaul
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {lorry.isBackhaul
                              ? "EMPTY RETURN BACKHAUL"
                              : "DEDICATED FLEET"}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                            {lorry.vehicleType.replaceAll("_", " ")}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-sky-800">
                          <MapPin className="h-3.5 w-3.5" />
                          <span>
                            {lorry.originRegion} → {lorry.destinationHub} HUB ·
                            Departs {lorry.departureWindow} (Detour{" "}
                            {lorry.detourKm}km)
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          Driver: {lorry.driverName} — {lorry.originalCargoNote}
                        </p>
                      </div>

                      <div className="text-right">
                        <span
                          className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-bold ${
                            lorry.status === "ARRIVED_HUB"
                              ? "bg-emerald-700 text-white"
                              : lorry.status === "IN_TRANSIT"
                              ? "bg-sky-600 text-white"
                              : lorry.status === "MATCHED"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {lorry.status}
                        </span>
                        {lorry.co2AvoidedKg > 0 && (
                          <div className="mt-1 text-[11px] font-bold text-emerald-700">
                            -{lorry.co2AvoidedKg} kg CO₂ saved
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Route Progress & Telemetry */}
                    <div className="mt-2.5 rounded-xl bg-slate-50 p-2.5 text-[11px]">
                      <div className="flex items-center justify-between font-semibold text-slate-700">
                        <span>{lorry.currentCheckpoint}</span>
                        <span className="font-mono text-sky-700">
                          {lorry.routeProgressPct ?? 0}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full bg-sky-600 transition-all"
                          style={{ width: `${lorry.routeProgressPct ?? 0}%` }}
                        />
                      </div>
                    </div>

                    {/* Capacity Bar */}
                    <div className="mt-3">
                      <div className="flex justify-between text-[11px] font-medium text-slate-600">
                        <span>
                          Assigned Load:{" "}
                          <strong>{lorry.assignedLoadKg} kg</strong> /{" "}
                          {lorry.capacityKg} kg ({loadPct}%)
                        </span>
                        <span>{assignedBatches.length} farmer batch(es)</span>
                      </div>
                      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full bg-emerald-600 transition-all"
                          style={{ width: `${loadPct}%` }}
                        />
                      </div>
                    </div>

                    {assignedBatches.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {assignedBatches.map((b) => (
                          <span
                            key={b.id}
                            className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-900 border border-emerald-200"
                          >
                            QR #{b.id.slice(-4)}: {b.orderedKg}kg {b.cropLabel} ({b.farmerName})
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Driver Checkpoint Actions */}
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
                      {lorry.assignedLoadKg > 0 && (
                        <>
                          <button
                            type="button"
                            disabled={busy || lorry.status === "IN_TRANSIT"}
                            onClick={() =>
                              handleUpdateStatus(lorry.id, "IN_TRANSIT")
                            }
                            className="rounded-lg bg-sky-100 px-3 py-1.5 text-xs font-bold text-sky-900 hover:bg-sky-200 disabled:opacity-50 cursor-pointer"
                          >
                            Scan Morning Pickup → In Transit
                          </button>
                          <button
                            type="button"
                            disabled={busy || lorry.status === "ARRIVED_HUB"}
                            onClick={async () => {
                              setBusy(true);
                              try {
                                const res = await fetch("/api/logistics/lorry", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    action: "PING_CHECKPOINT",
                                    lorryId: lorry.id,
                                  }),
                                });
                                const data = await res.json();
                                if (data.snapshot) setSnapshot(data.snapshot);
                              } finally {
                                setBusy(false);
                              }
                            }}
                            className="rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-200 disabled:opacity-50 cursor-pointer"
                          >
                            Ping GPS Checkpoint
                          </button>
                          <button
                            type="button"
                            disabled={busy || lorry.status === "ARRIVED_HUB"}
                            onClick={() =>
                              handleUpdateStatus(lorry.id, "ARRIVED_HUB")
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-200 disabled:opacity-50 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Confirm Hub Check-in</span>
                          </button>
                        </>
                      )}
                      <Link
                        href={`/track?plate=${encodeURIComponent(lorry.plateNumber)}`}
                        className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-sky-700 hover:underline"
                      >
                        <Navigation className="h-3 w-3" /> Track Live
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* District Hub Packing Status */}
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <PackageCheck className="h-4 w-4 text-emerald-700" />
              <span>District Hubs — Final Packing &amp; Before 6:00 PM SLA</span>
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {snapshot.hubs.map((hub) => {
                const hubOrders = snapshot.orders.filter(
                  (o) => o.districtHub === hub.key
                );
                const inboundLorries = snapshot.lorries.filter(
                  (l) => l.destinationHub === hub.key && l.assignedLoadKg > 0
                );
                return (
                  <div
                    key={hub.key}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
                  >
                    <div className="font-bold text-slate-900">{hub.name}</div>
                    <div className="mt-1 text-slate-600">
                      Inbound Lorries: <strong>{inboundLorries.length}</strong>
                    </div>
                    <div className="text-slate-600">
                      Orders to Pack: <strong>{hubOrders.length}</strong>
                    </div>
                    <div className="mt-2 inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      Target Dispatch: &lt; 6:00 PM
                    </div>
                    {hubOrders.length > 0 && (
                      <div className="mt-2.5 space-y-1.5 border-t border-slate-200 pt-2">
                        {hubOrders.map((ord) => {
                          const nextStatus =
                            ord.status === "CONFIRMED" ||
                            ord.status === "IN_TRANSIT_TO_HUB"
                              ? "PACKED_AT_HUB"
                              : ord.status === "PACKED_AT_HUB"
                              ? "OUT_FOR_DELIVERY"
                              : ord.status === "OUT_FOR_DELIVERY"
                              ? "DELIVERED"
                              : null;
                          const nextLabel =
                            nextStatus === "PACKED_AT_HUB"
                              ? "Pack"
                              : nextStatus === "OUT_FOR_DELIVERY"
                              ? "Dispatch"
                              : "Deliver";
                          return (
                            <div
                              key={ord.id}
                              className="flex items-center justify-between gap-1 rounded-lg bg-white px-2 py-1 border border-slate-200"
                            >
                              <Link
                                href={`/track?code=${encodeURIComponent(ord.trackingCode)}`}
                                className="font-mono text-[10px] font-bold text-emerald-700 underline truncate"
                              >
                                {ord.trackingCode}
                              </Link>
                              {nextStatus ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={async () => {
                                    setBusy(true);
                                    try {
                                      const res = await fetch("/api/logistics/lorry", {
                                        method: "POST",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({
                                          action: "ADVANCE_ORDER_STATUS",
                                          orderId: ord.id,
                                          orderStatus: nextStatus,
                                        }),
                                      });
                                      const d = await res.json();
                                      if (d.snapshot) setSnapshot(d.snapshot);
                                    } finally {
                                      setBusy(false);
                                    }
                                  }}
                                  className="rounded bg-emerald-700 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-emerald-800 cursor-pointer"
                                >
                                  {nextLabel}
                                </button>
                              ) : (
                                <span className="text-[10px] font-bold text-emerald-700">
                                  Delivered
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
    </RoleGate>
  );
}
