import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { buildInitialSeedData, StoredUserRecord } from "@/db/seed";
import {
  CROP_PROFILES,
  DISTRICT_HUBS,
  SRI_LANKA_REGIONS,
  resolveProduceProfile,
} from "@/lib/sri-lanka-data";
import {
  AiDecisionLog,
  BackhaulLorry,
  CustomerOrder,
  CyclePhase,
  F2TSystemSnapshot,
  HarvestBatch,
  ProcessingJob,
  SustainabilityKpis,
  UserAccount,
  ValueAddedProduct,
} from "@/lib/types";

declare global {
  var __f2tSqliteDb: DatabaseSync | undefined;
}

function getDb(): DatabaseSync {
  if (globalThis.__f2tSqliteDb) {
    return globalThis.__f2tSqliteDb;
  }

  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = path.join(dataDir, "f2t.db");
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = DELETE;");
  db.exec("PRAGMA busy_timeout = 5000;");

  db.exec(`
    CREATE TABLE IF NOT EXISTS system_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS harvest_batches (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS customer_orders (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS value_added_products (
      id TEXT PRIMARY KEY,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS processing_jobs (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS backhaul_lorries (
      id TEXT PRIMARY KEY,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ai_logs (
      id TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL,
      payload TEXT NOT NULL
    );
  `);

  globalThis.__f2tSqliteDb = db;

  const existingSchema = db
    .prepare("SELECT value FROM system_meta WHERE key = 'schema_version'")
    .get() as { value: string } | undefined;

  if (existingSchema?.value !== "5") {
    seedDatabaseInternal(db);
  }

  return db;
}

function seedDatabaseInternal(db: DatabaseSync) {
  const seed = buildInitialSeedData();

  db.exec(`
    DELETE FROM system_meta;
    DELETE FROM harvest_batches;
    DELETE FROM customer_orders;
    DELETE FROM value_added_products;
    DELETE FROM processing_jobs;
    DELETE FROM backhaul_lorries;
    DELETE FROM ai_logs;
    DELETE FROM users;
  `);

  const insertMeta = db.prepare(
    "INSERT INTO system_meta (key, value) VALUES (?, ?)"
  );
  insertMeta.run("schema_version", "5");
  insertMeta.run("cycle_phase", "PRICING_OPEN");
  insertMeta.run("auto_rescue_enabled", "true");
  insertMeta.run(
    "weather_alert_note",
    "Light evening showers in Western & Sabaragamuwa provinces; dry solar-drying conditions in Jaffna & Monaragala."
  );

  const insertBatch = db.prepare(
    "INSERT INTO harvest_batches (id, created_at, payload) VALUES (?, ?, ?)"
  );
  for (const b of seed.batches) {
    insertBatch.run(b.id, b.createdAt, JSON.stringify(b));
  }

  const insertVa = db.prepare(
    "INSERT INTO value_added_products (id, payload) VALUES (?, ?)"
  );
  for (const p of seed.valueAddedProducts) {
    insertVa.run(p.id, JSON.stringify(p));
  }

  const insertLorry = db.prepare(
    "INSERT INTO backhaul_lorries (id, payload) VALUES (?, ?)"
  );
  for (const l of seed.lorries) {
    insertLorry.run(l.id, JSON.stringify(l));
  }

  const insertOrder = db.prepare(
    "INSERT INTO customer_orders (id, created_at, payload) VALUES (?, ?, ?)"
  );
  for (const o of seed.orders) {
    insertOrder.run(o.id, o.createdAt, JSON.stringify(o));
  }

  const insertJob = db.prepare(
    "INSERT INTO processing_jobs (id, created_at, payload) VALUES (?, ?, ?)"
  );
  for (const j of seed.processingJobs) {
    insertJob.run(j.id, j.createdAt, JSON.stringify(j));
  }

  const insertLog = db.prepare(
    "INSERT INTO ai_logs (id, created_at, payload) VALUES (?, ?, ?)"
  );
  for (const log of seed.aiLogs) {
    insertLog.run(log.id, log.createdAt, JSON.stringify(log));
  }

  const insertUser = db.prepare(
    "INSERT INTO users (id, email, created_at, payload) VALUES (?, ?, ?, ?)"
  );
  for (const u of seed.users) {
    insertUser.run(u.id, u.email.toLowerCase(), u.createdAt, JSON.stringify(u));
  }
}

function stripPassword(record: StoredUserRecord): UserAccount {
  const { passwordHash: _omit, ...safeUser } = record;
  void _omit;
  return safeUser;
}

export function getUsers(): UserAccount[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT payload FROM users ORDER BY created_at DESC")
    .all() as { payload: string }[];
  return rows.map((r) => stripPassword(JSON.parse(r.payload) as StoredUserRecord));
}

