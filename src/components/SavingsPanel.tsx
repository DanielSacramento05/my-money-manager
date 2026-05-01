import { useState } from "react";
import type { SavingsAccount } from "@/types/finance";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Plus, ArrowUpCircle, ArrowDownCircle } from "lucide-react";
import ConfirmDeleteButton from "./ConfirmDeleteButton";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);

interface Props {
  savings: SavingsAccount[];
  onAdd: (s: Omit<SavingsAccount, "id">) => void;
  onRemove: (id: string) => void;
  onUpdateBalance: (id: string, amount: number) => void;
}

export default function SavingsPanel({ savings, onAdd, onRemove, onUpdateBalance }: Props) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", balance: "", goal: "", interestRate: "" });
  const [depositId, setDepositId] = useState<string | null>(null);
  const [depositAmount, setDepositAmount] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name) return;
    onAdd({
      name: form.name,
      balance: parseFloat(form.balance || "0"),
      goal: parseFloat(form.goal || "0"),
      interestRate: parseFloat(form.interestRate || "0"),
    });
    setForm({ name: "", balance: "", goal: "", interestRate: "" });
    setOpen(false);
  };

  const handleDeposit = (positive: boolean) => {
    if (!depositId || !depositAmount) return;
    const amt = parseFloat(depositAmount);
    onUpdateBalance(depositId, positive ? amt : -amt);
    setDepositId(null);
    setDepositAmount("");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold">Poupanças</h1>
          <p className="text-muted-foreground mt-1">Acompanha as tuas contas poupança</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" />Adicionar</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Nova Conta Poupança</DialogTitle></DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input placeholder="Nome (ex: Fundo de emergência)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Input placeholder="Saldo atual (€)" type="number" step="0.01" value={form.balance} onChange={(e) => setForm({ ...form, balance: e.target.value })} />
              <Input placeholder="Objetivo (€)" type="number" step="0.01" value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} />
              <Input placeholder="Taxa de juro (%)" type="number" step="0.01" value={form.interestRate} onChange={(e) => setForm({ ...form, interestRate: e.target.value })} />
              <Button type="submit" className="w-full">Guardar</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {savings.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-muted-foreground">Sem contas poupança.</CardContent></Card>
      ) : (
        <div className="grid gap-4">
          {savings.map((s) => {
            const pct = s.goal > 0 ? Math.min((s.balance / s.goal) * 100, 100) : 0;
            return (
              <Card key={s.id} className="animate-fade-in">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-lg">{s.name}</p>
                      <p className="text-sm text-muted-foreground">{s.interestRate}% juros</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" onClick={() => { setDepositId(s.id); setDepositAmount(""); }}>
                        <ArrowUpCircle className="h-4 w-4 text-success" />
                      </Button>
                      <ConfirmDeleteButton
                        onConfirm={() => onRemove(s.id)}
                        description={`Eliminar a poupança "${s.name}"? Esta ação não pode ser desfeita.`}
                      />
                    </div>
                  </div>
                  <p className="text-2xl font-display font-bold">{fmt(s.balance)}</p>
                  {s.goal > 0 && (
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span>{Math.round(pct)}% do objetivo</span>
                        <span>{fmt(s.goal)}</span>
                      </div>
                      <Progress value={pct} className="h-2" />
                    </div>
                  )}
                  {depositId === s.id && (
                    <div className="flex gap-2 pt-2">
                      <Input type="number" step="0.01" placeholder="Valor (€)" value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} />
                      <Button size="sm" onClick={() => handleDeposit(true)} className="shrink-0">
                        <ArrowUpCircle className="h-4 w-4 mr-1" />Depositar
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleDeposit(false)} className="shrink-0">
                        <ArrowDownCircle className="h-4 w-4 mr-1" />Levantar
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
