import { useState, useEffect, useCallback } from "react";
import type { Subscription, Credit, SavingsAccount, Transaction, Bill, Salary, ExtraIncome } from "@/types/finance";
import { api } from "@/lib/api";

export function useFinanceData() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [credits, setCredits] = useState<Credit[]>([]);
  const [savings, setSavings] = useState<SavingsAccount[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [salaries, setSalaries] = useState<Salary[]>([]);
  const [extras, setExtras] = useState<ExtraIncome[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.subscriptions.list(),
      api.credits.list(),
      api.savings.list(),
      api.transactions.list(),
      api.bills.list(),
      api.income.salaries.list(),
      api.income.extras.list(),
    ])
      .then(([subs, creds, savs, txs, bls, sals, exts]) => {
        setSubscriptions(subs);
        setCredits(creds);
        setSavings(savs);
        setTransactions(txs);
        setBills(bls);
        setSalaries(sals);
        setExtras(exts);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  // Subscriptions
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

  // Credits
  const addCredit = useCallback(async (credit: Omit<Credit, "id">) => {
    const created = await api.credits.create(credit);
    setCredits((prev) => [...prev, created]);
  }, []);
  const removeCredit = useCallback(async (id: string) => {
    await api.credits.remove(id);
    setCredits((prev) => prev.filter((c) => c.id !== id));
  }, []);
  const addCreditPayment = useCallback(async (creditId: string, payment: { amount: number; date: string; note?: string }) => {
    const updated = await api.credits.addPayment(creditId, payment);
    setCredits((prev) => prev.map((c) => (c.id === creditId ? updated : c)));
  }, []);
  const removeCreditPayment = useCallback(async (creditId: string, paymentId: string) => {
    const updated = await api.credits.removePayment(creditId, paymentId);
    setCredits((prev) => prev.map((c) => (c.id === creditId ? updated : c)));
  }, []);

  // Savings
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

  // Transactions
  const addTransaction = useCallback(async (tx: Omit<Transaction, "id">) => {
    const created = await api.transactions.create(tx);
    setTransactions((prev) => [created, ...prev]);
  }, []);
  const addTransactionsBulk = useCallback(async (txs: Omit<Transaction, "id">[]) => {
    const created = await Promise.all(txs.map((t) => api.transactions.create(t)));
    setTransactions((prev) => [...created, ...prev]);
  }, []);
  const updateTransaction = useCallback(async (id: string, tx: Partial<Omit<Transaction, "id">>) => {
    const updated = await api.transactions.update(id, tx);
    setTransactions((prev) => prev.map((t) => (t.id === id ? updated : t)));
  }, []);
  const removeTransaction = useCallback(async (id: string) => {
    await api.transactions.remove(id);
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Bills
  const addBill = useCallback(async (bill: Omit<Bill, "id" | "payments">) => {
    const created = await api.bills.create(bill);
    setBills((prev) => [...prev, { ...created, payments: created.payments || [] }]);
  }, []);
  const removeBill = useCallback(async (id: string) => {
    await api.bills.remove(id);
    setBills((prev) => prev.filter((b) => b.id !== id));
  }, []);
  const addBillPayment = useCallback(async (billId: string, payment: { month: string; amount: number; paid: boolean }) => {
    const created = await api.bills.addPayment(billId, payment);
    setBills((prev) => prev.map((b) => b.id === billId ? { ...b, payments: [created, ...(b.payments || [])] } : b));
  }, []);
  const removeBillPayment = useCallback(async (billId: string, paymentId: string) => {
    await api.bills.removePayment(billId, paymentId);
    setBills((prev) => prev.map((b) => b.id === billId ? { ...b, payments: (b.payments || []).filter((p) => p.id !== paymentId) } : b));
  }, []);
  const topupBill = useCallback(async (billId: string, amount: number) => {
    const updated = await api.bills.topup(billId, amount);
    setBills((prev) => prev.map((b) => b.id === billId ? { ...updated, payments: updated.payments || b.payments } : b));
  }, []);
  const removeTopup = useCallback(async (billId: string, topupId: string) => {
    const updated = await api.bills.removeTopup(billId, topupId);
    setBills((prev) => prev.map((b) => b.id === billId ? { ...updated } : b));
  }, []);
  const updateBillBalance = useCallback(async (billId: string, balance: number) => {
    const updated = await api.bills.updateBalance(billId, balance);
    setBills((prev) => prev.map((b) => b.id === billId ? { ...updated } : b));
  }, []);

  // Salaries
  const addSalary = useCallback(async (salary: Omit<Salary, "id">) => {
    const created = await api.income.salaries.create(salary);
    setSalaries((prev) => [created, ...prev]);
  }, []);
  const removeSalary = useCallback(async (id: string) => {
    await api.income.salaries.remove(id);
    setSalaries((prev) => prev.filter((s) => s.id !== id));
  }, []);

  // Extra Income
  const addExtra = useCallback(async (extra: Omit<ExtraIncome, "id">) => {
    const created = await api.income.extras.create(extra);
    setExtras((prev) => [created, ...prev]);
  }, []);
  const removeExtra = useCallback(async (id: string) => {
    await api.income.extras.remove(id);
    setExtras((prev) => prev.filter((e) => e.id !== id));
  }, []);

  // Computed
  const totalIncome = transactions.filter((t) => t.type === "income").reduce((sum, t) => sum + t.amount, 0);
  const totalExpenses = transactions
    .filter((t) => t.type === "expense" && t.category !== "Contas Fixas" && t.category !== "Créditos")
    .reduce((sum, t) => sum + t.amount, 0);
  const monthlySubscriptionsCost = subscriptions
    .filter((s) => s.active)
    .reduce((sum, s) => sum + (s.frequency === "yearly" ? s.amount / 12 : s.amount), 0);
  const totalCreditsMonthly = credits.reduce((sum, c) => sum + c.monthlyPayment, 0);
  const totalSavings = savings.reduce((sum, s) => sum + s.balance, 0);

  return {
    loading,
    subscriptions, addSubscription, removeSubscription, toggleSubscription,
    credits, addCredit, removeCredit, addCreditPayment, removeCreditPayment,
    savings, addSavings, removeSavings, updateSavingsBalance,
    transactions, addTransaction, addTransactionsBulk, updateTransaction, removeTransaction,
    bills, addBill, removeBill, addBillPayment, removeBillPayment, topupBill, removeTopup, updateBillBalance,
    salaries, addSalary, removeSalary,
    extras, addExtra, removeExtra,
    totalIncome, totalExpenses, monthlySubscriptionsCost, totalCreditsMonthly, totalSavings,
  };
}
