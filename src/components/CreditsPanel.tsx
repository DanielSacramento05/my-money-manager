import { useState } from "react";
import type { Credit } from "@/types/finance";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Plus, ChevronDown, Receipt } from "lucide-react";
import ConfirmDeleteButton from "./ConfirmDeleteButton";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);
const fmtDate = (d: string) => new Date(d).toLocaleDateString("pt-PT");

interface Props {
  credits: Credit[];
  onAdd: (c: Omit<Credit, "id">) => void;
  onRemove: (id: string) => void;
  onAddPayment: (creditId: string, payment: { amount: number; date: string; note?: string }) => Promise<void>;
  onRemovePayment: (creditId: string, paymentId: string) => Promise<void>;
}

export default function CreditsPanel({ credits, onAdd, onRemove, onAddPayment, onRemovePayment }: Props) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", totalAmount: "", remainingAmount: "", monthlyPayment: "", interestRate: "", startDate: "", endDate: "" });
  const [payDialog, setPayDialog] = useState<{ creditId: string; defaultAmount: number } | null>(null);
  const [payForm, setPayForm] = useState({ amount: "", date: new Date().toISOString().split("T")[0], note: "" });
  const [openHistory, setOpenHistory] = useState<Record<string, boolean>>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.totalAmount) return;
    onAdd({
      name: form.name,
      totalAmount: parseFloat(form.totalAmount),
      remainingAmount: parseFloat(form.remainingAmount || form.totalAmount),
      monthlyPayment: parseFloat(form.monthlyPayment || "0"),
      interestRate: parseFloat(form.interestRate || "0"),
      startDate: form.startDate,
      endDate: form.endDate,
    });
    setForm({ name: "", totalAmount: "", remainingAmount: "", monthlyPayment: "", interestRate: "", startDate: "", endDate: "" });
    setOpen(false);
  };

  const openPay = (creditId: string, defaultAmount: number) => {
    setPayDialog({ creditId, defaultAmount });
    setPayForm({ amount: defaultAmount.toString(), date: new Date().toISOString().split("T")[0], note: "" });
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payDialog) return;
    const amount = parseFloat(payForm.amount);
    if (!amount || amount <= 0) return;
    await onAddPayment(payDialog.creditId, { amount, date: payForm.date, note: payForm.note || undefined });
    setPayDialog(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold">Créditos</h1>
          <p className="text-muted-foreground mt-1">Controla os teus créditos e empréstimos</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" />Adicionar</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Novo Crédito</DialogTitle></DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input placeholder="Nome (ex: Crédito Habitação)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Input placeholder="Valor total (€)" type="number" step="0.01" value={form.totalAmount} onChange={(e) => setForm({ ...form, totalAmount: e.target.value })} />
              <Input placeholder="Valor em falta (€)" type="number" step="0.01" value={form.remainingAmount} onChange={(e) => setForm({ ...form, remainingAmount: e.target.value })} />
              <Input placeholder="Prestação mensal (€)" type="number" step="0.01" value={form.monthlyPayment} onChange={(e) => setForm({ ...form, monthlyPayment: e.target.value })} />
              <Input placeholder="Taxa de juro (%)" type="number" step="0.01" value={form.interestRate} onChange={(e) => setForm({ ...form, interestRate: e.target.value })} />
              <div className="grid grid-cols-2 gap-3">
                <div><label className="text-sm text-muted-foreground">Início</label><Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
                <div><label className="text-sm text-muted-foreground">Fim</label><Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
              </div>
              <Button type="submit" className="w-full">Guardar</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {credits.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-muted-foreground">Sem créditos registados.</CardContent></Card>
      ) : (
        <div className="grid gap-4">
          {credits.map((c) => {
            const payments = c.payments || [];
            // Somar todos os pagamentos registados (inclui vários no mesmo mês)
            const paidFromPayments = payments.reduce((s, p) => s + p.amount, 0);
            const paid = payments.length > 0 ? paidFromPayments : c.totalAmount - c.remainingAmount;
            const remaining = Math.max(0, c.totalAmount - paid);
            const pct = c.totalAmount > 0 ? (paid / c.totalAmount) * 100 : 0;
            const isOpen = openHistory[c.id] || false;
            return (
              <Card key={c.id} className="animate-fade-in">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-lg">{c.name}</p>
                      <p className="text-sm text-muted-foreground">{c.interestRate}% juros · {fmt(c.monthlyPayment)}/mês</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" onClick={() => openPay(c.id, c.monthlyPayment)}>
                        <Receipt className="h-4 w-4 mr-1" />Pagar prestação
                      </Button>
                      <ConfirmDeleteButton
                        onConfirm={() => onRemove(c.id)}
                        description={`Eliminar o crédito "${c.name}" e todo o histórico? Esta ação não pode ser desfeita.`}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span>Pago: {fmt(paid)}</span>
                      <span>Total: {fmt(c.totalAmount)}</span>
                    </div>
                    <Progress value={pct} className="h-2" />
                  </div>
                  <p className="text-sm text-muted-foreground">Restam: {fmt(c.remainingAmount)}</p>

                  <Collapsible open={isOpen} onOpenChange={(v) => setOpenHistory((h) => ({ ...h, [c.id]: v }))}>
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" size="sm" className="w-full justify-between">
                        <span>Histórico de pagamentos ({payments.length})</span>
                        <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="space-y-1 pt-2">
                      {payments.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-2">Sem pagamentos registados.</p>
                      ) : (
                        payments.map((p) => (
                          <div key={p.id} className="flex items-center justify-between p-2 rounded-md bg-muted/40 text-sm">
                            <div>
                              <span className="font-medium">{fmtDate(p.date)}</span>
                              {p.note && <span className="text-muted-foreground ml-2">· {p.note}</span>}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold">{fmt(p.amount)}</span>
                              <ConfirmDeleteButton
                                onConfirm={() => onRemovePayment(c.id, p.id)}
                                className="h-7 w-7"
                                iconClassName="h-3.5 w-3.5 text-destructive"
                                description="Eliminar este pagamento?"
                              />
                            </div>
                          </div>
                        ))
                      )}
                    </CollapsibleContent>
                  </Collapsible>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={!!payDialog} onOpenChange={(v) => !v && setPayDialog(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Registar pagamento</DialogTitle></DialogHeader>
          <form onSubmit={handlePay} className="space-y-4">
            <div>
              <label className="text-sm text-muted-foreground">Valor (€)</label>
              <Input type="number" step="0.01" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
            </div>
            <div>
              <label className="text-sm text-muted-foreground">Data</label>
              <Input type="date" value={payForm.date} onChange={(e) => setPayForm({ ...payForm, date: e.target.value })} />
            </div>
            <div>
              <label className="text-sm text-muted-foreground">Nota (opcional)</label>
              <Input placeholder="Ex: Prestação de Abril" value={payForm.note} onChange={(e) => setPayForm({ ...payForm, note: e.target.value })} />
            </div>
            <Button type="submit" className="w-full">Guardar pagamento</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
