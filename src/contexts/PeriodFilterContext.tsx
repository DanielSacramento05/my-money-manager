import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

export type PeriodKey = "3m" | "6m" | "12m" | "all";

export const PERIOD_OPTIONS: { key: PeriodKey; label: string; months: number | null }[] = [
  { key: "3m", label: "Últimos 3 meses", months: 3 },
  { key: "6m", label: "Últimos 6 meses", months: 6 },
  { key: "12m", label: "Último ano", months: 12 },
  { key: "all", label: "Tudo", months: null },
];

interface PeriodFilterContextValue {
  period: PeriodKey;
  setPeriod: (p: PeriodKey) => void;
  cutoff: Date | null;
  // Strict (excludes current, incomplete month) — used by dashboard analytics
  endCutoff: Date;
  referenceDate: Date;
  inRangeStrict: (dateStr: string) => boolean;
  // Inclusive (includes current month) — used by income/expenses pages
  endCutoffInclusive: Date;
  referenceDateInclusive: Date;
  inRange: (dateStr: string) => boolean;
  monthsBack: number;
  monthsBackInclusive: number;
}

const PeriodFilterContext = createContext<PeriodFilterContextValue | null>(null);

export function PeriodFilterProvider({ children }: { children: ReactNode }) {
  const [period, setPeriod] = useState<PeriodKey>("3m");

  const value = useMemo<PeriodFilterContextValue>(() => {
    const def = PERIOD_OPTIONS.find((p) => p.key === period)!;
    const now = new Date();
    // Strict: exclude current (incomplete) month
    const endCutoff = new Date(now.getFullYear(), now.getMonth(), 1);
    endCutoff.setHours(0, 0, 0, 0);
    const referenceDate = new Date(endCutoff.getTime() - 1);
    // Inclusive: include current month → upper bound is start of next month
    const endCutoffInclusive = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    endCutoffInclusive.setHours(0, 0, 0, 0);
    const referenceDateInclusive = new Date(now.getFullYear(), now.getMonth(), 1);

    let cutoff: Date | null = null;
    if (def.months !== null) {
      const d = new Date(endCutoff.getFullYear(), endCutoff.getMonth() - def.months, 1);
      d.setHours(0, 0, 0, 0);
      cutoff = d;
    }
    const inRangeStrict = (dateStr: string) => {
      const t = new Date(dateStr);
      if (t >= endCutoff) return false;
      if (cutoff && t < cutoff) return false;
      return true;
    };
    const inRange = (dateStr: string) => {
      const t = new Date(dateStr);
      if (t >= endCutoffInclusive) return false;
      if (cutoff && t < cutoff) return false;
      return true;
    };
    const monthsBack = def.months ?? 12;
    const monthsBackInclusive = monthsBack + 1; // extra slot for current month
    return {
      period, setPeriod, cutoff,
      endCutoff, referenceDate, inRangeStrict,
      endCutoffInclusive, referenceDateInclusive, inRange,
      monthsBack, monthsBackInclusive,
    };
  }, [period]);

  return <PeriodFilterContext.Provider value={value}>{children}</PeriodFilterContext.Provider>;
}

export function usePeriodFilter() {
  const ctx = useContext(PeriodFilterContext);
  if (!ctx) throw new Error("usePeriodFilter must be used within PeriodFilterProvider");
  return ctx;
}
