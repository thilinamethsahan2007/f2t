import {
  CropProfile,
  DistrictHub,
  ProcessingUnitType,
  ProduceCategory,
  RegionNode,
} from "./types";

export const SRI_LANKA_REGIONS: RegionNode[] = [
  {
    key: "DAMBULLA",
    name: "Dambulla",
    sinhalaName: "දඹුල්ල",
    tamilName: "தம்புள்ளை",
    specialtyCrops: ["Tomatoes", "Brinjal", "Red Onions", "Dairy"],
    processingCenterName: "Dambulla Co-op Solar Dehydration & Cold Hub",
    processingCapabilities: [
      "SOLAR_DEHYDRATOR",
      "PULP_JAM_KETTLE",
      "CHILL_DAIRY_CULTURE",
    ],
    distanceToHubKm: { COLOMBO: 148, KANDY: 72, GALLE: 262 },
    mapX: 54,
    mapY: 42,
  },
  {
    key: "EMBILIPITIYA",
    name: "Embilipitiya",
    sinhalaName: "ඇඹිලිපිටිය",
    tamilName: "எம்பிலிபிட்டியா",
    specialtyCrops: ["Embul Banana", "Papaya", "Buffalo Curd"],
    processingCenterName: "Uda Walawe Farmer Chip, Curd & Drying Collective",
    processingCapabilities: [
      "BATCH_CHIP_FRYER",
      "SOLAR_DEHYDRATOR",
      "CHILL_DAIRY_CULTURE",
    ],
    distanceToHubKm: { COLOMBO: 168, KANDY: 165, GALLE: 112 },
    mapX: 56,
    mapY: 76,
  },
  {
    key: "JAFFNA",
    name: "Jaffna",
    sinhalaName: "යාපනය",
    tamilName: "யாழ்ப்பாணம்",
    specialtyCrops: ["Karthakolomban Mango", "Red Onions", "Lagoon Fish"],
    processingCenterName: "Valikamam Solar Mango, Preserve & Dry-Cure Unit",
    processingCapabilities: [
      "SOLAR_DEHYDRATOR",
      "PULP_JAM_KETTLE",
      "SMOKE_DRY_UNIT",
    ],
    distanceToHubKm: { COLOMBO: 398, KANDY: 318, GALLE: 515 },
    mapX: 38,
    mapY: 11,
  },
  {
    key: "NUWARA_ELIYA",
    name: "Nuwara Eliya",
    sinhalaName: "නුවරඑළිය",
    tamilName: "நுவரெலியா",
    specialtyCrops: ["Carrots", "Leeks", "Strawberries", "Fresh Cow Milk"],
    processingCenterName: "Kandapola Cool-Zone Dairy, Preserve & Drying Hub",
    processingCapabilities: [
      "PULP_JAM_KETTLE",
      "SOLAR_DEHYDRATOR",
      "CHILL_DAIRY_CULTURE",
    ],
    distanceToHubKm: { COLOMBO: 166, KANDY: 76, GALLE: 238 },
    mapX: 52,
    mapY: 61,
  },
  {
    key: "MONARAGALA",
    name: "Monaragala",
    sinhalaName: "මොණරාගල",
    tamilName: "மொனராகலை",
    specialtyCrops: ["Red Lady Papaya", "Lime", "Free-Range Poultry & Eggs"],
    processingCenterName: "Wellawaya Farmer Solar Dehydration & Processing Unit",
    processingCapabilities: [
      "SOLAR_DEHYDRATOR",
      "PULP_JAM_KETTLE",
      "SMOKE_DRY_UNIT",
    ],
    distanceToHubKm: { COLOMBO: 254, KANDY: 164, GALLE: 196 },
    mapX: 72,
    mapY: 66,
  },
];

export const DISTRICT_HUBS: DistrictHub[] = [
  {
    key: "COLOMBO",
    name: "Colombo Central Hub",
    populationWeight: 0.56,
    lat: 6.9062,
    lng: 79.8768,
    mapX: 28,
    mapY: 68,
  },
  {
    key: "KANDY",
    name: "Kandy Regional Hub",
    populationWeight: 0.26,
    lat: 7.2906,
    lng: 80.6337,
    mapX: 48,
    mapY: 53,
  },
  {
    key: "GALLE",
    name: "Galle Southern Hub",
    populationWeight: 0.18,
    lat: 6.0535,
    lng: 80.221,
    mapX: 36,
    mapY: 89,
  },
];

export const HUB_SAMPLE_DROP_POINTS: Record<
  DistrictHub["key"],
  Array<{ addressLabel: string; lat: number; lng: number }>
