import { useMemo } from "react";
import {
  TrendingUp, TrendingDown, Wallet, PiggyBank, Activity, Target,
  Receipt, RotateCcw, CreditCard, ShoppingBag,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import {
  Bar, XAxis, YAxis, CartesianGrid, Line, ComposedChart, Legend,
  PieChart, Pie, Cell,
} from "recharts";
import type { Transaction, Salary, ExtraIncome, Bill } from "@/types/finance";
import { usePeriodFilter } from "@/contexts/PeriodFilterContext";
import { useBillsChartData, BillsHeatmap } from "./BillsCharts";

interface DashboardProps {
  transactions: Transaction[];
  salaries: Salary[];
  extras: ExtraIncome[];
  bills: Bill[];
  monthlySubscriptionsCost: number;
  totalCreditsMonthly: number;
  totalSavings: number;
}

const fmt = (n: number) =>
  new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);

const fmtCompact = (n: number) =>
  new Intl.NumberFormat("pt-PT", {
    style: "currency", currency: "EUR", maximumFractionDigits: 0,
  }).format(n);

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function getBillMonthlyEquivalent(bill: Bill): number {
  if (bill.frequency === "weekly") return (bill.weeklyAmount || 0) * 52 / 12;
  const lp = bill.payments && bill.payments.length > 0
    ? [...bill.payments].sort((a, b) => b.month.localeCompare(a.month))[0]
    : null;
  if (bill.frequency === "yearly") return lp ? lp.amount / 12 : 0;
  if (bill.frequency === "bimonthly") return lp ? lp.amount / 2 : 0;
  return lp?.amount || 0;
}

interface HeroCardProps {
  icon: React.ElementType;
  label: string;
  value: string;
  hint?: string;
  tone: "positive" | "negative" | "neutral" | "accent";
  trend?: number;
}

