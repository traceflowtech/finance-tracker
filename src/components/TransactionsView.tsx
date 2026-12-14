import { useMemo, useState } from 'react';
import { Check, Search, Trash2, Wand2 } from 'lucide-react';
import { filterTransactionsByProfile } from '../lib/analytics';
import { formatFullDate, formatINR, formatTime, getCopy } from '../lib/i18n';
import type { FinanceState, Transaction, TransactionType } from '../types/finance';

interface TransactionsViewProps {
  state: FinanceState;
  onUpdateTransaction: (id: string, patch: Partial<Transaction>) => void;
  onDeleteTransaction: (id: string) => void;
  onLearnMerchantRule: (pattern: string, categoryId: string) => void;
  onOpenQuickAdd: () => void;
}

export function TransactionsView({
  state,
  onUpdateTransaction,
  onDeleteTransaction,
  onLearnMerchantRule,
  onOpenQuickAdd,
}: TransactionsViewProps) {
  const { language, hideAmounts, profileMode } = state.profile;
  const copy = getCopy(language);

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [reviewOnly, setReviewOnly] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [ruleFeedback, setRuleFeedback] = useState<string | null>(null);

  const scoped = useMemo(
    () => filterTransactionsByProfile(state.transactions, profileMode),
    [state.transactions, profileMode]
  );

  const reviewCount = useMemo(() => scoped.filter((t) => t.needsReview).length, [scoped]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scoped
      .filter((t) => {
        if (typeFilter !== 'all' && t.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && t.categoryId !== categoryFilter) return false;
        if (reviewOnly && !t.needsReview) return false;
        if (q) {
          const hay = `${t.merchant} ${t.note} ${t.refNo ?? ''} ${t.tags.join(' ')} ${t.taxSection ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [scoped, query, typeFilter, categoryFilter, reviewOnly]);

  // Group by YYYY-MM-DD
  const grouped = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of filtered) {
      const day = tx.date.slice(0, 10);
      const list = map.get(day) ?? [];
      list.push(tx);
      map.set(day, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const getCategoryName = (id: string) => {
    const c = state.categories.find((cat) => cat.id === id);
    if (!c) return 'Others';
    return language === 'ml' ? c.mlName : c.name;
  };

  const getAccountName = (id: string) => {
    const a = state.accounts.find((acc) => acc.id === id);
    return a ? `${a.name} ·${a.last4}` : 'Account';
  };

  const handleLearnRule = (tx: Transaction) => {
    const pattern = tx.merchant.split(/\s+/)[0] || tx.merchant;
    onLearnMerchantRule(pattern, tx.categoryId);
    setRuleFeedback(`Learned rule: "${pattern}" -> ${getCategoryName(tx.categoryId)}`);
    setTimeout(() => setRuleFeedback(null), 3500);
  };

  return (
    <div className="space-y-5">
      {/* Filter Toolbar */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={copy.transactions.searchPlaceholder}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Segmented Type Filter */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(['all', 'debit', 'credit', 'transfer'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === t
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {copy.transactions[t]}
                </button>
              ))}
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="all">All categories</option>
              {state.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {language === 'ml' ? cat.mlName : cat.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setReviewOnly((v) => !v)}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                reviewOnly
                  ? 'border-amber-500 bg-amber-50 text-amber-800 dark:border-amber-500/60 dark:bg-amber-950/40 dark:text-amber-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              {copy.transactions.reviewQueue} ({reviewCount})
            </button>
          </div>
        </div>

        {ruleFeedback && (
          <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {ruleFeedback}
          </p>
        )}
      </section>

      {/* Grouped Transaction Ledger */}
      {grouped.length === 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-sm text-slate-500 dark:text-slate-400">{copy.transactions.empty}</p>
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
          >
            Add Transaction
          </button>
        </section>
      ) : (
        <div className="space-y-4">
          {grouped.map(([day, txs]) => {
            const dayOutflow = txs
              .filter((t) => t.type === 'debit')
              .reduce((s, t) => s + t.amount, 0);
            const dayInflow = txs
              .filter((t) => t.type === 'credit')
              .reduce((s, t) => s + t.amount, 0);

            return (
              <section
                key={day}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]"
              >
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 dark:border-slate-800 dark:bg-slate-900/50">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {formatFullDate(day)}
                  </span>
                  <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                    {dayInflow > 0 && (
                      <span className="num text-emerald-700 dark:text-emerald-400">
                        +{formatINR(dayInflow, hideAmounts)}
                      </span>
                    )}
                    {dayOutflow > 0 && (
                      <span className="num text-slate-700 dark:text-slate-300">
                        -{formatINR(dayOutflow, hideAmounts)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {txs.map((tx) => {
                    const isExpanded = expandedId === tx.id;
                    return (
                      <div key={tx.id}>
                        <div
                          onClick={() => setExpandedId(isExpanded ? null : tx.id)}
                          className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                                {tx.merchant}
                              </span>
                              {tx.needsReview && (
                                <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                                  · Needs review
                                </span>
                              )}
                              {tx.isBusiness && (
                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                  · Business
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                              {getCategoryName(tx.categoryId)} · {getAccountName(tx.accountId)} ·{' '}
                              {tx.source.toUpperCase()}
                              {formatTime(tx.date) ? ` · ${formatTime(tx.date)}` : ''}
                              {tx.tags.length > 0 ? ` · ${tx.tags.join(' ')}` : ''}
                              {tx.taxSection ? ` · Tax ${tx.taxSection}` : ''}
                            </p>
                          </div>

                          <div className="text-right shrink-0">
                            <p
                              className={`num text-sm font-semibold ${
                                tx.type === 'credit'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : tx.type === 'transfer'
                                    ? 'text-slate-500 dark:text-slate-400'
                                    : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {tx.type === 'credit' ? '+' : tx.type === 'debit' ? '-' : ''}
                              {formatINR(tx.amount, hideAmounts)}
                            </p>
                            {tx.refNo && (
                              <p className="num text-[11px] text-slate-400">Ref {tx.refNo.slice(-8)}</p>
                            )}
                          </div>
                        </div>

                        {/* Inline Quick Edit Drawer */}
                        {isExpanded && (
                          <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-900/50">
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                              <div>
                                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                                  Category
                                </label>
                                <select
                                  value={tx.categoryId}
                                  onChange={(e) =>
                                    onUpdateTransaction(tx.id, {
                                      categoryId: e.target.value,
                                      needsReview: false,
                                    })
                                  }
                                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                                >
                                  {state.categories.map((cat) => (
                                    <option key={cat.id} value={cat.id}>
                                      {language === 'ml' ? cat.mlName : cat.name}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                                  Type
                                </label>
                                <select
                                  value={tx.type}
                                  onChange={(e) =>
                                    onUpdateTransaction(tx.id, {
                                      type: e.target.value as TransactionType,
                                    })
                                  }
                                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                                >
                                  <option value="debit">Expense (Debit)</option>
                                  <option value="credit">Income (Credit)</option>
                                  <option value="transfer">Self-Transfer (Excluded from spend)</option>
                                </select>
                              </div>

                              <div>
                                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                                  India Tax Tag
                                </label>
                                <select
                                  value={tx.taxSection ?? ''}
                                  onChange={(e) =>
                                    onUpdateTransaction(tx.id, {
                                      taxSection: e.target.value as Transaction['taxSection'],
                                    })
                                  }
                                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                                >
                                  <option value="">None</option>
                                  <option value="80C">Section 80C</option>
                                  <option value="80D">Section 80D (Health)</option>
                                  <option value="HRA">HRA (Rent)</option>
                                </select>
                              </div>
                            </div>

                            {tx.note && (
                              <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                                Note: {tx.note}
                                {tx.warrantyUntil ? ` · Warranty until ${tx.warrantyUntil}` : ''}
                                {tx.mood ? ` · Mood: ${tx.mood}` : ''}
                              </p>
                            )}

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleLearnRule(tx)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                                >
                                  <Wand2 className="h-3.5 w-3.5" />
                                  {copy.transactions.learnRule}
                                </button>
                                {tx.needsReview && (
                                  <button
                                    type="button"
                                    onClick={() => onUpdateTransaction(tx.id, { needsReview: false })}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                  >
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                    Approve
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateTransaction(tx.id, { isBusiness: !tx.isBusiness })
                                  }
                                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                >
                                  {tx.isBusiness ? 'Move to Personal' : 'Mark as Business'}
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => onDeleteTransaction(tx.id)}
                                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
