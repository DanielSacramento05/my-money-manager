import { useState } from "react";
import type { Salary, ExtraIncome } from "@/types/finance";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Trash2, Briefcase, Gift } from "lucide-react";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);
const fmtDate = (d: string) => new Date(d).toLocaleDateString("pt-PT");

const extraCategories = [
  { value: "irs", label: "Devolução IRS" },
  { value: "presente", label: "Presente" },
  { value: "subsidio", label: "Subsídio" },
  { value: "bonus", label: "Bónus" },
  { value: "outro", label: "Outro" },
];

interface Props {
  salaries: Salary[];
  extras: ExtraIncome[];
  onAddSalary: (s: Omit<Salary, "id">) => void;
  onRemoveSalary: (id: string) => void;
  onAddExtra: (e: Omit<ExtraIncome, "id">) => void;
  onRemoveExtra: (id: string) => void;
}

export default function IncomePanel({ salaries, extras, onAddSalary, onRemoveSalary, onAddExtra, onRemoveExtra }: Props) {
  const [salaryOpen, setSalaryOpen] = useState(false);
  const [extraOpen, setExtraOpen] = useState(false);
  const [salaryForm, setSalaryForm] = useState({ source: "", amount: "", netAmount: "", date: new Date().toISOString().split("T")[0] });
  const [extraForm, setExtraForm] = useState({ description: "", amount: "", category: "outro", date: new Date().toISOString().split("T")[0] });

  const handleSalarySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!salaryForm.source || !salaryForm.amount) return;
    onAddSalary({
      source: salaryForm.source,
      amount: parseFloat(salaryForm.amount),
      netAmount: salaryForm.netAmount ? parseFloat(salaryForm.netAmount) : undefined,
      date: salaryForm.date,
    });
    setSalaryForm({ source: "", amount: "", netAmount: "", date: new Date().toISOString().split("T")[0] });
    setSalaryOpen(false);
  };

  const handleExtraSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraForm.description || !extraForm.amount) return;
    onAddExtra({ ...extraForm, amount: parseFloat(extraForm.amount) });
    setExtraForm({ description: "", amount: "", category: "outro", date: new Date().toISOString().split("T")[0] });
    setExtraOpen(false);
  };

  const totalSalaries = salaries.reduce((s, x) => s + x.amount, 0);
  const totalExtras = extras.reduce((s, x) => s + x.amount, 0);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold">Rendimentos</h1>
        <p className="text-muted-foreground mt-1">Ordenados e outras entradas de dinheiro</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Total Ordenados</p>
            <p className="text-2xl font-display font-bold text-primary mt-1">{fmt(totalSalaries)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Total Extras</p>
            <p className="text-2xl font-display font-bold text-accent mt-1">{fmt(totalExtras)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Total Geral</p>
            <p className="text-2xl font-display font-bold text-success mt-1">{fmt(totalSalaries + totalExtras)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Salaries section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-display font-semibold flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-primary" /> Ordenados
          </h2>
          <Dialog open={salaryOpen} onOpenChange={setSalaryOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-2" />Adicionar</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Novo Ordenado</DialogTitle></DialogHeader>
              <form onSubmit={handleSalarySubmit} className="space-y-4">
                <Input placeholder="Empresa / Fonte" value={salaryForm.source} onChange={(e) => setSalaryForm({ ...salaryForm, source: e.target.value })} />
                <Input placeholder="Valor bruto (€)" type="number" step="0.01" value={salaryForm.amount} onChange={(e) => setSalaryForm({ ...salaryForm, amount: e.target.value })} />
                <Input placeholder="Valor líquido (€) (opcional)" type="number" step="0.01" value={salaryForm.netAmount} onChange={(e) => setSalaryForm({ ...salaryForm, netAmount: e.target.value })} />
                <Input type="date" value={salaryForm.date} onChange={(e) => setSalaryForm({ ...salaryForm, date: e.target.value })} />
                <Button type="submit" className="w-full">Guardar</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {salaries.length === 0 ? (
          <Card><CardContent className="p-6 text-center text-muted-foreground">Sem ordenados registados.</CardContent></Card>
        ) : (
          <div className="grid gap-2">
            {salaries.map((s) => (
              <Card key={s.id} className="animate-fade-in">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
                      <Briefcase className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-medium">{s.source}</p>
                      <p className="text-xs text-muted-foreground">{fmtDate(s.date)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="font-display font-bold text-primary">{fmt(s.amount)}</span>
                      {s.netAmount && (
                        <p className="text-xs text-muted-foreground">Líquido: {fmt(s.netAmount)}</p>
                      )}
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => onRemoveSalary(s.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Extra Income section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-display font-semibold flex items-center gap-2">
            <Gift className="h-5 w-5 text-accent" /> Entradas Extra
          </h2>
          <Dialog open={extraOpen} onOpenChange={setExtraOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-2" />Adicionar</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Nova Entrada Extra</DialogTitle></DialogHeader>
              <form onSubmit={handleExtraSubmit} className="space-y-4">
                <Input placeholder="Descrição" value={extraForm.description} onChange={(e) => setExtraForm({ ...extraForm, description: e.target.value })} />
                <Input placeholder="Valor (€)" type="number" step="0.01" value={extraForm.amount} onChange={(e) => setExtraForm({ ...extraForm, amount: e.target.value })} />
                <Select value={extraForm.category} onValueChange={(v) => setExtraForm({ ...extraForm, category: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {extraCategories.map((c) => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input type="date" value={extraForm.date} onChange={(e) => setExtraForm({ ...extraForm, date: e.target.value })} />
                <Button type="submit" className="w-full">Guardar</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {extras.length === 0 ? (
          <Card><CardContent className="p-6 text-center text-muted-foreground">Sem entradas extra registadas.</CardContent></Card>
        ) : (
          <div className="grid gap-2">
            {extras.map((ex) => (
              <Card key={ex.id} className="animate-fade-in">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-1.5 rounded-lg bg-accent/10 text-accent">
                      <Gift className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-medium">{ex.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {extraCategories.find((c) => c.value === ex.category)?.label || ex.category} · {fmtDate(ex.date)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-display font-bold text-success">+{fmt(ex.amount)}</span>
                    <Button variant="ghost" size="icon" onClick={() => onRemoveExtra(ex.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
