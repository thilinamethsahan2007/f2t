import { NextResponse } from "next/server";
import {
  appendAiLog,
  getBatches,
  getLorries,
  getMeta,
  getOrders,
  getSystemSnapshot,
  saveLorry,
  saveOrder,
} from "@/db/database";
import { requireRole } from "@/lib/auth";
import { buildLastMileDelivery, haversineKm } from "@/lib/sri-lanka-data";
import {
  BackhaulLorry,
  CyclePhase,
  DistrictHubKey,
  OrderTrackingStatus,
  RegionKey,
} from "@/lib/types";

export const dynamic = "force-dynamic";

function interpolateCourierPosition(
  hubLat: number,
  hubLng: number,
  custLat: number,
  custLng: number,
  progressPct: number
) {
  const t = Math.min(1, Math.max(0, progressPct / 100));
  // Subtle curve simulating real road path rather than rigid straight line
  const curveOffset = Math.sin(t * Math.PI) * 0.004;
  const currentLat = Number((hubLat + (custLat - hubLat) * t + curveOffset).toFixed(5));
  const currentLng = Number((hubLng + (custLng - hubLng) * t - curveOffset * 0.6).toFixed(5));
  const distanceRemainingKm = haversineKm(currentLat, currentLng, custLat, custLng);
  const etaMinutes =
    progressPct >= 100 ? 0 : Math.max(2, Math.round(distanceRemainingKm * 3.8));
  return { currentLat, currentLng, distanceRemainingKm, etaMinutes };
}

