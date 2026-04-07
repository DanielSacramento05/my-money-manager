import { useState } from "react";
import type { Credit } from "@/types/finance";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Plus, Trash2 } from "lucide-react";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);

interface Props {
  credits: Credit[];
  onAdd: (c: Omit<Credit, "id">) => void;
  onRemove: (id: string) => void;
}

export default function CreditsPanel({ credits, onAdd, onRemove }: Props) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", totalAmount: "", remainingAmount: "", monthlyPayment: "", interestRate: "", startDate: "", endDate: "" });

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
            const paid = c.totalAmount - c.remainingAmount;
            const pct = c.totalAmount > 0 ? (paid / c.totalAmount) * 100 : 0;
            return (
              <Card key={c.id} className="animate-fade-in">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-lg">{c.name}</p>
                      <p className="text-sm text-muted-foreground">{c.interestRate}% juros · {fmt(c.monthlyPayment)}/mês</p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => onRemove(c.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span>Pago: {fmt(paid)}</span>
                      <span>Total: {fmt(c.totalAmount)}</span>
                    </div>
                    <Progress value={pct} className="h-2" />
                  </div>
                  <p className="text-sm text-muted-foreground">Restam: {fmt(c.remainingAmount)}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
