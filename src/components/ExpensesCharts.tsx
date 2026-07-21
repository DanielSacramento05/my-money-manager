import { useMemo } from "react";
import type { Transaction } from "@/types/finance";
import { Card, CardContent } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Line, ComposedChart, Legend, PieChart, Pie, Cell } from "recharts";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { usePeriodFilter } from "@/contexts/PeriodFilterContext";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);
const pct = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;

const PALETTE = [
  "hsl(200, 70%, 50%)", "hsl(45, 90%, 50%)", "hsl(258, 60%, 55%)",
  "hsl(15, 80%, 55%)", "hsl(158, 64%, 40%)", "hsl(340, 60%, 50%)",
  "hsl(120, 50%, 45%)", "hsl(280, 55%, 55%)", "hsl(30, 75%, 50%)",
  "hsl(190, 60%, 45%)", "hsl(0, 65%, 55%)", "hsl(60, 70%, 45%)",
  "hsl(220, 60%, 50%)",
];

function getMonthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

interface ChartData {
  currentTotal: number;
  avgMonthly: number;
  monthChange: number;
  categoryBreakdown: { category: string; value: number; color: string }[];
  monthlyEvolution: { month: string; monthKey: string; total: number }[];
  categoryColors: Record<string, string>;
  categoryMonthly: { month: string; monthKey: string; [cat: string]: number | string }[];
  topCategories: string[];
  rawExpenses: Transaction[];
}

export function useExpensesChartData(expenses: Transaction[]): ChartData | null {
  const { monthsBackInclusive, referenceDateInclusive } = usePeriodFilter();
  const data = useMemo<ChartData | null>(() => {
    if (expenses.length === 0) return null;

    const currentMonthKey = getMonthKey(referenceDateInclusive);

    // Months according to active period filter (includes current month)
    const months: string[] = [];
    for (let i = monthsBackInclusive - 1; i >= 0; i--) {
      const d = new Date(referenceDateInclusive.getFullYear(), referenceDateInclusive.getMonth() - i);
      months.push(getMonthKey(d));
    }


    // Monthly totals
    const monthlyTotals = new Map<string, number>();
    expenses.forEach((e) => {
      const key = e.date.slice(0, 7);
      monthlyTotals.set(key, (monthlyTotals.get(key) || 0) + e.amount);
    });

    const monthlyEvolution = months.map((m) => {
      const [year, mo] = m.split("-");
      const label = new Date(parseInt(year), parseInt(mo) - 1).toLocaleDateString("pt-PT", { month: "short" });
      return { month: label, monthKey: m, total: Math.round((monthlyTotals.get(m) || 0) * 100) / 100 };
    });

    const currentTotal = monthlyTotals.get(currentMonthKey) || 0;
    const currentIdx = monthlyEvolution.findIndex((d) => d.monthKey === currentMonthKey);
    const prevTotal = currentIdx > 0 ? monthlyEvolution[currentIdx - 1].total : 0;
    const monthChange = prevTotal > 0 ? ((currentTotal - prevTotal) / prevTotal) * 100 : 0;

    const totalsArr = monthlyEvolution.map((d) => d.total).filter((v) => v > 0);
    const avgMonthly = totalsArr.length > 0 ? totalsArr.reduce((s, v) => s + v, 0) / totalsArr.length : currentTotal;

    // Category breakdown across the entire filtered period
    const catTotals = new Map<string, number>();
    expenses.forEach((e) => {
      catTotals.set(e.category, (catTotals.get(e.category) || 0) + e.amount);
    });

    const sortedCats = [...catTotals.entries()].sort((a, b) => b[1] - a[1]);
    const categoryColors: Record<string, string> = {};
    sortedCats.forEach(([cat], i) => { categoryColors[cat] = PALETTE[i % PALETTE.length]; });

    const categoryBreakdown = sortedCats.map(([category, value]) => ({
      category, value: Math.round(value * 100) / 100, color: categoryColors[category],
    }));

    // Monthly per-category (top 6 categories, others grouped)
    const topCategories = sortedCats.slice(0, 6).map(([c]) => c);
    const categoryMonthly = months.map((m) => {
      const [year, mo] = m.split("-");
      const label = new Date(parseInt(year), parseInt(mo) - 1).toLocaleDateString("pt-PT", { month: "short" });
      const row: { month: string; monthKey: string; [k: string]: number | string } = { month: label, monthKey: m };
      topCategories.forEach((c) => { row[c] = 0; });
      row["Outras"] = 0;
      expenses.forEach((e) => {
        if (e.date.slice(0, 7) !== m) return;
        const key = topCategories.includes(e.category) ? e.category : "Outras";
        row[key] = ((row[key] as number) || 0) + e.amount;
      });
      topCategories.forEach((c) => { row[c] = Math.round((row[c] as number) * 100) / 100; });
      row["Outras"] = Math.round((row["Outras"] as number) * 100) / 100;
      return row;
    });

    return { currentTotal, avgMonthly, monthChange, categoryBreakdown, monthlyEvolution, categoryColors, categoryMonthly, topCategories, rawExpenses: expenses };
  }, [expenses, monthsBackInclusive, referenceDateInclusive]);

  return data;
}

