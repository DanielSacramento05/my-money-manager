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
  payments?: CreditPayment[];
}

export interface CreditPayment {
  id: string;
  creditId: string;
  amount: number;
  date: string;
  note?: string;
}

export interface CategoryRule {
  id: string;
  pattern: string;
  category: string;
  isManual: boolean;
}

export interface SavingsAccount {
  id: string;
  name: string;
  balance: number;
  goal: number;
  interestRate: number;
}

export interface Bill {
  id: string;
  name: string;
  category: "agua" | "luz" | "internet" | "gas" | "telefone" | "seguros";
  paymentDay: number;
  frequency: "weekly" | "monthly" | "bimonthly" | "yearly";
  weeklyAmount?: number;
  dayOfWeek?: number; // 0=Monday...6=Sunday
  balance?: number;
  annualAmount?: number;
  monthlyEquivalent?: number;
  paymentMonth?: number;
  payments: BillPayment[];
  topups?: BillTopup[];
}

export interface BillTopup {
  id: string;
  billId: string;
  amount: number;
  date: string;
}

export interface BillPayment {
  id: string;
  billId: string;
  month: string; // YYYY-MM
  amount: number;
  paid: boolean;
}

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: "income" | "expense";
  category: string;
  date: string;
}

export interface Salary {
  id: string;
  source: string;
  amount: number;
  netAmount?: number;
  person: string;
  date: string;
}

export const PEOPLE = ["Daniel", "Iara"] as const;

export interface ExtraIncome {
  id: string;
  description: string;
  amount: number;
  category: string;
  date: string;
}

export type TabType = "dashboard" | "subscriptions" | "bills" | "credits" | "savings" | "transactions" | "income" | "categories";

export const EXPENSE_CATEGORIES = [
  "Casa",
  "Contas Fixas",
  "Subscrições",
  "Créditos",
  "Jantar Fora",
  "Lazer",
  "Supermercado",
  "Transportes",
  "Saúde",
  "Roupa",
  "Educação",
  "Viagens",
  "Outros",
] as const;