> = {
  COLOMBO: [
    { addressLabel: "Nawala Road, Rajagiriya", lat: 6.8986, lng: 79.8935 },
    { addressLabel: "High Level Rd, Nugegoda", lat: 6.8649, lng: 79.8997 },
    { addressLabel: "Galle Rd, Dehiwala", lat: 6.8511, lng: 79.8659 },
  ],
  KANDY: [
    { addressLabel: "Peradeniya Rd, Kandy", lat: 7.2699, lng: 80.5938 },
    { addressLabel: "Katugastota Town, Kandy", lat: 7.3338, lng: 80.6256 },
  ],
  GALLE: [
    { addressLabel: "Yaddehimulla Rd, Unawatuna", lat: 6.0174, lng: 80.2489 },
    { addressLabel: "Labuduwa Rd, Karapitiya", lat: 6.0663, lng: 80.2266 },
  ],
};

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}

export function buildLastMileDelivery(
  hubKey: DistrictHub["key"],
  seedIdx = 0
) {
  const hub = DISTRICT_HUBS.find((h) => h.key === hubKey) ?? DISTRICT_HUBS[0];
  const drops = HUB_SAMPLE_DROP_POINTS[hub.key];
  const drop = drops[seedIdx % drops.length];
  const distKm = Math.max(1.2, haversineKm(hub.lat, hub.lng, drop.lat, drop.lng));

  const couriers: Record<DistrictHub["key"], { name: string; phone: string; vehicle: string }> = {
    COLOMBO: { name: "Kasun Madushanka", phone: "+94 77 312 6604", vehicle: "Electric Cargo Van · WP BAA-9214" },
    KANDY: { name: "Thilina Rathnayake", phone: "+94 71 804 2219", vehicle: "Mini Refrigerated Van · CP CAA-4410" },
    GALLE: { name: "Nadeesha Lakmal", phone: "+94 76 502 1833", vehicle: "Eco Delivery Van · SP DAA-7120" },
  };
  const courier = couriers[hub.key];

  return {
    courierName: courier.name,
    courierPhone: courier.phone,
    courierVehicle: courier.vehicle,
    hubLat: hub.lat,
    hubLng: hub.lng,
    customerAddress: drop.addressLabel,
    customerLat: drop.lat,
    customerLng: drop.lng,
    currentLat: hub.lat,
    currentLng: hub.lng,
    progressPct: 0,
    distanceRemainingKm: distKm,
    etaMinutes: Math.max(6, Math.round(distKm * 3.8)),
  };
}

