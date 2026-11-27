export type CyclePhase =
  | "EVENING_INTAKE"
  | "PRICING_OPEN"
  | "MIDNIGHT_RECONCILE"
  | "MORNING_TRANSIT"
  | "EVENING_DELIVERED";

export type RegionKey =
  | "DAMBULLA"
  | "EMBILIPITIYA"
  | "JAFFNA"
  | "NUWARA_ELIYA"
  | "MONARAGALA";

export type DistrictHubKey = "COLOMBO" | "KANDY" | "GALLE";

export type ProduceCategory = "VEGETABLE" | "FRUIT" | "LIVESTOCK_DAIRY";

export type ProcessingUnitType =
  | "SOLAR_DEHYDRATOR"
  | "BATCH_CHIP_FRYER"
  | "PULP_JAM_KETTLE"
  | "CHILL_DAIRY_CULTURE"
  | "SMOKE_DRY_UNIT";

export interface RegionNode {
  key: RegionKey;
  name: string;
  sinhalaName: string;
  tamilName: string;
  specialtyCrops: string[];
  processingCenterName: string;
  processingCapabilities: ProcessingUnitType[];
  distanceToHubKm: Record<DistrictHubKey, number>;
  mapX: number;
  mapY: number;
}

export interface DistrictHub {
  key: DistrictHubKey;
  name: string;
  populationWeight: number;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
}

export interface CropProfile {
  cropKey: string;
  cropLabel: string;
  category: ProduceCategory;
  unitLabel: string;
  defaultVariety: string;
  farmerCostFloorLkr: number;
  traditionalFarmgateLkr: number;
  traditionalRetailLkr: number;
  baselineDailyDemandKg: number;
  priceElasticity: number;
  shelfLifeHoursFresh: number;
  valueAddedProductName: string;
  valueAddedUnitType: ProcessingUnitType;
  conversionYieldRatio: number;
  processingCostPerRawKgLkr: number;
  valueAddedRetailPerPackLkr: number;
  packWeightGrams: number;
  co2KgPerFreshKg: number;
}

export interface HarvestAiAnalysis {
  cropKey: string;
  cropLabel: string;
  category: ProduceCategory;
  unitLabel: string;
  variety: string;
  confidence: number;
  gradeAPercent: number;
  gradeBPercent: number;
  ripenessPercent: number;
  shelfLifeHours: number;
  defectsDetected: string[];
  recommendedAction:
    | "FRESH_PRIORITY"
    | "SPLIT_FRESH_AND_PROCESS"
    | "IMMEDIATE_PROCESSING";
  suggestedValueAddedProduct: string;
  suggestedProcessingUnitType: ProcessingUnitType;
  estimatedFarmerCostFloorLkr: number;
  estimatedTraditionalFarmgateLkr: number;
  estimatedTraditionalRetailLkr: number;
  farmerSummaryEn: string;
  farmerSummaryLocalized: string;
  usedGemini: boolean;
}

export interface HarvestBatch {
  id: string;
  farmerName: string;
  farmerPhone: string;
  region: RegionKey;
  cropKey: string;
  cropLabel: string;
  category: ProduceCategory;
  unitLabel: string;
  variety: string;
  totalKg: number;
  gradeAKg: number;
  gradeBKg: number;
  ripenessPercent: number;
  shelfLifeHours: number;
  farmerNote: string;
  imageDataUrl: string | null;
  aiAnalysis: HarvestAiAnalysis;
  predictedDemandKg: number;
  fairPricePerKg: number;
  farmerPayoutPerKg: number;
  traditionalFarmPrice: number;
  traditionalRetailPrice: number;
  orderedKg: number;
  divertedProcessingKg: number;
  assignedLorryId: string | null;
  assignedHub: DistrictHubKey;
  status:
    | "UPLOADED"
    | "PRICED"
    | "ALLOCATED_FRESH"
    | "DIVERTED_PROCESSING"
    | "IN_TRANSIT"
    | "COMPLETED";
  createdAt: string;
}

export interface ValueAddedProduct {
  id: string;
  region: RegionKey;
  cropKey: string;
  category: ProduceCategory;
  name: string;
  producerCoop: string;
  description: string;
  packWeightGrams: number;
  priceLkr: number;
  farmerRevenueSharePct: number;
  stockPacks: number;
  shelfLifeMonths: number;
  rawSurplusRescuedKgPerPack: number;
  qcVerified: boolean;
}

export interface TrackingEvent {
  timestamp: string;
  stage: string;
  location: string;
  note: string;
  actor: string;
}

export type OrderTrackingStatus =
  | "CONFIRMED"
  | "IN_TRANSIT_TO_HUB"
  | "PACKED_AT_HUB"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED";

export interface CustomerDeliveryPoint {
  addressLabel: string;
  lat: number;
  lng: number;
}

