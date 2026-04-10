import { useState } from "react";
import type { Transaction } from "@/types/finance";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Trash2, TrendingDown } from "lucide-react";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);
const fmtDate = (d: string) => new Date(d).toLocaleDateString("pt-PT");

const CATEGORIES = [
  "Casa",
  "Jantar Fora",
  "Lazer",
  "Supermercado",
  "Transportes",
  "Saúde",
  "Roupa",
  "Educação",
  "Viagens",
  "Outros",
];

interface Props {
  transactions: Transaction[];
  onAdd: (tx: Omit<Transaction, "id">) => void;
  onRemove: (id: string) => void;
}

export default function TransactionsPanel({ transactions, onAdd, onRemove }: Props) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ description: "", amount: "", category: CATEGORIES[0], date: new Date().toISOString().split("T")[0] });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.description || !form.amount) return;
    onAdd({ ...form, amount: parseFloat(form.amount), type: "expense" });
    setForm({ description: "", amount: "", category: CATEGORIES[0], date: new Date().toISOString().split("T")[0] });
    setOpen(false);
  };

  // Filter only expenses
  const expenses = transactions.filter((tx) => tx.type === "expense");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold">Despesas</h1>
          <p className="text-muted-foreground mt-1">Regista as tuas despesas variáveis</p>
        </div>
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
                  {CATEGORIES.map((cat) => (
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

      {expenses.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-muted-foreground">Sem despesas registadas.</CardContent></Card>
      ) : (
        <div className="grid gap-2">
          {expenses.map((tx) => (
            <Card key={tx.id} className="animate-fade-in">
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-1.5 rounded-lg bg-destructive/10 text-destructive">
                    <TrendingDown className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-medium text-base">{tx.description}</p>
                    <p className="text-sm text-muted-foreground">{tx.category}{tx.category && " · "}{fmtDate(tx.date)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-display font-bold text-destructive">
                    -{fmt(tx.amount)}
                  </span>
                  <Button variant="ghost" size="icon" onClick={() => onRemove(tx.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
