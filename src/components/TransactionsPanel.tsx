import { useState } from "react";
import type { Transaction } from "@/types/finance";
import { EXPENSE_CATEGORIES } from "@/types/finance";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Trash2, TrendingDown } from "lucide-react";
import CSVImportDialog from "./CSVImportDialog";
import { api } from "@/lib/api";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);
const fmtDate = (d: string) => new Date(d).toLocaleDateString("pt-PT");

interface Props {
  transactions: Transaction[];
  onAdd: (tx: Omit<Transaction, "id">) => void;
  onAddBulk: (txs: Omit<Transaction, "id">[]) => Promise<void>;
  onRemove: (id: string) => void;
}

export default function TransactionsPanel({ transactions, onAdd, onAddBulk, onRemove }: Props) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ description: "", amount: "", category: EXPENSE_CATEGORIES[0] as string, date: new Date().toISOString().split("T")[0] });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.description || !form.amount) return;
    await onAdd({ ...form, amount: parseFloat(form.amount), type: "expense" });
    // Learn rule (manual)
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

  const expenses = transactions.filter((tx) => tx.type === "expense");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-display font-bold">Despesas</h1>
          <p className="text-muted-foreground mt-1">Regista as tuas despesas variáveis</p>
        </div>
        <div className="flex gap-2">
          <CSVImportDialog onImport={onAddBulk} />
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
                    {EXPENSE_CATEGORIES.map((cat) => (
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
                    <p className="text-sm text-muted-foreground">{tx.category} · {fmtDate(tx.date)}</p>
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
