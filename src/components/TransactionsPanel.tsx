import { useState, useMemo } from "react";
import type { Transaction, Bill, Salary, ExtraIncome, Credit } from "@/types/finance";
import { EXPENSE_CATEGORIES } from "@/types/finance";
import { useCategories } from "@/hooks/useCategories";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, ChevronDown, ChevronUp } from "lucide-react";
import ConfirmDeleteButton from "./ConfirmDeleteButton";
import CSVImportDialog from "./CSVImportDialog";
import { api } from "@/lib/api";
import { useExpensesChartData, ExpensesSummaryCards, ExpensesCategoryPie, ExpensesEvolutionChart, ExpensesCategoryMonthlyChart } from "./ExpensesCharts";
import { usePeriodFilter } from "@/contexts/PeriodFilterContext";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);
const fmtDate = (d: string) => new Date(d).toLocaleDateString("pt-PT");

function getMonthLabel(month: string) {
  const [year, m] = month.split("-");
  const date = new Date(parseInt(year), parseInt(m) - 1);
  return date.toLocaleDateString("pt-PT", { month: "long", year: "numeric" });
}

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

interface Props {
  transactions: Transaction[];
  onAdd: (tx: Omit<Transaction, "id">) => void;
  onAddBulk: (txs: Omit<Transaction, "id">[]) => Promise<void>;
  onUpdate: (id: string, tx: Partial<Omit<Transaction, "id">>) => Promise<void> | void;
  onRemove: (id: string) => void;
  bills?: Bill[];
  salaries?: Salary[];
  extras?: ExtraIncome[];
  credits?: Credit[];
  onAddBillPayment?: (billId: string, payment: { month: string; amount: number; paid: boolean }) => Promise<void> | void;
  onAddSalary?: (salary: Omit<Salary, "id">) => Promise<void> | void;
  onAddExtra?: (extra: Omit<ExtraIncome, "id">) => Promise<void> | void;
  onAddCreditPayment?: (creditId: string, payment: { amount: number; date: string; note?: string }) => Promise<void> | void;
}

