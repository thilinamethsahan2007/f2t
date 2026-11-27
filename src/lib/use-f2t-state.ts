"use client";

import { useCallback, useEffect, useState } from "react";
import { CyclePhase, F2TSystemSnapshot } from "@/lib/types";

export function useF2TState() {
  const [snapshot, setSnapshot] = useState<F2TSystemSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch system state");
      const data = (await res.json()) as F2TSystemSnapshot;
      setSnapshot(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/state", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to fetch system state");
        return (await res.json()) as F2TSystemSnapshot;
      })
      .then((data) => {
        if (!active) return;
        setSnapshot(data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Network error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const advanceCycle = useCallback(async (targetPhase?: CyclePhase) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/supervisor/advance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetPhase }),
      });
      const data = (await res.json()) as {
        snapshot?: F2TSystemSnapshot;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Cycle advance failed");
      if (data.snapshot) setSnapshot(data.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to advance cycle");
    } finally {
      setBusy(false);
    }
  }, []);

  const resetCycle = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/supervisor/reset", { method: "POST" });
      const data = (await res.json()) as {
        snapshot?: F2TSystemSnapshot;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Reset failed");
      if (data.snapshot) setSnapshot(data.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset cycle");
    } finally {
      setBusy(false);
    }
  }, []);

  return {
    snapshot,
    setSnapshot,
    loading,
    busy,
    setBusy,
    error,
    setError,
    refresh,
    advanceCycle,
    resetCycle,
  };
}
