import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";

export type CategoryType = "expense" | "income";
export interface Category { id: string; name: string; type: CategoryType }

export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const list = await api.categories.list();
    setCategories(list as Category[]);
  }, []);

  useEffect(() => {
    refresh().catch(console.error).finally(() => setLoading(false));
  }, [refresh]);

  const add = useCallback(async (name: string, type: CategoryType) => {
    const created = await api.categories.create({ name, type });
    setCategories((prev) => {
      if (prev.some((c) => c.id === created.id)) return prev;
      return [...prev, created as Category];
    });
    return created as Category;
  }, []);

  const remove = useCallback(async (id: string) => {
    await api.categories.remove(id);
    setCategories((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const byType = (t: CategoryType) => categories.filter((c) => c.type === t).map((c) => c.name);

  return { categories, loading, refresh, add, remove, byType };
}
