import { useMemo, useState, type FormEvent } from 'react';
import { CreditCard, Landmark, Plus, Wallet } from 'lucide-react';
import { computeDashboardMetrics } from '../lib/analytics';
import { formatINR } from '../lib/i18n';
import type { Account, AccountType, FinanceState } from '../types/finance';

interface AccountsViewProps {
  state: FinanceState;
  onAddAccount: (acc: Omit<Account, 'id'>) => void;
  onAddCategory: (name: string, type: 'expense' | 'income', color: string) => void;
  onAddMerchantRule: (pattern: string, categoryId: string) => void;
}

export function AccountsView({
  state,
  onAddAccount,
  onAddCategory,
  onAddMerchantRule,
}: AccountsViewProps) {
  const { hideAmounts } = state.profile;
  const metrics = useMemo(() => computeDashboardMetrics(state), [state]);

  const [showAccForm, setShowAccForm] = useState(false);
  const [name, setName] = useState('');
  const [institution, setInstitution] = useState('');
  const [type, setType] = useState<AccountType>('bank');
  const [last4, setLast4] = useState('');
  const [balance, setBalance] = useState('');
  const [isBusiness, setIsBusiness] = useState(false);

  // Custom Category
  const [catName, setCatName] = useState('');
  const [catType, setCatType] = useState<'expense' | 'income'>('expense');

  // Custom Merchant Rule
  const [rulePattern, setRulePattern] = useState('');
  const [ruleCatId, setRuleCatId] = useState('food');

  const handleSaveAccount = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const bal = Number(balance) || 0;
    onAddAccount({
      name: name.trim(),
      institution: institution.trim() || 'Bank',
      type,
      last4: (last4.replace(/\D/g, '').slice(-4) || '0000').toUpperCase(),
      openingBalance: bal,
      currentBalance: bal,
      isBusiness,
    });
    setName('');
    setInstitution('');
    setLast4('');
    setBalance('');
    setShowAccForm(false);
  };

  const handleSaveCategory = (e: FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    onAddCategory(catName.trim(), catType, '#059669');
    setCatName('');
  };

  const handleSaveRule = (e: FormEvent) => {
    e.preventDefault();
    if (!rulePattern.trim()) return;
    onAddMerchantRule(rulePattern.trim(), ruleCatId);
    setRulePattern('');
  };

  return (
    <div className="space-y-6">
      {/* Net Worth Summary: Compact Hero + 2-col on mobile, 3-col on sm+ */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-4">
        <div className="col-span-2 rounded-2xl bg-[#0B231E] p-5 text-white sm:col-span-1 dark:border dark:border-emerald-900/50 dark:bg-[#0D211D]">
          <p className="text-xs font-medium text-emerald-100/75">Net Worth</p>
          <p className="num mt-1.5 text-2xl font-bold text-white">
            {formatINR(metrics.netWorth, hideAmounts)}
          </p>
          <p className="mt-1 text-[11px] text-emerald-100/65">Assets minus liabilities</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-[11px] font-medium text-slate-500 sm:text-xs">Total Assets</p>
          <p className="num mt-1.5 text-lg font-bold text-emerald-700 sm:text-2xl dark:text-emerald-400">
            {formatINR(metrics.totalAssets, hideAmounts)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 sm:text-xs">Banks, cash & goals</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-[11px] font-medium text-slate-500 sm:text-xs">Liabilities</p>
          <p className="num mt-1.5 text-lg font-bold text-red-600 sm:text-2xl dark:text-red-400">
            {formatINR(metrics.totalLiabilities, hideAmounts)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 sm:text-xs">Cards & borrowed IOUs</p>
        </div>
      </section>

      {/* Accounts List */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Accounts & Wallets
            </h3>
            <p className="text-xs text-slate-500">
              Last 4 digits only — never full account or card numbers.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAccForm((v) => !v)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white active:scale-95 hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </div>

        {showAccForm && (
          <form
            onSubmit={handleSaveAccount}
            className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:grid-cols-6 sm:p-5 dark:border-slate-800 dark:bg-[#111827]"
          >
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Account Name (e.g. SBI Savings)"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-900"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as AccountType)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="bank">Bank Account</option>
              <option value="card">Credit Card</option>
              <option value="cash">Cash Wallet</option>
              <option value="wallet">UPI Wallet</option>
            </select>
            <input
              type="text"
              maxLength={4}
              value={last4}
              onChange={(e) => setLast4(e.target.value)}
              placeholder="Last 4 digits"
              className="num rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="number"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              placeholder="Balance ₹"
              className="num rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1 text-xs text-slate-500">
                <input
                  type="checkbox"
                  checked={isBusiness}
                  onChange={(e) => setIsBusiness(e.target.checked)}
                />
                Biz
              </label>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white"
              >
                Save
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {state.accounts.map((acc) => {
            const Icon = acc.type === 'card' ? CreditCard : acc.type === 'cash' || acc.type === 'wallet' ? Wallet : Landmark;
            const utilPct =
              acc.type === 'card' && acc.creditLimit
                ? Math.min(100, Math.round((Math.abs(acc.currentBalance) / acc.creditLimit) * 100))
                : null;
            return (
              <div
                key={acc.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#111827]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                        {acc.name}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {acc.institution} · *{acc.last4}
                        {acc.isBusiness ? ' · Business' : ''}
                      </p>
                    </div>
                  </div>
                </div>

                <p
                  className={`num mt-4 text-xl font-semibold ${
                    acc.currentBalance < 0
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-slate-900 dark:text-slate-50'
                  }`}
                >
                  {formatINR(acc.currentBalance, hideAmounts)}
                </p>

                {utilPct !== null && acc.creditLimit && (
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] text-slate-500">
                      <span>Credit utilization</span>
                      <span className="num">
                        {utilPct}% of {formatINR(acc.creditLimit, hideAmounts)}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full ${utilPct >= 50 ? 'bg-amber-500' : 'bg-emerald-600'}`}
                        style={{ width: `${utilPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Auto-Categorisation Merchant Rules & Custom Categories */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Merchant Auto-Categorisation Rules
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Applied on device before AI so recurring merchants categorise instantly.
          </p>
          <form onSubmit={handleSaveRule} className="mt-4 flex gap-2">
            <input
              type="text"
              value={rulePattern}
              onChange={(e) => setRulePattern(e.target.value)}
              placeholder="Merchant keyword (e.g. zepto)"
              className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <select
              value={ruleCatId}
              onChange={(e) => setRuleCatId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              {state.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white"
            >
              Add
            </button>
          </form>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {state.merchantRules.map((r) => (
              <div key={r.id} className="flex items-center justify-between py-2.5 text-xs">
                <span className="num font-medium text-slate-800 dark:text-slate-200">
                  "{r.pattern}"
                </span>
                <span className="text-slate-500">
                  → {state.categories.find((c) => c.id === r.categoryId)?.name ?? r.categoryId} · {r.createdBy}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Custom Categories
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Extend the default Indian categories with your own expense or income buckets.
          </p>
          <form onSubmit={handleSaveCategory} className="mt-4 flex gap-2">
            <input
              type="text"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="New category (e.g. Pets, Education)"
              className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <select
              value={catType}
              onChange={(e) => setCatType(e.target.value as 'expense' | 'income')}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white"
            >
              Add
            </button>
          </form>

          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
            {state.categories.map((c) => (
              <span key={c.id}>
                {c.name} ({c.type})
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
