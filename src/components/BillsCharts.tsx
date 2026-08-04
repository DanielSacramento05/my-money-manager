import { useMemo } from "react";
import { usePeriodFilter } from "@/contexts/PeriodFilterContext";
import type { Bill } from "@/types/finance";
import { Card, CardContent } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Line, ComposedChart, Legend,
} from "recharts";
import { TrendingUp, TrendingDown, Minus, ArrowUp, ArrowDown } from "lucide-react";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);
const pct = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;

const CATEGORY_LABELS: Record<string, string> = {
  agua: "Água", luz: "Luz", internet: "Internet",
  gas: "Gás", telefone: "Telefone", seguros: "Seguros",
};

const CATEGORY_COLORS: Record<string, string> = {
  agua: "hsl(200, 70%, 50%)", luz: "hsl(45, 90%, 50%)",
  internet: "hsl(258, 60%, 55%)", gas: "hsl(15, 80%, 55%)",
  telefone: "hsl(158, 64%, 40%)", seguros: "hsl(340, 60%, 50%)",
};

function getLatestPayment(bill: Bill) {
  if (!bill.payments || bill.payments.length === 0) return null;
  return [...bill.payments].sort((a, b) => b.month.localeCompare(a.month))[0];
}

function getMonthlyEquivalent(bill: Bill): number {
  if (bill.frequency === "weekly") return (bill.weeklyAmount || 0) * 52 / 12;
  const lp = getLatestPayment(bill);
  if (bill.frequency === "yearly") return lp ? lp.amount / 12 : 0;
  if (bill.frequency === "bimonthly") return lp ? lp.amount / 2 : 0;
  return lp?.amount || 0;
}

function getMonthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

interface ChartData {
  currentTotal: number;
  avgMonthly: number;
  monthChange: number;
  categoryBars: { category: string; label: string; current: number; avg: number; change: number; color: string }[];
  maxCategoryValue: number;
  stackedData: Record<string, any>[];
  activeCats: string[];
  chartConfig: Record<string, any>;
  heatmapData: { category: string; label: string; values: number[] }[];
  sortedMonths: string[];
  heatMonthLabels: string[];
  heatMin: number;
  heatMax: number;
  heatColor: (value: number) => string;
}

interface Props { bills: Bill[] }

