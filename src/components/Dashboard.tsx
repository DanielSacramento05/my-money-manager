import { useMemo, useState } from "react";
import {
  TrendingUp, TrendingDown, Wallet, PiggyBank, Activity, Target,
  Receipt, CreditCard, ShoppingBag,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import {
  Bar, XAxis, YAxis, CartesianGrid, Line, ComposedChart, Legend,
  PieChart, Pie, Cell, AreaChart, Area,
} from "recharts";
import type { Transaction, Salary, ExtraIncome, Bill, Credit } from "@/types/finance";
import { usePeriodFilter } from "@/contexts/PeriodFilterContext";
import { useBillsChartData, BillsHeatmap } from "./BillsCharts";

interface DashboardProps {
  transactions: Transaction[];
  salaries: Salary[];
  extras: ExtraIncome[];
  bills: Bill[];
  credits?: Credit[];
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
      <div className="absolute -top-8 -right-8 h-28 w-28 rounded-full bg-current opacity-[0.06] blur-2xl" />
      <CardContent className="relative p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="p-2 rounded-lg bg-background/40 backdrop-blur-sm border border-border/30">
            <Icon className="h-4 w-4" />
          </div>
          {trend !== undefined && (
            <div className={`flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-background/40 backdrop-blur-sm ${
              trend > 0 ? "text-success" : trend < 0 ? "text-destructive" : "text-muted-foreground"
            }`}>
              {trend > 0 ? <TrendingUp className="h-2.5 w-2.5" /> : trend < 0 ? <TrendingDown className="h-2.5 w-2.5" /> : null}
              {Math.abs(trend).toFixed(1)}%
            </div>
          )}
        </div>
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">{label}</p>
        <p className="text-2xl font-display font-bold text-foreground leading-tight mt-0.5">{value}</p>
        {hint && <p className="text-[11px] text-muted-foreground mt-1.5 truncate" title={hint}>{hint}</p>}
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
  transactions, salaries, extras, bills, credits = [],
  totalCreditsMonthly, totalSavings,
}: DashboardProps) {
  const { inRangeStrict, monthsBack, referenceDate } = usePeriodFilter();
  const [evolutionMode, setEvolutionMode] = useState<"bars" | "lines">("bars");

  const filteredSalaries = salaries.filter((s) => inRangeStrict(s.date));
  const filteredExtras = extras.filter((e) => inRangeStrict(e.date));
  // Despesas variáveis (sem contas fixas nem créditos)
  const variableExpenses = transactions.filter(
    (t) => t.type === "expense" && t.category !== "Contas Fixas" && t.category !== "Créditos" && inRangeStrict(t.date)
  );
  // Prestações de crédito pagas: fonte única de verdade (evita duplicar com as transações)
  const creditExpenses: Transaction[] = useMemo(
    () =>
      credits.flatMap((c) =>
        (c.payments || []).map((p) => ({
          id: p.id,
          description: p.note || c.name,
          amount: p.amount,
          type: "expense" as const,
          category: "Créditos",
          date: p.date,
        })),
      ),
    [credits],
  );
  // Pagamentos de contas fixas: fonte única de verdade (as transações "Contas Fixas" são excluídas)
  const billExpenses: Transaction[] = useMemo(
    () =>
      bills.flatMap((b) =>
        (b.payments || []).map((p) => ({
          id: `bill-${p.id}`,
          description: b.name,
          amount: p.amount,
          type: "expense" as const,
          category: "Contas Fixas",
          date: `${(p as { month?: string }).month || ""}-01`,
        })),
      ),
    [bills],
  );
  const filteredExpenses = [
    ...variableExpenses,
    ...creditExpenses.filter((p) => inRangeStrict(p.date)),
    ...billExpenses.filter((p) => inRangeStrict(p.date)),
  ];

  const totalSalaries = filteredSalaries.reduce((s, x) => s + x.amount, 0);
  const totalExtras = filteredExtras.reduce((s, x) => s + x.amount, 0);
  const totalRendimentos = totalSalaries + totalExtras;
  const totalExpenses = filteredExpenses.reduce((s, x) => s + x.amount, 0);
  const balance = totalRendimentos - totalExpenses;

  const savingsRate = totalRendimentos > 0 ? (balance / totalRendimentos) * 100 : 0;
  const expenseRatio = totalRendimentos > 0 ? (totalExpenses / totalRendimentos) * 100 : 0;

  // Monthly evolution
  const monthlyEvolution = useMemo(() => {
    const months: { key: string; label: string }[] = [];
    for (let i = monthsBack - 1; i >= 0; i--) {
      const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - i);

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
  }, [filteredSalaries, filteredExtras, filteredExpenses, monthsBack, referenceDate]);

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
  const totalVariable = variableExpenses.reduce((s, x) => s + x.amount, 0);
  const variableMonthly = variableExpenses.length > 0 && monthsBack > 0
    ? totalVariable / monthsBack
    : 0;

  const fixedBreakdown = useMemo(() => {
    const items = [
      { key: "bills", label: "Contas Fixas", value: billsMonthly, color: FIXED_COLORS.bills },
      { key: "credits", label: "Créditos", value: totalCreditsMonthly, color: FIXED_COLORS.credits },
      { key: "variable", label: "Despesas Variáveis", value: variableMonthly, color: FIXED_COLORS.variable },
    ].filter((i) => i.value > 0);
    return items;
  }, [billsMonthly, totalCreditsMonthly, variableMonthly]);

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

  // Current month snapshot (raw, not filtered by period)
  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const currentMonthLabel = now.toLocaleDateString("pt-PT", { month: "long", year: "numeric" });
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dayOfMonth = now.getDate();
  const monthProgress = dayOfMonth / daysInMonth;

  const currentIncome = [
    ...salaries.filter((s) => s.date.startsWith(currentMonthKey)),
    ...extras.filter((e) => e.date.startsWith(currentMonthKey)),
  ].reduce((s, x) => s + x.amount, 0);
  const currentExpensesList = [
    ...transactions.filter(
      (t) => t.type === "expense" && t.category !== "Contas Fixas" && t.category !== "Créditos" && t.date.startsWith(currentMonthKey)
    ),
    ...creditExpenses.filter((p) => p.date?.startsWith(currentMonthKey)),
    ...billExpenses.filter((p) => p.date?.startsWith(currentMonthKey)),
  ];
  const currentExpenses = currentExpensesList.reduce((s, x) => s + x.amount, 0);
  const currentBalance = currentIncome - currentExpenses;
  const projectedExpenses = monthProgress > 0 ? currentExpenses / monthProgress : 0;
  const currentCategoryBreakdown = useMemo(() => {
    const totals = new Map<string, number>();
    currentExpensesList.forEach((e) => totals.set(e.category, (totals.get(e.category) || 0) + e.amount));
    return [...totals.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([category, value], i) => ({
        category,
        value: Math.round(value * 100) / 100,
        color: `hsl(${(i * 47) % 360}, 65%, 55%)`,
      }));
  }, [currentExpensesList]);
  const currentTopCategory = currentCategoryBreakdown[0]
    ? { name: currentCategoryBreakdown[0].category, amount: currentCategoryBreakdown[0].value }
    : null;

  // Daily cumulative spending (current month)
  const dailyCumulative = useMemo(() => {
    const perDay = new Array(daysInMonth).fill(0);
    currentExpensesList.forEach((e) => {
      const day = parseInt(e.date.slice(8, 10));
      if (day >= 1 && day <= daysInMonth) perDay[day - 1] += e.amount;
    });
    const paceTarget = projectedExpenses; // final projection
    let acc = 0;
    return perDay.map((v, i) => {
      acc += v;
      const day = i + 1;
      const isFuture = day > dayOfMonth;
      return {
        day: `${day}`,
        acumulado: isFuture ? null : Math.round(acc * 100) / 100,
        projecao: Math.round((paceTarget * (day / daysInMonth)) * 100) / 100,
      };
    });
  }, [currentExpensesList, daysInMonth, dayOfMonth, projectedExpenses]);


  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold leading-tight">Dashboard</h1>
          <p className="text-xs text-muted-foreground">Visão geral da tua saúde financeira</p>
        </div>
      </div>

      {/* Hero cards: Saúde financeira (compactos) */}
      <div id="sec-resumo" className="scroll-mt-28 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">

        <HeroCard
          icon={Wallet}
          label="Saldo do período"
          value={fmt(balance)}
          hint={`${fmtCompact(totalRendimentos)} − ${fmtCompact(totalExpenses)}`}
          tone={balance >= 0 ? "positive" : "negative"}
          trend={balanceTrend}
        />
        <HeroCard
          icon={Target}
          label="Taxa de poupança"
          value={`${savingsRate.toFixed(1)}%`}
          hint={savingsRate >= 20 ? "Excelente! 🎯" : savingsRate >= 10 ? "Bom ritmo" : savingsRate >= 0 ? "Margem para melhorar" : "A gastar mais do que ganhas"}
          tone={savingsRate >= 20 ? "positive" : savingsRate >= 0 ? "accent" : "negative"}
        />
        <HeroCard
          icon={Activity}
          label="Despesas / Rendim."
          value={`${expenseRatio.toFixed(0)}%`}
          hint={topCategory ? `Maior: ${topCategory.name} · ${fmtCompact(topCategory.amount)}` : "Sem despesas no período"}
          tone={expenseRatio < 70 ? "positive" : expenseRatio < 100 ? "accent" : "negative"}
        />
        <HeroCard
          icon={PiggyBank}
          label="Total em poupanças"
          value={fmt(totalSavings)}
          hint={`Custo fixo: ${fmtCompact(fixedTotal)} / mês`}
          tone="neutral"
        />
      </div>

      {/* Este Mês (dados em tempo real do mês atual) */}
      <Card id="sec-mes" className="scroll-mt-28 border-border/40 bg-card/60 backdrop-blur-xl shadow-md">

        <CardContent className="p-3">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Este mês · <span className="capitalize text-foreground">{currentMonthLabel}</span>
              </h3>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                Dia {dayOfMonth} de {daysInMonth} · {(monthProgress * 100).toFixed(0)}% do mês decorrido
              </p>
            </div>
            <div className="w-32 h-1.5 rounded-full bg-muted overflow-hidden">
              <div className="h-full bg-primary transition-all" style={{ width: `${monthProgress * 100}%` }} />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3 rounded-lg bg-success/10 border border-success/20">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Rendimentos</p>
              <p className="text-lg font-display font-bold text-success mt-1">{fmt(currentIncome)}</p>
            </div>
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Despesas</p>
              <p className="text-lg font-display font-bold text-destructive mt-1">{fmt(currentExpenses)}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                Projeção: {fmtCompact(projectedExpenses)}
              </p>
            </div>
            <div className={`p-3 rounded-lg border ${currentBalance >= 0 ? "bg-primary/10 border-primary/20" : "bg-destructive/10 border-destructive/20"}`}>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Saldo</p>
              <p className={`text-lg font-display font-bold mt-1 ${currentBalance >= 0 ? "text-primary" : "text-destructive"}`}>{fmt(currentBalance)}</p>
            </div>
            <div className="p-3 rounded-lg bg-accent/20 border border-accent/30">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Maior categoria</p>
              {currentTopCategory ? (
                <>
                  <p className="text-lg font-display font-bold mt-1 truncate">{currentTopCategory.name}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{fmt(currentTopCategory.amount)}</p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground mt-2">Sem despesas ainda</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Este Mês · Gráficos: categoria + ritmo diário */}
      <div id="sec-mes-graficos" className="scroll-mt-28 grid grid-cols-1 lg:grid-cols-2 gap-3">
        <Card className="border-border/40 bg-card/60 backdrop-blur-xl shadow-md">
          <CardContent className="p-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Este mês · por categoria
              </h3>
              <span className="text-[10px] text-muted-foreground">{fmtCompact(currentExpenses)}</span>
            </div>
            {currentCategoryBreakdown.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">Sem despesas este mês</p>
            ) : (
              <div className="grid grid-cols-[140px_1fr] gap-3 items-center">
                <ChartContainer config={{}} className="aspect-square w-[140px]">
                  <PieChart>
                    <Pie data={currentCategoryBreakdown} dataKey="value" nameKey="category" innerRadius="55%" outerRadius="90%" paddingAngle={2}>
                      {currentCategoryBreakdown.map((c) => (<Cell key={c.category} fill={c.color} stroke="hsl(var(--background))" strokeWidth={2} />))}
                    </Pie>
                    <ChartTooltip content={<ChartTooltipContent formatter={(v, n) => (
                      <span className="flex items-center justify-between gap-4">
                        <span>{n as string}</span>
                        <span className="font-mono font-medium">{fmt(v as number)}</span>
                      </span>
                    )} />} />
                  </PieChart>
                </ChartContainer>
                <div className="space-y-1 max-h-[160px] overflow-y-auto pr-1">
                  {currentCategoryBreakdown.map((c) => (
                    <div key={c.category} className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                        <span className="truncate">{c.category}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-medium">{fmtCompact(c.value)}</span>
                        <span className="text-muted-foreground w-8 text-right">
                          {currentExpenses > 0 ? `${((c.value / currentExpenses) * 100).toFixed(0)}%` : "0%"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/40 bg-card/60 backdrop-blur-xl shadow-md">
          <CardContent className="p-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Ritmo diário · acumulado
              </h3>
              <span className="text-[10px] text-muted-foreground">
                Projeção: {fmtCompact(projectedExpenses)}
              </span>
            </div>
            <ChartContainer
              config={{
                acumulado: { label: "Acumulado", color: "hsl(var(--destructive))" },
                projecao: { label: "Ritmo projetado", color: "hsl(var(--muted-foreground))" },
              }}
              className="w-full h-[200px]"
            >
              <AreaChart data={dailyCumulative} margin={{ top: 5, right: 5, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
                <XAxis dataKey="day" tick={{ fontSize: 10 }} className="fill-muted-foreground" />
                <YAxis tick={{ fontSize: 10 }} className="fill-muted-foreground" tickFormatter={(v) => `${v}€`} />
                <ChartTooltip content={<ChartTooltipContent formatter={(v, n) => (
                  <span className="flex items-center justify-between gap-4">
                    <span>{n as string}</span>
                    <span className="font-mono font-medium">{fmt(v as number)}</span>
                  </span>
                )} />} />
                <Legend iconSize={8} wrapperStyle={{ fontSize: "10px" }} />
                <Area type="monotone" dataKey="projecao" name="Ritmo projetado" stroke="hsl(var(--muted-foreground))"
                  strokeDasharray="4 4" fill="hsl(var(--muted-foreground))" fillOpacity={0.05} />
                <Area type="monotone" dataKey="acumulado" name="Acumulado" stroke="hsl(var(--destructive))"
                  strokeWidth={2} fill="hsl(var(--destructive))" fillOpacity={0.15} connectNulls={false} />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>


      {/* Linha 1: Rendimentos vs Despesas (full-width) */}
      <Card id="sec-evolucao" className="scroll-mt-28 border-border/40 bg-card/60 backdrop-blur-xl shadow-md">

        <CardContent className="p-3">
          <div className="flex items-center justify-between mb-2 gap-2">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
              Rendimentos vs Despesas
            </h3>
            <div className="flex items-center gap-2">
              <div className="flex rounded-md border border-border/60 overflow-hidden">
                <button
                  onClick={() => setEvolutionMode("bars")}
                  className={`px-2 py-0.5 text-[10px] transition-colors ${evolutionMode === "bars" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
                >
                  Barras
                </button>
                <button
                  onClick={() => setEvolutionMode("lines")}
                  className={`px-2 py-0.5 text-[10px] transition-colors ${evolutionMode === "lines" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}
                >
                  Linhas
                </button>
              </div>
              <span className="text-[10px] text-muted-foreground">
                Últimos {monthsBack} {monthsBack === 1 ? "mês" : "meses"}
              </span>
            </div>
          </div>
          <ChartContainer
            config={{
              rendimentos: { label: "Rendimentos", color: "hsl(var(--success))" },
              despesas: { label: "Despesas", color: "hsl(var(--destructive))" },
              balanco: { label: "Balanço", color: "hsl(var(--foreground))" },
            }}
            className="w-full h-[200px]"
          >
            <ComposedChart data={monthlyEvolution} margin={{ top: 5, right: 5, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis dataKey="month" tick={{ fontSize: 10 }} className="fill-muted-foreground" />
              <YAxis tick={{ fontSize: 10 }} className="fill-muted-foreground" tickFormatter={(v) => `${v}€`} />
              <ChartTooltip content={<ChartTooltipContent formatter={(v, n) => (
                <span className="flex items-center justify-between gap-4">
                  <span>{n as string}</span>
                  <span className="font-mono font-medium">{fmt(v as number)}</span>
                </span>
              )} />} />
              <Legend iconSize={8} wrapperStyle={{ fontSize: "10px" }} />
              {evolutionMode === "bars" ? (
                <>
                  <Bar dataKey="rendimentos" name="Rendimentos" fill="hsl(var(--success))" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="despesas" name="Despesas" fill="hsl(var(--destructive))" radius={[3, 3, 0, 0]} />
                  <Line type="monotone" dataKey="balanco" name="Balanço" stroke="hsl(var(--foreground))" strokeWidth={2}
                    dot={{ r: 3, fill: "hsl(var(--background))", stroke: "hsl(var(--foreground))", strokeWidth: 2 }} />
                </>
              ) : (
                <>
                  <Bar dataKey="balanco" name="Balanço" barSize={10} radius={[3, 3, 0, 0]}>
                    {monthlyEvolution.map((d, i) => (
                      <Cell key={i} fill={d.balanco >= 0 ? "hsl(var(--success))" : "hsl(var(--destructive))"} />
                    ))}
                  </Bar>
                  <Line type="monotone" dataKey="rendimentos" name="Rendimentos" stroke="hsl(var(--success))" strokeWidth={2}
                    dot={{ r: 3, fill: "hsl(var(--background))", stroke: "hsl(var(--success))", strokeWidth: 2 }} />
                  <Line type="monotone" dataKey="despesas" name="Despesas" stroke="hsl(var(--destructive))" strokeWidth={2}
                    dot={{ r: 3, fill: "hsl(var(--background))", stroke: "hsl(var(--destructive))", strokeWidth: 2 }} />
                </>
              )}
            </ComposedChart>
          </ChartContainer>

        </CardContent>
      </Card>

      {/* Linha 2: Custo fixo (3/4) + Top 5 despesas (1/4) */}
      <div id="sec-fixos" className="scroll-mt-28 grid grid-cols-1 lg:grid-cols-4 gap-3">
        <Card className="lg:col-span-3 border-border/40 bg-card/60 backdrop-blur-xl shadow-md">
          <CardContent className="p-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Custo fixo mensal
              </h3>
              <span className="text-sm font-display font-bold">{fmt(fixedTotal)}</span>
            </div>
            {fixedBreakdown.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">Sem custos fixos</p>
            ) : (
              <div className="grid grid-cols-[150px_1fr] gap-4 items-center">
                <ChartContainer config={{}} className="aspect-square w-[150px]">
                  <PieChart>
                    <Pie data={fixedBreakdown} dataKey="value" nameKey="label" innerRadius="58%" outerRadius="92%" paddingAngle={2}>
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
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                  {fixedBreakdown.map((item) => {
                    const Icon = item.key === "bills" ? Receipt
                      : item.key === "credits" ? CreditCard
                      : ShoppingBag;
                    return (
                      <div key={item.key} className="flex items-center gap-2 text-xs p-1.5 rounded-md hover:bg-muted/40 transition-colors">
                        <div className="p-1.5 rounded" style={{ backgroundColor: `${item.color}20`, color: item.color }}>
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{item.label}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {fixedTotal > 0 ? `${((item.value / fixedTotal) * 100).toFixed(0)}%` : "0%"}
                          </p>
                        </div>
                        <span className="font-display font-semibold">{fmt(item.value)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/40 bg-card/60 backdrop-blur-xl shadow-md">
          <CardContent className="p-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Top 5 despesas
              </h3>
              <span className="text-sm font-display font-bold text-destructive">
                {fmtCompact(topExpenses.reduce((s, e) => s + e.amount, 0))}
              </span>
            </div>
            {topExpenses.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">Sem despesas no período</p>
            ) : (
              <div className="space-y-2">
                {topExpenses.map((tx, i) => {
                  const widthPct = (tx.amount / topExpensesMax) * 100;
                  return (
                    <div key={tx.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="flex items-center justify-center h-4 w-4 rounded bg-muted text-[10px] font-semibold text-muted-foreground shrink-0">
                            {i + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="font-medium truncate leading-tight">{tx.description}</p>
                            <p className="text-[10px] text-muted-foreground leading-tight">
                              {tx.category}
                            </p>
                          </div>
                        </div>
                        <span className="font-display font-semibold text-destructive shrink-0 text-xs">
                          -{fmtCompact(tx.amount)}
                        </span>
                      </div>
                      <div className="h-1 rounded-full bg-muted overflow-hidden">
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

      {/* Linha 3: Histórico mensal contas (full-width) */}
      {billsChartData && (
        <div className="[&_.bg-card]:bg-card/60 [&_.bg-card]:backdrop-blur-xl [&_.bg-card]:border-border/40 [&_.bg-card]:shadow-md">
          <BillsHeatmap data={billsChartData} />
        </div>
      )}
    </div>
  );
}
