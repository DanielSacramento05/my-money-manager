import { useState, useMemo } from "react";
import type { Salary, ExtraIncome } from "@/types/finance";
import { PEOPLE } from "@/types/finance";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, Briefcase, Gift, User } from "lucide-react";
import ConfirmDeleteButton from "./ConfirmDeleteButton";
import IncomeCharts from "@/components/IncomeCharts";
import { usePeriodFilter } from "@/contexts/PeriodFilterContext";
import { useCategories } from "@/hooks/useCategories";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);
const fmtDate = (d: string) => new Date(d).toLocaleDateString("pt-PT");

// Legacy hardcoded categories — kept ONLY to resolve display labels for entries
// stored before the dynamic categories table was introduced (values like "irs").
const legacyExtraCategories = [
  { value: "irs", label: "Devolução IRS" },
  { value: "presente", label: "Presente" },
  { value: "subsidio", label: "Subsídio" },
  { value: "bonus", label: "Bónus" },
  { value: "outro", label: "Outro" },
];
const legacyLabel = (val: string) => legacyExtraCategories.find((c) => c.value === val)?.label;

const PERSON_COLORS: Record<string, string> = {
  Daniel: "hsl(200, 70%, 50%)",
  Iara: "hsl(340, 60%, 50%)",
};

interface Props {
  salaries: Salary[];
  extras: ExtraIncome[];
  onAddSalary: (s: Omit<Salary, "id">) => void;
  onRemoveSalary: (id: string) => void;
  onAddExtra: (e: Omit<ExtraIncome, "id">) => void;
  onRemoveExtra: (id: string) => void;
}

