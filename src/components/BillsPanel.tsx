import { useState } from "react";
import type { Bill } from "@/types/finance";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Trash2, Droplets, Zap, Wifi, Flame, Phone, ShieldCheck, ChevronDown, ChevronUp, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useBillsChartData, BillsSummaryCards, BillsCategoryBars, BillsEvolutionChart, BillsHeatmap } from "./BillsCharts";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);

const CATEGORIES = [
  { value: "agua", label: "Água", icon: Droplets },
  { value: "luz", label: "Luz", icon: Zap },
  { value: "internet", label: "Internet", icon: Wifi },
  { value: "gas", label: "Gás", icon: Flame },
  { value: "telefone", label: "Telefone", icon: Phone },
  { value: "seguros", label: "Seguros", icon: ShieldCheck },
] as const;

const DAYS_OF_WEEK = [
  { value: 0, label: "Segunda-feira" },
  { value: 1, label: "Terça-feira" },
  { value: 2, label: "Quarta-feira" },
  { value: 3, label: "Quinta-feira" },
  { value: 4, label: "Sexta-feira" },
  { value: 5, label: "Sábado" },
  { value: 6, label: "Domingo" },
];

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
  bills: Bill[];
  onAdd: (bill: Omit<Bill, "id" | "payments">) => void;
  onRemove: (id: string) => void;
  onAddPayment: (billId: string, payment: { month: string; amount: number; paid: boolean }) => void;
  onRemovePayment: (billId: string, paymentId: string) => void;
  onTopup: (billId: string, amount: number) => void;
  onRemoveTopup: (billId: string, topupId: string) => void;
  onUpdateBalance: (billId: string, balance: number) => void;
}