export default function TransactionsPanel({ transactions, onAdd, onAddBulk, onUpdate, onRemove, bills, salaries, extras, credits, onAddBillPayment, onAddSalary, onAddExtra, onAddCreditPayment }: Props) {
  const { byType } = useCategories();
  const expenseCats = useMemo(() => {
    const dyn = byType("expense");
    const categories = dyn.length > 0 ? dyn : [...EXPENSE_CATEGORIES];
    return categories.filter((category) => category !== "Contas Fixas" && category !== "Créditos");
  }, [byType]);
  const editableCategories = useMemo(
    () => [...expenseCats, "Contas Fixas", "Créditos"],
    [expenseCats]
  );
  const [open, setOpen] = useState(false);
  const [expandedMonth, setExpandedMonth] = useState<string | null>(getCurrentMonth());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState<string>("");
  const [editBillId, setEditBillId] = useState<string>("");
  const [editCreditId, setEditCreditId] = useState<string>("");
  const [form, setForm] = useState({ description: "", amount: "", category: EXPENSE_CATEGORIES[0] as string, date: new Date().toISOString().split("T")[0] });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.description || !form.amount) return;
    await onAdd({ ...form, amount: parseFloat(form.amount), type: "expense" });
    try {
      await api.categoryRules.upsert({
        pattern: form.description.trim().toLowerCase(),
        category: form.category,
        isManual: true,
      });
    } catch {}
    setForm({ description: "", amount: "", category: EXPENSE_CATEGORIES[0], date: new Date().toISOString().split("T")[0] });
    setOpen(false);
  };

  const startEditCategory = (tx: Transaction) => {
    setEditingId(tx.id);
    setEditCategory(tx.category);
    setEditBillId("");
    setEditCreditId("");
  };

  const saveCategory = async (id: string) => {
    const tx = entries.find((t) => t.id === id);
    if (!tx) {
      setEditingId(null);
      return;
    }
    // Registar pagamento de conta fixa (mantendo a transação)
    if (editCategory === "Contas Fixas") {
      if (!editBillId || !onAddBillPayment) return; // aguarda escolha da conta
      await onAddBillPayment(editBillId, { month: tx.date.slice(0, 7), amount: tx.amount, paid: true });
      if (tx.category !== editCategory) await onUpdate(id, { category: editCategory });
      setEditingId(null);
      setEditBillId("");
      return;
    }
    // Registar pagamento de crédito (mantendo a transação)
    if (editCategory === "Créditos") {
      if (!editCreditId || !onAddCreditPayment) return; // aguarda escolha do crédito
      await onAddCreditPayment(editCreditId, { amount: tx.amount, date: tx.date, note: tx.description });
      if (tx.category !== editCategory) await onUpdate(id, { category: editCategory });
      setEditingId(null);
      setEditCreditId("");
      return;
    }

    if (tx.category === editCategory) {
      setEditingId(null);
      return;
    }
    await onUpdate(id, { category: editCategory });
    try {
      await api.categoryRules.upsert({
        pattern: tx.description.trim().toLowerCase(),
        category: editCategory,
        isManual: true,
      });
    } catch {}
    setEditingId(null);
  };


  const { inRange } = usePeriodFilter();
  const entries = useMemo(
    () => transactions.filter((tx) => inRange(tx.date)),
    [transactions, inRange]
  );
  const variableExpenses = useMemo(
    () => entries.filter((tx) => tx.type === "expense" && tx.category !== "Contas Fixas" && tx.category !== "Créditos"),
    [entries]
  );
  const totalEntradas = useMemo(
    () => entries.filter((tx) => tx.type === "income").reduce((s, t) => s + t.amount, 0),
    [entries]
  );

  // Group by month
  const groupedByMonth = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    entries.forEach((tx) => {
      const key = tx.date.slice(0, 7);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(tx);
    });
    return [...map.entries()]
      .map(([month, txs]) => ({
        month,
        label: getMonthLabel(month),
        transactions: txs.sort((a, b) => b.date.localeCompare(a.date)),
        total: txs
          .filter((t) => t.type === "expense" && t.category !== "Contas Fixas" && t.category !== "Créditos")
          .reduce((s, t) => s + t.amount, 0),
        income: txs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0),
      }))
      .sort((a, b) => b.month.localeCompare(a.month));
  }, [entries]);

  const chartData = useExpensesChartData(variableExpenses);
  const totalAll = variableExpenses.reduce((s, t) => s + t.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-display font-bold">Transações</h1>
          <p className="text-muted-foreground mt-1">Entradas e saídas do teu extrato</p>
        </div>
        <div className="flex gap-2">
          <CSVImportDialog
            onImport={onAddBulk}
            onUpdateTransaction={onUpdate}
            existingTransactions={transactions}
            bills={bills}
            salaries={salaries}
            extras={extras}
            credits={credits}
            onAddBillPayment={onAddBillPayment}
            onAddSalary={onAddSalary}
            onAddExtra={onAddExtra}
            onAddCreditPayment={onAddCreditPayment}
          />
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" />Adicionar</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Nova Despesa</DialogTitle></DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <Input placeholder="Descrição" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                <Input placeholder="Valor (€)" type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger><SelectValue placeholder="Categoria" /></SelectTrigger>
                  <SelectContent>
                    {expenseCats.map((cat) => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                <Button type="submit" className="w-full">Guardar</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[2fr_1.5fr_1.5fr] gap-6">
        {/* Column 1: Expenses grouped by month */}
        <div className="space-y-4">
          {entries.length > 0 && (
            <Card>
              <CardContent className="p-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">Entradas</p>
                  <p className="text-lg font-display font-bold text-success">+{fmt(totalEntradas)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Despesas variáveis</p>
                  <p className="text-lg font-display font-bold text-destructive">-{fmt(totalAll)}</p>
                </div>
              </CardContent>
            </Card>
          )}
          {entries.length === 0 ? (
            <Card><CardContent className="p-6 text-center text-muted-foreground text-sm">Sem transações registadas.</CardContent></Card>
          ) : (
            <div className="space-y-3">
              {groupedByMonth.map(({ month, label, transactions: monthTxs, total, income }) => {
                const isExpanded = expandedMonth === month;
                return (
                  <Card key={month} className="animate-fade-in">
                    <CardContent className="p-0">
                      <button
                        onClick={() => setExpandedMonth(isExpanded ? null : month)}
                        className="w-full p-3 flex items-center justify-between hover:bg-muted/50 transition-colors"
                      >
                        <div className="text-left">
                          <p className="font-semibold text-base capitalize">{label}</p>
                          <p className="text-xs text-muted-foreground">{monthTxs.length} {monthTxs.length === 1 ? "transação" : "transações"}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right leading-tight">
                            {income > 0 && <span className="block text-xs font-semibold text-success">+{fmt(income)}</span>}
                            <span className="font-display font-bold text-destructive text-lg">-{fmt(total)}</span>
                          </div>
                          {isExpanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                        </div>
                      </button>
                      {isExpanded && (
                        <div className="border-t bg-muted/20 divide-y divide-border/50">
                          {monthTxs.map((tx) => (
                            <div key={tx.id} className="px-3 py-2 flex items-center justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium truncate">{tx.description}</p>
                                <div className="flex items-center gap-2 mt-0.5">
                                  {tx.type === "income" ? (
                                    <span className="text-xs text-muted-foreground">{tx.category}</span>
                                  ) : editingId === tx.id ? (
                                    <div className="flex items-center gap-1">
                                      <Select
                                        value={editCategory}
                                        onValueChange={setEditCategory}
                                        onOpenChange={(open) => {
                                          if (!open && editCategory !== "Contas Fixas" && editCategory !== "Créditos") saveCategory(tx.id);
                                        }}
                                      >
                                        <SelectTrigger className="h-6 text-xs py-0 w-[140px]">
                                          <SelectValue placeholder="Categoria" />
                                        </SelectTrigger>
                                        <SelectContent>
                                          {editableCategories.map((cat) => (
                                            <SelectItem key={cat} value={cat} className="text-xs">{cat}</SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                      {editCategory === "Contas Fixas" && (
                                        <>
                                          <Select value={editBillId} onValueChange={setEditBillId}>
                                            <SelectTrigger className="h-6 text-xs py-0 w-[150px]">
                                              <SelectValue placeholder="Qual conta fixa?" />
                                            </SelectTrigger>
                                            <SelectContent>
                                              {(bills || []).map((b) => (
                                                <SelectItem key={b.id} value={b.id} className="text-xs">{b.name}</SelectItem>
                                              ))}
                                            </SelectContent>
                                          </Select>
                                          <Button
                                            size="sm"
                                            variant="secondary"
                                            className="h-6 px-2 text-xs"
                                            disabled={!editBillId}
                                            onClick={() => saveCategory(tx.id)}
                                          >
                                            Mover
                                          </Button>
                                        </>
                                      )}
                                      {editCategory === "Créditos" && (
                                        <>
                                          <Select value={editCreditId} onValueChange={setEditCreditId}>
                                            <SelectTrigger className="h-6 text-xs py-0 w-[150px]">
                                              <SelectValue placeholder="Qual crédito?" />
                                            </SelectTrigger>
                                            <SelectContent>
                                              {(credits || []).map((c) => (
                                                <SelectItem key={c.id} value={c.id} className="text-xs">{c.name}</SelectItem>
                                              ))}
                                            </SelectContent>
                                          </Select>
                                          <Button
                                            size="sm"
                                            variant="secondary"
                                            className="h-6 px-2 text-xs"
                                            disabled={!editCreditId}
                                            onClick={() => saveCategory(tx.id)}
                                          >
                                            Mover
                                          </Button>
                                        </>
                                      )}
                                    </div>
                                  ) : (

                                    <button
                                      onClick={() => startEditCategory(tx)}
                                      className="text-xs text-muted-foreground hover:text-primary hover:underline"
                                      title="Alterar categoria"
                                    >
                                      {tx.category}
                                    </button>
                                  )}
                                  <span className="text-xs text-muted-foreground">· {fmtDate(tx.date)}</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <span className={`text-sm font-semibold ${tx.type === "income" ? "text-success" : "text-destructive"}`}>
                                  {tx.type === "income" ? "+" : "-"}{fmt(tx.amount)}
                                </span>
                                <ConfirmDeleteButton
                                  onConfirm={() => onRemove(tx.id)}
                                  className="h-7 w-7"
                                  iconClassName="h-3.5 w-3.5 text-destructive"
                                  description={`Eliminar a transação "${tx.description}"?`}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Columns 2-3: Charts */}
        {chartData && (
          <div className="lg:col-span-2 space-y-6">
            <ExpensesSummaryCards data={chartData} />
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <ExpensesCategoryPie data={chartData} />
              <ExpensesEvolutionChart data={chartData} />
            </div>
            <ExpensesCategoryMonthlyChart data={chartData} />
          </div>
        )}
      </div>
    </div>
  );
}