export interface LastMileDelivery {
  courierName: string;
  courierPhone: string;
  courierVehicle: string;
  hubLat: number;
  hubLng: number;
  customerAddress: string;
  customerLat: number;
  customerLng: number;
  currentLat: number;
  currentLng: number;
  progressPct: number;
  distanceRemainingKm: number;
  etaMinutes: number;
}

export interface CustomerOrder {
  id: string;
  trackingCode: string;
  customerName: string;
  districtHub: DistrictHubKey;
  orderType: "FRESH_FLASH" | "AUTO_RESCUE" | "VALUE_ADDED";
  itemId: string;
  itemName: string;
  quantity: number;
  unitLabel: string;
  unitPriceLkr: number;
  totalLkr: number;
  farmerShareLkr: number;
  traditionalRetailLkr: number;
  co2SavedKg: number;
  assignedLorryId: string | null;
  assignedLorryPlate: string | null;
  etaWindow: string;
  latestNotification: string;
  lastMile: LastMileDelivery;
  status: OrderTrackingStatus;
  trackingEvents: TrackingEvent[];
  createdAt: string;
}

export interface ProcessingSop {
  productName: string;
  unitType: ProcessingUnitType;
  language: "en" | "si" | "ta";
  rawInputKg: number;
  unitLabel: string;
  expectedOutputKg: number;
  expectedPacks: number;
  projectedGrossLkr: number;
  processingCostLkr: number;
  projectedFarmerNetLkr: number;
  rawGlutAlternativeLkr: number;
  profitUpliftPct: number;
  steps: string[];
  hygieneChecklist: string[];
  targetParams: string;
  usedGemini: boolean;
}

export interface ProcessingJob {
  id: string;
  batchId: string;
  farmerName: string;
  region: RegionKey;
  category: ProduceCategory;
  unitLabel: string;
  cropLabel: string;
  rawSurplusKg: number;
  targetProductName: string;
  unitType: ProcessingUnitType;
  expectedOutputKg: number;
  projectedFarmerNetLkr: number;
  rawGlutAlternativeLkr: number;
  status: "QUEUED" | "IN_PROGRESS" | "QC_VERIFIED";
  qcScore: number | null;
  qcNotes: string | null;
  sop: ProcessingSop | null;
  createdAt: string;
}

export interface BackhaulLorry {
  id: string;
  driverName: string;
  plateNumber: string;
  vehicleType: "COVERED_CHILL" | "VENTILATED_CANVAS" | "BOX_VAN";
  originRegion: RegionKey;
  destinationHub: DistrictHubKey;
  isBackhaul: boolean;
  originalCargoNote: string;
  capacityKg: number;
  assignedLoadKg: number;
  departureWindow: string;
  detourKm: number;
  co2AvoidedKg: number;
  currentCheckpoint: string;
  routeProgressPct: number;
  etaText: string;
  checkpoints: TrackingEvent[];
  status: "AVAILABLE" | "MATCHED" | "IN_TRANSIT" | "ARRIVED_HUB";
}

export type AiLogCategory =
  | "VISION_GRADING"
  | "STATS_PRICING"
  | "SURPLUS_DIVERSION"
  | "BACKHAUL_MATCH"
  | "GUARDRAIL"
  | "SOP_COPILOT"
  | "CYCLE_ORCHESTRATION";

export interface AiDecisionLog {
  id: string;
  phase: CyclePhase;
  category: AiLogCategory;
  title: string;
  reasoning: string;
  metricsSummary: string;
  usedGemini: boolean;
  createdAt: string;
}

export interface SustainabilityKpis {
  totalHarvestKg: number;
  freshMatchedKg: number;
  surplusDivertedKg: number;
  totalWastePreventedKg: number;
  wastePreventionRatePct: number;
  co2AvoidedKg: number;
  emptyLorryKmEliminated: number;
  extraFarmerIncomeLkr: number;
  avgFarmerSharePct: number;
  avgConsumerSavingsPct: number;
}

export type UserRole = "FARMER" | "CONSUMER" | "LOGISTICS" | "ADMIN";

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  regionOrHub: string;
  verified: boolean;
  active: boolean;
  createdAt: string;
}

export interface F2TSystemSnapshot {
  cyclePhase: CyclePhase;
  autoRescueEnabled: boolean;
  weatherAlertNote: string;
  geminiConfigured: boolean;
  geminiModel: string;
  currentUser: UserAccount | null;
  regions: RegionNode[];
  hubs: DistrictHub[];
  cropProfiles: CropProfile[];
  batches: HarvestBatch[];
  orders: CustomerOrder[];
  valueAddedProducts: ValueAddedProduct[];
  processingJobs: ProcessingJob[];
  lorries: BackhaulLorry[];
  aiLogs: AiDecisionLog[];
  kpis: SustainabilityKpis;
}
