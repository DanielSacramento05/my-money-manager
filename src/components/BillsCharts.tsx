import type { Bill } from "@/types/finance";
import { Card, CardContent } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Legend } from "recharts";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);

const CATEGORY_LABELS: Record<string, string> = {
  agua: "Água",
  luz: "Luz",
  internet: "Internet",
  gas: "Gás",
  telefone: "Telefone",
  seguros: "Seguros",
};

const CATEGORY_COLORS: Record<string, string> = {
  agua: "hsl(200, 70%, 50%)",
  luz: "hsl(45, 90%, 50%)",
  internet: "hsl(258, 60%, 55%)",
  gas: "hsl(15, 80%, 55%)",
  telefone: "hsl(158, 64%, 40%)",
  seguros: "hsl(340, 60%, 50%)",
};

function getMonthlyEquivalent(bill: Bill): number {
  if (bill.frequency === "weekly") {
    return (bill.weeklyAmount || 0) * 52 / 12;
  }
  if (bill.frequency === "yearly") {
    const lastPayment = bill.payments?.[0];
    return lastPayment ? lastPayment.amount / 12 : 0;
  }
  const lastPayment = bill.payments?.[0];
  return lastPayment?.amount || 0;
}

interface Props {
  bills: Bill[];
}

export default function BillsCharts({ bills }: Props) {
  if (bills.length === 0) return null;

  // 1. Distribution by category (pie)
  const categoryTotals = bills.reduce((acc, bill) => {
    const cat = bill.category;
    acc[cat] = (acc[cat] || 0) + getMonthlyEquivalent(bill);
    return acc;
  }, {} as Record<string, number>);

  const pieData = Object.entries(categoryTotals)
    .filter(([, v]) => v > 0)
    .map(([key, value]) => ({
      name: CATEGORY_LABELS[key] || key,
      value: Math.round(value * 100) / 100,
      fill: CATEGORY_COLORS[key] || "hsl(var(--primary))",
    }));

  const pieConfig = Object.fromEntries(
    pieData.map((d) => [d.name, { label: d.name, color: d.fill }])
  );

  // 2. Payment history — last 6 months
  const allPayments = bills
    .filter((b) => b.frequency !== "weekly")
    .flatMap((b) =>
      (b.payments || []).map((p) => ({
        month: p.month,
        amount: b.frequency === "yearly" ? p.amount / 12 : p.amount,
        category: b.category,
      }))
    );

  const monthMap = new Map<string, Record<string, number>>();
  allPayments.forEach(({ month, amount, category }) => {
    if (!monthMap.has(month)) monthMap.set(month, {});
    const entry = monthMap.get(month)!;
    entry[category] = (entry[category] || 0) + amount;
  });

  // Add weekly bills to each month
  const weeklyMonthly = bills
    .filter((b) => b.frequency === "weekly")
    .reduce((acc, b) => {
      acc[b.category] = (acc[b.category] || 0) + (b.weeklyAmount || 0) * 52 / 12;
      return acc;
    }, {} as Record<string, number>);

  const sortedMonths = [...monthMap.keys()].sort().slice(-6);

  // If no payment history months, show at least current month for weekly
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  if (sortedMonths.length === 0 && Object.keys(weeklyMonthly).length > 0) {
    sortedMonths.push(currentMonth);
    monthMap.set(currentMonth, {});
  }

  const barData = sortedMonths.map((month) => {
    const entry = monthMap.get(month) || {};
    const combined = { ...entry };
    // Add weekly estimates
    Object.entries(weeklyMonthly).forEach(([cat, val]) => {
      combined[cat] = (combined[cat] || 0) + val;
    });
    const [year, m] = month.split("-");
    const label = new Date(parseInt(year), parseInt(m) - 1).toLocaleDateString("pt-PT", { month: "short" });
    return { month: label, ...combined };
  });

  const activeCats = [...new Set(bills.map((b) => b.category))];

  const barConfig = Object.fromEntries(
    activeCats.map((cat) => [cat, { label: CATEGORY_LABELS[cat], color: CATEGORY_COLORS[cat] }])
  );

  // 3. Frequency breakdown
  const freqLabels: Record<string, string> = {
    weekly: "Semanal",
    monthly: "Mensal",
    bimonthly: "Bimensal",
    yearly: "Anual",
  };
  const freqColors: Record<string, string> = {
    weekly: "hsl(158, 64%, 40%)",
    monthly: "hsl(200, 70%, 50%)",
    bimonthly: "hsl(258, 60%, 55%)",
    yearly: "hsl(45, 90%, 50%)",
  };
  const freqTotals = bills.reduce((acc, bill) => {
    acc[bill.frequency] = (acc[bill.frequency] || 0) + getMonthlyEquivalent(bill);
    return acc;
  }, {} as Record<string, number>);

  const freqData = Object.entries(freqTotals)
    .filter(([, v]) => v > 0)
    .map(([key, value]) => ({
      name: freqLabels[key] || key,
      value: Math.round(value * 100) / 100,
      fill: freqColors[key] || "hsl(var(--muted))",
    }));

  const freqConfig = Object.fromEntries(
    freqData.map((d) => [d.name, { label: d.name, color: d.fill }])
  );

  const totalMonthly = pieData.reduce((s, d) => s + d.value, 0);

  return (
    <div className="space-y-4">
      {/* Category distribution */}
      <Card>
        <CardContent className="p-5">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
            Distribuição por Categoria
          </h3>
          <ChartContainer config={pieConfig} className="aspect-square max-h-[220px] mx-auto">
            <PieChart>
              <Pie
                data={pieData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={80}
                strokeWidth={2}
                stroke="hsl(var(--card))"
              >
                {pieData.map((entry, i) => (
                  <Cell key={i} fill={entry.fill} />
                ))}
              </Pie>
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    formatter={(value) => fmt(value as number)}
                  />
                }
              />
            </PieChart>
          </ChartContainer>
          <div className="mt-3 space-y-1.5">
            {pieData.map((d) => (
              <div key={d.name} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: d.fill }} />
                  <span className="text-muted-foreground">{d.name}</span>
                </div>
                <span className="font-medium">{fmt(d.value)}<span className="text-muted-foreground text-xs ml-1">/ mês</span></span>
              </div>
            ))}
            <div className="border-t pt-1.5 flex items-center justify-between text-sm font-semibold">
              <span>Total</span>
              <span>{fmt(totalMonthly)}<span className="text-muted-foreground text-xs font-normal ml-1">/ mês</span></span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Frequency breakdown */}
      {freqData.length > 1 && (
        <Card>
          <CardContent className="p-5">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
              Por Frequência
            </h3>
            <ChartContainer config={freqConfig} className="aspect-[4/3] max-h-[180px] mx-auto">
              <PieChart>
                <Pie
                  data={freqData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={65}
                  strokeWidth={2}
                  stroke="hsl(var(--card))"
                >
                  {freqData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Pie>
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value) => fmt(value as number)}
                    />
                  }
                />
              </PieChart>
            </ChartContainer>
            <div className="mt-3 space-y-1.5">
              {freqData.map((d) => (
                <div key={d.name} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: d.fill }} />
                    <span className="text-muted-foreground">{d.name}</span>
                  </div>
                  <span className="font-medium">{fmt(d.value)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Monthly evolution bar chart */}
      {barData.length > 0 && (
        <Card>
          <CardContent className="p-5">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
              Evolução Mensal
            </h3>
            <ChartContainer config={barConfig} className="aspect-[4/3] max-h-[220px]">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
                <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      formatter={(value) => fmt(value as number)}
                    />
                  }
                />
                {activeCats.map((cat) => (
                  <Bar
                    key={cat}
                    dataKey={cat}
                    name={CATEGORY_LABELS[cat]}
                    stackId="a"
                    fill={CATEGORY_COLORS[cat]}
                    radius={[2, 2, 0, 0]}
                  />
                ))}
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
