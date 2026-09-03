import { useState } from "react";
import type { TabType } from "@/types/finance";
import { useFinanceData } from "@/hooks/useFinanceData";
import Dashboard from "@/components/Dashboard";
import SubscriptionsPanel from "@/components/SubscriptionsPanel";
import CreditsPanel from "@/components/CreditsPanel";
import SavingsPanel from "@/components/SavingsPanel";
import TransactionsPanel from "@/components/TransactionsPanel";
import BillsPanel from "@/components/BillsPanel";
import IncomePanel from "@/components/IncomePanel";
import CategoriesPanel from "@/components/CategoriesPanel";
import PeriodFilter from "@/components/PeriodFilter";
import { PeriodFilterProvider } from "@/contexts/PeriodFilterContext";
import { LayoutDashboard, RotateCcw, CreditCard, PiggyBank, ArrowLeftRight, Receipt, Wallet, Tag, ChevronRight } from "lucide-react";

const tabs: { id: TabType; label: string; icon: React.ElementType }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "income", label: "Rendimentos", icon: Wallet },
  { id: "transactions", label: "Despesas", icon: ArrowLeftRight },
  { id: "bills", label: "Contas Fixas", icon: Receipt },
  { id: "subscriptions", label: "Subscrições", icon: RotateCcw },
  { id: "credits", label: "Créditos", icon: CreditCard },
  { id: "savings", label: "Poupanças", icon: PiggyBank },
  { id: "categories", label: "Categorias", icon: Tag },
];

const dashboardSections: { id: string; label: string }[] = [
  { id: "sec-resumo", label: "Resumo" },
  { id: "sec-mes", label: "Este mês" },
  { id: "sec-mes-graficos", label: "Gráficos do mês" },
  { id: "sec-evolucao", label: "Evolução" },
  { id: "sec-fixos", label: "Custos fixos" },
];

export default function Index() {
  const [activeTab, setActiveTab] = useState<TabType>("dashboard");
  const data = useFinanceData();

  const showPeriodFilter = activeTab === "dashboard" || activeTab === "transactions" || activeTab === "income";

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <PeriodFilterProvider>
      <div className="min-h-screen flex flex-col md:flex-row">
        <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r bg-card shrink-0 sticky top-0 z-40 md:h-screen md:overflow-y-auto">
          <div className="p-4 md:p-5">
            <h2 className="text-lg md:text-xl font-display font-bold text-primary">💰 FinançasPT</h2>
          </div>
          <nav className="flex md:flex-col overflow-x-auto md:overflow-x-visible px-2 pb-2 md:px-3 md:pb-4 gap-1">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2 md:gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  activeTab === id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-secondary hover:text-secondary-foreground"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </button>
            ))}
          </nav>

          {activeTab === "dashboard" && (
            <div className="px-2 pb-2 md:px-3 md:pb-6">
              <p className="hidden md:block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground px-3 mb-1">
                Secções
              </p>
              <div className="flex md:flex-col overflow-x-auto md:overflow-x-visible gap-1">
                {dashboardSections.map(({ id, label }) => (
                  <button
                    key={id}
                    onClick={() => scrollToSection(id)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-md text-xs text-muted-foreground hover:bg-secondary hover:text-secondary-foreground transition-colors whitespace-nowrap md:border-l md:border-border/60 md:rounded-none md:rounded-r-md"
                  >
                    <ChevronRight className="h-3 w-3 shrink-0" />
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        <main className="flex-1 p-4 sm:p-6 md:p-8 min-w-0">
          {showPeriodFilter && (
            <div className="flex justify-end mb-4">
              <PeriodFilter />
            </div>
          )}

          {activeTab === "dashboard" && (
            <Dashboard
              transactions={data.transactions}
              salaries={data.salaries}
              extras={data.extras}
              bills={data.bills}
              monthlySubscriptionsCost={data.monthlySubscriptionsCost}
              totalCreditsMonthly={data.totalCreditsMonthly}
              totalSavings={data.totalSavings}
            />
          )}
          {activeTab === "bills" && (
            <BillsPanel
              bills={data.bills}
              onAdd={data.addBill}
              onRemove={data.removeBill}
              onAddPayment={data.addBillPayment}
              onRemovePayment={data.removeBillPayment}
              onTopup={data.topupBill}
              onRemoveTopup={data.removeTopup}
              onUpdateBalance={data.updateBillBalance}
            />
          )}
          {activeTab === "subscriptions" && (
            <SubscriptionsPanel
              subscriptions={data.subscriptions}
              onAdd={data.addSubscription}
              onRemove={data.removeSubscription}
              onToggle={data.toggleSubscription}
            />
          )}
          {activeTab === "credits" && (
            <CreditsPanel
              credits={data.credits}
              onAdd={data.addCredit}
              onRemove={data.removeCredit}
              onAddPayment={data.addCreditPayment}
              onRemovePayment={data.removeCreditPayment}
            />
          )}
          {activeTab === "savings" && (
            <SavingsPanel
              savings={data.savings}
              onAdd={data.addSavings}
              onRemove={data.removeSavings}
              onUpdateBalance={data.updateSavingsBalance}
            />
          )}
          {activeTab === "transactions" && (
            <TransactionsPanel
              transactions={data.transactions}
              onAdd={data.addTransaction}
              onAddBulk={data.addTransactionsBulk}
              onUpdate={data.updateTransaction}
              onRemove={data.removeTransaction}
              bills={data.bills}
              salaries={data.salaries}
              extras={data.extras}
              credits={data.credits}
              onAddBillPayment={data.addBillPayment}
              onAddSalary={data.addSalary}
              onAddExtra={data.addExtra}
              onAddCreditPayment={data.addCreditPayment}
            />
          )}
          {activeTab === "income" && (
            <IncomePanel
              salaries={data.salaries}
              extras={data.extras}
              onAddSalary={data.addSalary}
              onRemoveSalary={data.removeSalary}
              onAddExtra={data.addExtra}
              onRemoveExtra={data.removeExtra}
            />
          )}
          {activeTab === "categories" && <CategoriesPanel />}
        </main>
      </div>
    </PeriodFilterProvider>
  );
}
