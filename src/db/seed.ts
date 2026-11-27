import { hashPassword } from "@/lib/password";
import { computeStatisticalDemandAndPrice } from "@/lib/stats/demand-pricing";
import { buildLastMileDelivery, getCropProfile } from "@/lib/sri-lanka-data";
import {
  AiDecisionLog,
  BackhaulLorry,
  CustomerOrder,
  HarvestBatch,
  ProcessingJob,
  UserAccount,
  ValueAddedProduct,
} from "@/lib/types";

export interface StoredUserRecord extends UserAccount {
  passwordHash: string;
}

export function buildSeedUsers(now: string): StoredUserRecord[] {
  const demoPass = hashPassword("demo123");
  return [
    {
      id: "usr-farmer-1",
      name: "Kamal Perera",
      email: "kamal@f2t.lk",
      phone: "+94 77 412 8890",
      role: "FARMER",
      regionOrHub: "EMBILIPITIYA",
      verified: true,
      active: true,
      passwordHash: demoPass,
      createdAt: now,
    },
    {
      id: "usr-consumer-1",
      name: "Anushka Fernando",
      email: "anushka@f2t.lk",
      phone: "+94 77 204 5511",
      role: "CONSUMER",
      regionOrHub: "COLOMBO",
      verified: true,
      active: true,
      passwordHash: demoPass,
      createdAt: now,
    },
    {
      id: "usr-logistics-1",
      name: "Ruwan Silva (Backhaul Fleet & Hub)",
      email: "ruwan@f2t.lk",
      phone: "+94 71 889 3201",
      role: "LOGISTICS",
      regionOrHub: "EMBILIPITIYA → COLOMBO",
      verified: true,
      active: true,
      passwordHash: demoPass,
      createdAt: now,
    },
    {
      id: "usr-admin-1",
      name: "Haritha Admin (Moderator)",
      email: "admin@f2t.lk",
      phone: "+94 11 255 0100",
      role: "ADMIN",
      regionOrHub: "ALL ISLAND",
      verified: true,
      active: true,
      passwordHash: demoPass,
      createdAt: now,
    },
  ];
}

