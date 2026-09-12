import { useState, useRef, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Upload, FileText, AlertCircle, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EXPENSE_CATEGORIES, PEOPLE, type Transaction, type Bill, type Salary, type ExtraIncome, type Credit } from "@/types/finance";
import { useCategories } from "@/hooks/useCategories";
import { api } from "@/lib/api";
import { toast } from "@/hooks/use-toast";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);

type Dest = "expense" | "bill" | "credit" | "salary" | "extra" | "ignore";

const DEST_LABELS: Record<Dest, string> = {
  expense: "Despesa",
  bill: "Conta Fixa",
  credit: "Crédito",
  salary: "Ordenado",
  extra: "Extra",
  ignore: "Ignorar",
};

interface ParsedRow {
  date: string;
  description: string;
  amount: number; // absolute value
  isCredit: boolean; // true when the bank movement is positive
  dest: Dest;
  category: string;
  billId: string;
  creditId: string;
  person: string;
  selected: boolean;
  duplicate: boolean;
}

interface Props {
  onImport: (txs: { description: string; amount: number; category: string; date: string; type: "expense" }[]) => Promise<void>;
  onUpdateTransaction?: (id: string, tx: Partial<Omit<Transaction, "id">>) => Promise<void> | void;
  existingTransactions: Transaction[];
  bills?: Bill[];
  salaries?: Salary[];
  extras?: ExtraIncome[];
  credits?: Credit[];
  onAddBillPayment?: (billId: string, payment: { month: string; amount: number; paid: boolean }) => Promise<void> | void;
  onAddSalary?: (salary: Omit<Salary, "id">) => Promise<void> | void;
  onAddExtra?: (extra: Omit<ExtraIncome, "id">) => Promise<void> | void;
  onAddCreditPayment?: (creditId: string, payment: { amount: number; date: string; note?: string }) => Promise<void> | void;
}

function dupKey(date: string, description: string, amount: number) {
  return `${date}|${description.trim().toLowerCase()}|${amount.toFixed(2)}`;
}

function targetKey(r: Pick<ParsedRow, "dest" | "billId" | "creditId" | "person">) {
  if (r.dest === "bill") return r.billId || "sem-conta";
  if (r.dest === "credit") return r.creditId || "sem-credito";
  if (r.dest === "salary") return r.person || "sem-pessoa";
  return "geral";
}

function duplicateKey(r: Pick<ParsedRow, "date" | "description" | "amount" | "dest" | "billId" | "creditId" | "person">) {
  return `${r.dest}|${targetKey(r)}|${dupKey(r.date, r.description, r.amount)}`;
}

// Parse amount from string/number: handles "-1.234,56", "1,234.56", "1234.56", "1.234,56 D", "123,45-"
function parseAmount(raw: unknown): number {
  if (typeof raw === "number") return raw;
  let s = String(raw ?? "").trim();
  if (!s) return NaN;
  s = s.replace(/\s|\u00a0|€|EUR/gi, "");
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (s.endsWith("-")) { neg = true; s = s.slice(0, -1); }
  if (s.startsWith("-")) { neg = true; s = s.slice(1); }
  if (/D$/i.test(s) && /\d/.test(s)) { neg = true; s = s.replace(/D$/i, ""); }
  s = s.replace(/C$/i, "");
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (lastComma > -1) {
    // comma is decimal sep if it has <=2 trailing digits, else thousands
    s = s.length - lastComma - 1 <= 2 ? s.replace(",", ".") : s.replace(/,/g, "");
  } else if (lastDot > -1) {
    if (s.length - lastDot - 1 === 3 && /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  }
  const n = parseFloat(s);
  if (isNaN(n)) return NaN;
  return neg ? -n : n;
}

// Parse date "DD-MM-YYYY", "DD/MM/YY", Date, or Excel serial → "YYYY-MM-DD"
function parseDate(raw: unknown): string {
  const today = () => new Date().toISOString().split("T")[0];
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    return `${raw.getFullYear()}-${String(raw.getMonth() + 1).padStart(2, "0")}-${String(raw.getDate()).padStart(2, "0")}`;
  }
  if (typeof raw === "number" && raw > 20000 && raw < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + raw * 86400000);
    return d.toISOString().split("T")[0];
  }
  const t = String(raw ?? "").trim();
  if (!t) return today();
  const m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.substring(0, 10);
  const d = new Date(t);
  return isNaN(d.getTime()) ? today() : d.toISOString().split("T")[0];
}

