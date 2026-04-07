import { useState, useEffect, useCallback } from "react";
import type { Subscription, Credit, SavingsAccount, Transaction } from "@/types/finance";
import { api } from "@/lib/api";

export function useFinanceData() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [credits, setCredits] = useState<Credit[]>([]);
  const [savings, setSavings] = useState<SavingsAccount[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.subscriptions.list(),
      api.credits.list(),
      api.savings.list(),
      api.transactions.list(),
    ])
      .then(([subs, creds, savs, txs]) => {
        setSubscriptions(subs);
        setCredits(creds);
        setSavings(savs);
        setTransactions(txs);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const addSubscription = useCallback(async (sub: Omit<Subscription, "id">) => {
    const created = await api.subscriptions.create(sub);
    setSubscriptions((prev) => [...prev, created]);
  }, []);

  const removeSubscription = useCallback(async (id: string) => {
    await api.subscriptions.remove(id);
    setSubscriptions((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const toggleSubscription = useCallback(async (id: string) => {
    const updated = await api.subscriptions.toggle(id);
    setSubscriptions((prev) => prev.map((s) => (s.id === id ? updated : s)));
  }, []);

  const addCredit = useCallback(async (credit: Omit<Credit, "id">) => {
    const created = await api.credits.create(credit);
    setCredits((prev) => [...prev, created]);
  }, []);

  const removeCredit = useCallback(async (id: string) => {
    await api.credits.remove(id);
    setCredits((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const addSavings = useCallback(async (account: Omit<SavingsAccount, "id">) => {
    const created = await api.savings.create(account);
    setSavings((prev) => [...prev, created]);
  }, []);

  const removeSavings = useCallback(async (id: string) => {
    await api.savings.remove(id);
    setSavings((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const updateSavingsBalance = useCallback(async (id: string, amount: number) => {
    const updated = await api.savings.updateBalance(id, amount);
    setSavings((prev) => prev.map((s) => (s.id === id ? updated : s)));
  }, []);

  const addTransaction = useCallback(async (tx: Omit<Transaction, "id">) => {
    const created = await api.transactions.create(tx);
    setTransactions((prev) => [created, ...prev]);
  }, []);

  const removeTransaction = useCallback(async (id: string) => {
    await api.transactions.remove(id);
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
    loading,
    subscriptions, addSubscription, removeSubscription, toggleSubscription,
    credits, addCredit, removeCredit,
    savings, addSavings, removeSavings, updateSavingsBalance,
    transactions, addTransaction, removeTransaction,
    totalIncome, totalExpenses, monthlySubscriptionsCost, totalCreditsMonthly, totalSavings,
  };
}