export const CROP_PROFILES: CropProfile[] = [
  {
    cropKey: "banana_embul",
    cropLabel: "Embul Banana",
    category: "FRUIT",
    unitLabel: "kg",
    defaultVariety: "Sri Lankan Embul (ඇඹුල් කෙසෙල්)",
    farmerCostFloorLkr: 95,
    traditionalFarmgateLkr: 65,
    traditionalRetailLkr: 240,
    baselineDailyDemandKg: 420,
    priceElasticity: 1.25,
    shelfLifeHoursFresh: 64,
    valueAddedProductName: "Crispy Spiced Embul Banana Chips",
    valueAddedUnitType: "BATCH_CHIP_FRYER",
    conversionYieldRatio: 0.25,
    processingCostPerRawKgLkr: 48,
    valueAddedRetailPerPackLkr: 360,
    packWeightGrams: 150,
    co2KgPerFreshKg: 0.86,
  },
  {
    cropKey: "mango_karthakolomban",
    cropLabel: "Karthakolomban Mango",
    category: "FRUIT",
    unitLabel: "kg",
    defaultVariety: "Jaffna Karthakolomban (කර්තකොලොම්බන්)",
    farmerCostFloorLkr: 155,
    traditionalFarmgateLkr: 110,
    traditionalRetailLkr: 420,
    baselineDailyDemandKg: 280,
    priceElasticity: 1.15,
    shelfLifeHoursFresh: 72,
    valueAddedProductName: "Sun-Dried Jaffna Mango Strips",
    valueAddedUnitType: "SOLAR_DEHYDRATOR",
    conversionYieldRatio: 0.16,
    processingCostPerRawKgLkr: 54,
    valueAddedRetailPerPackLkr: 490,
    packWeightGrams: 100,
    co2KgPerFreshKg: 0.94,
  },
  {
    cropKey: "tomato_dambulla",
    cropLabel: "Salad Tomato",
    category: "VEGETABLE",
    unitLabel: "kg",
    defaultVariety: "Dambulla Thilina Tomato",
    farmerCostFloorLkr: 115,
    traditionalFarmgateLkr: 70,
    traditionalRetailLkr: 320,
    baselineDailyDemandKg: 510,
    priceElasticity: 1.35,
    shelfLifeHoursFresh: 48,
    valueAddedProductName: "Artisan Tomato & Chilli Chutney Jam",
    valueAddedUnitType: "PULP_JAM_KETTLE",
    conversionYieldRatio: 0.42,
    processingCostPerRawKgLkr: 62,
    valueAddedRetailPerPackLkr: 440,
    packWeightGrams: 250,
    co2KgPerFreshKg: 1.1,
  },
  {
    cropKey: "carrot_nuwara_eliya",
    cropLabel: "Upcountry Carrot",
    category: "VEGETABLE",
    unitLabel: "kg",
    defaultVariety: "Nuwara Eliya New Kuroda",
    farmerCostFloorLkr: 170,
    traditionalFarmgateLkr: 130,
    traditionalRetailLkr: 460,
    baselineDailyDemandKg: 390,
    priceElasticity: 1.05,
    shelfLifeHoursFresh: 110,
    valueAddedProductName: "Dehydrated Soup & Curry Carrot Flakes",
    valueAddedUnitType: "SOLAR_DEHYDRATOR",
    conversionYieldRatio: 0.13,
    processingCostPerRawKgLkr: 40,
    valueAddedRetailPerPackLkr: 340,
    packWeightGrams: 100,
    co2KgPerFreshKg: 0.72,
  },
  {
    cropKey: "fresh_cow_milk",
    cropLabel: "Fresh Farm Cow Milk",
    category: "LIVESTOCK_DAIRY",
    unitLabel: "L",
    defaultVariety: "Upcountry Pasture A2 Raw Milk",
    farmerCostFloorLkr: 165,
    traditionalFarmgateLkr: 130,
    traditionalRetailLkr: 380,
    baselineDailyDemandKg: 350,
    priceElasticity: 1.1,
    shelfLifeHoursFresh: 20,
    valueAddedProductName: "Artisan Clay-Pot Curd & Cultured Ghee",
    valueAddedUnitType: "CHILL_DAIRY_CULTURE",
    conversionYieldRatio: 0.65,
    processingCostPerRawKgLkr: 55,
    valueAddedRetailPerPackLkr: 520,
    packWeightGrams: 400,
    co2KgPerFreshKg: 2.4,
  },
  {
    cropKey: "free_range_eggs",
    cropLabel: "Free-Range Village Eggs",
    category: "LIVESTOCK_DAIRY",
    unitLabel: "trays",
    defaultVariety: "Village Brown Pasture Eggs (30-egg tray)",
    farmerCostFloorLkr: 980,
    traditionalFarmgateLkr: 840,
    traditionalRetailLkr: 1450,
    baselineDailyDemandKg: 240,
    priceElasticity: 0.95,
    shelfLifeHoursFresh: 168,
    valueAddedProductName: "Spiced Brine Pickled Eggs & Bakery Mix",
    valueAddedUnitType: "CHILL_DAIRY_CULTURE",
    conversionYieldRatio: 0.88,
    processingCostPerRawKgLkr: 110,
    valueAddedRetailPerPackLkr: 650,
    packWeightGrams: 450,
    co2KgPerFreshKg: 1.8,
  },
];

export const CATEGORY_BASELINE: Record<
  ProduceCategory,
  Omit<CropProfile, "cropKey" | "cropLabel" | "defaultVariety">
> = {
  VEGETABLE: {
    category: "VEGETABLE",
    unitLabel: "kg",
    farmerCostFloorLkr: 130,
    traditionalFarmgateLkr: 85,
    traditionalRetailLkr: 340,
    baselineDailyDemandKg: 380,
    priceElasticity: 1.2,
    shelfLifeHoursFresh: 64,
    valueAddedProductName: "Solar-Dehydrated Vegetable Curry Mix",
    valueAddedUnitType: "SOLAR_DEHYDRATOR",
    conversionYieldRatio: 0.16,
    processingCostPerRawKgLkr: 46,
    valueAddedRetailPerPackLkr: 380,
    packWeightGrams: 120,
    co2KgPerFreshKg: 0.9,
  },
  FRUIT: {
    category: "FRUIT",
    unitLabel: "kg",
    farmerCostFloorLkr: 140,
    traditionalFarmgateLkr: 95,
    traditionalRetailLkr: 360,
    baselineDailyDemandKg: 320,
    priceElasticity: 1.25,
    shelfLifeHoursFresh: 56,
    valueAddedProductName: "Sun-Dried Fruit Strips & Natural Jam",
    valueAddedUnitType: "SOLAR_DEHYDRATOR",
    conversionYieldRatio: 0.2,
    processingCostPerRawKgLkr: 50,
    valueAddedRetailPerPackLkr: 430,
    packWeightGrams: 125,
    co2KgPerFreshKg: 0.92,
  },
  LIVESTOCK_DAIRY: {
    category: "LIVESTOCK_DAIRY",
    unitLabel: "kg",
    farmerCostFloorLkr: 320,
    traditionalFarmgateLkr: 240,
    traditionalRetailLkr: 690,
    baselineDailyDemandKg: 260,
    priceElasticity: 1.05,
    shelfLifeHoursFresh: 28,
    valueAddedProductName: "Hygienic Chilled Cultured / Smoked Preserve",
    valueAddedUnitType: "CHILL_DAIRY_CULTURE",
    conversionYieldRatio: 0.55,
    processingCostPerRawKgLkr: 75,
    valueAddedRetailPerPackLkr: 580,
    packWeightGrams: 250,
    co2KgPerFreshKg: 2.6,
  },
};