export default function BillsPanel({ bills, onAdd, onRemove, onAddPayment, onRemovePayment, onTopup, onRemoveTopup, onUpdateBalance }: Props) {
  const [openAdd, setOpenAdd] = useState(false);
  const [expandedBill, setExpandedBill] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    category: "agua" as Bill["category"],
    paymentDay: "",
    frequency: "monthly" as "weekly" | "monthly" | "bimonthly" | "yearly",
    paymentMonth: "",
    weeklyAmount: "",
    dayOfWeek: "1",
  });
  const [paymentForm, setPaymentForm] = useState({ month: getCurrentMonth(), amount: "" });
  const [paymentDialogBill, setPaymentDialogBill] = useState<string | null>(null);
  const [topupDialogBill, setTopupDialogBill] = useState<string | null>(null);
  const [topupAmount, setTopupAmount] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name) return;
    if (form.frequency === "weekly") {
      if (!form.weeklyAmount) return;
      onAdd({
        name: form.name,
        category: form.category,
        paymentDay: 0,
        frequency: "weekly",
        weeklyAmount: parseFloat(form.weeklyAmount),
        dayOfWeek: parseInt(form.dayOfWeek),
      });
    } else {
      if (!form.paymentDay) return;
      if (form.frequency === "yearly" && !form.paymentMonth) return;
      onAdd({
        name: form.name,
        category: form.category,
        paymentDay: parseInt(form.paymentDay),
        frequency: form.frequency,
        paymentMonth: form.frequency === "yearly" ? parseInt(form.paymentMonth) : undefined,
      });
    }
    setForm({ name: "", category: "agua", paymentDay: "", frequency: "monthly", paymentMonth: "", weeklyAmount: "", dayOfWeek: "1" });
    setOpenAdd(false);
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentDialogBill || !paymentForm.amount) return;
    onAddPayment(paymentDialogBill, {
      month: paymentForm.month,
      amount: parseFloat(paymentForm.amount),
      paid: true,
    });
    setPaymentForm({ month: getCurrentMonth(), amount: "" });
    setPaymentDialogBill(null);
  };

  const handleTopupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topupDialogBill || !topupAmount) return;
    onTopup(topupDialogBill, parseFloat(topupAmount));
    setTopupAmount("");
    setTopupDialogBill(null);
  };

  const grouped = CATEGORIES.map((cat) => ({
    ...cat,
    bills: bills.filter((b) => b.category === cat.value),
  })).filter((g) => g.bills.length > 0);

  const getLatestPayment = (b: Bill) => {
    if (!b.payments || b.payments.length === 0) return null;
    return [...b.payments].sort((a, b) => b.month.localeCompare(a.month))[0];
  };

  const totalMonthly = bills.reduce((sum, b) => {
    if (b.frequency === "weekly") {
      return sum + (b.weeklyAmount ? b.weeklyAmount * 52 / 12 : 0);
    }
    const lp = getLatestPayment(b);
    if (b.frequency === "yearly") return sum + (lp ? lp.amount / 12 : 0);
    if (b.frequency === "bimonthly") return sum + (lp ? lp.amount / 2 : 0);
    return sum + (lp?.amount || 0);
  }, 0);

  const chartData = useBillsChartData(bills);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold">Contas Fixas</h1>
          <p className="text-muted-foreground mt-1">Água, luz, gás, internet, telefone e seguros</p>
        </div>
        <Dialog open={openAdd} onOpenChange={setOpenAdd}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" />Adicionar</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Nova Conta Fixa</DialogTitle></DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input placeholder="Nome (ex: EDP Comercial)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v as Bill["category"] })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={form.frequency} onValueChange={(v) => setForm({ ...form, frequency: v as typeof form.frequency })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly">Semanal</SelectItem>
                  <SelectItem value="monthly">Mensal</SelectItem>
                  <SelectItem value="bimonthly">Bimensal</SelectItem>
                  <SelectItem value="yearly">Anual</SelectItem>
                </SelectContent>
              </Select>
              {form.frequency === "weekly" ? (
                <>
                  <Input placeholder="Valor semanal (€)" type="number" step="0.01" value={form.weeklyAmount} onChange={(e) => setForm({ ...form, weeklyAmount: e.target.value })} />
                  <Select value={form.dayOfWeek} onValueChange={(v) => setForm({ ...form, dayOfWeek: v })}>
                    <SelectTrigger><SelectValue placeholder="Dia da semana" /></SelectTrigger>
                    <SelectContent>
                      {DAYS_OF_WEEK.map((d) => (
                        <SelectItem key={d.value} value={String(d.value)}>{d.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </>
              ) : (
                <>
                  {form.frequency === "yearly" && (
                    <Select value={form.paymentMonth} onValueChange={(v) => setForm({ ...form, paymentMonth: v })}>
                      <SelectTrigger><SelectValue placeholder="Mês de pagamento" /></SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 12 }, (_, i) => {
                          const date = new Date(2024, i);
                          const label = date.toLocaleDateString("pt-PT", { month: "long" });
                          return <SelectItem key={i + 1} value={String(i + 1)} className="capitalize">{label}</SelectItem>;
                        })}
                      </SelectContent>
                    </Select>
                  )}
                  <Input placeholder="Dia de pagamento (1-31)" type="number" min="1" max="31" value={form.paymentDay} onChange={(e) => setForm({ ...form, paymentDay: e.target.value })} />
                </>
              )}
              <Button type="submit" className="w-full">Guardar</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary cards */}
      {chartData && <BillsSummaryCards data={chartData} />}

      {bills.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-muted-foreground">Estimativa mensal (total)</p>
            <p className="text-2xl font-display font-bold">{fmt(totalMonthly)}</p>
          </CardContent>
        </Card>
      )}

      {/* Top-up dialog */}
      <Dialog open={!!topupDialogBill} onOpenChange={(open) => !open && setTopupDialogBill(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Carregar Saldo</DialogTitle></DialogHeader>
          <form onSubmit={handleTopupSubmit} className="space-y-4">
            <Input placeholder="Valor do carregamento (€)" type="number" step="0.01" value={topupAmount} onChange={(e) => setTopupAmount(e.target.value)} />
            <Button type="submit" className="w-full">Carregar</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Payment dialog */}
      <Dialog open={!!paymentDialogBill} onOpenChange={(open) => !open && setPaymentDialogBill(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Registar Pagamento</DialogTitle></DialogHeader>
          <form onSubmit={handlePaymentSubmit} className="space-y-4">
            <div>
              <label className="text-sm text-muted-foreground">Mês</label>
              <Input type="month" value={paymentForm.month} onChange={(e) => setPaymentForm({ ...paymentForm, month: e.target.value })} />
            </div>
            <Input placeholder="Valor pago (€)" type="number" step="0.01" value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} />
            <Button type="submit" className="w-full">Guardar Pagamento</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Heatmap full width */}
      {chartData && <BillsHeatmap data={chartData} />}

      {/* Main content: bills list (1/3) + charts (2/3) */}
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Bills list - narrow column */}
        <div className="w-full lg:w-[340px] xl:w-[380px] shrink-0 space-y-6">
          {bills.length === 0 ? (
            <Card><CardContent className="p-8 text-center text-muted-foreground">Sem contas fixas. Adiciona a primeira!</CardContent></Card>
          ) : (
            <div className="space-y-6">
              {grouped.map(({ value, label, icon: Icon, bills: categoryBills }) => (
                <div key={value} className="space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground uppercase tracking-wide">
                    <Icon className="h-4 w-4" />
                    {label}
                  </div>
                  <div className="grid gap-2">
                    {categoryBills.map((bill) => {
                      const isExpanded = expandedBill === bill.id;
                      const sortedPayments = [...(bill.payments || [])].sort((a, b) => b.month.localeCompare(a.month));
                      const lastPayment = sortedPayments[0];
                      const dayLabel = bill.frequency === "weekly" && bill.dayOfWeek !== undefined
                        ? DAYS_OF_WEEK[bill.dayOfWeek]?.label
                        : null;
                      const weeksRemaining = bill.frequency === "weekly" && bill.weeklyAmount && bill.balance
                        ? Math.floor(bill.balance / bill.weeklyAmount)
                        : null;

                      return (
                        <Card key={bill.id} className="animate-fade-in">
                          <CardContent className="p-0">
                            <div className="p-3 flex items-center justify-between">
                              <div className="flex items-center gap-3 flex-1 min-w-0">
                                <div className="min-w-0">
                                  <p className="font-semibold text-sm truncate">{bill.name}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {bill.frequency === "weekly" ? (
                                      <>
                                        {dayLabel} · {fmt(bill.weeklyAmount || 0)}/sem
                                      </>
                                    ) : (
                                      <>
                                        Dia {bill.paymentDay}
                                        {bill.frequency === "yearly" && (() => {
                                          const lp = (bill.payments || [])[0];
                                          const monthLabel = bill.paymentMonth ? new Date(2024, bill.paymentMonth - 1).toLocaleDateString("pt-PT", { month: "long" }) : null;
                                          return lp ? (
                                            <><> · </>{monthLabel && <span className="capitalize">{monthLabel}</span>}{monthLabel && " · "}{fmt(lp.amount)}/ano</>
                                          ) : monthLabel ? (
                                            <> · <span className="capitalize">{monthLabel}</span></>
                                          ) : null;
                                        })()}
                                        {bill.frequency === "bimonthly" && lastPayment && (
                                          <> · Bimensal · {fmt(lastPayment.amount / 2)}/mês</>
                                        )}
                                        {lastPayment && bill.frequency === "monthly" && (
                                          <> · {fmt(lastPayment.amount)}</>
                                        )}
                                      </>
                                    )}
                                  </p>
                                  {bill.frequency === "weekly" && (
                                    <div className="flex items-center gap-1.5 mt-0.5">
                                      <Wallet className="h-3 w-3 text-muted-foreground" />
                                      <span className="text-xs font-medium">
                                        {fmt(bill.balance || 0)}
                                      </span>
                                      {weeksRemaining !== null && weeksRemaining > 0 && (
                                        <Badge variant="secondary" className="text-[10px] px-1 py-0">
                                          ~{weeksRemaining}sem
                                        </Badge>
                                      )}
                                      {weeksRemaining !== null && weeksRemaining <= 2 && (
                                        <Badge variant="destructive" className="text-[10px] px-1 py-0">
                                          Carregar
                                        </Badge>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-1">
                                {bill.frequency === "weekly" ? (
                                  <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setTopupDialogBill(bill.id)}>
                                    <Plus className="h-3 w-3 mr-1" />Carregar
                                  </Button>
                                ) : (
                                  <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setPaymentDialogBill(bill.id)}>
                                    <Plus className="h-3 w-3 mr-1" />Pag.
                                  </Button>
                                )}
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setExpandedBill(isExpanded ? null : bill.id)}>
                                  {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onRemove(bill.id)}>
                                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                                </Button>
                              </div>
                            </div>

                            {isExpanded && bill.frequency !== "weekly" && sortedPayments.length > 0 && (
                              <div className="border-t px-3 py-2 space-y-1.5 bg-muted/30">
                                <p className="text-xs font-medium text-muted-foreground uppercase">Histórico</p>
                                {bill.frequency === "yearly" ? (
                                  sortedPayments.flatMap((p) => {
                                    const monthly = Math.round((p.amount / 12) * 100) / 100;
                                    const [year, month] = p.month.split("-").map(Number);
                                    return Array.from({ length: 12 }, (_, i) => {
                                      const d = new Date(year, month - 1 + i);
                                      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
                                      const now = new Date();
                                      const currentKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
                                      const isPast = key <= currentKey;
                                      return { key, label: getMonthLabel(key), amount: monthly, isPast, paymentId: p.id, isFirst: i === 0 };
                                    });
                                  })
                                  .sort((a, b) => b.key.localeCompare(a.key))
                                  .map((entry) => (
                                    <div key={entry.key} className="flex items-center justify-between text-xs">
                                      <span className="capitalize">{entry.label}</span>
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-medium">{fmt(entry.amount)}</span>
                                        <Badge variant={entry.isPast ? "default" : "secondary"} className="text-[10px] px-1 py-0">
                                          {entry.isPast ? "Pago" : "Futuro"}
                                        </Badge>
                                        {entry.isFirst && (
                                          <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => onRemovePayment(bill.id, entry.paymentId)}>
                                            <Trash2 className="h-2.5 w-2.5 text-destructive" />
                                          </Button>
                                        )}
                                      </div>
                                    </div>
                                  ))
                                ) : bill.frequency === "bimonthly" ? (
                                  sortedPayments.flatMap((p) => {
                                    const half = Math.round((p.amount / 2) * 100) / 100;
                                    const [year, month] = p.month.split("-").map(Number);
                                    return [0, -1].map((offset) => {
                                      const d = new Date(year, month - 1 + offset);
                                      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
                                      return { key, label: getMonthLabel(key), amount: half, paymentId: p.id, isPaymentMonth: offset === 0 };
                                    });
                                  })
                                  .sort((a, b) => b.key.localeCompare(a.key))
                                  .map((entry) => (
                                    <div key={entry.key} className="flex items-center justify-between text-xs">
                                      <span className="capitalize">{entry.label}</span>
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-medium">{fmt(entry.amount)}</span>
                                        <Badge variant="default" className="text-[10px] px-1 py-0">Pago</Badge>
                                        {entry.isPaymentMonth && (
                                          <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => onRemovePayment(bill.id, entry.paymentId)}>
                                            <Trash2 className="h-2.5 w-2.5 text-destructive" />
                                          </Button>
                                        )}
                                      </div>
                                    </div>
                                  ))
                                ) : (
                                  sortedPayments.map((p) => (
                                    <div key={p.id} className="flex items-center justify-between text-xs">
                                      <span className="capitalize">{getMonthLabel(p.month)}</span>
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-medium">{fmt(p.amount)}</span>
                                        <Badge variant={p.paid ? "default" : "destructive"} className="text-[10px] px-1 py-0">
                                          {p.paid ? "Pago" : "Pendente"}
                                        </Badge>
                                        <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => onRemovePayment(bill.id, p.id)}>
                                          <Trash2 className="h-2.5 w-2.5 text-destructive" />
                                        </Button>
                                      </div>
                                    </div>
                                  ))
                                )}
                              </div>
                            )}
                            {isExpanded && bill.frequency !== "weekly" && sortedPayments.length === 0 && (
                              <div className="border-t px-3 py-2 bg-muted/30">
                                <p className="text-xs text-muted-foreground">Sem pagamentos registados.</p>
                              </div>
                            )}
                            {isExpanded && bill.frequency === "weekly" && (
                              <div className="border-t px-3 py-2 space-y-1.5 bg-muted/30">
                                <p className="text-xs font-medium text-muted-foreground uppercase">Carregamentos</p>
                                {(bill.topups || []).length > 0 ? (
                                  [...(bill.topups || [])].sort((a, b) => b.date.localeCompare(a.date)).map((t) => (
                                    <div key={t.id} className="flex items-center justify-between text-xs">
                                      <span>{new Date(t.date).toLocaleDateString("pt-PT", { day: "numeric", month: "short", year: "numeric" })}</span>
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-medium text-green-600">+{fmt(t.amount)}</span>
                                        <Button variant="ghost" size="icon" className="h-5 w-5" onClick={() => onRemoveTopup(bill.id, t.id)}>
                                          <Trash2 className="h-2.5 w-2.5 text-destructive" />
                                        </Button>
                                      </div>
                                    </div>
                                  ))
                                ) : (
                                  <p className="text-xs text-muted-foreground">Sem carregamentos.</p>
                                )}
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Charts - 2/3 width */}
        {chartData && (
          <div className="flex-1 min-w-0 grid grid-cols-1 xl:grid-cols-2 gap-5">
            <BillsCategoryBars data={chartData} />
            <BillsEvolutionChart data={chartData} />
          </div>
        )}
      </div>
    </div>
  );
}