export function useBillsChartData(bills: Bill[]): ChartData | null {
  const { monthsBack } = usePeriodFilter();
  const activeCats = [...new Set(bills.map((b) => b.category))];
  const today = new Date();
  const now = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const currentMonthKey = getMonthKey(now);

  // Build monthly data per category from payments
  const { monthMap, weeklyMonthly } = useMemo(() => {
    const map = new Map<string, Record<string, number>>();
    bills.filter((b) => b.frequency !== "weekly").forEach((b) => {
      (b.payments || []).forEach((p) => {
        if (b.frequency === "bimonthly") {
          const half = p.amount / 2;
          const [year, month] = p.month.split("-").map(Number);
          const payMonth = p.month;
          const prevDate = new Date(year, month - 2);
          const prevMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`;
          [payMonth, prevMonth].forEach((m) => {
            if (!map.has(m)) map.set(m, {});
            map.get(m)![b.category] = (map.get(m)![b.category] || 0) + half;
          });
        } else if (b.frequency === "yearly") {
          // Spread yearly payment across 12 months
          const monthly = p.amount / 12;
          const [year, month] = p.month.split("-").map(Number);
          for (let i = 0; i < 12; i++) {
            const d = new Date(year, month - 1 + i);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
            if (!map.has(key)) map.set(key, {});
            map.get(key)![b.category] = (map.get(key)![b.category] || 0) + monthly;
          }
        } else {
          if (!map.has(p.month)) map.set(p.month, {});
          const entry = map.get(p.month)!;
          entry[b.category] = (entry[b.category] || 0) + p.amount;
        }
      });
    });
    const weekly = bills.filter((b) => b.frequency === "weekly").reduce((acc, b) => {
      acc[b.category] = (acc[b.category] || 0) + (b.weeklyAmount || 0) * 52 / 12;
      return acc;
    }, {} as Record<string, number>);
    return { monthMap: map, weeklyMonthly: weekly };
  }, [bills]);

  // Months come from the selected period filter
  const heatmapMonths = useMemo(() => {
    const months: string[] = [];
    for (let i = monthsBack - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i);
      months.push(getMonthKey(d));
    }
    return months;
  }, [now.getFullYear(), now.getMonth(), monthsBack]);

  const sortedMonths = useMemo(() => heatmapMonths.slice(-Math.min(monthsBack, 12)), [heatmapMonths, monthsBack]);

  // Stacked bar data with total for line overlay
  const stackedData = useMemo(() => sortedMonths.map((month) => {
    const entry = monthMap.get(month) || {};
    const combined = { ...entry };
    Object.entries(weeklyMonthly).forEach(([cat, val]) => {
      combined[cat] = (combined[cat] || 0) + val;
    });
    const total = Object.values(combined).reduce((s, v) => s + v, 0);
    const [year, m] = month.split("-");
    const label = new Date(parseInt(year), parseInt(m) - 1).toLocaleDateString("pt-PT", { month: "short" });
    return { month: label, monthKey: month, total: Math.round(total * 100) / 100, ...combined };
  }), [sortedMonths, monthMap, weeklyMonthly]);

  // Current month total from actual stacked data, previous month for comparison
  const currentMonthStacked = stackedData.find((d) => d.monthKey === currentMonthKey);
  const currentTotal = currentMonthStacked?.total || 0;
  const currentIdx = stackedData.findIndex((d) => d.monthKey === currentMonthKey);
  const prevMonthData = currentIdx > 0 ? stackedData[currentIdx - 1] : (stackedData.length >= 2 ? stackedData[stackedData.length - 2] : null);
  const prevTotal = prevMonthData?.total || 0;
  const monthChange = prevTotal > 0 ? ((currentTotal - prevTotal) / prevTotal) * 100 : 0;

  // Average over available months
  const avgMonthly = stackedData.length > 0
    ? stackedData.reduce((s, d) => s + d.total, 0) / stackedData.length
    : currentTotal;

  // Category horizontal bars: current value, avg last 6 months, variation
  const categoryBars = useMemo(() => {
    return activeCats.map((cat) => {
      const current = getMonthlyEquivalentForCategory(bills, cat);
      const isWeekly = weeklyMonthly[cat] !== undefined && weeklyMonthly[cat] > 0;
      let avg = current;
      if (isWeekly) {
        avg = current; // weekly bills have a fixed equivalent
      } else {
        // Only average over months that actually have payments for this category
        const monthValues = sortedMonths
          .map((m) => (monthMap.get(m) || {})[cat] || 0)
          .filter((v) => v > 0);
        avg = monthValues.length > 0 ? monthValues.reduce((s, v) => s + v, 0) / monthValues.length : current;
      }
      const change = avg > 0 ? ((current - avg) / avg) * 100 : 0;
      return {
        category: cat,
        label: CATEGORY_LABELS[cat],
        current: Math.round(current * 100) / 100,
        avg: Math.round(avg * 100) / 100,
        change: Math.round(change * 10) / 10,
        color: CATEGORY_COLORS[cat],
      };
    }).sort((a, b) => b.current - a.current);
  }, [activeCats, bills, sortedMonths, monthMap, weeklyMonthly]);

  const maxCategoryValue = Math.max(...categoryBars.map((c) => Math.max(c.current, c.avg)), 1);

  // Heatmap data - 12 months
  const heatmapData = useMemo(() => {
    return activeCats.map((cat) => {
      const values = heatmapMonths.map((m) => {
        const entry = monthMap.get(m) || {};
        return (entry[cat] || 0) + (weeklyMonthly[cat] || 0);
      });
      return { category: cat, label: CATEGORY_LABELS[cat], values };
    });
  }, [activeCats, heatmapMonths, monthMap, weeklyMonthly]);

  const allHeatValues = heatmapData.flatMap((d) => d.values).filter((v) => v > 0);
  const heatMin = Math.min(...allHeatValues, 0);
  const heatMax = Math.max(...allHeatValues, 1);

  function heatColor(value: number): string {
    if (value === 0) return "hsl(var(--muted))";
    const ratio = Math.min((value - heatMin) / (heatMax - heatMin || 1), 1);
    if (ratio < 0.33) return "hsl(142, 60%, 75%)";
    if (ratio < 0.66) return "hsl(45, 80%, 65%)";
    return "hsl(0, 65%, 65%)";
  }

  const chartConfig = Object.fromEntries(
    activeCats.map((cat) => [cat, { label: CATEGORY_LABELS[cat], color: CATEGORY_COLORS[cat] }])
  );

  const heatMonthLabels = heatmapMonths.map((m) => {
    const [year, mo] = m.split("-");
    return new Date(parseInt(year), parseInt(mo) - 1).toLocaleDateString("pt-PT", { month: "short" });
  });
  if (bills.length === 0) return null;

  const chartData: ChartData = {
    currentTotal, avgMonthly, monthChange, categoryBars, maxCategoryValue,
    stackedData, activeCats, chartConfig, heatmapData, sortedMonths,
    heatMonthLabels, heatMin, heatMax, heatColor,
  };

  return chartData;
}

export function BillsSummaryCards({ data }: { data: ChartData }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      <Card>
        <CardContent className="p-4 text-center">
          <p className="text-xs text-muted-foreground uppercase font-medium">Mês Atual</p>
          <p className="text-xl font-bold font-display mt-1">{fmt(data.currentTotal)}</p>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4 text-center">
          <p className="text-xs text-muted-foreground uppercase font-medium">Média Mensal</p>
          <p className="text-xl font-bold font-display mt-1">{fmt(data.avgMonthly)}</p>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-4 text-center">
          <p className="text-xs text-muted-foreground uppercase font-medium">vs Mês Anterior</p>
          <div className="flex items-center justify-center gap-1 mt-1">
            {data.monthChange > 0 ? (
              <TrendingUp className="h-4 w-4 text-destructive" />
            ) : data.monthChange < 0 ? (
              <TrendingDown className="h-4 w-4 text-success" />
            ) : (
              <Minus className="h-4 w-4 text-muted-foreground" />
            )}
            <span className={`text-xl font-bold font-display ${
              data.monthChange > 0 ? "text-destructive" : data.monthChange < 0 ? "text-success" : ""
            }`}>
              {pct(data.monthChange)}
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function BillsCategoryBars({ data }: { data: ChartData }) {
  return (
    <Card className="h-full">
      <CardContent className="p-5">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
          Custo por Categoria
        </h3>
        <div className="space-y-3">
          {data.categoryBars.map((cat) => (
            <div key={cat.category} className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                  <span className="font-medium">{cat.label}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold">{fmt(cat.current)}</span>
                  <span className="text-xs text-muted-foreground">média {fmt(cat.avg)}</span>
                  <span className={`text-xs font-medium flex items-center gap-0.5 ${
                    cat.change > 0 ? "text-destructive" : cat.change < 0 ? "text-success" : "text-muted-foreground"
                  }`}>
                    {cat.change > 0 ? <ArrowUp className="h-3 w-3" /> : cat.change < 0 ? <ArrowDown className="h-3 w-3" /> : null}
                    {Math.abs(cat.change)}%
                  </span>
                </div>
              </div>
              <div className="relative h-3 rounded-full bg-muted overflow-hidden">
                <div
                  className="absolute top-0 h-full w-0.5 bg-foreground/30 z-10"
                  style={{ left: `${(cat.avg / data.maxCategoryValue) * 100}%` }}
                />
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${(cat.current / data.maxCategoryValue) * 100}%`,
                    backgroundColor: cat.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function BillsEvolutionChart({ data }: { data: ChartData }) {
  if (data.stackedData.length === 0) return null;
  return (
    <Card className="h-full">
      <CardContent className="p-5">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
          Evolução Mensal
        </h3>
        <ChartContainer config={{ ...data.chartConfig, total: { label: "Total", color: "hsl(var(--foreground))" } }} className="aspect-[3/2] max-h-[320px]">
          <ComposedChart data={data.stackedData}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
            <XAxis dataKey="month" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
            <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" tickFormatter={(v) => `${v}€`} />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  formatter={(value, name) => {
                    const label = name === "total" ? "Total" : (CATEGORY_LABELS[name as string] || name);
                    return (
                      <span className="flex items-center justify-between gap-4">
                        <span>{label as string}</span>
                        <span className="font-mono font-medium">{fmt(value as number)}</span>
                      </span>
                    );
                  }}
                />
              }
            />
            <Legend
              formatter={(value) => CATEGORY_LABELS[value] || (value === "total" ? "Total" : value)}
              iconSize={10}
              wrapperStyle={{ fontSize: "12px" }}
            />
            {data.activeCats.map((cat, i) => (
              <Bar
                key={cat}
                dataKey={cat}
                name={cat}
                stackId="a"
                fill={CATEGORY_COLORS[cat]}
                radius={i === data.activeCats.length - 1 ? [3, 3, 0, 0] : [0, 0, 0, 0]}
              />
            ))}
            <Line
              type="monotone"
              dataKey="total"
              name="total"
              stroke="hsl(var(--foreground))"
              strokeWidth={2}
              dot={{ r: 4, fill: "hsl(var(--background))", stroke: "hsl(var(--foreground))", strokeWidth: 2 }}
            />
          </ComposedChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

export function BillsHeatmap({ data }: { data: ChartData }) {
  if (data.sortedMonths.length <= 1 || data.heatmapData.length === 0) return null;
  return (
    <Card>
      <CardContent className="p-5">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
          Histórico Mensal por Categoria
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr>
                <th className="text-left py-1.5 pr-3 font-medium text-muted-foreground">Categoria</th>
                {data.heatMonthLabels.map((m, i) => (
                  <th key={i} className="text-center py-1.5 px-1 font-medium text-muted-foreground capitalize">{m}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.heatmapData.map((row) => (
                <tr key={row.category}>
                  <td className="py-1.5 pr-3 font-medium">{row.label}</td>
                  {row.values.map((val, i) => (
                    <td key={i} className="text-center py-1 px-1">
                      <div
                        className="rounded px-1.5 py-1 font-medium mx-auto min-w-[48px]"
                        style={{ backgroundColor: data.heatColor(val), color: val > 0 && (val - data.heatMin) / (data.heatMax - data.heatMin || 1) > 0.5 ? "#fff" : undefined }}
                        title={fmt(val)}
                      >
                        {val > 0 ? `${Math.round(val)}€` : "—"}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center gap-2 mt-3 text-xs text-muted-foreground justify-end">
          <div className="flex items-center gap-1"><div className="h-2.5 w-5 rounded" style={{ backgroundColor: "hsl(142, 60%, 75%)" }} /> Baixo</div>
          <div className="flex items-center gap-1"><div className="h-2.5 w-5 rounded" style={{ backgroundColor: "hsl(45, 80%, 65%)" }} /> Médio</div>
          <div className="flex items-center gap-1"><div className="h-2.5 w-5 rounded" style={{ backgroundColor: "hsl(0, 65%, 65%)" }} /> Alto</div>
        </div>
      </CardContent>
    </Card>
  );
}

// Legacy default export for backward compat
export default function BillsCharts({ bills }: Props) {
  const data = useBillsChartData(bills);
  if (!data) return null;
  return (
    <div className="space-y-5">
      <BillsSummaryCards data={data} />
      <BillsHeatmap data={data} />
      <div className="grid grid-cols-2 gap-5">
        <BillsCategoryBars data={data} />
        <BillsEvolutionChart data={data} />
      </div>
    </div>
  );
}

function getMonthlyEquivalentForCategory(bills: Bill[], category: string): number {
  return bills
    .filter((b) => b.category === category)
    .reduce((s, b) => s + getMonthlyEquivalent(b), 0);
}
