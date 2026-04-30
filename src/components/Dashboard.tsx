import { useMemo, useState } from "react";
import { TrendingUp, TrendingDown, Wallet, CreditCard, PiggyBank, RotateCcw, Banknote, Gift } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Bar, XAxis, YAxis, CartesianGrid, Line, ComposedChart, Legend, PieChart, Pie, Cell } from "recharts";
import type { Transaction, Salary, ExtraIncome } from "@/types/finance";
import { usePeriodFilter } from "@/contexts/PeriodFilterContext";

interface DashboardProps {
  transactions: Transaction[];
  salaries: Salary[];
  extras: ExtraIncome[];
  monthlySubscriptionsCost: number;
  totalCreditsMonthly: number;
  totalSavings: number;
}

function StatCard({ icon: Icon, label, value, variant }: {
  icon: React.ElementType;
  label: string;
  value: string;
  variant: "income" | "expense" | "neutral";
}) {
  return (
    <Card className="animate-fade-in">
      <CardContent className="p-5">
        <div className="flex items-center gap-3 mb-2">
          <div className={`p-2 rounded-lg ${
            variant === "income" ? "bg-success/10 text-success" :
            variant === "expense" ? "bg-destructive/10 text-destructive" :
            "bg-primary/10 text-primary"
          }`}>
            <Icon className="h-5 w-5" />
          </div>
          <span className="text-sm text-muted-foreground">{label}</span>
        </div>
        <p className="text-2xl font-display font-bold">{value}</p>
      </CardContent>
    </Card>
  );
}

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);

