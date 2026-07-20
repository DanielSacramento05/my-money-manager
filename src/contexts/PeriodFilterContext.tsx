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
  endCutoff: Date; // exclusive upper bound = first day of current month
  referenceDate: Date; // last day of previous (last complete) month
  inRange: (dateStr: string) => boolean;
  monthsBack: number; // useful number of months to render in time series (12 when "all")
}

const PeriodFilterContext = createContext<PeriodFilterContextValue | null>(null);

export function PeriodFilterProvider({ children }: { children: ReactNode }) {
  const [period, setPeriod] = useState<PeriodKey>("3m");

  const value = useMemo<PeriodFilterContextValue>(() => {
    const def = PERIOD_OPTIONS.find((p) => p.key === period)!;
    const now = new Date();
    // Exclude current (incomplete) month
    const endCutoff = new Date(now.getFullYear(), now.getMonth(), 1);
    endCutoff.setHours(0, 0, 0, 0);
    // Reference = last day of previous month
    const referenceDate = new Date(endCutoff.getTime() - 1);

    let cutoff: Date | null = null;
    if (def.months !== null) {
      // Start = first day of month, N complete months back from previous month
      const d = new Date(endCutoff.getFullYear(), endCutoff.getMonth() - def.months, 1);
      d.setHours(0, 0, 0, 0);
      cutoff = d;
    }
    const inRange = (dateStr: string) => {
      const t = new Date(dateStr);
      if (t >= endCutoff) return false;
      if (cutoff && t < cutoff) return false;
      return true;
    };
    const monthsBack = def.months ?? 12;
    return { period, setPeriod, cutoff, endCutoff, referenceDate, inRange, monthsBack };
  }, [period]);

  return <PeriodFilterContext.Provider value={value}>{children}</PeriodFilterContext.Provider>;
}

export function usePeriodFilter() {
  const ctx = useContext(PeriodFilterContext);
  if (!ctx) throw new Error("usePeriodFilter must be used within PeriodFilterProvider");
  return ctx;
}
