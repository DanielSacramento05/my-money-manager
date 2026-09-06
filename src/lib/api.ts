import type { Transaction } from "@/types/finance";

const API_BASE =
  import.meta.env.VITE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:5000/api`;

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (res.status === 204) return undefined as T;
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

export const api = {
  subscriptions: {
    list: () => request<any[]>("/subscriptions"),
    create: (data: any) => request<any>("/subscriptions", { method: "POST", body: JSON.stringify(data) }),
    remove: (id: string) => request<void>(`/subscriptions/${id}`, { method: "DELETE" }),
    toggle: (id: string) => request<any>(`/subscriptions/${id}/toggle`, { method: "PATCH" }),
  },
  credits: {
    list: () => request<any[]>("/credits"),
    create: (data: any) => request<any>("/credits", { method: "POST", body: JSON.stringify(data) }),
    remove: (id: string) => request<void>(`/credits/${id}`, { method: "DELETE" }),
    addPayment: (creditId: string, data: { amount: number; date: string; note?: string }) =>
      request<any>(`/credits/${creditId}/payments`, { method: "POST", body: JSON.stringify(data) }),
    removePayment: (creditId: string, paymentId: string) =>
      request<any>(`/credits/${creditId}/payments/${paymentId}`, { method: "DELETE" }),
  },
  categories: {
    list: (type?: "expense" | "income") =>
      request<{ id: string; name: string; type: string }[]>(`/categories${type ? `?type=${type}` : ""}`),
    create: (data: { name: string; type: "expense" | "income" }) =>
      request<any>("/categories", { method: "POST", body: JSON.stringify(data) }),
    remove: (id: string) => request<void>(`/categories/${id}`, { method: "DELETE" }),
  },
  categoryRules: {
    list: () => request<any[]>("/category-rules"),
    upsert: (data: {
      pattern: string;
      category: string;
      isManual?: boolean;
      targetType?: "expense" | "bill" | "credit" | "salary" | "extra" | "ignore";
      targetId?: string | null;
    }) => request<any>("/category-rules", { method: "POST", body: JSON.stringify(data) }),
    remove: (id: string) => request<void>(`/category-rules/${id}`, { method: "DELETE" }),
    match: (descriptions: string[]) =>
      request<
        {
          description: string;
          category: string | null;
          targetType?: "expense" | "bill" | "credit" | "salary" | "extra" | "ignore" | null;
          targetId?: string | null;
        }[]
      >("/category-rules/match", {
        method: "POST",
        body: JSON.stringify({ descriptions }),
      }),
  },
  savings: {
    list: () => request<any[]>("/savings"),
    create: (data: any) => request<any>("/savings", { method: "POST", body: JSON.stringify(data) }),
    remove: (id: string) => request<void>(`/savings/${id}`, { method: "DELETE" }),
    updateBalance: (id: string, amount: number) =>
      request<any>(`/savings/${id}/balance`, { method: "PATCH", body: JSON.stringify({ amount }) }),
  },
  transactions: {
    list: () => request<any[]>("/transactions"),
    create: (data: any) => request<any>("/transactions", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Omit<Transaction, "id">>) => request<any>(`/transactions/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    remove: (id: string) => request<void>(`/transactions/${id}`, { method: "DELETE" }),
  },
  income: {
    salaries: {
      list: () => request<any[]>("/income/salaries"),
      create: (data: any) => request<any>("/income/salaries", { method: "POST", body: JSON.stringify(data) }),
      remove: (id: string) => request<void>(`/income/salaries/${id}`, { method: "DELETE" }),
    },
    extras: {
      list: () => request<any[]>("/income/extras"),
      create: (data: any) => request<any>("/income/extras", { method: "POST", body: JSON.stringify(data) }),
      remove: (id: string) => request<void>(`/income/extras/${id}`, { method: "DELETE" }),
    },
  },
  bills: {
    list: () => request<any[]>("/bills"),
    create: (data: any) => request<any>("/bills", { method: "POST", body: JSON.stringify(data) }),
    remove: (id: string) => request<void>(`/bills/${id}`, { method: "DELETE" }),
    topup: (id: string, amount: number) =>
      request<any>(`/bills/${id}/topup`, { method: "POST", body: JSON.stringify({ amount }) }),
    removeTopup: (billId: string, topupId: string) =>
      request<any>(`/bills/${billId}/topups/${topupId}`, { method: "DELETE" }),
    updateBalance: (id: string, balance: number) =>
      request<any>(`/bills/${id}/balance`, { method: "PATCH", body: JSON.stringify({ balance }) }),
    addPayment: (billId: string, data: any) =>
      request<any>(`/bills/${billId}/payments`, { method: "POST", body: JSON.stringify(data) }),
    removePayment: (billId: string, paymentId: string) =>
      request<void>(`/bills/${billId}/payments/${paymentId}`, { method: "DELETE" }),
  },
};