function HeroCard({ icon: Icon, label, value, hint, tone, trend }: HeroCardProps) {
  const toneClasses = {
    positive: "from-success/20 via-success/5 to-transparent text-success",
    negative: "from-destructive/20 via-destructive/5 to-transparent text-destructive",
    neutral: "from-primary/20 via-primary/5 to-transparent text-primary",
    accent: "from-accent/25 via-accent/5 to-transparent text-accent-foreground",
  }[tone];

  return (
    <Card className="relative overflow-hidden border-border/40 bg-card/60 backdrop-blur-xl shadow-md hover:shadow-lg transition-all duration-300 animate-fade-in">
      <div className={`absolute inset-0 bg-gradient-to-br ${toneClasses} opacity-90 pointer-events-none`} />
      <div className="absolute -top-6 -right-6 h-24 w-24 rounded-full bg-current opacity-[0.06] blur-2xl" />
      <CardContent className="relative p-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-background/40 backdrop-blur-sm border border-border/30 shrink-0">
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium truncate">{label}</p>
              {trend !== undefined && (
                <div className={`flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-background/40 backdrop-blur-sm ${
                  trend > 0 ? "text-success" : trend < 0 ? "text-destructive" : "text-muted-foreground"
                }`}>
                  {trend > 0 ? <TrendingUp className="h-2.5 w-2.5" /> : trend < 0 ? <TrendingDown className="h-2.5 w-2.5" /> : null}
                  {Math.abs(trend).toFixed(1)}%
                </div>
              )}
            </div>
            <p className="text-xl font-display font-bold text-foreground leading-tight mt-0.5">{value}</p>
            {hint && <p className="text-[10px] text-muted-foreground mt-0.5 truncate" title={hint}>{hint}</p>}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const FIXED_COLORS = {
  bills: "hsl(200, 70%, 55%)",
  subscriptions: "hsl(280, 60%, 60%)",
  credits: "hsl(15, 80%, 60%)",
  variable: "hsl(45, 85%, 55%)",
};

export default function Dashboard({
  transactions, salaries, extras, bills,
  monthlySubscriptionsCost, totalCreditsMonthly, totalSavings,
}: DashboardProps) {
  const { inRange, monthsBack } = usePeriodFilter();

  const filteredSalaries = salaries.filter((s) => inRange(s.date));
  const filteredExtras = extras.filter((e) => inRange(e.date));
  const filteredExpenses = transactions.filter((t) => t.type === "expense" && inRange(t.date));

  const totalSalaries = filteredSalaries.reduce((s, x) => s + x.amount, 0);
  const totalExtras = filteredExtras.reduce((s, x) => s + x.amount, 0);
  const totalRendimentos = totalSalaries + totalExtras;
  const totalExpenses = filteredExpenses.reduce((s, x) => s + x.amount, 0);
  const balance = totalRendimentos - totalExpenses;

  const savingsRate = totalRendimentos > 0 ? (balance / totalRendimentos) * 100 : 0;
  const expenseRatio = totalRendimentos > 0 ? (totalExpenses / totalRendimentos) * 100 : 0;

  // Monthly evolution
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
      ].reduce((s, x) => s + x.amount, 0);
      const expense = filteredExpenses
        .filter((t) => t.date.startsWith(m.key))
        .reduce((s, t) => s + t.amount, 0);
      return {
        month: m.label,
        rendimentos: Math.round(income * 100) / 100,
        despesas: Math.round(expense * 100) / 100,
        balanco: Math.round((income - expense) * 100) / 100,
      };
    });
  }, [filteredSalaries, filteredExtras, filteredExpenses, monthsBack]);

  // Trend: last month vs previous (within evolution)
  const lastTwo = monthlyEvolution.slice(-2);
  const balanceTrend = lastTwo.length === 2 && lastTwo[0].balanco !== 0
    ? ((lastTwo[1].balanco - lastTwo[0].balanco) / Math.abs(lastTwo[0].balanco)) * 100
    : undefined;

  // Top category for hint
  const topCategory = useMemo(() => {
    const totals = new Map<string, number>();
    filteredExpenses.forEach((e) => totals.set(e.category, (totals.get(e.category) || 0) + e.amount));
    const top = [...totals.entries()].sort((a, b) => b[1] - a[1])[0];
    return top ? { name: top[0], amount: top[1] } : null;
  }, [filteredExpenses]);

  // Fixed cost breakdown (monthly)
  const billsMonthly = bills.reduce((s, b) => s + getBillMonthlyEquivalent(b), 0);
  const variableMonthly = filteredExpenses.length > 0 && monthsBack > 0
    ? totalExpenses / monthsBack
    : 0;

  const fixedBreakdown = useMemo(() => {
    const items = [
      { key: "bills", label: "Contas Fixas", value: billsMonthly, color: FIXED_COLORS.bills },
      { key: "subscriptions", label: "Subscrições", value: monthlySubscriptionsCost, color: FIXED_COLORS.subscriptions },
      { key: "credits", label: "Créditos", value: totalCreditsMonthly, color: FIXED_COLORS.credits },
      { key: "variable", label: "Despesas Variáveis", value: variableMonthly, color: FIXED_COLORS.variable },
    ].filter((i) => i.value > 0);
    return items;
  }, [billsMonthly, monthlySubscriptionsCost, totalCreditsMonthly, variableMonthly]);

  const fixedTotal = fixedBreakdown.reduce((s, i) => s + i.value, 0);

  // Top 5 expenses in period
  const topExpenses = useMemo(() => {
    return [...filteredExpenses]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
  }, [filteredExpenses]);
  const topExpensesMax = topExpenses[0]?.amount || 1;

  // Bills heatmap reuse
  const billsChartData = useBillsChartData(bills);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-display font-bold">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Visão geral da tua saúde financeira</p>
      </div>

      {/* Hero cards: Saúde financeira */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <HeroCard
          icon={Wallet}
          label="Saldo do período"
          value={fmt(balance)}
          hint={`${fmt(totalRendimentos)} − ${fmt(totalExpenses)}`}
          tone={balance >= 0 ? "positive" : "negative"}
          trend={balanceTrend}
        />
        <HeroCard
          icon={Target}
          label="Taxa de poupança"
          value={`${savingsRate.toFixed(1)}%`}
          hint={savingsRate >= 20 ? "Excelente! 🎯" : savingsRate >= 10 ? "Bom ritmo" : savingsRate >= 0 ? "Margem para melhorar" : "Estás a gastar mais do que ganhas"}
          tone={savingsRate >= 20 ? "positive" : savingsRate >= 0 ? "accent" : "negative"}
        />
        <HeroCard
          icon={Activity}
          label="Despesas / Rendimentos"
          value={`${expenseRatio.toFixed(0)}%`}
          hint={topCategory ? `Maior: ${topCategory.name} · ${fmtCompact(topCategory.amount)}` : "Sem despesas no período"}
          tone={expenseRatio < 70 ? "positive" : expenseRatio < 100 ? "accent" : "negative"}
        />
        <HeroCard
          icon={PiggyBank}
          label="Total em poupanças"
          value={fmt(totalSavings)}
          hint={`Custo fixo mensal: ${fmtCompact(fixedTotal)}`}
          tone="neutral"
        />
      </div>

      {/* Rendimentos vs Despesas */}
      <Card className="border-border/40 bg-card/60 backdrop-blur-xl shadow-lg">
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              Rendimentos vs Despesas
            </h3>
            <span className="text-xs text-muted-foreground">
              Últimos {monthsBack} {monthsBack === 1 ? "mês" : "meses"}
            </span>
          </div>
          <ChartContainer
            config={{
              rendimentos: { label: "Rendimentos", color: "hsl(var(--success))" },
              despesas: { label: "Despesas", color: "hsl(var(--destructive))" },
              balanco: { label: "Balanço", color: "hsl(var(--foreground))" },
            }}
            className="aspect-[3/1] max-h-[320px] w-full"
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
              <Bar dataKey="rendimentos" name="Rendimentos" fill="hsl(var(--success))" radius={[4, 4, 0, 0]} />
              <Bar dataKey="despesas" name="Despesas" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} />
              <Line type="monotone" dataKey="balanco" name="Balanço" stroke="hsl(var(--foreground))" strokeWidth={2.5}
                dot={{ r: 4, fill: "hsl(var(--background))", stroke: "hsl(var(--foreground))", strokeWidth: 2 }} />
            </ComposedChart>
          </ChartContainer>
        </CardContent>
      </Card>

      {/* Heatmap das contas fixas */}
      {billsChartData && (
        <div className="[&_.bg-card]:bg-card/60 [&_.bg-card]:backdrop-blur-xl [&_.bg-card]:border-border/40 [&_.bg-card]:shadow-lg">
          <BillsHeatmap data={billsChartData} />
        </div>
      )}

      {/* Breakdown custo fixo + Top 5 despesas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="border-border/40 bg-card/60 backdrop-blur-xl shadow-lg">
          <CardContent className="p-5">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-1">
              Custo fixo mensal
            </h3>
            <p className="text-2xl font-display font-bold mb-4">{fmt(fixedTotal)}</p>
            {fixedBreakdown.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-12">Sem custos fixos registados</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-4 items-center">
                <ChartContainer config={{}} className="aspect-square max-h-[180px] mx-auto">
                  <PieChart>
                    <Pie data={fixedBreakdown} dataKey="value" nameKey="label" innerRadius="60%" outerRadius="90%" paddingAngle={3}>
                      {fixedBreakdown.map((c) => (<Cell key={c.key} fill={c.color} stroke="hsl(var(--background))" strokeWidth={2} />))}
                    </Pie>
                    <ChartTooltip content={<ChartTooltipContent formatter={(v, n) => (
                      <span className="flex items-center justify-between gap-4">
                        <span>{n as string}</span>
                        <span className="font-mono font-medium">{fmt(v as number)}</span>
                      </span>
                    )} />} />
                  </PieChart>
                </ChartContainer>
                <div className="space-y-2">
                  {fixedBreakdown.map((item) => {
                    const Icon = item.key === "bills" ? Receipt
                      : item.key === "subscriptions" ? RotateCcw
                      : item.key === "credits" ? CreditCard
                      : ShoppingBag;
                    return (
                      <div key={item.key} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/40 transition-colors">
                        <div className="p-1.5 rounded-md" style={{ backgroundColor: `${item.color}20`, color: item.color }}>
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{item.label}</p>
                          <p className="text-xs text-muted-foreground">
                            {fixedTotal > 0 ? `${((item.value / fixedTotal) * 100).toFixed(0)}%` : "0%"}
                          </p>
                        </div>
                        <span className="font-display font-semibold text-sm">{fmt(item.value)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/40 bg-card/60 backdrop-blur-xl shadow-lg">
          <CardContent className="p-5">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-1">
              Top 5 despesas do período
            </h3>
            <p className="text-2xl font-display font-bold mb-4 text-destructive">{fmt(topExpenses.reduce((s, e) => s + e.amount, 0))}</p>
            {topExpenses.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-12">Sem despesas no período</p>
            ) : (
              <div className="space-y-3">
                {topExpenses.map((tx, i) => {
                  const widthPct = (tx.amount / topExpensesMax) * 100;
                  return (
                    <div key={tx.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="flex items-center justify-center h-5 w-5 rounded-md bg-muted text-xs font-semibold text-muted-foreground">
                            {i + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="font-medium truncate">{tx.description}</p>
                            <p className="text-xs text-muted-foreground">
                              {tx.category} · {new Date(tx.date).toLocaleDateString("pt-PT")}
                            </p>
                          </div>
                        </div>
                        <span className="font-display font-semibold text-destructive shrink-0">
                          -{fmt(tx.amount)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-destructive/60 to-destructive transition-all duration-500"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
