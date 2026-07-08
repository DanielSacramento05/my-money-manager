import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Tag, TrendingUp, TrendingDown } from "lucide-react";
import ConfirmDeleteButton from "./ConfirmDeleteButton";
import { useCategories, type CategoryType } from "@/hooks/useCategories";

export default function CategoriesPanel() {
  const { categories, add, remove, loading } = useCategories();
  const [name, setName] = useState("");
  const [type, setType] = useState<CategoryType>("expense");
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const clean = name.trim();
    if (!clean) return;
    if (categories.some((c) => c.type === type && c.name.toLowerCase() === clean.toLowerCase())) {
      setError("Já existe uma categoria com esse nome.");
      return;
    }
    try {
      await add(clean, type);
      setName("");
    } catch {
      setError("Erro ao adicionar categoria.");
    }
  };

  const groups: { type: CategoryType; label: string; icon: React.ElementType }[] = [
    { type: "expense", label: "Despesas", icon: TrendingDown },
    { type: "income", label: "Rendimentos Extra", icon: TrendingUp },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-display font-bold">Categorias</h1>
        <p className="text-muted-foreground mt-1">Gere as categorias usadas em despesas e rendimentos extra.</p>
      </div>

      <Card>
        <CardContent className="p-4">
          <form onSubmit={submit} className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
            <Input
              placeholder="Nome da categoria"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="flex-1"
            />
            <div className="flex gap-1 rounded-md border p-1 bg-muted/30">
              {(["expense", "income"] as CategoryType[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={`px-3 py-1.5 text-xs rounded-sm transition-colors ${
                    type === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t === "expense" ? "Despesa" : "Rendimento"}
                </button>
              ))}
            </div>
            <Button type="submit"><Plus className="h-4 w-4 mr-2" />Adicionar</Button>
          </form>
          {error && <p className="text-xs text-destructive mt-2">{error}</p>}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {groups.map(({ type: t, label, icon: Icon }) => {
          const list = categories.filter((c) => c.type === t);
          return (
            <Card key={t}>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground uppercase tracking-wide">
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                  <span className="ml-auto text-xs">{list.length}</span>
                </div>
                {loading ? (
                  <p className="text-xs text-muted-foreground">A carregar…</p>
                ) : list.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Sem categorias.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {list.map((c) => (
                      <div key={c.id} className="flex items-center gap-1 pl-3 pr-1 py-1 rounded-full bg-secondary text-secondary-foreground text-sm">
                        <Tag className="h-3 w-3 opacity-60" />
                        <span>{c.name}</span>
                        <ConfirmDeleteButton
                          onConfirm={() => remove(c.id)}
                          className="h-6 w-6"
                          iconClassName="h-3 w-3 text-destructive"
                          description={`Eliminar a categoria "${c.name}"? As despesas/rendimentos já registados com esta categoria mantêm-se inalterados.`}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