export default function IncomePanel({ salaries: allSalaries, extras: allExtras, onAddSalary, onRemoveSalary, onAddExtra, onRemoveExtra }: Props) {
  const { inRange } = usePeriodFilter();
  const salaries = allSalaries.filter((s) => inRange(s.date));
  const extras = allExtras.filter((e) => inRange(e.date));

  const { byType } = useCategories();
  const incomeCats = useMemo(() => {
    const dyn = byType("income");
    return dyn.length > 0 ? dyn : legacyExtraCategories.map((c) => c.label);
  }, [byType]);
  const defaultExtraCat = incomeCats[0] ?? "Outro";

  const [salaryOpen, setSalaryOpen] = useState(false);
  const [extraOpen, setExtraOpen] = useState(false);
  const [salaryForm, setSalaryForm] = useState({ source: "", amount: "", person: "Daniel", date: new Date().toISOString().split("T")[0] });
  const [extraForm, setExtraForm] = useState({ description: "", amount: "", category: defaultExtraCat, date: new Date().toISOString().split("T")[0] });

  const handleSalarySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!salaryForm.source || !salaryForm.amount) return;
    onAddSalary({
      source: salaryForm.source,
      amount: parseFloat(salaryForm.amount),
      person: salaryForm.person,
      date: salaryForm.date,
    });
    setSalaryForm({ source: "", amount: "", person: "Daniel", date: new Date().toISOString().split("T")[0] });
    setSalaryOpen(false);
  };

  const handleExtraSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraForm.description || !extraForm.amount) return;
    onAddExtra({ ...extraForm, amount: parseFloat(extraForm.amount) });
    setExtraForm({ description: "", amount: "", category: defaultExtraCat, date: new Date().toISOString().split("T")[0] });
    setExtraOpen(false);
  };

  const totalSalaries = salaries.reduce((s, x) => s + x.amount, 0);
  const totalExtras = extras.reduce((s, x) => s + x.amount, 0);

  // Group salaries by person
  const people = [...new Set(salaries.map((s) => s.person))];
  // Ensure PEOPLE order
  const orderedPeople: string[] = [...PEOPLE].filter((p) => people.includes(p));
  // Add any extra people not in PEOPLE constant
  people.forEach((p) => { if (!orderedPeople.includes(p)) orderedPeople.push(p); });

  const groupedByPerson = orderedPeople.map((person) => ({
    person,
    color: PERSON_COLORS[person] || "hsl(200, 50%, 50%)",
    salaries: salaries.filter((s) => s.person === person).sort((a, b) => b.date.localeCompare(a.date)),
    total: salaries.filter((s) => s.person === person).reduce((sum, s) => sum + s.amount, 0),
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold">Rendimentos</h1>
          <p className="text-muted-foreground mt-1">Ordenados e outras entradas de dinheiro</p>
        </div>
        <div className="flex items-center gap-2">
          <Dialog open={extraOpen} onOpenChange={setExtraOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm"><Plus className="h-4 w-4 mr-2" />Extra</Button>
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
          <Dialog open={salaryOpen} onOpenChange={setSalaryOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-2" />Ordenado</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Novo Ordenado</DialogTitle></DialogHeader>
              <form onSubmit={handleSalarySubmit} className="space-y-4">
                <Select value={salaryForm.person} onValueChange={(v) => setSalaryForm({ ...salaryForm, person: v })}>
                  <SelectTrigger><SelectValue placeholder="Pessoa" /></SelectTrigger>
                  <SelectContent>
                    {PEOPLE.map((p) => (
                      <SelectItem key={p} value={p}>{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input placeholder="Empresa / Fonte" value={salaryForm.source} onChange={(e) => setSalaryForm({ ...salaryForm, source: e.target.value })} />
                <Input placeholder="Valor líquido (€)" type="number" step="0.01" value={salaryForm.amount} onChange={(e) => setSalaryForm({ ...salaryForm, amount: e.target.value })} />
                <Input type="date" value={salaryForm.date} onChange={(e) => setSalaryForm({ ...salaryForm, date: e.target.value })} />
                <Button type="submit" className="w-full">Guardar</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* 3-column grid like Bills */}
      <div className="grid grid-cols-1 lg:grid-cols-[2fr_1.5fr_1.5fr] gap-6">
        {/* Column 1: List grouped by person + extras */}
        <div className="space-y-4">
          {salaries.length > 0 && (
            <Card>
              <CardContent className="p-3">
                <p className="text-xs text-muted-foreground">Total Rendimentos</p>
                <p className="text-lg font-display font-bold">{fmt(totalSalaries + totalExtras)}</p>
              </CardContent>
            </Card>
          )}

          {salaries.length === 0 && extras.length === 0 ? (
            <Card><CardContent className="p-6 text-center text-muted-foreground text-sm">Sem rendimentos registados. Adiciona o primeiro!</CardContent></Card>
          ) : (
            <div className="space-y-4">
              {/* Salaries grouped by person */}
              {groupedByPerson.map(({ person, color, salaries: personSalaries, total }) => (
                <div key={person} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      <User className="h-3.5 w-3.5" style={{ color }} />
                      <span>{person}</span>
                    </div>
                    <span className="text-xs font-semibold" style={{ color }}>{fmt(total)}</span>
                  </div>
                  <div className="grid gap-1.5">
                    {personSalaries.map((s) => (
                      <Card key={s.id} className="animate-fade-in">
                        <CardContent className="p-3 flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-base truncate">{s.source}</p>
                            <p className="text-xs text-muted-foreground">{fmtDate(s.date)}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-display font-bold text-primary">{fmt(s.amount)}</span>
                            <ConfirmDeleteButton
                              onConfirm={() => onRemoveSalary(s.id)}
                              className="h-7 w-7"
                              iconClassName="h-3.5 w-3.5 text-destructive"
                              description={`Eliminar este salário de "${s.source}"?`}
                            />
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              ))}

              {/* Extra Income */}
              {extras.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      <Gift className="h-3.5 w-3.5 text-accent" />
                      <span>Entradas Extra</span>
                    </div>
                    <span className="text-xs font-semibold text-success">{fmt(totalExtras)}</span>
                  </div>
                  <div className="grid gap-1.5">
                    {extras.map((ex) => (
                      <Card key={ex.id} className="animate-fade-in">
                        <CardContent className="p-3 flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-base truncate">{ex.description}</p>
                            <p className="text-xs text-muted-foreground">
                              {extraCategories.find((c) => c.value === ex.category)?.label || ex.category} · {fmtDate(ex.date)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-display font-bold text-success">+{fmt(ex.amount)}</span>
                            <ConfirmDeleteButton
                              onConfirm={() => onRemoveExtra(ex.id)}
                              className="h-7 w-7"
                              iconClassName="h-3.5 w-3.5 text-destructive"
                              description={`Eliminar a entrada extra "${ex.description}"?`}
                            />
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Columns 2-3: Charts */}
        <div className="lg:col-span-2">
          <IncomeCharts salaries={salaries} extras={extras} />
        </div>
      </div>
    </div>
  );
}
