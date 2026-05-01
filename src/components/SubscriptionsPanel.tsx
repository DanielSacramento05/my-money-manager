import { useState } from "react";
import type { Subscription } from "@/types/finance";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus } from "lucide-react";
import ConfirmDeleteButton from "./ConfirmDeleteButton";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);

interface Props {
  subscriptions: Subscription[];
  onAdd: (sub: Omit<Subscription, "id">) => void;
  onRemove: (id: string) => void;
  onToggle: (id: string) => void;
}

export default function SubscriptionsPanel({ subscriptions, onAdd, onRemove, onToggle }: Props) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<{ name: string; amount: string; frequency: "monthly" | "yearly"; category: string; nextPayment: string }>({ name: "", amount: "", frequency: "monthly", category: "", nextPayment: "1" });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.amount) return;
    onAdd({ ...form, amount: parseFloat(form.amount), active: true });
    setForm({ name: "", amount: "", frequency: "monthly", category: "", nextPayment: "1" });
    setOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold">Subscrições</h1>
          <p className="text-muted-foreground mt-1">Gere as tuas subscrições recorrentes</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" />Adicionar</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Nova Subscrição</DialogTitle></DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input placeholder="Nome (ex: Netflix)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Input placeholder="Valor (€)" type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              <Select value={form.frequency} onValueChange={(v: string) => setForm({ ...form, frequency: v as "monthly" | "yearly" })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Mensal</SelectItem>
                  <SelectItem value="yearly">Anual</SelectItem>
                </SelectContent>
              </Select>
              <Input placeholder="Categoria" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
              <Input placeholder="Dia de pagamento (1-31)" type="number" min="1" max="31" value={form.nextPayment} onChange={(e) => setForm({ ...form, nextPayment: e.target.value })} />
              <Button type="submit" className="w-full">Guardar</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {subscriptions.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-muted-foreground">Sem subscrições. Adiciona a primeira!</CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {subscriptions.map((sub) => (
            <Card key={sub.id} className={`animate-fade-in transition-opacity ${!sub.active ? "opacity-50" : ""}`}>
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <Switch checked={sub.active} onCheckedChange={() => onToggle(sub.id)} />
                  <div>
                    <p className="font-semibold">{sub.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {sub.category}{sub.category && " · "}{sub.frequency === "monthly" ? "Mensal" : "Anual"} · Dia {sub.nextPayment}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-display font-bold text-lg">{fmt(sub.amount)}</span>
                  <ConfirmDeleteButton
                    onConfirm={() => onRemove(sub.id)}
                    description={`Eliminar a subscrição "${sub.name}"? Esta ação não pode ser desfeita.`}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