export function ExpensesSummaryCards({ data }: { data: ChartData }) {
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

export function ExpensesCategoryPie({ data }: { data: ChartData }) {
  if (data.categoryBreakdown.length === 0) return null;
  const total = data.categoryBreakdown.reduce((s, c) => s + c.value, 0);
  return (
    <Card className="h-full">
      <CardContent className="p-5">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
          Por Categoria
        </h3>
        <ChartContainer config={{}} className="aspect-square max-h-[260px]">
          <PieChart>
            <Pie data={data.categoryBreakdown} dataKey="value" nameKey="category" innerRadius="55%" outerRadius="85%" paddingAngle={2}>
              {data.categoryBreakdown.map((c) => (<Cell key={c.category} fill={c.color} />))}
            </Pie>
            <ChartTooltip content={<ChartTooltipContent formatter={(v, n) => (
              <span className="flex items-center justify-between gap-4">
                <span>{n as string}</span>
                <span className="font-mono font-medium">{fmt(v as number)}</span>
              </span>
            )} />} />
          </PieChart>
        </ChartContainer>
        <div className="mt-3 space-y-1.5 max-h-[180px] overflow-y-auto">
          {data.categoryBreakdown.map((c) => (
            <div key={c.category} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                <span className="truncate">{c.category}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-medium">{fmt(c.value)}</span>
                <span className="text-muted-foreground w-10 text-right">{total > 0 ? `${((c.value / total) * 100).toFixed(0)}%` : "0%"}</span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function ExpensesEvolutionChart({ data }: { data: ChartData }) {
  return (
    <Card className="h-full">
      <CardContent className="p-5">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
          Evolução Mensal
        </h3>
        <ChartContainer config={{ total: { label: "Total", color: "hsl(var(--primary))" } }} className="aspect-[3/2] max-h-[280px]">
          <ComposedChart data={data.monthlyEvolution}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
            <XAxis dataKey="month" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
            <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" tickFormatter={(v) => `${v}€`} />
            <ChartTooltip content={<ChartTooltipContent formatter={(v) => (
              <span className="flex items-center justify-between gap-4">
                <span>Total</span>
                <span className="font-mono font-medium">{fmt(v as number)}</span>
              </span>
            )} />} />
            <Bar dataKey="total" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} />
            <Line type="monotone" dataKey="total" stroke="hsl(var(--foreground))" strokeWidth={2}
              dot={{ r: 4, fill: "hsl(var(--background))", stroke: "hsl(var(--foreground))", strokeWidth: 2 }} />
          </ComposedChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

export function ExpensesCategoryMonthlyChart({ data }: { data: ChartData }) {
  const cats = data.topCategories;
  const hasOthers = data.categoryMonthly.some((r) => (r["Outras"] as number) > 0);
  const allKeys = hasOthers ? [...cats, "Outras"] : cats;
  const colorFor = (k: string) => k === "Outras" ? "hsl(var(--muted-foreground))" : (data.categoryColors[k] || "hsl(var(--primary))");

  return (
    <Card className="h-full">
      <CardContent className="p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
            Gasto Mensal por Categoria
          </h3>
        </div>
        {data.categoryMonthly.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-8">Sem dados suficientes</p>
        ) : (
          <ChartContainer config={{}} className="w-full h-[300px]">
            <BarChart data={data.categoryMonthly} margin={{ top: 5, right: 5, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
              <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" tickFormatter={(v) => `${v}€`} />
              <ChartTooltip content={<ChartTooltipContent formatter={(v, n) => (
                <span className="flex items-center justify-between gap-4">
                  <span>{n as string}</span>
                  <span className="font-mono font-medium">{fmt(v as number)}</span>
                </span>
              )} />} />
              <Legend iconSize={8} wrapperStyle={{ fontSize: "10px" }} />
              {allKeys.map((k) => (
                <Bar key={k} dataKey={k} stackId="cat" fill={colorFor(k)} radius={[0, 0, 0, 0]} />
              ))}
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
