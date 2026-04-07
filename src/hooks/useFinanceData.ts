import { useState, useEffect, useCallback } from "react";
import type { Subscription, Credit, SavingsAccount, Transaction } from "@/types/finance";

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : fallback;
  } catch {
    return fallback;
  }
}

function saveToStorage<T>(key: string, data: T) {
  localStorage.setItem(key, JSON.stringify(data));
}

export function useFinanceData() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>(() =>
    loadFromStorage("finance_subscriptions", [])
  );
  const [credits, setCredits] = useState<Credit[]>(() =>
    loadFromStorage("finance_credits", [])
  );
  const [savings, setSavings] = useState<SavingsAccount[]>(() =>
    loadFromStorage("finance_savings", [])
  );
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    loadFromStorage("finance_transactions", [])
  );

  useEffect(() => saveToStorage("finance_subscriptions", subscriptions), [subscriptions]);
  useEffect(() => saveToStorage("finance_credits", credits), [credits]);
  useEffect(() => saveToStorage("finance_savings", savings), [savings]);
  useEffect(() => saveToStorage("finance_transactions", transactions), [transactions]);

  const addSubscription = useCallback((sub: Omit<Subscription, "id">) => {
    setSubscriptions((prev) => [...prev, { ...sub, id: crypto.randomUUID() }]);
  }, []);

  const removeSubscription = useCallback((id: string) => {
    setSubscriptions((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const toggleSubscription = useCallback((id: string) => {
    setSubscriptions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, active: !s.active } : s))
    );
  }, []);

  const addCredit = useCallback((credit: Omit<Credit, "id">) => {
    setCredits((prev) => [...prev, { ...credit, id: crypto.randomUUID() }]);
  }, []);

  const removeCredit = useCallback((id: string) => {
    setCredits((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const addSavings = useCallback((account: Omit<SavingsAccount, "id">) => {
    setSavings((prev) => [...prev, { ...account, id: crypto.randomUUID() }]);
  }, []);

  const removeSavings = useCallback((id: string) => {
    setSavings((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const updateSavingsBalance = useCallback((id: string, amount: number) => {
    setSavings((prev) =>
      prev.map((s) => (s.id === id ? { ...s, balance: s.balance + amount } : s))
    );
  }, []);

  const addTransaction = useCallback((tx: Omit<Transaction, "id">) => {
    setTransactions((prev) => [{ ...tx, id: crypto.randomUUID() }, ...prev]);
  }, []);

  const removeTransaction = useCallback((id: string) => {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpenses = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);

  const monthlySubscriptionsCost = subscriptions
    .filter((s) => s.active)
    .reduce((sum, s) => sum + (s.frequency === "yearly" ? s.amount / 12 : s.amount), 0);

  const totalCreditsMonthly = credits.reduce((sum, c) => sum + c.monthlyPayment, 0);

  const totalSavings = savings.reduce((sum, s) => sum + s.balance, 0);

  return {
    subscriptions, addSubscription, removeSubscription, toggleSubscription,
    credits, addCredit, removeCredit,
    savings, addSavings, removeSavings, updateSavingsBalance,
    transactions, addTransaction, removeTransaction,
    totalIncome, totalExpenses, monthlySubscriptionsCost, totalCreditsMonthly, totalSavings,
  };
}