export function getUserRecordByEmail(email: string): StoredUserRecord | null {
  const db = getDb();
  const row = db
    .prepare("SELECT payload FROM users WHERE email = ?")
    .get(email.toLowerCase().trim()) as { payload: string } | undefined;
  return row ? (JSON.parse(row.payload) as StoredUserRecord) : null;
}

export function getUserById(id: string): UserAccount | null {
  const db = getDb();
  const row = db
    .prepare("SELECT payload FROM users WHERE id = ?")
    .get(id) as { payload: string } | undefined;
  return row ? stripPassword(JSON.parse(row.payload) as StoredUserRecord) : null;
}

export function getUserRecordById(id: string): StoredUserRecord | null {
  const db = getDb();
  const row = db
    .prepare("SELECT payload FROM users WHERE id = ?")
    .get(id) as { payload: string } | undefined;
  return row ? (JSON.parse(row.payload) as StoredUserRecord) : null;
}

export function saveUserRecord(user: StoredUserRecord): void {
  const db = getDb();
  db.prepare(
    "INSERT INTO users (id, email, created_at, payload) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET email = excluded.email, payload = excluded.payload"
  ).run(user.id, user.email.toLowerCase().trim(), user.createdAt, JSON.stringify(user));
}

export function deleteBatchById(batchId: string): void {
  const db = getDb();
  db.prepare("DELETE FROM harvest_batches WHERE id = ?").run(batchId);
}

export function resetDatabaseToSeed(): F2TSystemSnapshot {
  const db = getDb();
  seedDatabaseInternal(db);
  return getSystemSnapshot();
}

export function getMeta(key: string, fallback = ""): string {
  const db = getDb();
  const row = db
    .prepare("SELECT value FROM system_meta WHERE key = ?")
    .get(key) as { value: string } | undefined;
  return row?.value ?? fallback;
}

