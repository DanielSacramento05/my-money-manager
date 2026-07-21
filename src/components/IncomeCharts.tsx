import { useMemo } from "react";
import type { Salary, ExtraIncome } from "@/types/finance";
import { Card, CardContent } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import {
  Bar, XAxis, YAxis, CartesianGrid, Line, ComposedChart, Legend,
} from "recharts";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { usePeriodFilter } from "@/contexts/PeriodFilterContext";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);
const pct = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;

const PERSON_COLORS: Record<string, string> = {
  Daniel: "hsl(200, 70%, 50%)",
  Iara: "hsl(340, 60%, 50%)",
};

function getMonthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

interface Props {
  salaries: Salary[];
  extras: ExtraIncome[];
}

export default function IncomeCharts({ salaries, extras }: Props) {
  const { monthsBackInclusive, referenceDateInclusive } = usePeriodFilter();
  const currentMonthKey = getMonthKey(referenceDateInclusive);

  const months = useMemo(() => {
    const m: string[] = [];
    for (let i = monthsBackInclusive - 1; i >= 0; i--) {
      const d = new Date(referenceDateInclusive.getFullYear(), referenceDateInclusive.getMonth() - i);
      m.push(getMonthKey(d));
    }
    return m;
  }, [monthsBackInclusive, referenceDateInclusive]);

  const heatmapMonths = useMemo(() => {
    const m: string[] = [];
    for (let i = monthsBackInclusive - 1; i >= 0; i--) {
      const d = new Date(referenceDateInclusive.getFullYear(), referenceDateInclusive.getMonth() - i);
      m.push(getMonthKey(d));
    }
    return m;
  }, [monthsBackInclusive, referenceDateInclusive]);


  const people = useMemo(() => [...new Set(salaries.map((s) => s.person))], [salaries]);

  const monthlyData = useMemo(() => {
    return months.map((month) => {
      const entry: Record<string, any> = { month, monthLabel: "" };
      const [y, m] = month.split("-");
      entry.monthLabel = new Date(parseInt(y), parseInt(m) - 1).toLocaleDateString("pt-PT", { month: "short" });

      let total = 0;
      people.forEach((person) => {
        const sum = salaries
          .filter((s) => s.person === person && s.date.startsWith(month))
          .reduce((acc, s) => acc + s.amount, 0);
        entry[person] = sum;
        total += sum;
      });

      const extrasSum = extras
        .filter((e) => e.date.startsWith(month))
        .reduce((acc, e) => acc + e.amount, 0);
      entry.extras = extrasSum;
      entry.total = total + extrasSum;
      return entry;
    });
  }, [months, salaries, extras, people]);

  const currentData = monthlyData.find((d) => d.month === currentMonthKey);
  const currentTotal = currentData?.total || 0;
  const currentIdx = monthlyData.findIndex((d) => d.month === currentMonthKey);
  const prevData = currentIdx > 0 ? monthlyData[currentIdx - 1] : null;
  const prevTotal = prevData?.total || 0;
  const monthChange = prevTotal > 0 ? ((currentTotal - prevTotal) / prevTotal) * 100 : 0;
  const avgMonthly = monthlyData.length > 0
    ? monthlyData.reduce((s, d) => s + d.total, 0) / monthlyData.length
    : 0;

  // Heatmap data per person
  const heatmapData = useMemo(() => {
    return people.map((person) => {
      const values = heatmapMonths.map((m) =>
        salaries.filter((s) => s.person === person && s.date.startsWith(m)).reduce((acc, s) => acc + s.amount, 0)
      );
      return { person, values };
    });
  }, [people, salaries, heatmapMonths]);

  const allHeatValues = heatmapData.flatMap((d) => d.values).filter((v) => v > 0);
  const heatMin = Math.min(...allHeatValues, 0);
  const heatMax = Math.max(...allHeatValues, 1);

  function heatColor(value: number): string {
    if (value === 0) return "hsl(var(--muted))";
    const ratio = Math.min((value - heatMin) / (heatMax - heatMin || 1), 1);
    if (ratio < 0.33) return "hsl(142, 60%, 75%)";
    if (ratio < 0.66) return "hsl(45, 80%, 65%)";
    return "hsl(158, 64%, 45%)";
  }

  const heatMonthLabels = heatmapMonths.map((m) => {
    const [y, mo] = m.split("-");
    return new Date(parseInt(y), parseInt(mo) - 1).toLocaleDateString("pt-PT", { month: "short" });
  });

  const chartConfig = {
    ...Object.fromEntries(people.map((p) => [p, { label: p, color: PERSON_COLORS[p] || "hsl(200, 50%, 50%)" }])),
    extras: { label: "Extras", color: "hsl(45, 90%, 50%)" },
    total: { label: "Total", color: "hsl(var(--foreground))" },
  };

  if (salaries.length === 0 && extras.length === 0) return null;

  return (
    <div className="space-y-5">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase font-medium">Mês Atual</p>
            <p className="text-xl font-bold font-display mt-1">{fmt(currentTotal)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase font-medium">Média Mensal</p>
            <p className="text-xl font-bold font-display mt-1">{fmt(avgMonthly)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground uppercase font-medium">vs Mês Anterior</p>
            <div className="flex items-center justify-center gap-1 mt-1">
              {monthChange > 0 ? (
                <TrendingUp className="h-4 w-4 text-success" />
              ) : monthChange < 0 ? (
                <TrendingDown className="h-4 w-4 text-destructive" />
              ) : (
                <Minus className="h-4 w-4 text-muted-foreground" />
              )}
              <span className={`text-xl font-bold font-display ${
                monthChange > 0 ? "text-success" : monthChange < 0 ? "text-destructive" : ""
              }`}>
                {pct(monthChange)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Heatmap */}
      {heatmapData.length > 0 && (
        <Card>
          <CardContent className="p-5">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
              Mapa de Calor
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr>
                    <th className="text-left py-1.5 pr-3 font-medium text-muted-foreground">Pessoa</th>
                    {heatMonthLabels.map((m, i) => (
                      <th key={i} className="text-center py-1.5 px-1 font-medium text-muted-foreground capitalize">{m}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {heatmapData.map((row) => (
                    <tr key={row.person}>
                      <td className="py-1.5 pr-3 font-medium">{row.person}</td>
                      {row.values.map((val, i) => (
                        <td key={i} className="text-center py-1 px-1">
                          <div
                            className="rounded px-1.5 py-1 font-medium mx-auto min-w-[48px]"
                            style={{ backgroundColor: heatColor(val), color: val > 0 && (val - heatMin) / (heatMax - heatMin || 1) > 0.5 ? "#fff" : undefined }}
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
              <div className="flex items-center gap-1"><div className="h-2.5 w-5 rounded" style={{ backgroundColor: "hsl(158, 64%, 45%)" }} /> Alto</div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Evolution chart */}
      <Card>
        <CardContent className="p-5">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
            Evolução Mensal
          </h3>
          <ChartContainer config={chartConfig} className="aspect-[3/2] max-h-[320px]">
            <ComposedChart data={monthlyData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis dataKey="monthLabel" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
              <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" tickFormatter={(v) => `${v}€`} />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    formatter={(value, name) => {
                      const label = name === "total" ? "Total" : name === "extras" ? "Extras" : (name as string);
                      return (
                        <span className="flex items-center justify-between gap-4">
                          <span>{label}</span>
                          <span className="font-mono font-medium">{fmt(value as number)}</span>
                        </span>
                      );
                    }}
                  />
                }
              />
              <Legend iconSize={10} wrapperStyle={{ fontSize: "12px" }} />
              {people.map((person, i) => (
                <Bar
                  key={person}
                  dataKey={person}
                  name={person}
                  stackId="a"
                  fill={PERSON_COLORS[person] || "hsl(200, 50%, 50%)"}
                  radius={i === people.length - 1 && extras.length === 0 ? [3, 3, 0, 0] : [0, 0, 0, 0]}
                />
              ))}
              {extras.length > 0 && (
                <Bar
                  dataKey="extras"
                  name="extras"
                  stackId="a"
                  fill="hsl(45, 90%, 50%)"
                  radius={[3, 3, 0, 0]}
                />
              )}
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
    </div>
  );
}
