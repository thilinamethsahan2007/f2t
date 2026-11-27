"use client";

import { ChangeEvent, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Factory,
  ImagePlus,
  Languages,
  ListChecks,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sprout,
  Upload,
} from "lucide-react";
import { CycleBanner } from "@/components/CycleBanner";
import { RoleGate } from "@/components/RoleGate";
import { useF2TState } from "@/lib/use-f2t-state";
import {
  DistrictHubKey,
  HarvestBatch,
  ProduceCategory,
  RegionKey,
} from "@/lib/types";

const CATEGORY_CONFIG: Record<
  ProduceCategory,
  {
    label: string;
    emoji: string;
    defaultUnit: string;
    placeholder: string;
    examples: string[];
  }
> = {
  VEGETABLE: {
    label: "Vegetables",
    emoji: "🥬",
    defaultUnit: "kg",
    placeholder: "e.g. Brinjal (Wambatu), Okra, Salad Tomato, Pumpkin...",
    examples: ["Salad Tomato", "Brinjal (Wambatu)", "Upcountry Carrot", "Green Chilli", "Beans"],
  },
  FRUIT: {
    label: "Fruits",
    emoji: "🍎",
    defaultUnit: "kg",
    placeholder: "e.g. Embul Banana, Karthakolomban Mango, Pineapple, Papaya...",
    examples: ["Embul Banana", "Karthakolomban Mango", "Red Lady Papaya", "Pineapple", "Guava"],
  },
  LIVESTOCK_DAIRY: {
    label: "Livestock / Dairy / Fish",
    emoji: "🐄",
    defaultUnit: "L",
    placeholder: "e.g. Fresh Cow Milk, Free-Range Eggs, Buffalo Curd, Lagoon Prawns...",
    examples: ["Fresh Farm Cow Milk", "Free-Range Village Eggs", "Buffalo Curd", "Free-Range Poultry", "Lagoon Tilapia"],
  },
};

const DEFAULT_HUB_FOR_REGION: Record<RegionKey, DistrictHubKey> = {
  EMBILIPITIYA: "COLOMBO",
  JAFFNA: "COLOMBO",
  NUWARA_ELIYA: "COLOMBO",
  DAMBULLA: "KANDY",
  MONARAGALA: "GALLE",
};