export function setMeta(key: string, value: string): void {
  const db = getDb();
  db.prepare(
    "INSERT INTO system_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(key, value);
}

export function getBatches(): HarvestBatch[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT payload FROM harvest_batches ORDER BY created_at DESC")
    .all() as { payload: string }[];
  return rows.map((r) => JSON.parse(r.payload) as HarvestBatch);
}

export function saveBatch(batch: HarvestBatch): void {
  const db = getDb();
  db.prepare(
    "INSERT INTO harvest_batches (id, created_at, payload) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload"
  ).run(batch.id, batch.createdAt, JSON.stringify(batch));
}

export function getOrders(): CustomerOrder[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT payload FROM customer_orders ORDER BY created_at DESC")
    .all() as { payload: string }[];
  return rows.map((r) => JSON.parse(r.payload) as CustomerOrder);
}

export function saveOrder(order: CustomerOrder): void {
  const db = getDb();
  db.prepare(
    "INSERT INTO customer_orders (id, created_at, payload) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload"
  ).run(order.id, order.createdAt, JSON.stringify(order));
}

export function getValueAddedProducts(): ValueAddedProduct[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT payload FROM value_added_products")
    .all() as { payload: string }[];
  return rows.map((r) => JSON.parse(r.payload) as ValueAddedProduct);
}

export function saveValueAddedProduct(product: ValueAddedProduct): void {
  const db = getDb();
  db.prepare(
    "INSERT INTO value_added_products (id, payload) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload"
  ).run(product.id, JSON.stringify(product));
}

export function getProcessingJobs(): ProcessingJob[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT payload FROM processing_jobs ORDER BY created_at DESC")
    .all() as { payload: string }[];
  return rows.map((r) => JSON.parse(r.payload) as ProcessingJob);
}

export function saveProcessingJob(job: ProcessingJob): void {
  const db = getDb();
  db.prepare(
    "INSERT INTO processing_jobs (id, created_at, payload) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload"
  ).run(job.id, job.createdAt, JSON.stringify(job));
}

export function getLorries(): BackhaulLorry[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT payload FROM backhaul_lorries")
    .all() as { payload: string }[];
  return rows.map((r) => JSON.parse(r.payload) as BackhaulLorry);
}

export function saveLorry(lorry: BackhaulLorry): void {
  const db = getDb();
  db.prepare(
    "INSERT INTO backhaul_lorries (id, payload) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload"
  ).run(lorry.id, JSON.stringify(lorry));
}

export function getAiLogs(): AiDecisionLog[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT payload FROM ai_logs ORDER BY created_at DESC LIMIT 40")
    .all() as { payload: string }[];
  return rows.map((r) => JSON.parse(r.payload) as AiDecisionLog);
}

export function appendAiLog(log: AiDecisionLog): void {
  const db = getDb();
  db.prepare(
    "INSERT INTO ai_logs (id, created_at, payload) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload"
  ).run(log.id, log.createdAt, JSON.stringify(log));
}

export function computeKpis(
  batches: HarvestBatch[],
  processingJobs: ProcessingJob[],
  lorries: BackhaulLorry[],
  orders: CustomerOrder[]
): SustainabilityKpis {
  const totalHarvestKg = batches.reduce((sum, b) => sum + b.totalKg, 0);
  const freshMatchedKg = batches.reduce(
    (sum, b) => sum + Math.min(b.gradeAKg, b.orderedKg),
    0
  );
  const surplusDivertedKg = Math.max(
    batches.reduce((sum, b) => sum + b.divertedProcessingKg, 0),
    processingJobs.reduce((sum, j) => sum + j.rawSurplusKg, 0)
  );

  // Also include pre-cycle rescued surplus accounted by confirmed orders/batches
  const effectiveWastePreventedKg = Math.min(
    totalHarvestKg,
    freshMatchedKg +
      batches.reduce((s, b) => s + (b.divertedProcessingKg || b.gradeBKg), 0)
  );

  const wastePreventionRatePct =
    totalHarvestKg > 0
      ? Math.round((effectiveWastePreventedKg / totalHarvestKg) * 100)
      : 100;

  // CO2 avoided: food waste methane avoided + backhaul deadhead truck emissions avoided
  const foodCo2 = batches.reduce((sum, b) => {
    const profile = resolveProduceProfile({
      cropKey: b.cropKey,
      cropLabel: b.cropLabel,
      category: b.category,
      unitLabel: b.unitLabel,
    });
    const rescued =
      Math.min(b.gradeAKg, b.orderedKg) + (b.divertedProcessingKg || b.gradeBKg);
    return sum + rescued * profile.co2KgPerFreshKg;
  }, 0);
  const lorryCo2 = lorries.reduce((sum, l) => sum + l.co2AvoidedKg, 0);
  const co2AvoidedKg = Number((foodCo2 + lorryCo2).toFixed(1));

  const emptyLorryKmEliminated = lorries
    .filter((l) => l.isBackhaul && l.assignedLoadKg > 0)
    .reduce((sum, l) => {
      const region = SRI_LANKA_REGIONS.find((r) => r.key === l.originRegion);
      return sum + (region?.distanceToHubKm[l.destinationHub] ?? 140);
    }, 0);

  // Extra income earned by farmers over traditional middleman farmgate
  const freshExtraLkr = batches.reduce((sum, b) => {
    const soldFresh = Math.min(b.gradeAKg, b.orderedKg);
    return sum + soldFresh * Math.max(0, b.farmerPayoutPerKg - b.traditionalFarmPrice);
  }, 0);
  const processingExtraLkr = processingJobs.reduce(
    (sum, j) => sum + Math.max(0, j.projectedFarmerNetLkr - j.rawGlutAlternativeLkr),
    0
  );
  const extraFarmerIncomeLkr = Math.round(freshExtraLkr + processingExtraLkr);

  const totalOrderValue = orders.reduce((s, o) => s + o.totalLkr, 0);
  const totalFarmerValue = orders.reduce((s, o) => s + o.farmerShareLkr, 0);
  const totalTradRetail = orders.reduce((s, o) => s + o.traditionalRetailLkr, 0);

  const avgFarmerSharePct =
    totalOrderValue > 0
      ? Math.round((totalFarmerValue / totalOrderValue) * 100)
      : 78;
  const avgConsumerSavingsPct =
    totalTradRetail > 0
      ? Math.round(((totalTradRetail - totalOrderValue) / totalTradRetail) * 100)
      : 35;

  return {
    totalHarvestKg,
    freshMatchedKg,
    surplusDivertedKg,
    totalWastePreventedKg: effectiveWastePreventedKg,
    wastePreventionRatePct,
    co2AvoidedKg,
    emptyLorryKmEliminated,
    extraFarmerIncomeLkr,
    avgFarmerSharePct,
    avgConsumerSavingsPct,
  };
}

export function getSystemSnapshot(
  currentUser: UserAccount | null = null
): F2TSystemSnapshot {
  const cyclePhase = getMeta("cycle_phase", "PRICING_OPEN") as CyclePhase;
  const autoRescueEnabled = getMeta("auto_rescue_enabled", "true") === "true";
  const weatherAlertNote = getMeta("weather_alert_note", "");
  const batches = getBatches();
  const orders = getOrders();
  const valueAddedProducts = getValueAddedProducts();
  const processingJobs = getProcessingJobs();
  const lorries = getLorries();
  const aiLogs = getAiLogs();
  const kpis = computeKpis(batches, processingJobs, lorries, orders);

  return {
    cyclePhase,
    autoRescueEnabled,
    weatherAlertNote,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
    currentUser,
    regions: SRI_LANKA_REGIONS,
    hubs: DISTRICT_HUBS,
    cropProfiles: CROP_PROFILES,
    batches,
    orders,
    valueAddedProducts,
    processingJobs,
    lorries,
    aiLogs,
    kpis,
  };
}
