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
  inRange: (dateStr: string) => boolean;
  monthsBack: number; // useful number of months to render in time series (12 when "all")
}

const PeriodFilterContext = createContext<PeriodFilterContextValue | null>(null);

export function PeriodFilterProvider({ children }: { children: ReactNode }) {
  const [period, setPeriod] = useState<PeriodKey>("3m");

  const value = useMemo<PeriodFilterContextValue>(() => {
    const def = PERIOD_OPTIONS.find((p) => p.key === period)!;
    let cutoff: Date | null = null;
    if (def.months !== null) {
      const d = new Date();
      d.setMonth(d.getMonth() - def.months);
      d.setHours(0, 0, 0, 0);
      cutoff = d;
    }
    const inRange = (dateStr: string) => {
      if (!cutoff) return true;
      return new Date(dateStr) >= cutoff;
    };
    const monthsBack = def.months ?? 12;
    return { period, setPeriod, cutoff, inRange, monthsBack };
  }, [period]);

  return <PeriodFilterContext.Provider value={value}>{children}</PeriodFilterContext.Provider>;
}

export function usePeriodFilter() {
  const ctx = useContext(PeriodFilterContext);
  if (!ctx) throw new Error("usePeriodFilter must be used within PeriodFilterProvider");
  return ctx;
}