export function buildInitialSeedData() {
  const now = new Date().toISOString();

  const rawSeedBatches = [
    {
      id: "batch-emb-01",
      farmerName: "Kamal Perera",
      farmerPhone: "+94 77 412 8890",
      region: "EMBILIPITIYA" as const,
      cropKey: "banana_embul",
      totalKg: 340,
      gradeAPercent: 72,
      gradeBPercent: 28,
      ripenessPercent: 68,
      shelfLifeHours: 54,
      farmerNote:
        "අද හවස කැපූ ඇඹුල් කෙසෙල් කිලෝ 340යි. සමහර පොකුරු ඉක්මනින් ඉදෙනවා.",
      orderedKg: 185,
      assignedHub: "COLOMBO" as const,
      farmerSummaryEn:
        "340 kg Embul Banana graded: 245 kg firm Grade-A for direct fresh orders, 95 kg fast-ripening Grade-B flagged for regional chip frying.",
      farmerSummaryLocalized:
        "කිලෝ 340ක් වූ ඇඹුල් කෙසෙල් තොගයෙන් 245kg නැවුම් වෙළඳපොළටත්, ඉක්මනින් ඉදෙන 95kg කෙසෙල් චිප්ස් නිෂ්පාදනයටත් වෙන් කරන ලදී.",
    },
    {
      id: "batch-jaf-02",
      farmerName: "Selvamani Rajan",
      farmerPhone: "+94 76 883 1142",
      region: "JAFFNA" as const,
      cropKey: "mango_karthakolomban",
      totalKg: 260,
      gradeAPercent: 65,
      gradeBPercent: 35,
      ripenessPercent: 74,
      shelfLifeHours: 46,
      farmerNote:
        "யாழ்ப்பாண கார்த்தகொலம்பன் மாம்பழம் 260 கிலோ. அதிக அறுவடை காரணமாக விலை குறைந்துள்ளது.",
      orderedKg: 130,
      assignedHub: "COLOMBO" as const,
      farmerSummaryEn:
        "260 kg Jaffna Karthakolomban Mango: 169 kg Grade-A fresh direct, 91 kg peak-ripe Grade-B ideal for Valikamam solar dehydration strips.",
      farmerSummaryLocalized:
        "260 கிலோ மாம்பழத்தில் 169 கிலோ நேரடி விற்பனைக்கும், 91 கிலோ உலர் மாம்பழத் துண்டுகள் தயாரிப்பதற்கும் தரம் பிரிக்கப்பட்டது.",
    },
    {
      id: "batch-dam-03",
      farmerName: "Nimal Bandara",
      farmerPhone: "+94 71 290 4415",
      region: "DAMBULLA" as const,
      cropKey: "tomato_dambulla",
      totalKg: 420,
      gradeAPercent: 78,
      gradeBPercent: 22,
      ripenessPercent: 62,
      shelfLifeHours: 44,
      farmerNote:
        "Dambulla green-house & open field Thilina tomatoes, 420kg picked 5pm.",
      orderedKg: 270,
      assignedHub: "KANDY" as const,
      farmerSummaryEn:
        "420 kg Dambulla Thilina Tomatoes: 328 kg firm Grade-A routed to Kandy/Colombo hubs, 92 kg soft Grade-B queued for tomato chutney jam.",
      farmerSummaryLocalized:
        "දඹුල්ල තක්කාලි කිලෝ 420න් 328kg නැවුම් බෙදාහැරීමටත්, 92kg චට්නි/ජෑම් සැකසීමටත් සුදුසුයි.",
    },
    {
      id: "batch-nwr-04",
      farmerName: "Fathima Nazeer",
      farmerPhone: "+94 75 612 9087",
      region: "NUWARA_ELIYA" as const,
      cropKey: "fresh_cow_milk",
      totalKg: 220,
      gradeAPercent: 70,
      gradeBPercent: 30,
      ripenessPercent: 92,
      shelfLifeHours: 20,
      farmerNote:
        "Evening milking 220L fresh pasture cow milk from Kandapola dairy farm; chilled tank ready.",
      orderedKg: 140,
      assignedHub: "COLOMBO" as const,
      farmerSummaryEn:
        "220 L Fresh Farm Cow Milk: 154 L bottled for chilled direct delivery tomorrow; 66 L diverted to Kandapola Clay-Pot Curd & Ghee hub.",
      farmerSummaryLocalized:
        "නුවරඑළිය නැවුම් එළකිරි ලීටර් 220න් 154L සිසිල් සෘජු බෙදාහැරීමටත්, 66L මුදවපු කිරි සහ ගිතෙල් සැකසුමටත් වෙන් කෙරේ.",
    },
  ];

  const supplyByCrop: Record<string, number> = {};
  for (const b of rawSeedBatches) {
    const gradeA = Math.round((b.totalKg * b.gradeAPercent) / 100);
    supplyByCrop[b.cropKey] = (supplyByCrop[b.cropKey] ?? 0) + gradeA;
  }

  const batches: HarvestBatch[] = rawSeedBatches.map((b) => {
    const crop = getCropProfile(b.cropKey);
    const gradeAKg = Math.round((b.totalKg * b.gradeAPercent) / 100);
    const gradeBKg = b.totalKg - gradeAKg;
    const stats = computeStatisticalDemandAndPrice({
      cropKey: b.cropKey,
      profile: crop,
      totalRegionalSupplyAKg: supplyByCrop[b.cropKey] ?? gradeAKg,
      shelfLifeHours: b.shelfLifeHours,
      weatherAlertNote: "Light evening showers in Western & Sabaragamuwa provinces",
    });

    return {
      id: b.id,
      farmerName: b.farmerName,
      farmerPhone: b.farmerPhone,
      region: b.region,
      cropKey: b.cropKey,
      cropLabel: crop.cropLabel,
      category: crop.category,
      unitLabel: crop.unitLabel,
      variety: crop.defaultVariety,
      totalKg: b.totalKg,
      gradeAKg,
      gradeBKg,
      ripenessPercent: b.ripenessPercent,
      shelfLifeHours: b.shelfLifeHours,
      farmerNote: b.farmerNote,
      imageDataUrl: null,
      aiAnalysis: {
        cropKey: b.cropKey,
        cropLabel: crop.cropLabel,
        category: crop.category,
        unitLabel: crop.unitLabel,
        variety: crop.defaultVariety,
        confidence: 0.96,
        gradeAPercent: b.gradeAPercent,
        gradeBPercent: b.gradeBPercent,
        ripenessPercent: b.ripenessPercent,
        shelfLifeHours: b.shelfLifeHours,
        defectsDetected:
          crop.category === "LIVESTOCK_DAIRY"
            ? ["Cold-chain <24h window", "Chilled backhaul required"]
            : b.gradeBPercent > 25
            ? ["Rapid ripeness cluster", "Minor surface bruising"]
            : ["Minor cosmetic sizing variance"],
        recommendedAction: "SPLIT_FRESH_AND_PROCESS",
        suggestedValueAddedProduct: crop.valueAddedProductName,
        suggestedProcessingUnitType: crop.valueAddedUnitType,
        estimatedFarmerCostFloorLkr: crop.farmerCostFloorLkr,
        estimatedTraditionalFarmgateLkr: crop.traditionalFarmgateLkr,
        estimatedTraditionalRetailLkr: crop.traditionalRetailLkr,
        farmerSummaryEn: b.farmerSummaryEn,
        farmerSummaryLocalized: b.farmerSummaryLocalized,
        usedGemini: false,
      },
      predictedDemandKg: stats.predictedDemandKg,
      fairPricePerKg: stats.fairCustomerPricePerKg,
      farmerPayoutPerKg: stats.farmerPayoutPerKg,
      traditionalFarmPrice: crop.traditionalFarmgateLkr,
      traditionalRetailPrice: crop.traditionalRetailLkr,
      orderedKg: b.orderedKg,
      divertedProcessingKg: 0,
      assignedLorryId: null,
      assignedHub: b.assignedHub,
      status: "PRICED",
      createdAt: now,
    };
  });

  const valueAddedProducts: ValueAddedProduct[] = [
    {
      id: "va-emb-chips",
      region: "EMBILIPITIYA",
      cropKey: "banana_embul",
      category: "FRUIT",
      name: "Crispy Spiced Embul Banana Chips",
      producerCoop: "Uda Walawe Farmer Chip, Curd & Drying Collective",
      description:
        "Batch-fried from rescued Grade-B Embul bananas in pure coconut oil with Sri Lankan chilli & curry leaf dusting.",
      packWeightGrams: 150,
      priceLkr: 360,
      farmerRevenueSharePct: 76,
      stockPacks: 84,
      shelfLifeMonths: 4,
      rawSurplusRescuedKgPerPack: 0.6,
      qcVerified: true,
    },
    {
      id: "va-jaf-mango",
      region: "JAFFNA",
      cropKey: "mango_karthakolomban",
      category: "FRUIT",
      name: "Sun-Dried Jaffna Mango Strips",
      producerCoop: "Valikamam Solar Mango, Preserve & Dry-Cure Unit",
      description:
        "100% no-added-sugar solar-dehydrated Karthakolomban mango ribbons made during northern seasonal gluts.",
      packWeightGrams: 100,
      priceLkr: 490,
      farmerRevenueSharePct: 78,
      stockPacks: 62,
      shelfLifeMonths: 8,
      rawSurplusRescuedKgPerPack: 0.65,
      qcVerified: true,
    },
    {
      id: "va-dam-chutney",
      region: "DAMBULLA",
      cropKey: "tomato_dambulla",
      category: "VEGETABLE",
      name: "Artisan Tomato & Chilli Chutney Jam",
      producerCoop: "Dambulla Co-op Solar Dehydration & Cold Hub",
      description:
        "Slow-simmered ripe Dambulla tomatoes with tamarind, jaggery, and aromatic spices—rescuing overripe field stock.",
      packWeightGrams: 250,
      priceLkr: 440,
      farmerRevenueSharePct: 75,
      stockPacks: 45,
      shelfLifeMonths: 10,
      rawSurplusRescuedKgPerPack: 0.6,
      qcVerified: true,
    },
    {
      id: "va-nwr-curd",
      region: "NUWARA_ELIYA",
      cropKey: "fresh_cow_milk",
      category: "LIVESTOCK_DAIRY",
      name: "Artisan Clay-Pot Curd & Cultured Ghee",
      producerCoop: "Kandapola Cool-Zone Dairy, Preserve & Drying Hub",
      description:
        "Small-batch cultured set curd from surplus evening pasture milk—preserving dairy income without spoilage.",
      packWeightGrams: 400,
      priceLkr: 520,
      farmerRevenueSharePct: 78,
      stockPacks: 48,
      shelfLifeMonths: 1,
      rawSurplusRescuedKgPerPack: 0.6,
      qcVerified: true,
    },
  ];

  const lorries: BackhaulLorry[] = [
    {
      id: "lorry-emb-1",
      driverName: "Ruwan Silva",
      plateNumber: "WP LG-4821",
      vehicleType: "VENTILATED_CANVAS",
      originRegion: "EMBILIPITIYA",
      destinationHub: "COLOMBO",
      isBackhaul: true,
      originalCargoNote: "Delivered hardware supplies from Pettah to Embilipitiya; returning empty to Colombo",
      capacityKg: 1200,
      assignedLoadKg: 0,
      departureWindow: "06:45 AM",
      detourKm: 4,
      co2AvoidedKg: 0,
      currentCheckpoint: "Parked at Embilipitiya Commercial Yard · Ready for 06:45 AM return leg",
      routeProgressPct: 0,
      etaText: "Tomorrow 10:30 AM at Colombo Central Hub",
      checkpoints: [
        {
          timestamp: now,
          stage: "REGISTERED",
          location: "Embilipitiya Collection Zone",
          note: "Registered empty return leg toward Colombo via Ratnapura A4",
          actor: "Ruwan Silva",
        },
      ],
      status: "AVAILABLE",
    },
    {
      id: "lorry-jaf-1",
      driverName: "K. Senthuran",
      plateNumber: "NP LH-9104",
      vehicleType: "BOX_VAN",
      originRegion: "JAFFNA",
      destinationHub: "COLOMBO",
      isBackhaul: true,
      originalCargoNote: "Delivered FMCG retail cargo to Jaffna town; empty return leg along A9",
      capacityKg: 1500,
      assignedLoadKg: 0,
      departureWindow: "05:30 AM",
      detourKm: 6,
      co2AvoidedKg: 0,
      currentCheckpoint: "Awaiting midnight manifest at Jaffna Town",
      routeProgressPct: 0,
      etaText: "Tomorrow 01:15 PM at Colombo Central Hub",
      checkpoints: [
        {
          timestamp: now,
          stage: "REGISTERED",
          location: "Jaffna Valikamam Yard",
          note: "Registered empty return box van along A9 corridor",
          actor: "K. Senthuran",
        },
      ],
      status: "AVAILABLE",
    },
    {
      id: "lorry-dam-1",
      driverName: "Asanka Wijeratne",
      plateNumber: "CP LK-3307",
      vehicleType: "COVERED_CHILL",
      originRegion: "DAMBULLA",
      destinationHub: "KANDY",
      isBackhaul: true,
      originalCargoNote: "Morning courier drop in Dambulla; returning empty to Kandy City",
      capacityKg: 950,
      assignedLoadKg: 0,
      departureWindow: "07:15 AM",
      detourKm: 3,
      co2AvoidedKg: 0,
      currentCheckpoint: "Chilled van standing by near Dambulla Dedicated Centre",
      routeProgressPct: 0,
      etaText: "Tomorrow 09:30 AM at Kandy Regional Hub",
      checkpoints: [
        {
          timestamp: now,
          stage: "REGISTERED",
          location: "Dambulla Collection Point",
          note: "Covered chill return vehicle registered for Kandy A9 leg",
          actor: "Asanka Wijeratne",
        },
      ],
      status: "AVAILABLE",
    },
    {
      id: "lorry-nwr-1",
      driverName: "Pradeep Kumara",
      plateNumber: "CP LM-7742",
      vehicleType: "COVERED_CHILL",
      originRegion: "NUWARA_ELIYA",
      destinationHub: "COLOMBO",
      isBackhaul: false,
      originalCargoNote: "Dedicated F2T chilled dairy & cool-zone cooperative runner",
      capacityKg: 1100,
      assignedLoadKg: 0,
      departureWindow: "06:30 AM",
      detourKm: 0,
      co2AvoidedKg: 0,
      currentCheckpoint: "Pre-chilling tank at Kandapola Dairy Hub (4°C)",
      routeProgressPct: 0,
      etaText: "Tomorrow 11:15 AM at Colombo Central Hub",
      checkpoints: [
        {
          timestamp: now,
          stage: "REGISTERED",
          location: "Kandapola Cool-Zone Hub",
          note: "Dedicated chilled dairy & upcountry produce fleet ready",
          actor: "Pradeep Kumara",
        },
      ],
      status: "AVAILABLE",
    },
    {
      id: "lorry-mon-1",
      driverName: "Saman Kumara",
      plateNumber: "UP LA-5520",
      vehicleType: "VENTILATED_CANVAS",
      originRegion: "MONARAGALA",
      destinationHub: "GALLE",
      isBackhaul: true,
      originalCargoNote: "Delivered agro-equipment to Wellawaya; empty return toward Southern highway",
      capacityKg: 1000,
      assignedLoadKg: 0,
      departureWindow: "06:15 AM",
      detourKm: 7,
      co2AvoidedKg: 0,
      currentCheckpoint: "Standing by at Wellawaya Collection Depot",
      routeProgressPct: 0,
      etaText: "Tomorrow 10:45 AM at Galle Southern Hub",
      checkpoints: [
        {
          timestamp: now,
          stage: "REGISTERED",
          location: "Wellawaya Depot",
          note: "Empty return lorry registered via Mattala–Southern Expressway",
          actor: "Saman Kumara",
        },
      ],
      status: "AVAILABLE",
    },
  ];

  const orders: CustomerOrder[] = [
    {
      id: "ord-101",
      trackingCode: "F2T-ORD-101",
      customerName: "Dilani Jayawardena (Auto-Rescue Household)",
      districtHub: "COLOMBO",
      orderType: "AUTO_RESCUE",
      itemId: "batch-emb-01",
      itemName: "Embul Banana (Fresh Direct)",
      quantity: 12,
      unitLabel: "kg",
      unitPriceLkr: batches[0].fairPricePerKg,
      totalLkr: 12 * batches[0].fairPricePerKg,
      farmerShareLkr: 12 * batches[0].farmerPayoutPerKg,
      traditionalRetailLkr: 12 * batches[0].traditionalRetailPrice,
      co2SavedKg: 10.3,
      assignedLorryId: null,
      assignedLorryPlate: null,
      etaWindow: "Tomorrow 3:30 PM – 5:30 PM (< 6 PM SLA)",
      latestNotification:
        "Order confirmed in tonight's Auto-Rescue Pool. Awaiting 12:00 AM backhaul lorry match.",
      lastMile: buildLastMileDelivery("COLOMBO", 0),
      status: "CONFIRMED",
      trackingEvents: [
        {
          timestamp: now,
          stage: "CONFIRMED",
          location: "F2T Auto-Rescue Pool · Colombo",
          note: "Matched automatically at 8:05 PM; awaiting 12:00 AM backhaul lorry assignment",
          actor: "VIKI-Agri",
        },
      ],
      createdAt: now,
    },
    {
      id: "ord-102",
      trackingCode: "F2T-ORD-102",
      customerName: "Cafe Kandy Heritage (B2B Standing Order)",
      districtHub: "KANDY",
      orderType: "AUTO_RESCUE",
      itemId: "batch-dam-03",
      itemName: "Salad Tomato (Fresh Direct)",
      quantity: 45,
      unitLabel: "kg",
      unitPriceLkr: batches[2].fairPricePerKg,
      totalLkr: 45 * batches[2].fairPricePerKg,
      farmerShareLkr: 45 * batches[2].farmerPayoutPerKg,
      traditionalRetailLkr: 45 * batches[2].traditionalRetailPrice,
      co2SavedKg: 49.5,
      assignedLorryId: null,
      assignedLorryPlate: null,
      etaWindow: "Tomorrow 1:30 PM – 3:30 PM (< 6 PM SLA)",
      latestNotification:
        "Standing restaurant order confirmed. Queued for morning collection from Dambulla.",
      lastMile: buildLastMileDelivery("KANDY", 0),
      status: "CONFIRMED",
      trackingEvents: [
        {
          timestamp: now,
          stage: "CONFIRMED",
          location: "F2T Auto-Rescue Pool · Kandy",
          note: "Standing restaurant allocation confirmed; queued for Dambulla morning pickup",
          actor: "VIKI-Agri",
        },
      ],
      createdAt: now,
    },
    {
      id: "ord-103",
      trackingCode: "F2T-ORD-103",
      customerName: "Tharindu Fernando",
      districtHub: "COLOMBO",
      orderType: "VALUE_ADDED",
      itemId: "va-nwr-curd",
      itemName: "Artisan Clay-Pot Curd & Cultured Ghee (400g)",
      quantity: 4,
      unitLabel: "packs",
      unitPriceLkr: 520,
      totalLkr: 2080,
      farmerShareLkr: Math.round(2080 * 0.78),
      traditionalRetailLkr: 2700,
      co2SavedKg: 5.8,
      assignedLorryId: null,
      assignedLorryPlate: null,
      etaWindow: "Tomorrow 2:00 PM – 4:30 PM (< 6 PM SLA)",
      latestNotification:
        "Value-added co-op stock reserved at Colombo Hub for tomorrow's delivery run.",
      lastMile: buildLastMileDelivery("COLOMBO", 1),
      status: "CONFIRMED",
      trackingEvents: [
        {
          timestamp: now,
          stage: "CONFIRMED",
          location: "Colombo Central Hub Inventory",
          note: "Value-added co-op stock reserved; queued for tomorrow's district packing wave",
          actor: "F2T Market",
        },
      ],
      createdAt: now,
    },
  ];

  const processingJobs: ProcessingJob[] = [
    {
      id: "proc-seed-01",
      batchId: "batch-emb-01",
      farmerName: "Kamal Perera",
      region: "EMBILIPITIYA",
      category: "FRUIT",
      unitLabel: "kg",
      cropLabel: "Embul Banana",
      rawSurplusKg: 95,
      targetProductName: "Crispy Spiced Embul Banana Chips",
      unitType: "BATCH_CHIP_FRYER",
      expectedOutputKg: 23.8,
      projectedFarmerNetLkr: 38760,
      rawGlutAlternativeLkr: 2778,
      status: "QUEUED",
      qcScore: null,
      qcNotes: null,
      sop: null,
      createdAt: now,
    },
  ];

  const aiLogs: AiDecisionLog[] = [
    {
      id: "log-init-1",
      phase: "EVENING_INTAKE",
      category: "VISION_GRADING",
      title: "8:00 PM Intake Closed — Fruits, Vegetables & Dairy Graded (1,240 units)",
      reasoning:
        "Multimodal inspection separated fast-ripening Embilipitiya bananas, Jaffna mangoes, Dambulla tomatoes, and Nuwara Eliya fresh cow milk into direct fresh vs regional value-added processing channels.",
      metricsSummary: "936 Grade-A Fresh | 304 Grade-B Processing Ready",
      usedGemini: false,
      createdAt: now,
    },
    {
      id: "log-init-2",
      phase: "PRICING_OPEN",
      category: "STATS_PRICING",
      title: "Statistical Demand Forecast & Guardrail Pricing Locked",
      reasoning:
        "Evening rain advisory in Western Province adjusted fresh demand elasticity (-11%). Responsible AI Cost-Floor guardrails protected producer living margins across crops and dairy while keeping retail prices 34%+ lower than supermarkets.",
      metricsSummary: "Avg Producer Share: 78% | Consumer Savings: ~36%",
      usedGemini: false,
      createdAt: now,
    },
  ];

  const users = buildSeedUsers(now);

  return {
    users,
    batches,
    valueAddedProducts,
    lorries,
    orders,
    processingJobs,
    aiLogs,
  };
}