export async function POST(request: Request) {
  const auth = await requireRole(["LOGISTICS", "ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as {
      action:
        | "REGISTER_LORRY"
        | "UPDATE_STATUS"
        | "PING_CHECKPOINT"
        | "ADVANCE_ORDER_STATUS"
        | "MOVE_DELIVERY_COURIER";
      lorryId?: string;
      orderId?: string;
      status?: BackhaulLorry["status"];
      orderStatus?: OrderTrackingStatus;
      progressPct?: number;
      checkpointNote?: string;
      checkpointLocation?: string;
      driverName?: string;
      plateNumber?: string;
      vehicleType?: BackhaulLorry["vehicleType"];
      originRegion?: RegionKey;
      destinationHub?: DistrictHubKey;
      isBackhaul?: boolean;
      originalCargoNote?: string;
      capacityKg?: number;
      departureWindow?: string;
      detourKm?: number;
    };

    const cyclePhase = getMeta("cycle_phase", "PRICING_OPEN") as CyclePhase;
    const nowIso = new Date().toISOString();

    if (body.action === "REGISTER_LORRY") {
      const originRegion = body.originRegion || "EMBILIPITIYA";
      const destinationHub = body.destinationHub || "COLOMBO";
      const driverName = body.driverName?.trim() || "Mahesh Jayaweera";
      const plateNumber = body.plateNumber?.trim().toUpperCase() || "WP LN-6042";

      const lorry: BackhaulLorry = {
        id: `lorry-${Date.now()}`,
        driverName,
        plateNumber,
        vehicleType: body.vehicleType || "VENTILATED_CANVAS",
        originRegion,
        destinationHub,
        isBackhaul: body.isBackhaul ?? true,
        originalCargoNote:
          body.originalCargoNote?.trim() ||
          "Empty return leg after regional retail delivery",
        capacityKg: Math.max(200, Math.min(5000, Number(body.capacityKg) || 1000)),
        assignedLoadKg: 0,
        departureWindow: body.departureWindow || "07:00 AM",
        detourKm: Math.max(0, Math.min(50, Number(body.detourKm) || 4)),
        co2AvoidedKg: 0,
        currentCheckpoint: `Registered at ${originRegion} · Ready for dispatch`,
        routeProgressPct: 0,
        etaText: `Tomorrow morning at ${destinationHub} Hub`,
        checkpoints: [
          {
            timestamp: nowIso,
            stage: "REGISTERED",
            location: `${originRegion} Yard`,
            note: `Registered ${body.isBackhaul ?? true ? "empty return-leg backhaul" : "dedicated"} vehicle for ${destinationHub} corridor`,
            actor: driverName,
          },
        ],
        status: "AVAILABLE",
      };

      saveLorry(lorry);

      appendAiLog({
        id: `log-lorry-${Date.now()}`,
        phase: cyclePhase,
        category: "BACKHAUL_MATCH",
        title: `Registered ${lorry.isBackhaul ? "Empty Return Backhaul" : "Dedicated"} Lorry ${lorry.plateNumber}`,
        reasoning: `${lorry.driverName} registered ${lorry.capacityKg}kg capacity from ${lorry.originRegion} → ${lorry.destinationHub} (${lorry.detourKm}km detour). Ready for 12:00 AM automated dispatch scoring.`,
        metricsSummary: `${lorry.vehicleType} | Departs ${lorry.departureWindow}`,
        usedGemini: false,
        createdAt: nowIso,
      });

      return NextResponse.json({ lorry, snapshot: getSystemSnapshot(auth.user) });
    }

    if (body.action === "UPDATE_STATUS" && body.lorryId && body.status) {
      const lorries = getLorries();
      const target = lorries.find((l) => l.id === body.lorryId);
      if (!target) {
        return NextResponse.json({ error: "Lorry not found" }, { status: 404 });
      }

      target.status = body.status;
      if (body.status === "IN_TRANSIT") {
        target.routeProgressPct = Math.max(target.routeProgressPct ?? 0, 45);
        target.currentCheckpoint = `Picked up from Farmers at ${target.originRegion} · Departed for ${target.destinationHub} Hub`;
        target.checkpoints = [
          ...(target.checkpoints ?? []),
          {
            timestamp: nowIso,
            stage: "PICKED_FROM_FARMER",
            location: `${target.originRegion} Collection Point`,
            note: `QR crates sealed & loaded (${target.assignedLoadKg}kg); departed toward ${target.destinationHub} District Hub`,
            actor: target.driverName,
          },
        ];

        const batches = getBatches();
        const linkedBatchIds = new Set(
          batches.filter((b) => b.assignedLorryId === target.id).map((b) => b.id)
        );
        for (const order of getOrders()) {
          if (
            (order.assignedLorryId === target.id || linkedBatchIds.has(order.itemId)) &&
            order.status === "CONFIRMED"
          ) {
            order.status = "IN_TRANSIT_TO_HUB";
            order.assignedLorryId = target.id;
            order.assignedLorryPlate = target.plateNumber;
            order.latestNotification = `Picked up from Farmer (${target.originRegion})! Backhaul Lorry ${target.plateNumber} has departed for ${target.destinationHub} District Hub.`;
            order.trackingEvents = [
              ...(order.trackingEvents ?? []),
              {
                timestamp: nowIso,
                stage: "PICKED_FROM_FARMER",
                location: `Onboard ${target.plateNumber} (${target.originRegion})`,
                note: order.latestNotification,
                actor: target.driverName,
              },
            ];
            saveOrder(order);
          }
        }
      } else if (body.status === "ARRIVED_HUB") {
        target.routeProgressPct = 100;
        target.currentCheckpoint = `Arrived at ${target.destinationHub} District Hub`;
        target.checkpoints = [
          ...(target.checkpoints ?? []),
          {
            timestamp: nowIso,
            stage: "ARRIVED_AT_DISTRICT_HUB",
            location: `${target.destinationHub} District Hub`,
            note: `Arrived on schedule; ${target.assignedLoadKg}kg transferred to Hub Packing Line`,
            actor: target.driverName,
          },
        ];

        const batches = getBatches();
        const linkedBatchIds = new Set(
          batches.filter((b) => b.assignedLorryId === target.id).map((b) => b.id)
        );
        for (const order of getOrders()) {
          if (
            (order.assignedLorryId === target.id || linkedBatchIds.has(order.itemId)) &&
            (order.status === "CONFIRMED" || order.status === "IN_TRANSIT_TO_HUB")
          ) {
            order.status = "PACKED_AT_HUB";
            order.assignedLorryId = target.id;
            order.assignedLorryPlate = target.plateNumber;
            order.latestNotification = `Arrived at ${target.destinationHub} District Hub! Being packed for final courier dispatch.`;
            order.trackingEvents = [
              ...(order.trackingEvents ?? []),
              {
                timestamp: nowIso,
                stage: "ARRIVED_AT_DISTRICT_HUB",
                location: `${target.destinationHub} District Hub`,
                note: order.latestNotification,
                actor: `${target.destinationHub} Hub Ops`,
              },
            ];
            saveOrder(order);
          }
        }
      }

      saveLorry(target);
      return NextResponse.json({ lorry: target, snapshot: getSystemSnapshot(auth.user) });
    }

    if (body.action === "PING_CHECKPOINT" && body.lorryId) {
      const lorries = getLorries();
      const target = lorries.find((l) => l.id === body.lorryId);
      if (!target) {
        return NextResponse.json({ error: "Lorry not found" }, { status: 404 });
      }
      const nextPct = Math.min(95, Math.max(68, (target.routeProgressPct ?? 40) + 25));
      const loc =
        body.checkpointLocation?.trim() ||
        `${target.originRegion}–${target.destinationHub} Highway Midpoint`;
      const note =
        body.checkpointNote?.trim() ||
        `GPS transit ping (${nextPct}% route complete); temperature & seal verified`;

      target.status = "IN_TRANSIT";
      target.routeProgressPct = nextPct;
      target.currentCheckpoint = `${loc} (${nextPct}%)`;
      target.checkpoints = [
        ...(target.checkpoints ?? []),
        {
          timestamp: nowIso,
          stage: "HIGHWAY_PING",
          location: loc,
          note,
          actor: target.driverName,
        },
      ];
      saveLorry(target);
      return NextResponse.json({ lorry: target, snapshot: getSystemSnapshot(auth.user) });
    }

    if (body.action === "ADVANCE_ORDER_STATUS" && body.orderId && body.orderStatus) {
      const order = getOrders().find((o) => o.id === body.orderId);
      if (!order) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }

      const lastMile = order.lastMile ?? buildLastMileDelivery(order.districtHub, 0);
      order.status = body.orderStatus;

      if (body.orderStatus === "IN_TRANSIT_TO_HUB") {
        order.latestNotification = `Picked up from Farmer! Lorry ${order.assignedLorryPlate || "fleet"} is en route to ${order.districtHub} District Hub.`;
        order.trackingEvents = [
          ...(order.trackingEvents ?? []),
          {
            timestamp: nowIso,
            stage: "PICKED_FROM_FARMER",
            location: order.assignedLorryPlate ? `Lorry ${order.assignedLorryPlate}` : "Regional Pickup",
            note: order.latestNotification,
            actor: "Fleet Driver",
          },
        ];
      } else if (body.orderStatus === "PACKED_AT_HUB") {
        order.latestNotification = `Arrived at ${order.districtHub} District Hub & packed for last-mile delivery!`;
        order.trackingEvents = [
          ...(order.trackingEvents ?? []),
          {
            timestamp: nowIso,
            stage: "ARRIVED_AT_DISTRICT_HUB",
            location: `${order.districtHub} District Hub`,
            note: order.latestNotification,
            actor: `${order.districtHub} Hub Team`,
          },
        ];
      } else if (body.orderStatus === "OUT_FOR_DELIVERY") {
        const startPct = Math.max(15, lastMile.progressPct || 15);
        const pos = interpolateCourierPosition(
          lastMile.hubLat,
          lastMile.hubLng,
          lastMile.customerLat,
          lastMile.customerLng,
          startPct
        );
        order.lastMile = { ...lastMile, ...pos, progressPct: startPct };
        order.latestNotification = `Out for Delivery! Courier ${lastMile.courierName} (${lastMile.courierVehicle}) left ${order.districtHub} Hub — ETA ${pos.etaMinutes} mins.`;
        order.trackingEvents = [
          ...(order.trackingEvents ?? []),
          {
            timestamp: nowIso,
            stage: "OUT_FOR_DELIVERY",
            location: `${order.districtHub} Hub → ${lastMile.customerAddress}`,
            note: order.latestNotification,
            actor: lastMile.courierName,
          },
        ];
      } else if (body.orderStatus === "DELIVERED") {
        order.lastMile = {
          ...lastMile,
          currentLat: lastMile.customerLat,
          currentLng: lastMile.customerLng,
          progressPct: 100,
          distanceRemainingKm: 0,
          etaMinutes: 0,
        };
        order.latestNotification = `Delivered cleanly at ${lastMile.customerAddress} before 6:00 PM!`;
        order.trackingEvents = [
          ...(order.trackingEvents ?? []),
          {
            timestamp: nowIso,
            stage: "DELIVERED",
            location: lastMile.customerAddress,
            note: order.latestNotification,
            actor: lastMile.courierName,
          },
        ];
      }

      saveOrder(order);
      return NextResponse.json({ order, snapshot: getSystemSnapshot(auth.user) });
    }

    if (body.action === "MOVE_DELIVERY_COURIER" && body.orderId) {
      const order = getOrders().find((o) => o.id === body.orderId);
      if (!order) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }
      const lastMile = order.lastMile ?? buildLastMileDelivery(order.districtHub, 0);
      const nextPct =
        typeof body.progressPct === "number"
          ? Math.min(100, Math.max(0, body.progressPct))
          : Math.min(100, (lastMile.progressPct || 15) + 25);

      const pos = interpolateCourierPosition(
        lastMile.hubLat,
        lastMile.hubLng,
        lastMile.customerLat,
        lastMile.customerLng,
        nextPct
      );
      order.lastMile = { ...lastMile, ...pos, progressPct: nextPct };

      if (nextPct >= 100) {
        order.status = "DELIVERED";
        order.latestNotification = `Delivered at ${lastMile.customerAddress} before 6:00 PM!`;
        order.trackingEvents = [
          ...(order.trackingEvents ?? []),
          {
            timestamp: nowIso,
            stage: "DELIVERED",
            location: lastMile.customerAddress,
            note: `Courier ${lastMile.courierName} completed doorstep handover`,
            actor: lastMile.courierName,
          },
        ];
      } else {
        order.status = "OUT_FOR_DELIVERY";
        order.latestNotification = `Courier ${lastMile.courierName} is ${pos.distanceRemainingKm} km away from ${lastMile.customerAddress} (~${pos.etaMinutes} mins).`;
      }

      saveOrder(order);
      return NextResponse.json({ order, snapshot: getSystemSnapshot(auth.user) });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Logistics API error:", error);
    return NextResponse.json(
      { error: "Failed to process logistics request" },
      { status: 500 }
    );
  }
}
