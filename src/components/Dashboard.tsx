import { TrendingUp, TrendingDown, Wallet, CreditCard, PiggyBank, RotateCcw, Banknote, Gift } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface DashboardProps {
  totalIncome: number;
  totalExpenses: number;
  monthlySubscriptionsCost: number;
  totalCreditsMonthly: number;
  totalSavings: number;
  totalSalaries: number;
  totalExtras: number;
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

export default function Dashboard({ totalIncome, totalExpenses, monthlySubscriptionsCost, totalCreditsMonthly, totalSavings, totalSalaries, totalExtras }: DashboardProps) {
  const totalRendimentos = totalSalaries + totalExtras;
  const balance = totalRendimentos - totalExpenses;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-display font-bold">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Resumo das tuas finanças</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard icon={Banknote} label="Ordenados" value={fmt(totalSalaries)} variant="income" />
        <StatCard icon={Gift} label="Extras" value={fmt(totalExtras)} variant="income" />
        <StatCard icon={TrendingUp} label="Total Rendimentos" value={fmt(totalSalaries + totalExtras)} variant="income" />
        <StatCard icon={TrendingDown} label="Total Despesas" value={fmt(totalExpenses)} variant="expense" />
        <StatCard icon={Wallet} label="Balanço" value={fmt(balance)} variant={balance >= 0 ? "income" : "expense"} />
        <StatCard icon={RotateCcw} label="Subscrições / mês" value={fmt(monthlySubscriptionsCost)} variant="expense" />
        <StatCard icon={CreditCard} label="Créditos / mês" value={fmt(totalCreditsMonthly)} variant="expense" />
        <StatCard icon={PiggyBank} label="Poupanças" value={fmt(totalSavings)} variant="neutral" />
      </div>
    </div>
  );
}
