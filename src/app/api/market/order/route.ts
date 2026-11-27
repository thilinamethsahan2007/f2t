import { NextResponse } from "next/server";
import {
  getBatches,
  getMeta,
  getSystemSnapshot,
  getValueAddedProducts,
  saveBatch,
  saveOrder,
  saveValueAddedProduct,
  setMeta,
} from "@/db/database";
import { requireRole } from "@/lib/auth";
import { buildLastMileDelivery, resolveProduceProfile } from "@/lib/sri-lanka-data";
import { DistrictHubKey } from "@/lib/types";

export const dynamic = "force-dynamic";

interface CartItemPayload {
  orderType: "FRESH_FLASH" | "AUTO_RESCUE" | "VALUE_ADDED";
  itemId: string;
  quantity: number;
}

function processSingleItemOrder(
  item: CartItemPayload,
  customerName: string,
  districtHub: DistrictHubKey,
  cyclePhase: string
) {
  if (
    item.orderType === "FRESH_FLASH" &&
    cyclePhase !== "PRICING_OPEN" &&
    cyclePhase !== "EVENING_INTAKE"
  ) {
    throw new Error(
      "Fresh Flash window (8 PM - 12 AM) is locked for this cycle. Value-Added goods remain open 24/7, or Reset Cycle in VIKI Supervisor."
    );
  }

  const quantity = Math.max(1, Math.min(500, Number(item.quantity) || 1));

  if (item.orderType === "VALUE_ADDED") {
    const vaProducts = getValueAddedProducts();
    const product = vaProducts.find((p) => p.id === item.itemId);
    if (!product) throw new Error(`Value-added product ${item.itemId} not found`);

    const qty = Math.min(quantity, Math.max(1, product.stockPacks));
    product.stockPacks = Math.max(0, product.stockPacks - qty);
    saveValueAddedProduct(product);

    const totalLkr = qty * product.priceLkr;
    const farmerShareLkr = Math.round(
      (totalLkr * product.farmerRevenueSharePct) / 100
    );
    const traditionalRetailLkr = Math.round(totalLkr * 1.28);
    const co2SavedKg = Number(
      (qty * product.rawSurplusRescuedKgPerPack * 0.9).toFixed(1)
    );

    const nowIso = new Date().toISOString();
    const shortCode = Math.random().toString(36).slice(2, 6).toUpperCase();
    saveOrder({
      id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      trackingCode: `F2T-ORD-${shortCode}`,
      customerName,
      districtHub,
      orderType: "VALUE_ADDED",
      itemId: product.id,
      itemName: `${product.name} (${product.packWeightGrams}g)`,
      quantity: qty,
      unitLabel: "packs",
      unitPriceLkr: product.priceLkr,
      totalLkr,
      farmerShareLkr,
      traditionalRetailLkr,
      co2SavedKg,
      assignedLorryId: null,
      assignedLorryPlate: null,
      etaWindow: "Tomorrow 2:00 PM – 5:00 PM (< 6 PM SLA)",
      latestNotification: `Order confirmed at ${districtHub} Hub. Queued for tomorrow's packing wave.`,
      lastMile: buildLastMileDelivery(districtHub, Math.floor(Math.random() * 3)),
      status: "CONFIRMED",
      trackingEvents: [
        {
          timestamp: nowIso,
          stage: "CONFIRMED",
          location: `${districtHub} Value-Added Stock`,
          note: `Confirmed ${qty} pack(s) of ${product.name}; queued for ${districtHub} hub dispatch`,
          actor: "F2T Market",
        },
      ],
      createdAt: nowIso,
    });
    return;
  }

  const batches = getBatches();
  const batch = batches.find((b) => b.id === item.itemId);
  if (!batch) throw new Error(`Harvest batch ${item.itemId} not found`);

  const availableFreshKg = Math.max(0, batch.gradeAKg - batch.orderedKg);
  if (availableFreshKg <= 0) {
    throw new Error(`Fresh stock for ${batch.cropLabel} is fully booked!`);
  }

  const orderedQty = Math.min(quantity, availableFreshKg);
  batch.orderedKg += orderedQty;
  saveBatch(batch);

  const profile = resolveProduceProfile({
    cropKey: batch.cropKey,
    cropLabel: batch.cropLabel,
    category: batch.category,
    unitLabel: batch.unitLabel,
  });

  const totalLkr = orderedQty * batch.fairPricePerKg;
  const farmerShareLkr = orderedQty * batch.farmerPayoutPerKg;
  const traditionalRetailLkr = orderedQty * batch.traditionalRetailPrice;
  const co2SavedKg = Number((orderedQty * profile.co2KgPerFreshKg).toFixed(1));

  const nowIso = new Date().toISOString();
  const shortCode = Math.random().toString(36).slice(2, 6).toUpperCase();
  saveOrder({
    id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    trackingCode: `F2T-ORD-${shortCode}`,
    customerName,
    districtHub,
    orderType: item.orderType,
    itemId: batch.id,
    itemName: `${batch.cropLabel} (Fresh Direct)`,
    quantity: orderedQty,
    unitLabel: batch.unitLabel,
    unitPriceLkr: batch.fairPricePerKg,
    totalLkr,
    farmerShareLkr,
    traditionalRetailLkr,
    co2SavedKg,
    assignedLorryId: batch.assignedLorryId,
    assignedLorryPlate: null,
    etaWindow: "Tomorrow 3:30 PM – 5:45 PM (< 6 PM SLA)",
    latestNotification: `Order confirmed from ${batch.farmerName} (${batch.region}). Awaiting 12:00 AM lorry match.`,
    lastMile: buildLastMileDelivery(districtHub, Math.floor(Math.random() * 3)),
    status: "CONFIRMED",
    trackingEvents: [
      {
        timestamp: nowIso,
        stage: "CONFIRMED",
        location: `${batch.region} → ${districtHub} Hub`,
        note: `Reserved ${orderedQty} ${batch.unitLabel} ${batch.cropLabel} from ${batch.farmerName}; awaiting 12:00 AM backhaul lorry match`,
        actor: "F2T Market",
      },
    ],
    createdAt: nowIso,
  });
}

