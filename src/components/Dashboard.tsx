import { useMemo, useState } from "react";
import { TrendingUp, TrendingDown, Wallet, CreditCard, PiggyBank, RotateCcw, Banknote, Gift } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { Transaction, Salary, ExtraIncome } from "@/types/finance";

type PeriodKey = "3m" | "6m" | "12m" | "all";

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

const PERIODS: { key: PeriodKey; label: string; months: number | null }[] = [
  { key: "3m", label: "Últimos 3 meses", months: 3 },
  { key: "6m", label: "Últimos 6 meses", months: 6 },
  { key: "12m", label: "Último ano", months: 12 },
  { key: "all", label: "Tudo", months: null },
];

export default function Dashboard({ transactions, salaries, extras, monthlySubscriptionsCost, totalCreditsMonthly, totalSavings }: DashboardProps) {
  const [period, setPeriod] = useState<PeriodKey>("3m");

  const cutoff = useMemo(() => {
    const def = PERIODS.find((p) => p.key === period)!;
    if (def.months === null) return null;
    const d = new Date();
    d.setMonth(d.getMonth() - def.months);
    d.setHours(0, 0, 0, 0);
    return d;
  }, [period]);

  const inRange = (dateStr: string) => {
    if (!cutoff) return true;
    return new Date(dateStr) >= cutoff;
  };

  const totalSalaries = salaries.filter((s) => inRange(s.date)).reduce((sum, s) => sum + s.amount, 0);
  const totalExtras = extras.filter((e) => inRange(e.date)).reduce((sum, e) => sum + e.amount, 0);
  const totalExpenses = transactions.filter((t) => t.type === "expense" && inRange(t.date)).reduce((sum, t) => sum + t.amount, 0);
  const totalRendimentos = totalSalaries + totalExtras;
  const balance = totalRendimentos - totalExpenses;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold">Dashboard</h1>
          <p className="text-muted-foreground mt-1">Resumo das tuas finanças</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {PERIODS.map((p) => (
            <Button
              key={p.key}
              size="sm"
              variant={period === p.key ? "default" : "outline"}
              onClick={() => setPeriod(p.key)}
            >
              {p.label}
            </Button>
          ))}
        </div>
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
    </div>
  );
}
