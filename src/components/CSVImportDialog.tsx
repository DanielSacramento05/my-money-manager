import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Upload, FileText, AlertCircle, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EXPENSE_CATEGORIES, type Transaction } from "@/types/finance";
import { useCategories } from "@/hooks/useCategories";
import { api } from "@/lib/api";
import { toast } from "@/hooks/use-toast";

const fmt = (n: number) => new Intl.NumberFormat("pt-PT", { style: "currency", currency: "EUR" }).format(n);

interface ParsedRow {
  date: string;
  description: string;
  amount: number;
  category: string;
  selected: boolean;
  duplicate: boolean;
}

interface Props {
  onImport: (txs: { description: string; amount: number; category: string; date: string; type: "expense" }[]) => Promise<void>;
  existingTransactions: Transaction[];
}

function dupKey(date: string, description: string, amount: number) {
  return `${date}|${description.trim().toLowerCase()}|${amount.toFixed(2)}`;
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

export default function CSVImportDialog({ onImport, existingTransactions }: Props) {
  const { byType } = useCategories();
  const expenseCats = (() => {
    const dyn = byType("expense");
    return dyn.length > 0 ? dyn : [...EXPENSE_CATEGORIES];
  })();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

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

    const parsed: { date: string; description: string; amount: number }[] = [];
    for (let i = headerIdx + 1; i < nonEmpty.length; i++) {
      const cols = nonEmpty[i];
      const amount = parseAmount(cols[amtCol]);
      if (isNaN(amount) || amount >= 0) continue; // only expenses (negative)
      const description = String(cols[descCol] ?? "").trim();
      if (!description) continue;
      parsed.push({
        date: parseDate(cols[dateCol]),
        description,
        amount: Math.abs(amount),
      });
    }


    if (parsed.length === 0) {
      setError("Nenhuma despesa encontrada no extrato (apenas montantes negativos são considerados despesas).");
      return;
    }

    const existingKeys = new Set(
      existingTransactions
        .filter((t) => t.type === "expense")
        .map((t) => dupKey(t.date, t.description, t.amount))
    );

    const matches = await api.categoryRules.match(parsed.map((p) => p.description));
    const seenInFile = new Set<string>();
    const withCats: ParsedRow[] = parsed.map((p, i) => {
      const key = dupKey(p.date, p.description, p.amount);
      const isDup = existingKeys.has(key) || seenInFile.has(key);
      seenInFile.add(key);
      return {
        ...p,
        category: matches[i]?.category || "Outros",
        selected: !isDup,
        duplicate: isDup,
      };
    });
    setRows(withCats);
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
    // Hard guard: never import duplicates even if user manually re-checked
    const selected = rows.filter((r) => r.selected && !r.duplicate);
    if (selected.length === 0) return;
    setImporting(true);
    try {
      // Save category rules (auto-learned) for each unique description→category pair
      const seen = new Set<string>();
      for (const r of selected) {
        const key = r.description.trim().toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        try {
          await api.categoryRules.upsert({ pattern: key, category: r.category, isManual: false });
        } catch {}
      }
      await onImport(selected.map((r) => ({
        description: r.description,
        amount: r.amount,
        category: r.category,
        date: r.date,
        type: "expense" as const,
      })));
      toast({ title: "Extrato importado", description: `${selected.length} despesas adicionadas.` });
      setOpen(false);
      setRows([]);
    } catch (err: any) {
      toast({ title: "Erro", description: err.message || "Falha ao importar.", variant: "destructive" });
    } finally {
      setImporting(false);
    }
  };

  const updateRow = (idx: number, patch: Partial<ParsedRow>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const selectable = rows.filter((r) => !r.duplicate);
  const allSelected = selectable.length > 0 && selectable.every((r) => r.selected);
  const toggleAll = () => setRows((prev) => prev.map((r) => (r.duplicate ? r : { ...r, selected: !allSelected })));

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setRows([]); setError(null); } }}>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Upload className="h-4 w-4 mr-2" />Importar Extrato
      </Button>
      <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Importar Extrato Bancário (CSV / Excel)</DialogTitle>
        </DialogHeader>

        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-12 border-2 border-dashed rounded-lg">
            <FileText className="h-12 w-12 text-muted-foreground" />
            <p className="text-sm text-muted-foreground text-center max-w-md">
              Seleciona o ficheiro CSV, XLS ou XLSX do teu banco. Apenas movimentos com montante negativo serão importados como despesas.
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
                  {rows.filter((r) => r.selected && !r.duplicate).length} de {rows.length} selecionadas
                </span>
                {rows.some((r) => r.duplicate) && (
                  <Badge variant="secondary" className="gap-1">
                    <AlertTriangle className="h-3 w-3" />
                    {rows.filter((r) => r.duplicate).length} duplicadas (ignoradas)
                  </Badge>
                )}
              </div>
              <button onClick={toggleAll} className="text-primary hover:underline">
                {allSelected ? "Desmarcar todas" : "Selecionar todas (sem duplicadas)"}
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
                    <th className="p-2 text-left">Categoria</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className={`border-t hover:bg-muted/30 ${r.duplicate ? "bg-destructive/5 opacity-60" : ""}`}>
                      <td className="p-2">
                        <Checkbox
                          checked={r.selected && !r.duplicate}
                          disabled={r.duplicate}
                          onCheckedChange={(v) => updateRow(i, { selected: !!v })}
                        />
                      </td>
                      <td className="p-2 whitespace-nowrap">{r.date}</td>
                      <td className="p-2 max-w-xs truncate" title={r.description}>
                        <div className="flex items-center gap-2">
                          <span className="truncate">{r.description}</span>
                          {r.duplicate && (
                            <Badge variant="outline" className="text-[10px] px-1 py-0 border-destructive/40 text-destructive shrink-0">
                              Duplicada
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="p-2 text-right font-medium text-destructive">-{fmt(r.amount)}</td>
                      <td className="p-2">
                        <Select value={r.category} onValueChange={(v) => updateRow(i, { category: v })} disabled={r.duplicate}>
                          <SelectTrigger className="h-8 w-40"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {expenseCats.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollArea>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setRows([]); setError(null); }}>Voltar</Button>
              <Button onClick={handleImport} disabled={importing || rows.filter((r) => r.selected && !r.duplicate).length === 0}>
                {importing ? "A importar..." : `Importar ${rows.filter((r) => r.selected && !r.duplicate).length} despesas`}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
