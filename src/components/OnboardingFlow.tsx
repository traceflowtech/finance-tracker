import { useState, type ChangeEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileJson,
  FileSpreadsheet,
  Landmark,
  Moon,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react';
import { formatINR } from '../lib/i18n';
import { DEFAULT_CATEGORIES, suggestBudgetsForMonthlyLimit } from '../lib/seedData';
import { parseCsvStatement } from '../lib/smsParser';
import type { Account, AccountType, Budget, Language, ThemeMode, Transaction, UserProfile } from '../types/finance';

interface OnboardingFlowProps {
  initialProfile: UserProfile;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onCompleteNew: (payload: {
    profile: Partial<UserProfile>;
    accounts: Omit<Account, 'id'>[];
    budgets: Budget[];
    initialTransactions?: Omit<Transaction, 'id'>[];
  }) => void;
  onImportBackupJson: (jsonText: string) => { ok: boolean; error?: string };
  onLoadSampleDemo: () => void;
}

interface DraftAccount {
  name: string;
  institution: string;
  type: AccountType;
  last4: string;
  currentBalance: string;
}

export function OnboardingFlow({
  initialProfile,
  onUpdateProfile,
  onCompleteNew,
  onImportBackupJson,
  onLoadSampleDemo,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [language, setLanguage] = useState<Language>(initialProfile.language || 'en');
  const [theme, setTheme] = useState<ThemeMode>(initialProfile.theme || 'light');
  const [name, setName] = useState(initialProfile.name || '');
  const [monthlyIncome, setMonthlyIncome] = useState(String(initialProfile.monthlyIncome || 60000));
  const [overallBudget, setOverallBudget] = useState(String(initialProfile.overallMonthlyBudget || 35000));
  const [smsConsent, setSmsConsent] = useState<'enable' | 'skip'>('enable');

  const [accounts, setAccounts] = useState<DraftAccount[]>([
    { name: 'Primary Bank Account', institution: 'HDFC / SBI / Federal', type: 'bank', last4: '4821', currentBalance: '25000' },
    { name: 'Cash Wallet', institution: 'On Hand', type: 'cash', last4: 'CASH', currentBalance: '2000' },
  ]);

  const [importError, setImportError] = useState<string | null>(null);
  const [csvRows, setCsvRows] = useState<Omit<Transaction, 'id'>[]>([]);
  const [csvFileName, setCsvFileName] = useState<string | null>(null);

  const suggestedBudgets = suggestBudgetsForMonthlyLimit(Number(overallBudget) || 35000);

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    onUpdateProfile({ language: lang });
  };

  const handleThemeChange = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    onUpdateProfile({ theme: nextTheme });
  };

  const addDraftAccount = () => {
    setAccounts((prev) => [
      ...prev,
      { name: '', institution: '', type: 'bank', last4: '', currentBalance: '0' },
    ]);
  };

  const updateDraftAccount = (idx: number, patch: Partial<DraftAccount>) => {
    setAccounts((prev) => prev.map((a, i) => (i === idx ? { ...a, ...patch } : a)));
  };

  const removeDraftAccount = (idx: number) => {
    setAccounts((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleStartFresh = (withCsvRows = false) => {
    const cleanAccounts: Omit<Account, 'id'>[] = accounts
      .filter((a) => a.name.trim().length > 0)
      .map((a) => {
        const bal = Number(a.currentBalance) || 0;
        return {
          name: a.name.trim(),
          institution: a.institution.trim() || (a.type === 'cash' ? 'On Hand' : 'Bank'),
          type: a.type,
          last4: (a.last4.trim().slice(-4) || (a.type === 'cash' ? 'CASH' : '0000')).toUpperCase(),
          openingBalance: bal,
          currentBalance: bal,
        };
      });

    onCompleteNew({
      profile: {
        name: name.trim() || 'User',
        language,
        theme,
        monthlyIncome: Math.max(0, Number(monthlyIncome) || 0),
        overallMonthlyBudget: Math.max(1000, Number(overallBudget) || 35000),
      },
      accounts: cleanAccounts,
      budgets: suggestedBudgets,
      initialTransactions: withCsvRows ? csvRows : [],
    });
  };

  const handleUploadJsonBackup = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const result = onImportBackupJson(String(reader.result ?? ''));
      if (!result.ok) {
        setImportError(result.error || 'Invalid backup file.');
      }
    };
    reader.readAsText(file);
  };

  const handleUploadCsvStatement = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCsvStatement(String(reader.result ?? ''), '', [], DEFAULT_CATEGORIES);
      if (parsed.length === 0) {
        setImportError('No valid rows found. Expected CSV columns: Date,Description,Type,Amount,RefNo');
        return;
      }
      setCsvRows(parsed);
      setCsvFileName(file.name);
    };
    reader.readAsText(file);
  };

  const isMl = language === 'ml';

  return (
    <div className="flex min-h-[100dvh] flex-col bg-white text-slate-900 sm:justify-center sm:bg-[#F4F6F8] sm:px-4 sm:py-8 dark:bg-[#090E1A] dark:text-slate-100">
      {/* Main Container: Full-Bleed Native Mobile App Screen on <sm, Centered Card on sm+ */}
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-2xl flex-col sm:min-h-0 sm:overflow-hidden sm:rounded-3xl sm:border sm:border-slate-200 sm:bg-white sm:shadow-sm dark:sm:border-slate-800 dark:sm:bg-[#111827]">
        {/* Native Mobile Top Bar with Back + Progress Bar */}
        <header className="sticky top-0 z-20 bg-white/95 px-5 pt-4 pb-3 backdrop-blur-md sm:bg-transparent sm:px-8 sm:pt-7 dark:bg-[#090E1A]/95 dark:sm:bg-transparent">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
                  aria-label="Previous step"
                  className="flex h-10 w-10 -ml-2 items-center justify-center rounded-full text-slate-700 active:bg-slate-100 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
              ) : null}
              <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                {isMl ? 'കാശ് · Kaasu' : 'Kaasu'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              {step === 1 && (
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="min-h-[36px] text-xs font-semibold text-emerald-700 dark:text-emerald-400"
                >
                  Import backup
                </button>
              )}
              <span className="num text-xs font-semibold text-slate-400">
                {step}/4
              </span>
            </div>
          </div>

          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${(step / 4) * 100}%` }}
            />
          </div>
        </header>

        {/* Scrollable Step Content */}
        <main className="flex-1 px-5 py-5 pb-28 sm:px-8 sm:py-6 sm:pb-8">
          {/* STEP 1: LANGUAGE, NAME & THEME */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-50">
                  {isMl ? 'കാശ് (Kaasu)-ലേക്ക് സ്വാഗതം' : 'Set up Kaasu for your finances'}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                  {isMl
                    ? 'നിങ്ങളുടെ ഭാഷയും പേരും തിരഞ്ഞെടുക്കുക. എല്ലാ വിവരങ്ങളും നിങ്ങളുടെ ഉപകരണത്തിൽ സുരക്ഷിതമായി സൂക്ഷിക്കുന്നു.'
                    : 'Choose your language, theme, and name. Everything starts clean and stays private on your device.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Language / ഭാഷ
                </label>
                <div className="mt-2.5 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleLanguageChange('en')}
                    className={`min-h-[72px] rounded-2xl border p-4 text-left transition-all active:scale-[0.98] ${
                      language === 'en'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-100'
                        : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40'
                    }`}
                  >
                    <p className="text-sm font-bold">English (India)</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">INR ₹ · English UI</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLanguageChange('ml')}
                    className={`min-h-[72px] rounded-2xl border p-4 text-left transition-all active:scale-[0.98] ${
                      language === 'ml'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-100'
                        : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40'
                    }`}
                  >
                    <p className="text-sm font-bold">മലയാളം</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Malayalam UI & AI</p>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    {isMl ? 'നിങ്ങളുടെ പേര്' : 'Your name'}
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Muhamed"
                    className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Appearance
                  </label>
                  <div className="mt-2 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleThemeChange('light')}
                      className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border text-xs font-semibold transition-all active:scale-[0.98] ${
                        theme === 'light'
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Sun className="h-4 w-4" />
                      Light
                    </button>
                    <button
                      type="button"
                      onClick={() => handleThemeChange('dark')}
                      className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border text-xs font-semibold transition-all active:scale-[0.98] ${
                        theme === 'dark'
                          ? 'border-emerald-500 bg-emerald-950/50 text-emerald-300'
                          : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Moon className="h-4 w-4" />
                      Dark
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: PRIVACY & CAPTURE PREFERENCE */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="h-5 w-5" />
                  <span className="text-xs font-bold uppercase tracking-wide">Privacy First</span>
                </div>
                <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-50">
                  Your money data stays on your device
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                  Kaasu works offline-first with no account required. Review how capture and privacy work:
                </p>
              </div>

              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-slate-50/70 text-sm text-slate-700 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-300">
                <p className="px-4 py-3.5">01. Bank & UPI SMS parsing runs locally — personal chats and OTPs are ignored.</p>
                <p className="px-4 py-3.5">02. Only the last 4 digits of accounts or cards are stored; never full numbers or PINs.</p>
                <p className="px-4 py-3.5">03. AI chat and monthly reviews receive anonymized totals only — never raw SMS.</p>
                <p className="px-4 py-3.5">04. Export a full JSON backup or CSV anytime from Settings, or erase all data in one tap.</p>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  How would you like to record transactions?
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSmsConsent('enable')}
                    className={`rounded-2xl border p-4 text-left transition-all active:scale-[0.98] ${
                      smsConsent === 'enable'
                        ? 'border-emerald-600 bg-emerald-50/80 dark:border-emerald-500 dark:bg-emerald-950/35'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Bank SMS + Manual Capture
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      Paste or scan bank/UPI SMS, upload statements, scan receipts, or quick-add cash.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSmsConsent('skip')}
                    className={`rounded-2xl border p-4 text-left transition-all active:scale-[0.98] ${
                      smsConsent === 'skip'
                        ? 'border-emerald-600 bg-emerald-50/80 dark:border-emerald-500 dark:bg-emerald-950/35'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Skip SMS — Manual & CSV Only
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      Fully usable without SMS permissions using 3-tap entry, voice, and CSV import.
                    </p>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: INCOME, MONTHLY BUDGET & STARTING ACCOUNTS */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                  Monthly budget & accounts
                </h2>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                  Sets your daily Safe-to-Spend target and starting balances. Editable anytime.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Monthly Income (₹)
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={monthlyIncome}
                    onChange={(e) => setMonthlyIncome(e.target.value)}
                    className="num mt-1.5 min-h-[48px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-base font-bold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Monthly Budget (₹)
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1000"
                    value={overallBudget}
                    onChange={(e) => setOverallBudget(e.target.value)}
                    className="num mt-1.5 min-h-[48px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 text-base font-bold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Starting accounts (last 4 digits only)
                  </p>
                  <button
                    type="button"
                    onClick={addDraftAccount}
                    className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add account
                  </button>
                </div>

                <div className="mt-2 space-y-3">
                  {accounts.map((acc, idx) => (
                    <div
                      key={idx}
                      className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/50"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={acc.name}
                          onChange={(e) => updateDraftAccount(idx, { name: e.target.value })}
                          placeholder="Account name (e.g. HDFC Salary)"
                          className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
                        />
                        {accounts.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeDraftAccount(idx)}
                            aria-label="Remove account"
                            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={acc.type}
                          onChange={(e) => updateDraftAccount(idx, { type: e.target.value as AccountType })}
                          className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                        >
                          <option value="bank">Bank</option>
                          <option value="cash">Cash</option>
                          <option value="card">Card</option>
                          <option value="wallet">Wallet</option>
                        </select>
                        <input
                          type="text"
                          maxLength={4}
                          value={acc.last4}
                          onChange={(e) => updateDraftAccount(idx, { last4: e.target.value })}
                          placeholder="Last 4"
                          className="num min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800"
                        />
                        <input
                          type="number"
                          inputMode="numeric"
                          value={acc.currentBalance}
                          onChange={(e) => updateDraftAccount(idx, { currentBalance: e.target.value })}
                          placeholder="Balance ₹"
                          className="num min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold dark:border-slate-700 dark:bg-slate-800"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Auto-suggested budgets ({formatINR(Number(overallBudget) || 35000)}):
                </span>{' '}
                {suggestedBudgets
                  .map((b) => `${b.name.split(' ')[0]} ${formatINR(b.amount)}`)
                  .join(' · ')}
              </div>
            </div>
          )}

          {/* STEP 4: START AS NEW OR IMPORT EXISTING DATA */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                  How do you want to begin?
                </h2>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                  Start with a clean ledger using your setup, or restore an existing Kaasu backup or bank CSV.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col justify-between rounded-3xl border border-emerald-200 bg-emerald-50/60 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/25">
                  <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-600 text-white">
                      <Landmark className="h-5 w-5" />
                    </div>
                    <h3 className="mt-3.5 text-base font-bold text-slate-900 dark:text-slate-100">
                      Start as New
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      Zero dummy transactions — only your {accounts.filter((a) => a.name.trim()).length} starting accounts and {formatINR(Number(overallBudget) || 35000)} budget.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStartFresh(false)}
                    className="mt-5 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 text-sm font-semibold text-white transition-transform active:scale-[0.98] hover:bg-emerald-700"
                  >
                    Start Fresh Ledger
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-slate-50/60 p-5 dark:border-slate-800 dark:bg-slate-900/60">
                  <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-slate-700">
                      <FileJson className="h-5 w-5" />
                    </div>
                    <h3 className="mt-3.5 text-base font-bold text-slate-900 dark:text-slate-100">
                      Import Existing Data
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      Restore a <span className="num">kaasu-backup.json</span> exported from Settings, or import a bank CSV statement.
                    </p>
                  </div>

                  <div className="mt-5 space-y-2.5">
                    <label className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 active:scale-[0.98] hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
                      <FileJson className="h-4 w-4" />
                      Import Kaasu JSON Backup
                      <input
                        type="file"
                        accept=".json,application/json"
                        onChange={handleUploadJsonBackup}
                        className="hidden"
                      />
                    </label>

                    <label className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white/80 px-4 text-xs font-semibold text-slate-700 active:scale-[0.98] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                      <FileSpreadsheet className="h-4 w-4" />
                      Import Bank Statement CSV
                      <input
                        type="file"
                        accept=".csv,text/csv"
                        onChange={handleUploadCsvStatement}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {csvRows.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Ready to import {csvRows.length} transactions from {csvFileName}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStartFresh(true)}
                    className="min-h-[44px] w-full rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 sm:w-auto"
                  >
                    Continue with Imported CSV
                  </button>
                </div>
              )}

              {importError && (
                <p className="text-xs font-semibold text-red-600 dark:text-red-400">{importError}</p>
              )}

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={onLoadSampleDemo}
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-400"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Just exploring? Load sample Indian demo data
                </button>
              </div>
            </div>
          )}
        </main>

        {/* Sticky Thumb-Zone Bottom CTA Bar on Steps 1-3 */}
        {step < 4 && (
          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200/80 bg-white/95 px-5 py-3.5 backdrop-blur-md sm:static sm:flex sm:items-center sm:justify-between sm:border-slate-100 sm:bg-transparent sm:px-8 sm:py-5 dark:border-slate-800 dark:bg-[#090E1A]/95 dark:sm:bg-transparent">
            <span className="hidden text-xs text-slate-400 sm:inline">
              On-device storage · Export or delete anytime
            </span>
            <button
              type="button"
              onClick={() => setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : s))}
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 text-sm font-semibold text-white transition-transform active:scale-[0.98] hover:bg-emerald-700 sm:min-h-[44px] sm:w-auto sm:rounded-xl"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