export async function POST(request: Request) {
  const auth = await requireRole(["CONSUMER", "ADMIN"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = (await request.json()) as {
      action?: "PLACE_ORDER" | "PLACE_CART_ORDER" | "TOGGLE_AUTO_RESCUE";
      autoRescueEnabled?: boolean;
      orderType?: "FRESH_FLASH" | "AUTO_RESCUE" | "VALUE_ADDED";
      itemId?: string;
      quantity?: number;
      items?: CartItemPayload[];
      customerName?: string;
      districtHub?: DistrictHubKey;
    };

    if (body.action === "TOGGLE_AUTO_RESCUE") {
      setMeta("auto_rescue_enabled", body.autoRescueEnabled ? "true" : "false");
      return NextResponse.json({ snapshot: getSystemSnapshot(auth.user) });
    }

    const cyclePhase = getMeta("cycle_phase", "PRICING_OPEN");
    const customerName = body.customerName?.trim() || auth.user.name || "Colombo Household Buyer";
    const districtHub: DistrictHubKey = body.districtHub || "COLOMBO";

    if (body.action === "PLACE_CART_ORDER" && Array.isArray(body.items)) {
      if (body.items.length === 0) {
        return NextResponse.json(
          { error: "Your cart is empty" },
          { status: 400 }
        );
      }
      for (const item of body.items) {
        processSingleItemOrder(item, customerName, districtHub, cyclePhase);
      }
      return NextResponse.json({ snapshot: getSystemSnapshot(auth.user) });
    }

    if (!body.itemId) {
      return NextResponse.json({ error: "Missing itemId" }, { status: 400 });
    }

    processSingleItemOrder(
      {
        orderType: body.orderType || "FRESH_FLASH",
        itemId: body.itemId,
        quantity: Number(body.quantity) || 5,
      },
      customerName,
      districtHub,
      cyclePhase
    );

    return NextResponse.json({ snapshot: getSystemSnapshot(auth.user) });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Failed to place order";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
