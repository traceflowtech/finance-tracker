import { useMemo, useState } from 'react';
import { Check, ChevronRight, Search, Trash2, Wand2, X } from 'lucide-react';
import { filterTransactionsByProfile } from '../lib/analytics';
import { getCategoryVisual } from '../lib/categoryIcons';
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
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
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

  const selectedTx = useMemo(
    () => state.transactions.find((t) => t.id === selectedTxId) ?? null,
    [state.transactions, selectedTxId]
  );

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
    <div className="space-y-4 lg:space-y-5">
      {/* Native Mobile Search & Horizontal Scroll Filter Bar */}
      <section className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.transactions.searchPlaceholder}
            className="min-h-[46px] w-full rounded-2xl border border-slate-200/80 bg-white pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-800 dark:bg-[#111827] dark:text-slate-100"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 lg:mx-0 lg:flex-wrap lg:px-0">
          {(['all', 'debit', 'credit', 'transfer'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`min-h-[38px] shrink-0 rounded-xl px-3.5 text-xs font-semibold transition-all active:scale-95 whitespace-nowrap ${
                typeFilter === t
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200/80 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300'
              }`}
            >
              {copy.transactions[t]}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setReviewOnly((v) => !v)}
            className={`min-h-[38px] shrink-0 rounded-xl border px-3.5 text-xs font-semibold transition-all active:scale-95 whitespace-nowrap ${
              reviewOnly
                ? 'border-amber-500 bg-amber-50 text-amber-800 dark:border-amber-500/60 dark:bg-amber-950/40 dark:text-amber-300'
                : 'border-slate-200/80 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300'
            }`}
          >
            {copy.transactions.reviewQueue} ({reviewCount})
          </button>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="min-h-[38px] shrink-0 rounded-xl border border-slate-200/80 bg-white px-3 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none dark:border-slate-800 dark:bg-[#111827] dark:text-slate-200"
          >
            <option value="all">All categories</option>
            {state.categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {language === 'ml' ? cat.mlName : cat.name}
              </option>
            ))}
          </select>
        </div>

        {ruleFeedback && (
          <p className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
            {ruleFeedback}
          </p>
        )}
      </section>

      {/* Grouped Transaction Ledger */}
      {grouped.length === 0 ? (
        <section className="rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            {copy.transactions.empty}
          </p>
          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="mt-4 min-h-[44px] rounded-xl bg-emerald-600 px-5 text-xs font-semibold text-white active:scale-95 hover:bg-emerald-700"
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
              <section key={day} className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    {formatFullDate(day)}
                  </span>
                  <div className="flex items-center gap-3 text-xs font-medium text-slate-500 dark:text-slate-400">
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

                <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:divide-slate-800/80 dark:border-slate-800 dark:bg-[#111827]">
                  {txs.map((tx) => {
                    const visual = getCategoryVisual(tx.categoryId, tx.type);
                    const CatIcon = visual.icon;
                    return (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => setSelectedTxId(tx.id)}
                        className="flex min-h-[64px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors active:bg-slate-50 hover:bg-slate-50/70 sm:px-5 dark:active:bg-slate-800/60 dark:hover:bg-slate-800/40"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${visual.bg} ${visual.fg}`}
                          >
                            <CatIcon className="h-[18px] w-[18px]" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {tx.merchant}
                              </span>
                              {tx.needsReview && (
                                <span className="shrink-0 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                  · Review
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                              {getCategoryName(tx.categoryId)} · {getAccountName(tx.accountId)}
                              {formatTime(tx.date) ? ` · ${formatTime(tx.date)}` : ''}
                              {tx.isBusiness ? ' · Business' : ''}
                              {tx.taxSection ? ` · ${tx.taxSection}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="text-right">
                            <p
                              className={`num text-sm font-bold ${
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
                            <p className="num text-[10px] uppercase text-slate-400">
                              {tx.refNo ? `Ref ${tx.refNo.slice(-6)}` : tx.source}
                            </p>
                          </div>
                          <ChevronRight className="h-4 w-4 text-slate-300 dark:text-slate-600" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Native Bottom Sheet Transaction Editor */}
      {selectedTx && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Edit transaction"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedTxId(null);
          }}
        >
          <div className="animate-sheet-up flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-slate-200 bg-white shadow-2xl sm:max-w-lg sm:rounded-2xl sm:border dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
              <div className="h-1.5 w-11 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>

            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-3.5 sm:px-6 dark:border-slate-800">
              <div className="min-w-0">
                <p className="truncate font-display text-base font-bold text-slate-900 dark:text-white">
                  {selectedTx.merchant}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {formatFullDate(selectedTx.date.slice(0, 10))}
                  {formatTime(selectedTx.date) ? ` · ${formatTime(selectedTx.date)}` : ''} ·{' '}
                  {selectedTx.source.toUpperCase()}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`num text-base font-bold ${
                    selectedTx.type === 'credit'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {selectedTx.type === 'credit' ? '+' : selectedTx.type === 'debit' ? '-' : ''}
                  {formatINR(selectedTx.amount, hideAmounts)}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedTxId(null)}
                  aria-label="Close"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Category
                  </label>
                  <select
                    value={selectedTx.categoryId}
                    onChange={(e) =>
                      onUpdateTransaction(selectedTx.id, {
                        categoryId: e.target.value,
                        needsReview: false,
                      })
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {state.categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {language === 'ml' ? cat.mlName : cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Type
                  </label>
                  <select
                    value={selectedTx.type}
                    onChange={(e) =>
                      onUpdateTransaction(selectedTx.id, {
                        type: e.target.value as TransactionType,
                      })
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="debit">Expense (Debit)</option>
                    <option value="credit">Income (Credit)</option>
                    <option value="transfer">Self-Transfer</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    India Tax Tag
                  </label>
                  <select
                    value={selectedTx.taxSection ?? ''}
                    onChange={(e) =>
                      onUpdateTransaction(selectedTx.id, {
                        taxSection: e.target.value as Transaction['taxSection'],
                      })
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="">None</option>
                    <option value="80C">Section 80C</option>
                    <option value="80D">Section 80D</option>
                    <option value="HRA">HRA (Rent)</option>
                  </select>
                </div>
              </div>

              {(selectedTx.note || selectedTx.refNo || selectedTx.tags.length > 0) && (
                <div className="rounded-2xl bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600 dark:bg-slate-900/60 dark:text-slate-400">
                  {selectedTx.note && <p>Note: {selectedTx.note}</p>}
                  {selectedTx.refNo && <p className="num">UTR / Ref: {selectedTx.refNo}</p>}
                  {selectedTx.tags.length > 0 && <p>Tags: {selectedTx.tags.join(' ')}</p>}
                  {selectedTx.warrantyUntil && <p>Warranty until: {selectedTx.warrantyUntil}</p>}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleLearnRule(selectedTx)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800 active:scale-[0.98] dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                >
                  <Wand2 className="h-4 w-4" />
                  {copy.transactions.learnRule}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdateTransaction(selectedTx.id, { isBusiness: !selectedTx.isBusiness })
                  }
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {selectedTx.isBusiness ? 'Move to Personal' : 'Mark as Business'}
                </button>

                {selectedTx.needsReview && (
                  <button
                    type="button"
                    onClick={() => onUpdateTransaction(selectedTx.id, { needsReview: false })}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Check className="h-4 w-4 text-emerald-600" />
                    Approve Category
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onDeleteTransaction(selectedTx.id);
                    setSelectedTxId(null);
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3.5 text-xs font-semibold text-red-700 active:scale-[0.98] dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete Entry
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 px-5 py-3.5 sm:px-6 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedTxId(null)}
                className="min-h-[46px] w-full rounded-2xl bg-slate-900 text-sm font-semibold text-white active:scale-[0.98] dark:bg-emerald-600"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
