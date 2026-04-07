export interface Subscription {
  id: string;
  name: string;
  amount: number;
  frequency: "monthly" | "yearly";
  category: string;
  nextPayment: string;
  active: boolean;
}

export interface Credit {
  id: string;
  name: string;
  totalAmount: number;
  remainingAmount: number;
  monthlyPayment: number;
  interestRate: number;
  startDate: string;
  endDate: string;
}

export interface SavingsAccount {
  id: string;
  name: string;
  balance: number;
  goal: number;
  interestRate: number;
}

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: "income" | "expense";
  category: string;
  date: string;
}

export type TabType = "dashboard" | "subscriptions" | "credits" | "savings" | "transactions";