const PIE_PALETTE = [
  "hsl(200, 70%, 50%)", "hsl(45, 90%, 50%)", "hsl(258, 60%, 55%)",
  "hsl(15, 80%, 55%)", "hsl(158, 64%, 40%)", "hsl(340, 60%, 50%)",
  "hsl(120, 50%, 45%)", "hsl(280, 55%, 55%)", "hsl(30, 75%, 50%)",
  "hsl(190, 60%, 45%)", "hsl(0, 65%, 55%)", "hsl(60, 70%, 45%)",
];

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default function Dashboard({ transactions, salaries, extras, monthlySubscriptionsCost, totalCreditsMonthly, totalSavings }: DashboardProps) {
  const { inRange, monthsBack } = usePeriodFilter();

  const filteredSalaries = salaries.filter((s) => inRange(s.date));
  const filteredExtras = extras.filter((e) => inRange(e.date));
  const filteredExpenses = transactions.filter((t) => t.type === "expense" && inRange(t.date));

  const totalSalaries = filteredSalaries.reduce((sum, s) => sum + s.amount, 0);
  const totalExtras = filteredExtras.reduce((sum, e) => sum + e.amount, 0);
  const totalExpenses = filteredExpenses.reduce((sum, t) => sum + t.amount, 0);
  const totalRendimentos = totalSalaries + totalExtras;
  const balance = totalRendimentos - totalExpenses;

  // Monthly evolution for the period
  const monthlyEvolution = useMemo(() => {
    const now = new Date();
    const months: { key: string; label: string }[] = [];
    for (let i = monthsBack - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i);
      months.push({
        key: monthKey(d),
        label: d.toLocaleDateString("pt-PT", { month: "short" }),
      });
    }
    return months.map((m) => {
      const income = [
        ...filteredSalaries.filter((s) => s.date.startsWith(m.key)),
        ...filteredExtras.filter((e) => e.date.startsWith(m.key)),
      ].reduce((sum, x) => sum + x.amount, 0);
      const expense = filteredExpenses
        .filter((t) => t.date.startsWith(m.key))
        .reduce((sum, t) => sum + t.amount, 0);
      return {
        month: m.label,
        rendimentos: Math.round(income * 100) / 100,
        despesas: Math.round(expense * 100) / 100,
        balanco: Math.round((income - expense) * 100) / 100,
      };
    });
  }, [filteredSalaries, filteredExtras, filteredExpenses, monthsBack]);

  // Category breakdown for filtered expenses
  const categoryBreakdown = useMemo(() => {
    const totals = new Map<string, number>();
    filteredExpenses.forEach((e) => totals.set(e.category, (totals.get(e.category) || 0) + e.amount));
    return [...totals.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([category, value], i) => ({
        category,
        value: Math.round(value * 100) / 100,
        color: PIE_PALETTE[i % PIE_PALETTE.length],
      }));
  }, [filteredExpenses]);

  const categoryTotal = categoryBreakdown.reduce((s, c) => s + c.value, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-display font-bold">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Resumo das tuas finanças</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard icon={Banknote} label="Ordenados" value={fmt(totalSalaries)} variant="income" />
        <StatCard icon={Gift} label="Extras" value={fmt(totalExtras)} variant="income" />
        <StatCard icon={TrendingUp} label="Total Rendimentos" value={fmt(totalRendimentos)} variant="income" />
        <StatCard icon={TrendingDown} label="Total Despesas" value={fmt(totalExpenses)} variant="expense" />
        <StatCard icon={Wallet} label="Balanço" value={fmt(balance)} variant={balance >= 0 ? "income" : "expense"} />
        <StatCard icon={RotateCcw} label="Subscrições / mês" value={fmt(monthlySubscriptionsCost)} variant="expense" />
        <StatCard icon={CreditCard} label="Créditos / mês" value={fmt(totalCreditsMonthly)} variant="expense" />
        <StatCard icon={PiggyBank} label="Poupanças" value={fmt(totalSavings)} variant="neutral" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardContent className="p-5">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
              Rendimentos vs Despesas
            </h3>
            <ChartContainer
              config={{
                rendimentos: { label: "Rendimentos", color: "hsl(var(--success))" },
                despesas: { label: "Despesas", color: "hsl(var(--destructive))" },
                balanco: { label: "Balanço", color: "hsl(var(--foreground))" },
              }}
              className="aspect-[3/2] max-h-[320px]"
            >
              <ComposedChart data={monthlyEvolution}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
                <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" tickFormatter={(v) => `${v}€`} />
                <ChartTooltip content={<ChartTooltipContent formatter={(v, n) => (
                  <span className="flex items-center justify-between gap-4">
                    <span>{n as string}</span>
                    <span className="font-mono font-medium">{fmt(v as number)}</span>
                  </span>
                )} />} />
                <Legend iconSize={10} wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="rendimentos" name="Rendimentos" fill="hsl(var(--success))" radius={[3, 3, 0, 0]} />
                <Bar dataKey="despesas" name="Despesas" fill="hsl(var(--destructive))" radius={[3, 3, 0, 0]} />
                <Line type="monotone" dataKey="balanco" name="Balanço" stroke="hsl(var(--foreground))" strokeWidth={2}
                  dot={{ r: 4, fill: "hsl(var(--background))", stroke: "hsl(var(--foreground))", strokeWidth: 2 }} />
              </ComposedChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-4">
              Despesas por Categoria
            </h3>
            {categoryBreakdown.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-12">Sem despesas no período</p>
            ) : (
              <>
                <ChartContainer config={{}} className="aspect-square max-h-[220px]">
                  <PieChart>
                    <Pie data={categoryBreakdown} dataKey="value" nameKey="category" innerRadius="55%" outerRadius="85%" paddingAngle={2}>
                      {categoryBreakdown.map((c) => (<Cell key={c.category} fill={c.color} />))}
                    </Pie>
                    <ChartTooltip content={<ChartTooltipContent formatter={(v, n) => (
                      <span className="flex items-center justify-between gap-4">
                        <span>{n as string}</span>
                        <span className="font-mono font-medium">{fmt(v as number)}</span>
                      </span>
                    )} />} />
                  </PieChart>
                </ChartContainer>
                <div className="mt-3 space-y-1.5 max-h-[160px] overflow-y-auto">
                  {categoryBreakdown.map((c) => (
                    <div key={c.category} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                        <span className="truncate">{c.category}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-medium">{fmt(c.value)}</span>
                        <span className="text-muted-foreground w-10 text-right">{categoryTotal > 0 ? `${((c.value / categoryTotal) * 100).toFixed(0)}%` : "0%"}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