function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 768;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable"));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function FarmerPortalPage() {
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

  const [activeTab, setActiveTab] = useState<"upload" | "batches" | "processing">(
    "upload"
  );

  // 3-step guided intake wizard state (1 = Photo Proof, 2 = Item & Amount, 3 = Review & Submit, 4 = Done)
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [categoryHint, setCategoryHint] = useState<ProduceCategory>("VEGETABLE");
  const [itemNameInput, setItemNameInput] = useState("");
  const [totalKg, setTotalKg] = useState(100);
  const [unitLabel, setUnitLabel] = useState("kg");
  const [region, setRegion] = useState<RegionKey>("EMBILIPITIYA");
  const [farmerName, setFarmerName] = useState("Sunil Jayasinghe");
  const [farmerNote, setFarmerNote] = useState("");
  const [latestGraded, setLatestGraded] = useState<HarvestBatch | null>(null);

  const [sopLang, setSopLang] = useState<"en" | "si" | "ta">("si");
  const [qcImages, setQcImages] = useState<Record<string, string>>({});

  if (loading || !snapshot) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 text-sm text-slate-600">
        Loading Producer Portal...
      </div>
    );
  }

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageFile(file);
      setImageDataUrl(compressed);
    } catch {
      setError("Could not process image file. Please try another JPG/PNG.");
    }
  };

  const handleSubmitHarvest = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/farmer/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          farmerName,
          region,
          categoryHint,
          itemNameInput,
          unitLabel,
          totalKg,
          assignedHub: DEFAULT_HUB_FOR_REGION[region],
          farmerNote,
          imageDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Harvest intake failed");
      setLatestGraded(data.batch);
      if (data.snapshot) setSnapshot(data.snapshot);
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Intake error");
    } finally {
      setBusy(false);
    }
  };

  const resetWizard = () => {
    setStep(1);
    setImageDataUrl(null);
    setItemNameInput("");
    setFarmerNote("");
    setLatestGraded(null);
    setError(null);
  };

  const handleGenerateSop = async (jobId: string, lang: "en" | "si" | "ta") => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/farmer/process-sop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "GENERATE_SOP", jobId, language: lang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "SOP generation failed");
      if (data.snapshot) setSnapshot(data.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "SOP error");
    } finally {
      setBusy(false);
    }
  };

  const handleRunQc = async (jobId: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/farmer/process-sop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "RUN_QC",
          jobId,
          qcImageDataUrl: qcImages[jobId] ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "QC check failed");
      if (data.snapshot) setSnapshot(data.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "QC error");
    } finally {
      setBusy(false);
    }
  };

  const selectedRegion =
    snapshot.regions.find((r) => r.key === region) ?? snapshot.regions[0];
  const catConfig = CATEGORY_CONFIG[categoryHint];

  return (
    <RoleGate
      currentUser={snapshot.currentUser}
      allowedRoles={["FARMER", "ADMIN"]}
      portalTitle="Farmer & Producer Portal"
      onAuthUpdated={refresh}
    >
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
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

      {/* Focused Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/10 bg-white p-2 shadow-sm">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("upload")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === "upload"
                ? "bg-emerald-700 text-white shadow-sm"
                : "text-slate-600 hover:bg-emerald-50"
            }`}
          >
            <Camera className="h-4 w-4" />
            <span>1. Upload Produce / Livestock</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("batches")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === "batches"
                ? "bg-emerald-700 text-white shadow-sm"
                : "text-slate-600 hover:bg-emerald-50"
            }`}
          >
            <ListChecks className="h-4 w-4" />
            <span>2. My Batches ({snapshot.batches.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("processing")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === "processing"
                ? "bg-amber-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-amber-50"
            }`}
          >
            <Factory className="h-4 w-4" />
            <span>
              3. Surplus Processing Copilot ({snapshot.processingJobs.length})
            </span>
          </button>
        </div>

        <span className="hidden sm:inline-block pr-2 text-xs font-medium text-slate-500">
          Evening Upload Cutoff: <strong>8:00 PM</strong>
        </span>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* TAB 1: FOCUSED 3-STEP HARVEST UPLOAD WIZARD */}
      {activeTab === "upload" && (
        <div className="mx-auto max-w-2xl">
          <div className="rounded-3xl border border-emerald-900/10 bg-white p-6 sm:p-8 shadow-sm">
            {/* Step Progress Header */}
            <div className="mb-6">
              <div className="flex items-center justify-between text-xs font-bold">
                {[
                  { num: 1, label: "1. Photo Proof" },
                  { num: 2, label: "2. Item & Amount" },
                  { num: 3, label: "3. Review & Submit" },
                ].map((item) => {
                  const done = step > item.num;
                  const current = step === item.num;
                  return (
                    <div
                      key={item.num}
                      className={`flex items-center gap-1.5 ${
                        current
                          ? "text-emerald-700"
                          : done
                          ? "text-emerald-600"
                          : "text-slate-400"
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold ${
                          current
                            ? "bg-emerald-700 text-white"
                            : done
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-400"
                        }`}
                      >
                        {done ? "✓" : item.num}
                      </span>
                      <span>{item.label}</span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full bg-emerald-600 transition-all duration-300"
                  style={{
                    width:
                      step === 1
                        ? "33%"
                        : step === 2
                        ? "66%"
                        : "100%",
                  }}
                />
              </div>
            </div>

            {/* STEP 1: PHOTO PROOF */}
            {step === 1 && (
              <div className="space-y-5">
                <div className="text-center">
                  <h1 className="text-xl font-extrabold text-slate-900">
                    Step 1: Upload Photo as Proof
                  </h1>
                  <p className="mt-1 text-xs sm:text-sm text-slate-500">
                    Upload any vegetable, fruit, or livestock/dairy batch before 8:00 PM. Gemini Vision verifies freshness &amp; can even detect the item straight from your photo.
                  </p>
                </div>

                {!imageDataUrl ? (
                  <label className="flex min-h-[240px] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-emerald-400 bg-emerald-50/50 p-6 text-center hover:bg-emerald-50 transition-colors">
                    <div className="rounded-2xl bg-emerald-700 p-4 text-white shadow">
                      <ImagePlus className="h-8 w-8" />
                    </div>
                    <div>
                      <div className="text-base font-bold text-emerald-950">
                        Tap to Take Photo or Choose File
                      </div>
                      <div className="mt-0.5 text-xs text-emerald-700">
                        Vegetables · Fruits · Milk · Eggs · Poultry · Fish
                      </div>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="space-y-3">
                    <div className="relative overflow-hidden rounded-2xl border border-emerald-200 bg-slate-950">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imageDataUrl}
                        alt="Uploaded harvest proof"
                        className="mx-auto max-h-72 w-full object-contain"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" />
                        Photo proof attached
                      </span>
                      <label className="cursor-pointer text-xs font-semibold text-slate-600 underline hover:text-emerald-800">
                        Change photo
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          onChange={handleImageUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-2 pt-2">
                  <button
                    type="button"
                    disabled={!imageDataUrl}
                    onClick={() => setStep(2)}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-5 py-3.5 text-sm font-bold text-white shadow hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    <span>Next: Enter Item &amp; Amount</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  {!imageDataUrl && (
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="text-center text-xs font-medium text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      Continue without photo (Quick demo test)
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* STEP 2: OPEN-ENDED PRODUCE / LIVESTOCK & AMOUNT */}
            {step === 2 && (
              <div className="space-y-5">
                <div className="text-center">
                  <h1 className="text-xl font-extrabold text-slate-900">
                    Step 2: Enter Item &amp; Amount
                  </h1>
                  <p className="mt-1 text-xs sm:text-sm text-slate-500">
                    List <strong>anything</strong>—vegetables, fruits, dairy, eggs, poultry, or fish. Leave name blank to let Gemini identify it from your photo!
                  </p>
                </div>

                {/* Category Selector */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-2">
                    Category
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(Object.keys(CATEGORY_CONFIG) as ProduceCategory[]).map(
                      (catKey) => {
                        const cfg = CATEGORY_CONFIG[catKey];
                        const active = categoryHint === catKey;
                        return (
                          <button
                            key={catKey}
                            type="button"
                            onClick={() => {
                              setCategoryHint(catKey);
                              setUnitLabel(cfg.defaultUnit);
                            }}
                            className={`flex flex-col items-center rounded-2xl border p-3 text-center transition-all cursor-pointer ${
                              active
                                ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/25"
                                : "border-slate-200 bg-white hover:border-emerald-300"
                            }`}
                          >
                            <span className="text-2xl">{cfg.emoji}</span>
                            <span className="mt-1 text-xs font-bold text-slate-900">
                              {cfg.label}
                            </span>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Open-Ended Item Input */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-600">
                    Item Name (Any Produce, Dairy, or Livestock)
                  </label>
                  <input
                    type="text"
                    value={itemNameInput}
                    onChange={(e) => setItemNameInput(e.target.value)}
                    placeholder={
                      imageDataUrl
                        ? "Type item name (or leave blank for Gemini auto-detect)"
                        : catConfig.placeholder
                    }
                    className="mt-1.5 w-full rounded-2xl border-2 border-slate-300 px-4 py-3 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />

                  {/* Optional Quick-Tap Suggestions */}
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {catConfig.examples.map((ex) => (
                      <button
                        key={ex}
                        type="button"
                        onClick={() => {
                          setItemNameInput(ex);
                          if (ex.toLowerCase().includes("egg")) {
                            setUnitLabel("trays");
                          } else if (ex.toLowerCase().includes("milk")) {
                            setUnitLabel("L");
                          } else {
                            setUnitLabel("kg");
                          }
                        }}
                        className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-emerald-100 hover:text-emerald-900 cursor-pointer"
                      >
                        + {ex}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Amount + Unit */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wide text-slate-600">
                    Quantity &amp; Unit
                  </label>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={totalKg}
                      onChange={(e) => setTotalKg(Number(e.target.value))}
                      className="w-32 rounded-2xl border-2 border-emerald-300 px-4 py-2.5 text-xl font-extrabold text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                    <select
                      value={unitLabel}
                      onChange={(e) => setUnitLabel(e.target.value)}
                      className="rounded-2xl border-2 border-slate-300 px-3 py-2.5 text-sm font-bold text-slate-800 focus:border-emerald-600 focus:outline-none"
                    >
                      <option value="kg">kg</option>
                      <option value="L">Liters (L)</option>
                      <option value="trays">Trays (30s)</option>
                      <option value="units">Units / Bunches</option>
                    </select>
                    <div className="flex flex-wrap gap-1.5">
                      {[25, 50, 100, 200].map((presetQty) => (
                        <button
                          key={presetQty}
                          type="button"
                          onClick={() => setTotalKg(presetQty)}
                          className={`rounded-xl px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                            totalKg === presetQty
                              ? "bg-emerald-700 text-white"
                              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                          }`}
                        >
                          {presetQty}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Region & Producer Name */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600">
                      Collection Point Region
                    </label>
                    <select
                      value={region}
                      onChange={(e) => setRegion(e.target.value as RegionKey)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-medium focus:border-emerald-600 focus:outline-none"
                    >
                      {snapshot.regions.map((r) => (
                        <option key={r.key} value={r.key}>
                          {r.name} ({r.sinhalaName})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600">
                      Farmer / Producer Name
                    </label>
                    <input
                      type="text"
                      value={farmerName}
                      onChange={(e) => setFarmerName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Optional Note (Sinhala / Tamil / English) */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600">
                    Optional Note (සිංහල · தமிழ் · English)
                  </label>
                  <input
                    type="text"
                    value={farmerNote}
                    onChange={(e) => setFarmerNote(e.target.value)}
                    placeholder="e.g. fresh morning milking / organic brinjal / ඉක්මනින් ඉදෙනවා..."
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    disabled={!totalKg || totalKg < 1 || (!itemNameInput.trim() && !imageDataUrl)}
                    onClick={() => setStep(3)}
                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white shadow hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                  >
                    <span>Next: Review &amp; Submit</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: REVIEW & SUBMIT */}
            {step === 3 && (
              <div className="space-y-5">
                <div className="text-center">
                  <h1 className="text-xl font-extrabold text-slate-900">
                    Step 3: Review &amp; Submit
                  </h1>
                  <p className="mt-1 text-xs sm:text-sm text-slate-500">
                    Confirm your details. Gemini AI will analyze your photo, estimate fair economics, and lock tonight&apos;s price.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
                  {imageDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageDataUrl}
                      alt="Harvest proof thumbnail"
                      className="h-32 w-full sm:w-36 rounded-xl object-cover border border-emerald-200"
                    />
                  ) : (
                    <div className="flex h-32 w-full sm:w-36 items-center justify-center rounded-xl bg-emerald-100 text-3xl">
                      {catConfig.emoji}
                    </div>
                  )}

                  <div className="flex-1 space-y-1.5 text-sm">
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                      {catConfig.label} · Ready to Submit
                    </div>
                    <div className="text-lg font-extrabold text-slate-900">
                      {totalKg} {unitLabel} ·{" "}
                      {itemNameInput.trim() || "Auto-detect from photo (Gemini)"}
                    </div>
                    <div className="text-xs text-slate-600">
                      <strong>Producer:</strong> {farmerName}
                    </div>
                    <div className="text-xs text-slate-600">
                      <strong>Drop-off Point:</strong> {selectedRegion.name} ({selectedRegion.sinhalaName}) → {DEFAULT_HUB_FOR_REGION[region]} Hub
                    </div>
                    {farmerNote && (
                      <div className="text-xs text-slate-600">
                        <strong>Note:</strong> {farmerNote}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setStep(2)}
                    className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSubmitHarvest}
                    className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-5 py-3.5 text-sm font-bold text-white shadow-md hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" />
                    <span>
                      {busy
                        ? "Gemini Inspecting & Pricing..."
                        : "Submit Proof & List Batch"}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: SUBMISSION CONFIRMED & AI GRADING RECEIPT */}
            {step === 4 && latestGraded && (
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-700">
                    <CheckCircle2 className="h-6 w-6" />
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">
                        {latestGraded.cropLabel} Listed &amp; Graded!
                      </h2>
                      <div className="text-xs text-slate-500">
                        Category: {latestGraded.category} · {latestGraded.variety}
                      </div>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                    {latestGraded.aiAnalysis.usedGemini
                      ? "Gemini Multimodal Live"
                      : "Deterministic Fallback"}
                  </span>
                </div>

                <div className="rounded-2xl bg-emerald-950 p-5 text-white space-y-4">
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="rounded-xl bg-white/10 p-3">
                      <div className="text-[11px] text-emerald-200">
                        Grade A (Fresh)
                      </div>
                      <div className="text-xl font-extrabold">
                        {latestGraded.gradeAKg} {latestGraded.unitLabel}
                      </div>
                    </div>
                    <div className="rounded-xl bg-amber-500/20 p-3">
                      <div className="text-[11px] text-amber-200">
                        Grade B (Process)
                      </div>
                      <div className="text-xl font-extrabold text-amber-300">
                        {latestGraded.gradeBKg} {latestGraded.unitLabel}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3">
                      <div className="text-[11px] text-emerald-200">
                        Your Payout
                      </div>
                      <div className="text-xl font-extrabold text-emerald-300">
                        Rs. {latestGraded.farmerPayoutPerKg}/{latestGraded.unitLabel}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-emerald-100">
                    {latestGraded.aiAnalysis.farmerSummaryEn}
                  </p>
                  <p className="rounded-xl bg-white/5 p-3 text-xs text-amber-200">
                    {latestGraded.aiAnalysis.farmerSummaryLocalized}
                  </p>

                  <div className="rounded-xl bg-white/10 px-3 py-2 text-xs text-emerald-200">
                    <strong>Surplus Fallback Route:</strong>{" "}
                    {latestGraded.aiAnalysis.suggestedValueAddedProduct}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs text-slate-300">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                      <QrCode className="h-4 w-4" />
                      Morning Drop-off QR: {latestGraded.id.toUpperCase()}
                    </span>
                    <span>
                      Traditional Farmgate: Rs. {latestGraded.traditionalFarmPrice}/{latestGraded.unitLabel}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={resetWizard}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Upload Another Batch</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("processing")}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-amber-500 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
                  >
                    <Factory className="h-4 w-4" />
                    <span>View Processing Copilot</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: REGISTERED FARMER BATCHES & MORNING QR PASSES */}
      {activeTab === "batches" && (
        <section className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Sprout className="h-5 w-5 text-emerald-700" />
              <h2 className="text-lg font-bold text-slate-900">
                Tonight&apos;s Registered Farm &amp; Livestock Batches ({snapshot.batches.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                resetWizard();
                setActiveTab("upload");
              }}
              className="rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer"
            >
              + New Upload
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {snapshot.batches.map((b) => (
              <div
                key={b.id}
                className="flex gap-3 rounded-2xl border border-slate-200 p-4 text-xs"
              >
                {b.imageDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={b.imageDataUrl}
                    alt={b.cropLabel}
                    className="h-20 w-20 shrink-0 rounded-xl object-cover border border-slate-200"
                  />
                ) : (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-2xl">
                    {CATEGORY_CONFIG[b.category]?.emoji ?? "🌱"}
                  </div>
                )}

                <div className="flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 mr-1.5">
                        {b.category}
                      </span>
                      <span className="font-bold text-sm text-slate-900">
                        {b.cropLabel} · {b.totalKg} {b.unitLabel}
                      </span>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      {b.status}
                    </span>
                  </div>
                  <div className="text-slate-500">
                    {b.farmerName} · {b.region} → {b.assignedHub} Hub
                  </div>
                  <div className="text-slate-700">
                    Grade A: <strong>{b.gradeAKg} {b.unitLabel}</strong> ({b.orderedKg} ordered) · Grade B:{" "}
                    <strong>{b.gradeBKg} {b.unitLabel}</strong>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-bold text-emerald-700">
                      Payout: Rs. {b.farmerPayoutPerKg}/{b.unitLabel}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-500">
                      <QrCode className="h-3 w-3" /> {b.id.toUpperCase()}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 3: REGIONAL SURPLUS MICRO-PROCESSING COPILOT */}
      {activeTab === "processing" && (
        <section className="rounded-2xl border border-amber-500/30 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="rounded-lg bg-amber-100 p-2 text-amber-800">
                <Factory className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Regional Surplus Value-Addition Copilot
                </h2>
                <p className="text-xs text-slate-500">
                  Convert midnight surplus &amp; Grade-B crops or milk into chips, sun-dried fruit, curd, ghee, and jams locally.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 text-xs">
              <Languages className="ml-1.5 h-3.5 w-3.5 text-slate-500" />
              {(
                [
                  { key: "en", label: "EN" },
                  { key: "si", label: "සිංහල" },
                  { key: "ta", label: "தமிழ்" },
                ] as const
              ).map((l) => (
                <button
                  key={l.key}
                  type="button"
                  onClick={() => setSopLang(l.key)}
                  className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                    sopLang === l.key
                      ? "bg-white text-emerald-800 shadow-sm"
                      : "text-slate-600"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {snapshot.processingJobs.length === 0 ? (
              <div className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">
                No surplus processing jobs queued yet. Advance to{" "}
                <strong>12:00 AM Midnight Reconcile</strong> in the VIKI Supervisor console to auto-divert unordered surplus.
              </div>
            ) : (
              snapshot.processingJobs.map((job) => {
                const uplift = Math.round(
                  ((job.projectedFarmerNetLkr - job.rawGlutAlternativeLkr) /
                    Math.max(1, job.rawGlutAlternativeLkr)) *
                    100
                );

                return (
                  <div
                    key={job.id}
                    className="rounded-2xl border border-amber-200 bg-amber-50/35 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wide text-amber-800">
                          {job.region} · {job.category} · {job.unitType.replaceAll("_", " ")}
                        </div>
                        <h3 className="text-base font-bold text-slate-900">
                          {job.rawSurplusKg} {job.unitLabel} {job.cropLabel} →{" "}
                          {job.targetProductName}
                        </h3>
                        <p className="text-xs text-slate-600">
                          Producer: {job.farmerName} · Expected Output:{" "}
                          <strong>{job.expectedOutputKg} kg</strong>
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          job.status === "QC_VERIFIED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-900"
                        }`}
                      >
                        {job.status}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-white p-3 text-xs border border-amber-200/70">
                      <div>
                        <div className="text-slate-500">Raw Glut Sale</div>
                        <div className="font-bold text-slate-700 line-through">
                          Rs. {job.rawGlutAlternativeLkr.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Value-Added Net</div>
                        <div className="font-extrabold text-emerald-700">
                          Rs. {job.projectedFarmerNetLkr.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Producer Gain</div>
                        <div className="font-extrabold text-amber-700">
                          +{uplift}%
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleGenerateSop(job.id, sopLang)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-60 cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>
                          Generate {sopLang.toUpperCase()} AI Processing SOP
                        </span>
                      </button>

                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                        <Upload className="h-3.5 w-3.5" />
                        <span>
                          {qcImages[job.id]
                            ? "QC Photo Attached"
                            : "Attach Finished Batch Photo"}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (ev) => {
                            const f = ev.target.files?.[0];
                            if (!f) return;
                            const compressed = await compressImageFile(f);
                            setQcImages((prev) => ({
                              ...prev,
                              [job.id]: compressed,
                            }));
                          }}
                        />
                      </label>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRunQc(job.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60 cursor-pointer"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Run Visual QC &amp; List on Market</span>
                      </button>
                    </div>

                    {job.sop && (
                      <div className="mt-3 rounded-xl border border-emerald-200 bg-white p-3.5 text-xs space-y-2">
                        <div className="flex items-center justify-between font-bold text-emerald-900">
                          <span>
                            Step-by-Step Regional SOP ({job.sop.language.toUpperCase()})
                          </span>
                          <span className="text-[11px] font-medium text-emerald-700">
                            {job.sop.targetParams}
                          </span>
                        </div>
                        <ol className="list-decimal space-y-1 pl-4 text-slate-700">
                          {job.sop.steps.map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ol>
                        <div className="border-t border-slate-100 pt-2">
                          <div className="font-semibold text-slate-800">
                            SLS Food Safety Checklist:
                          </div>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-600">
                            {job.sop.hygieneChecklist.map((h, idx) => (
                              <li key={idx}>{h}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}

                    {job.qcNotes && (
                      <div className="mt-2.5 rounded-xl bg-emerald-900/5 px-3 py-2 text-xs text-emerald-900 border border-emerald-200">
                        <strong>QC Score {job.qcScore}/100:</strong>{" "}
                        {job.qcNotes}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}
    </div>
    </RoleGate>
  );
}
