export type Language = 'en' | 'ml';
export type ThemeMode = 'light' | 'dark';
export type ProfileMode = 'all' | 'personal' | 'business';
export type AccountType = 'bank' | 'cash' | 'card' | 'wallet';
export type TransactionType = 'debit' | 'credit' | 'transfer';
export type TransactionSource = 'sms' | 'notification' | 'manual' | 'import' | 'voice' | 'receipt';
export type MoodTag = 'planned' | 'happy' | 'stressed' | 'impulse' | 'urgent';

export interface UserProfile {
  name: string;
  currency: 'INR';
  language: Language;
  theme: ThemeMode;
  monthlyIncome: number;
  overallMonthlyBudget: number;
  hideAmounts: boolean;
  pinEnabled: boolean;
  pinCode: string;
  lowBalanceThreshold: number;
  profileMode: ProfileMode;
  onboarded: boolean;
}

export interface Account {
  id: string;
  type: AccountType;
  name: string;
  institution: string;
  last4: string;
  openingBalance: number;
  currentBalance: number;
  creditLimit?: number;
  isBusiness?: boolean;
}

export interface Category {
  id: string;
  name: string;
  mlName: string;
  type: 'expense' | 'income';
  color: string;
  isCustom?: boolean;
}

export interface MerchantRule {
  id: string;
  pattern: string;
  categoryId: string;
  createdBy: 'user' | 'system' | 'ai';
}

export interface Transaction {
  id: string;
  accountId: string;
  toAccountId?: string; // for self-transfers
  amount: number;
  type: TransactionType;
  categoryId: string;
  merchant: string;
  note: string;
  date: string; // ISO string YYYY-MM-DDTHH:mm
  source: TransactionSource;
  refNo?: string;
  tags: string[];
  isRecurring?: boolean;
  needsReview?: boolean;
  confidence?: number;
  mood?: MoodTag;
  isBusiness?: boolean;
  taxSection?: '80C' | '80D' | 'HRA' | '';
  warrantyUntil?: string;
  linkedIouId?: string;
}

export interface Budget {
  id: string;
  categoryId: string | null; // null = event or overall
  name: string;
  period: 'monthly' | 'event';
  amount: number;
  rollover: boolean;
  rolloverAmount: number;
  startDate?: string;
  endDate?: string;
  tag?: string; // for event budgets e.g. #trip-goa
}

export interface Person {
  id: string;
  name: string;
  phone: string;
  relation?: string;
}

export interface IouPayment {
  id: string;
  amount: number;
  date: string;
  transactionId?: string;
  note?: string;
}

export interface IouEntry {
  id: string;
  personId: string;
  direction: 'lent' | 'borrowed';
  amount: number;
  date: string;
  dueDate: string;
  note: string;
  status: 'open' | 'partial' | 'settled';
  payments: IouPayment[];
}

export interface Reminder {
  id: string;
  title: string;
  amount: number;
  dueDate: string; // YYYY-MM-DD
  repeatRule: 'monthly' | 'quarterly' | 'yearly' | 'once';
  categoryId: string;
  accountId?: string;
  status: 'upcoming' | 'paid' | 'overdue';
  autoDetected?: boolean;
}

export interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string; // YYYY-MM-DD
  monthlyContribution?: number;
}

export interface RawMessageLog {
  id: string;
  sender: string;
  preview: string;
  receivedAt: string;
  status: 'parsed' | 'duplicate' | 'ignored_otp' | 'scam_blocked' | 'needs_ai';
  reason?: string;
  transactionId?: string;
}

export interface FinanceState {
  profile: UserProfile;
  accounts: Account[];
  categories: Category[];
  merchantRules: MerchantRule[];
  transactions: Transaction[];
  budgets: Budget[];
  people: Person[];
  ious: IouEntry[];
  reminders: Reminder[];
  goals: Goal[];
  rawMessages: RawMessageLog[];
  dismissedAlertIds: string[];
}

export interface FinanceAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  type: 'budget' | 'anomaly' | 'low_balance' | 'reminder' | 'iou' | 'subscription';
  title: string;
  detail: string;
  actionTab?: NavTab;
}

export interface DetectedSubscription {
  merchant: string;
  categoryId: string;
  monthlyAmount: number;
  yearlyCost: number;
  occurrences: number;
  lastDate: string;
}

export interface CashFlowPoint {
  date: string;
  label: string;
  projectedBalance: number;
  expectedBills: number;
  expectedIncome: number;
}

export interface FinancialHealthBreakdown {
  score: number;
  grade: 'Strong' | 'Steady' | 'Needs Focus';
  savingsRatePct: number;
  budgetAdherencePct: number;
  debtRatioPct: number;
  onTimeBillsPct: number;
}

export interface AiReport {
  generatedAt: string;
  period: 'weekly' | 'monthly';
  language: Language;
  headline: string;
  narrative: string;
  actions: {
    title: string;
    detail: string;
    estimatedImpactInr: number;
  }[];
  patterns: string[];
  disclaimer: string;
}

export interface AffordabilityResult {
  verdict: 'comfortable' | 'tight' | 'defer';
  headline: string;
  explanation: string;
  suggestion: string;
}

export type NavTab =
  | 'home'
  | 'transactions'
  | 'budgets'
  | 'people'
  | 'ai'
  | 'accounts'
  | 'capture'
  | 'settings';