function splitCSVLine(line: string, delim: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { inQ = !inQ; continue; }
    if (ch === delim && !inQ) { out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

function detectDelim(line: string): string {
  const counts: Record<string, number> = { ";": 0, ",": 0, "\t": 0 };
  for (const ch of line) if (ch in counts) counts[ch]++;
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}

function findCol(headers: string[], keywords: string[]): number {
  return headers.findIndex((h) => {
    const norm = h.toLowerCase().replace(/[^a-zà-ÿ]/gi, "");
    return keywords.some((kw) => norm.includes(kw));
  });
}

export default function CSVImportDialog({
  onImport,
  onUpdateTransaction,
  existingTransactions,
  bills = [],
  salaries = [],
  extras = [],
  credits = [],
  onAddBillPayment,
  onAddSalary,
  onAddExtra,
  onAddCreditPayment,
}: Props) {
  const { byType } = useCategories();
  const expenseCats = useMemo(() => {
    const dyn = byType("expense");
    const categories = dyn.length > 0 ? dyn : [...EXPENSE_CATEGORIES];
    return categories.filter((category) => category !== "Contas Fixas" && category !== "Créditos");
  }, [byType]);
  const incomeCats = useMemo(() => {
    const dyn = byType("income");
    return dyn.length > 0 ? dyn : ["Outros"];
  }, [byType]);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const canBills = !!onAddBillPayment && bills.length > 0;
  const canCredits = !!onAddCreditPayment && credits.length > 0;
  const canSalary = !!onAddSalary;
  const canExtra = !!onAddExtra;

  const matchingTransaction = (r: Pick<ParsedRow, "date" | "description" | "amount">) =>
    existingTransactions.find(
      (t) => t.type === "expense" && dupKey(t.date, t.description, t.amount) === dupKey(r.date, r.description, r.amount)
    );

  const transactionExists = (r: Pick<ParsedRow, "date" | "description" | "amount">) =>
    Boolean(matchingTransaction(r));

  const billPaymentExists = (r: Pick<ParsedRow, "date" | "billId">) => {
    const bill = bills.find((b) => b.id === r.billId);
    return Boolean(bill?.payments?.some((p) => p.month === r.date.slice(0, 7)));
  };

  const creditPaymentKey = (r: Pick<ParsedRow, "date" | "amount" | "creditId">) =>
    `${r.creditId}|${r.date}|${r.amount.toFixed(2)}`;

  // Quantos pagamentos iguais (mesma data e valor) já existem neste crédito
  const creditPaymentCount = (r: Pick<ParsedRow, "date" | "amount" | "creditId">) => {
    const credit = credits.find((c) => c.id === r.creditId);
    return (credit?.payments || []).filter((p) => p.date === r.date && Math.abs(p.amount - r.amount) < 0.01).length;
  };

  // used: pagamentos já registados nesta importação, para permitir 2+ prestações no mesmo mês
  const creditPaymentExists = (
    r: Pick<ParsedRow, "date" | "amount" | "creditId">,
    used?: Map<string, number>,
  ) => creditPaymentCount(r) > (used?.get(creditPaymentKey(r)) ?? 0);

  const isDuplicate = (r: Omit<ParsedRow, "selected" | "duplicate">, seen: Set<string>) => {
    const key = duplicateKey(r);
    if (seen.has(key)) return true;
    if (r.dest === "expense") {
      return transactionExists(r);
    }
    if (r.dest === "salary") {
      return salaries.some((s) => s.date === r.date && Math.abs((s.netAmount ?? s.amount) - r.amount) < 0.01);
    }
    if (r.dest === "extra") {
      return extras.some((e) => e.date === r.date && Math.abs(e.amount - r.amount) < 0.01);
    }
    if (r.dest === "bill") {
      return billPaymentExists(r) && matchingTransaction(r)?.category === "Contas Fixas";
    }
    if (r.dest === "credit") {
      return creditPaymentExists(r) && matchingTransaction(r)?.category === "Créditos";
    }
    return false;
  };

  const buildRows = async (matrix: unknown[][]) => {
    const nonEmpty = matrix.filter((r) => (r || []).some((c) => String(c ?? "").trim()));
    if (nonEmpty.length < 2) {
      setError("Ficheiro vazio ou sem dados.");
      return;
    }

    // Find header line (banks have preamble lines)
    let headerIdx = -1;
    for (let i = 0; i < Math.min(nonEmpty.length, 30); i++) {
      const lower = nonEmpty[i].map((c) => String(c ?? "")).join(" ").toLowerCase();
      if (lower.includes("data") && (lower.includes("descri") || lower.includes("montante"))) {
        headerIdx = i;
        break;
      }
    }
    if (headerIdx < 0) headerIdx = 0;
    const headers = nonEmpty[headerIdx].map((h) => String(h ?? "").trim());
    const norm = (h: string) => h.toLowerCase().replace(/[^a-zà-ÿ]/gi, "");
    // "Data Operação" first, ignoring "Data valor"
    let dateCol = headers.findIndex((h) => {
      const n = norm(h);
      return n.includes("data") && (n.includes("opera") || n.includes("movimento"));
    });
    if (dateCol < 0) dateCol = headers.findIndex((h) => norm(h).includes("data"));
    const descCol = findCol(headers, ["descri"]);
    // "montante" has priority; "valor" only when not part of "data valor"
    let amtCol = headers.findIndex((h) => norm(h).includes("montante"));
    if (amtCol < 0) amtCol = headers.findIndex((h) => {
      const n = norm(h);
      return (n.includes("valor") || n.includes("importancia") || n.includes("debito")) && !n.includes("data");
    });

    if (dateCol < 0 || descCol < 0 || amtCol < 0) {
      setError(`Colunas não encontradas. Cabeçalho: ${headers.join(" | ")}`);
      return;
    }

    const parsed: { date: string; description: string; amount: number; isCredit: boolean }[] = [];
    for (let i = headerIdx + 1; i < nonEmpty.length; i++) {
      const cols = nonEmpty[i];
      const amount = parseAmount(cols[amtCol]);
      if (isNaN(amount) || amount === 0) continue;
      const description = String(cols[descCol] ?? "").trim();
      if (!description) continue;
      parsed.push({
        date: parseDate(cols[dateCol]),
        description,
        amount: Math.abs(amount),
        isCredit: amount > 0,
      });
    }

    if (parsed.length === 0) {
      setError("Nenhum movimento encontrado no extrato.");
      return;
    }

    const matches = await api.categoryRules.match(parsed.map((p) => p.description));
    const seen = new Set<string>();
    const built: ParsedRow[] = parsed.map((p, i) => {
      const m = matches[i];
      let dest: Dest = p.isCredit ? "extra" : "expense";
      let billId = "";
      let creditId = "";
      let person: string = PEOPLE[0];
      if (m?.targetType) {
        const t = m.targetType as Dest;
        if (t === "bill" && canBills) {
          dest = "bill";
          billId = bills.some((b) => b.id === m.targetId) ? (m.targetId || "") : "";
        } else if (t === "credit" && canCredits) {
          dest = "credit";
          creditId = credits.some((c) => c.id === m.targetId) ? (m.targetId || "") : "";
        } else if (t === "salary" && canSalary) {
          dest = "salary";
          if (m.targetId) person = m.targetId;
        } else if (t === "extra" || t === "expense" || t === "ignore") {
          dest = t;
        }
      }
      // Compatibilidade com regras antigas que guardavam estes destinos como categorias de despesa.
      if (dest === "expense" && m?.category === "Contas Fixas" && canBills) {
        dest = "bill";
        billId = "";
      }
      if (dest === "expense" && m?.category === "Créditos" && canCredits) {
        dest = "credit";
        creditId = "";
      }
      if (dest === "extra" && !canExtra) dest = "ignore";
      if (dest === "expense" && p.isCredit && !m?.targetType) dest = "extra";

      const base = {
        ...p,
        dest,
        category: m?.category || (dest === "extra" ? incomeCats[0] : "Outros"),
        billId,
        creditId,
        person,
      };
      const dup = isDuplicate(base, seen);
      seen.add(duplicateKey(base));
      return { ...base, selected: !dup && dest !== "ignore" && (dest !== "bill" || Boolean(billId)) && (dest !== "credit" || Boolean(creditId)), duplicate: dup };
    });
    setRows(built);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const isExcel = /\.(xls|xlsx|xlsm)$/i.test(file.name);
      let matrix: unknown[][] | null = null;

      const parseAsText = async () => {
        const buf = await file.arrayBuffer();
        let content = new TextDecoder("utf-8").decode(buf);
        if (content.includes("\uFFFD")) content = new TextDecoder("iso-8859-1").decode(buf);
        const lines = content.split(/\r?\n/).filter((l) => l.trim());
        if (lines.length < 2) return null;
        let hIdx = 0;
        for (let i = 0; i < Math.min(lines.length, 30); i++) {
          const lower = lines[i].toLowerCase();
          if (lower.includes("data") && (lower.includes("descri") || lower.includes("montante"))) { hIdx = i; break; }
        }
        const delim = detectDelim(lines[hIdx]);
        return lines.map((l) => splitCSVLine(l, delim)) as unknown[][];
      };

      if (isExcel) {
        try {
          const XLSX = await import("xlsx");
          const buf = await file.arrayBuffer();
          const wb = XLSX.read(buf, { type: "array", cellDates: true });
          const sheet = wb.Sheets[wb.SheetNames[0]];
          const json = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, blankrows: false, raw: true, defval: "" });
          matrix = json as unknown[][];
          const flat = matrix.map((r) => (r || []).map((c) => String(c ?? "")).join(" ")).join(" ").toLowerCase();
          if (!flat.includes("descri") && !flat.includes("montante")) matrix = null;
        } catch {
          matrix = null;
        }
        if (!matrix) matrix = await parseAsText();
      } else {
        matrix = await parseAsText();
      }

      if (!matrix) {
        setError("Ficheiro vazio ou sem dados.");
        return;
      }

      await buildRows(matrix);
    } catch (err: any) {
      setError(err.message || "Erro ao processar o ficheiro.");
    }
  };

  const handleImport = async () => {
    const selected = rows.filter((r) => r.selected && !r.duplicate && r.dest !== "ignore");
    if (selected.length === 0) return;
    setImporting(true);
    try {
      // Learn destination + category per unique description
      const seen = new Set<string>();
      for (const r of selected) {
        const key = r.description.trim().toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        try {
          await api.categoryRules.upsert({
            pattern: key,
            category: r.dest === "salary" ? "Ordenado" : r.dest === "bill" ? "Contas Fixas" : r.dest === "credit" ? "Créditos" : r.category,
            // A escolha feita nesta tabela deve substituir qualquer associação antiga.
            isManual: true,
            targetType: r.dest,
            targetId: r.dest === "bill" ? r.billId : r.dest === "credit" ? r.creditId : r.dest === "salary" ? r.person : null,
          });
        } catch {}
      }


      const transactionRows = selected.filter(
        (r) => ["expense", "bill", "credit"].includes(r.dest) && !transactionExists(r)
      );
      if (transactionRows.length > 0) {
        await onImport(transactionRows.map((r) => ({
          description: r.description,
          amount: r.amount,
          category: r.dest === "bill" ? "Contas Fixas" : r.dest === "credit" ? "Créditos" : r.category,
          date: r.date,
          type: "expense" as const,
        })));
      }

      for (const r of selected.filter((row) => row.dest === "bill" || row.dest === "credit")) {
        const transaction = matchingTransaction(r);
        const category = r.dest === "bill" ? "Contas Fixas" : "Créditos";
        if (transaction && transaction.category !== category && onUpdateTransaction) {
          await onUpdateTransaction(transaction.id, { category });
        }
      }

      for (const r of selected.filter((r) => r.dest === "bill")) {
        if (!onAddBillPayment || !r.billId || billPaymentExists(r)) continue;
        await onAddBillPayment(r.billId, { month: r.date.slice(0, 7), amount: r.amount, paid: true });
      }
      const usedCreditPayments = new Map<string, number>();
      for (const r of selected.filter((r) => r.dest === "credit")) {
        if (!onAddCreditPayment || !r.creditId || creditPaymentExists(r, usedCreditPayments)) continue;
        await onAddCreditPayment(r.creditId, { amount: r.amount, date: r.date, note: r.description });
        const key = creditPaymentKey(r);
        usedCreditPayments.set(key, (usedCreditPayments.get(key) ?? 0) + 1);
      }
      for (const r of selected.filter((r) => r.dest === "salary")) {
        if (!onAddSalary) continue;
        await onAddSalary({ source: r.description, amount: r.amount, netAmount: r.amount, person: r.person, date: r.date });
      }
      for (const r of selected.filter((r) => r.dest === "extra")) {
        if (!onAddExtra) continue;
        await onAddExtra({ description: r.description, amount: r.amount, category: r.category, date: r.date });
      }

      const counts = {
        expense: selected.filter((r) => r.dest === "expense").length,
        bill: selected.filter((r) => r.dest === "bill").length,
        credit: selected.filter((r) => r.dest === "credit").length,
        salary: selected.filter((r) => r.dest === "salary").length,
        extra: selected.filter((r) => r.dest === "extra").length,
      };
      toast({
        title: "Extrato importado",
        description: `${counts.expense} despesas, ${counts.bill} contas fixas, ${counts.credit} créditos, ${counts.salary} ordenados, ${counts.extra} extras.`,
      });
      setOpen(false);
      setRows([]);
    } catch (err: any) {
      toast({ title: "Erro", description: err.message || "Falha ao importar.", variant: "destructive" });
    } finally {
      setImporting(false);
    }
  };

  const updateRow = (idx: number, patch: Partial<ParsedRow>) => {
    setRows((prev) => prev.map((r, i) => {
      if (i !== idx) return r;
      const next = { ...r, ...patch };
      const detailChanged = "dest" in patch || "billId" in patch || "creditId" in patch || "person" in patch || "category" in patch;
      if (detailChanged) {
        if (patch.dest === "bill") {
          next.billId = "";
          next.creditId = "";
        }
        if (patch.dest === "credit") {
          next.creditId = "";
          next.billId = "";
        }
        if (patch.dest === "expense" && next.category === "Contas Fixas") {
          next.dest = "bill";
          next.billId = "";
        }
        if (patch.dest === "expense" && next.category === "Créditos") {
          next.dest = "credit";
          next.creditId = "";
        }
        if (patch.dest === "extra" && !incomeCats.includes(next.category)) next.category = incomeCats[0];
        if (patch.dest === "expense" && !expenseCats.includes(next.category)) next.category = "Outros";
        const dup = isDuplicate(next, new Set());
        next.duplicate = dup;
        next.selected = !dup && next.dest !== "ignore";
      }
      return next;
    }));
  };

  const hasRequiredDetail = (r: ParsedRow) =>
    (r.dest !== "bill" || Boolean(r.billId)) && (r.dest !== "credit" || Boolean(r.creditId));
  const importable = rows.filter((r) => r.selected && !r.duplicate && r.dest !== "ignore" && hasRequiredDetail(r));
  const selectable = rows.filter((r) => !r.duplicate && r.dest !== "ignore" && hasRequiredDetail(r));
  const allSelected = selectable.length > 0 && selectable.every((r) => r.selected);
  const toggleAll = () =>
    setRows((prev) => prev.map((r) => (r.duplicate || r.dest === "ignore" ? r : { ...r, selected: !allSelected })));

  const destOptions: Dest[] = ["expense", "bill", "credit", "salary", "extra", "ignore"];

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setRows([]); setError(null); } }}>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Upload className="h-4 w-4 mr-2" />Importar Extrato
      </Button>
      <DialogContent className="max-w-6xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Importar Extrato Bancário (CSV / Excel)</DialogTitle>
        </DialogHeader>

        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-12 border-2 border-dashed rounded-lg">
            <FileText className="h-12 w-12 text-muted-foreground" />
            <p className="text-sm text-muted-foreground text-center max-w-md">
              Seleciona o ficheiro CSV, XLS ou XLSX do teu banco. Cada movimento pode ser enviado para despesas,
               contas fixas, créditos, ordenados ou rendimentos extra — e o destino fica memorizado para a próxima importação.
            </p>
            <input ref={fileRef} type="file" accept=".csv,.xls,.xlsx,.xlsm,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={handleFile} className="hidden" />

            <Button onClick={() => fileRef.current?.click()}>
              <Upload className="h-4 w-4 mr-2" />Escolher ficheiro
            </Button>
            {error && (
              <div className="flex items-start gap-2 text-sm text-destructive max-w-md">
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between text-sm flex-wrap gap-2">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-muted-foreground">
                  {importable.length} de {rows.length} selecionados
                </span>
                {rows.some((r) => r.duplicate) && (
                  <Badge variant="secondary" className="gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    {rows.filter((r) => r.duplicate).length} duplicados (ignorados)
                  </Badge>
                )}
              </div>
              <button onClick={toggleAll} className="text-primary hover:underline">
                {allSelected ? "Desmarcar todos" : "Selecionar todos (sem duplicados)"}
              </button>
            </div>
            <ScrollArea className="h-[55vh] border rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 sticky top-0">
                  <tr>
                    <th className="p-2 w-10"></th>
                    <th className="p-2 text-left">Data</th>
                    <th className="p-2 text-left">Descrição</th>
                    <th className="p-2 text-right">Valor</th>
                    <th className="p-2 text-left">Destino</th>
                    <th className="p-2 text-left">Detalhe</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className={`border-t hover:bg-muted/30 ${r.duplicate ? "bg-destructive/5 opacity-60" : ""} ${r.dest === "ignore" ? "opacity-50" : ""}`}>
                      <td className="p-2">
                         <Checkbox
                          checked={r.selected && !r.duplicate && r.dest !== "ignore" && hasRequiredDetail(r)}
                           disabled={r.duplicate || r.dest === "ignore" || !hasRequiredDetail(r)}
                          onCheckedChange={(v) => updateRow(i, { selected: !!v })}
                        />
                      </td>
                      <td className="p-2 whitespace-nowrap">{r.date}</td>
                      <td className="p-2 max-w-xs truncate" title={r.description}>
                        <div className="flex items-center gap-2">
                          <span className="truncate">{r.description}</span>
                          {r.duplicate && (
                            <Badge variant="outline" className="text-[10px] px-1 py-0 border-destructive/40 text-destructive shrink-0">
                              Duplicado
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className={`p-2 text-right font-medium ${r.isCredit ? "text-primary" : "text-destructive"}`}>
                        {r.isCredit ? "+" : "-"}{fmt(r.amount)}
                      </td>
                      <td className="p-2">
                        <Select value={r.dest} onValueChange={(v) => updateRow(i, { dest: v as Dest })}>
                          <SelectTrigger className="h-8 w-32"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {destOptions
                              .filter((d) => (d === "bill" ? canBills : d === "credit" ? canCredits : d === "salary" ? canSalary : d === "extra" ? canExtra : true))
                              .map((d) => <SelectItem key={d} value={d}>{DEST_LABELS[d]}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="p-2">
                        {r.dest === "expense" && (
                          <Select value={r.category} onValueChange={(v) => updateRow(i, { category: v })}>
                            <SelectTrigger className="h-8 w-40"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {expenseCats.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        )}
                        {r.dest === "extra" && (
                          <Select value={r.category} onValueChange={(v) => updateRow(i, { category: v })}>
                            <SelectTrigger className="h-8 w-40"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {incomeCats.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        )}
                        {r.dest === "bill" && (
                          <Select value={r.billId} onValueChange={(v) => updateRow(i, { billId: v })}>
                            <SelectTrigger className="h-8 w-40"><SelectValue placeholder="Conta" /></SelectTrigger>
                            <SelectContent>
                              {bills.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                            </SelectContent>
                          </Select>
                         )}
                        {r.dest === "credit" && (
                          <Select value={r.creditId} onValueChange={(v) => updateRow(i, { creditId: v })}>
                            <SelectTrigger className="h-8 w-40"><SelectValue placeholder="Crédito" /></SelectTrigger>
                            <SelectContent>
                              {credits.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        )}
                        {r.dest === "salary" && (
                          <Select value={r.person} onValueChange={(v) => updateRow(i, { person: v })}>
                            <SelectTrigger className="h-8 w-40"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {PEOPLE.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollArea>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setRows([]); setError(null); }}>Voltar</Button>
              <Button onClick={handleImport} disabled={importing || importable.length === 0}>
                {importing ? "A importar..." : `Importar ${importable.length} movimentos`}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