export function slugifyProduceKey(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned || "custom_produce";
}

export function getCropProfile(cropKey: string): CropProfile {
  return (
    CROP_PROFILES.find((c) => c.cropKey === cropKey) ?? CROP_PROFILES[0]
  );
}

/**
 * Resolves economics for ANY arbitrary vegetable, fruit, or livestock/dairy item,
 * matching known catalog items first and otherwise synthesizing from category + AI estimates.
 */
export function resolveProduceProfile(opts: {
  cropKey?: string;
  cropLabel?: string;
  category?: ProduceCategory;
  unitLabel?: string;
  farmerCostFloorLkr?: number;
  traditionalFarmgateLkr?: number;
  traditionalRetailLkr?: number;
  shelfLifeHours?: number;
  valueAddedProductName?: string;
  valueAddedUnitType?: ProcessingUnitType;
}): CropProfile {
  const exact = CROP_PROFILES.find(
    (c) =>
      (opts.cropKey && c.cropKey === opts.cropKey) ||
      (opts.cropLabel &&
        c.cropLabel.toLowerCase() === opts.cropLabel.trim().toLowerCase())
  );
  if (exact) return exact;

  const category: ProduceCategory = opts.category ?? "VEGETABLE";
  const base = CATEGORY_BASELINE[category];
  const label = opts.cropLabel?.trim() || "Farm Harvest";
  const unitLabel = opts.unitLabel?.trim() || base.unitLabel;

  const farmerCostFloorLkr =
    opts.farmerCostFloorLkr && opts.farmerCostFloorLkr > 0
      ? Math.round(opts.farmerCostFloorLkr)
      : base.farmerCostFloorLkr;

  const traditionalFarmgateLkr =
    opts.traditionalFarmgateLkr && opts.traditionalFarmgateLkr > 0
      ? Math.round(opts.traditionalFarmgateLkr)
      : Math.round(farmerCostFloorLkr * 0.78);

  const traditionalRetailLkr =
    opts.traditionalRetailLkr && opts.traditionalRetailLkr > farmerCostFloorLkr
      ? Math.round(opts.traditionalRetailLkr)
      : Math.round(farmerCostFloorLkr * 2.4);

  return {
    cropKey: opts.cropKey || slugifyProduceKey(label),
    cropLabel: label,
    category,
    unitLabel,
    defaultVariety: `Sri Lankan Regional ${label}`,
    farmerCostFloorLkr,
    traditionalFarmgateLkr,
    traditionalRetailLkr,
    baselineDailyDemandKg: base.baselineDailyDemandKg,
    priceElasticity: base.priceElasticity,
    shelfLifeHoursFresh: opts.shelfLifeHours || base.shelfLifeHoursFresh,
    valueAddedProductName:
      opts.valueAddedProductName ||
      (category === "LIVESTOCK_DAIRY"
        ? `Regional Artisan ${label} Preserve / Cultured Pack`
        : `Regional Sun-Dried / Processed ${label}`),
    valueAddedUnitType: opts.valueAddedUnitType || base.valueAddedUnitType,
    conversionYieldRatio: base.conversionYieldRatio,
    processingCostPerRawKgLkr: base.processingCostPerRawKgLkr,
    valueAddedRetailPerPackLkr: Math.max(
      base.valueAddedRetailPerPackLkr,
      Math.round(farmerCostFloorLkr * 2.2)
    ),
    packWeightGrams: base.packWeightGrams,
    co2KgPerFreshKg: base.co2KgPerFreshKg,
  };
}

export function getRegionNode(regionKey: string): RegionNode {
  return (
    SRI_LANKA_REGIONS.find((r) => r.key === regionKey) ?? SRI_LANKA_REGIONS[0]
  );
}
