import { useState, type FormEvent } from 'react';
import { ChevronDown, ChevronUp, Loader2, Sparkles, Users, X } from 'lucide-react';
import type { FinanceState, MoodTag, Transaction, TransactionType } from '../types/finance';

interface QuickAddModalProps {
  open: boolean;
  state: FinanceState;
  onClose: () => void;
  onSave: (
    tx: Omit<Transaction, 'id'>,
    options?: { splitWithPersonIds?: string[] }
  ) => void;
}

export function QuickAddModal({ open, state, onClose, onSave }: QuickAddModalProps) {
  const [type, setType] = useState<TransactionType>('debit');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('food');
  const [merchant, setMerchant] = useState('');
  const [accountId, setAccountId] = useState(state.accounts[0]?.id ?? 'acc-hdfc');
  const [toAccountId, setToAccountId] = useState(state.accounts[1]?.id ?? '');
  const [note, setNote] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [mood, setMood] = useState<MoodTag | ''>('');
  const [isBusiness, setIsBusiness] = useState(false);
  const [taxSection, setTaxSection] = useState<Transaction['taxSection']>('');
  const [splitIds, setSplitIds] = useState<string[]>([]);
  const [nlPhrase, setNlPhrase] = useState('');
  const [nlLoading, setNlLoading] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);

  if (!open) return null;

  const filteredCats = state.categories.filter((c) =>
    type === 'credit' ? c.type === 'income' : c.type === 'expense'
  );

  const handleNlAutofill = async () => {
    if (!nlPhrase.trim()) return;
    setNlLoading(true);
    try {
      const res = await fetch('/api/ai/parse-nl', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: nlPhrase,
          categories: state.categories.map((c) => c.id),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.amount) setAmount(String(data.amount));
        if (data.merchant) setMerchant(String(data.merchant));
        if (data.type === 'debit' || data.type === 'credit' || data.type === 'transfer') {
          setType(data.type);
        }
        if (data.category && state.categories.some((c) => c.id === data.category)) {
          setCategoryId(data.category);
        }
        if (data.note) setNote(String(data.note));
        if (Array.isArray(data.tags) && data.tags.length > 0) {
          setTagsRaw(data.tags.join(' '));
        }
      }
    } finally {
      setNlLoading(false);
    }
  };

  const toggleSplit = (pid: string) => {
    setSplitIds((prev) => (prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0) return;

    const tags = tagsRaw
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith('#') ? t : `#${t}`));

    const cat = state.categories.find((c) => c.id === categoryId);
    onSave(
      {
        accountId: state.accounts.some((a) => a.id === accountId)
          ? accountId
          : state.accounts[0]?.id ?? accountId,
        toAccountId: type === 'transfer' ? toAccountId || undefined : undefined,
        amount: numeric,
        type,
        categoryId: type === 'transfer' ? 'others' : categoryId,
        merchant:
          merchant.trim() ||
          (type === 'transfer' ? 'Self Account Transfer' : cat?.name || 'Quick Expense'),
        note: note.trim(),
        date: new Date().toISOString().slice(0, 16),
        source: 'manual',
        tags,
        mood: mood || undefined,
        isBusiness,
        taxSection,
      },
      { splitWithPersonIds: type === 'debit' ? splitIds : [] }
    );

    setAmount('');
    setMerchant('');
    setNote('');
    setTagsRaw('');
    setSplitIds([]);
    setNlPhrase('');
    setShowMoreOptions(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Add Transaction"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-sheet-up flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-slate-200 bg-white shadow-2xl sm:max-h-[90vh] sm:max-w-lg sm:rounded-2xl sm:border dark:border-slate-800 dark:bg-[#111827]">
        {/* Mobile Drag Handle */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
          <div className="h-1.5 w-11 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Sheet Header */}
        <div className="flex items-center justify-between px-5 pt-2 pb-3 sm:px-6 sm:pt-5">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Quick Add
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-10 w-10 items-center justify-center rounded-full text-slate-400 active:bg-slate-100 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:active:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          {/* Scrollable Body */}
          <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-5 sm:px-6">
            {/* Segmented Type Switcher */}
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800/90">
              {([
                { id: 'debit', label: 'Expense' },
                { id: 'credit', label: 'Income' },
                { id: 'transfer', label: 'Transfer' },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setType(item.id);
                    if (item.id === 'credit') setCategoryId('salary');
                    else if (item.id === 'debit') setCategoryId('food');
                  }}
                  className={`min-h-[40px] rounded-xl text-xs font-semibold transition-all active:scale-[0.98] ${
                    type === item.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Tap 1: Big Native Mobile Amount Input */}
            <div className="rounded-2xl bg-slate-50 px-4 py-4 text-center dark:bg-slate-900/70">
              <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Amount in INR
              </label>
              <div className="mt-1 flex items-center justify-center gap-1">
                <span className="num text-3xl font-semibold text-slate-400 dark:text-slate-500">₹</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="1"
                  step="any"
                  required
                  autoFocus
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0"
                  className="num w-44 bg-transparent text-center text-4xl font-bold text-slate-900 placeholder:text-slate-300 focus:outline-none dark:text-white dark:placeholder:text-slate-700"
                />
              </div>
            </div>

            {/* Natural-Language Quick Fill */}
            <div className="flex gap-2">
              <input
                type="text"
                value={nlPhrase}
                onChange={(e) => setNlPhrase(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleNlAutofill())}
                placeholder='Type naturally: "250 petrol at HPCL"'
                className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleNlAutofill}
                disabled={nlLoading || !nlPhrase.trim()}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 active:scale-[0.98] hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0"
              >
                {nlLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                )}
                Fill
              </button>
            </div>

            {/* Tap 2: Tactile Category Grid */}
            {type !== 'transfer' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Category
                </label>
                <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {filteredCats.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryId(cat.id)}
                      className={`min-h-[44px] truncate rounded-xl border px-2.5 text-xs font-semibold transition-all active:scale-[0.97] ${
                        categoryId === cat.id
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {cat.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Merchant & Account */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Merchant / Note
                </label>
                <input
                  type="text"
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  placeholder={type === 'transfer' ? 'Self Transfer' : 'Swiggy, HPCL, Cash...'}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {type === 'transfer' ? 'From Account' : 'Account'}
                </label>
                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {state.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} (*{a.last4})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {type === 'transfer' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  To Account
                </label>
                <select
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {state.accounts
                    .filter((a) => a.id !== accountId)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} (*{a.last4})
                      </option>
                    ))}
                </select>
              </div>
            )}

            {/* Collapsible Optional Fields so 3-Tap Entry Stays Clean on Mobile */}
            <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowMoreOptions((v) => !v)}
                className="flex min-h-[40px] w-full items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                <span>More details (Split bill, tags, tax, business)</span>
                {showMoreOptions ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>

              {showMoreOptions && (
                <div className="mt-3 space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Tags
                      </label>
                      <input
                        type="text"
                        value={tagsRaw}
                        onChange={(e) => setTagsRaw(e.target.value)}
                        placeholder="#office #trip"
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Mood
                      </label>
                      <select
                        value={mood}
                        onChange={(e) => setMood(e.target.value as MoodTag | '')}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      >
                        <option value="">None</option>
                        <option value="planned">Planned</option>
                        <option value="happy">Happy</option>
                        <option value="impulse">Impulse</option>
                        <option value="stressed">Stressed</option>
                        <option value="urgent">Urgent</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                        Tax Section
                      </label>
                      <select
                        value={taxSection}
                        onChange={(e) => setTaxSection(e.target.value as Transaction['taxSection'])}
                        className="mt-1 min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      >
                        <option value="">None</option>
                        <option value="80C">80C</option>
                        <option value="80D">80D</option>
                        <option value="HRA">HRA</option>
                      </select>
                    </div>
                  </div>

                  {type === 'debit' && state.people.length > 0 && (
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                        <Users className="h-3.5 w-3.5" />
                        Split equally (auto-creates IOU):
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {state.people.map((p) => {
                          const active = splitIds.includes(p.id);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => toggleSplit(p.id)}
                              className={`min-h-[38px] rounded-xl border px-3 text-xs font-medium transition-colors ${
                                active
                                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {p.name}
                            </button>
                          );
                        })}
                      </div>
                      {splitIds.length > 0 && Number(amount) > 0 && (
                        <p className="mt-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                          Each friend owes ₹{Math.round(Number(amount) / (splitIds.length + 1)).toLocaleString('en-IN')}
                        </p>
                      )}
                    </div>
                  )}

                  <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={isBusiness}
                      onChange={(e) => setIsBusiness(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    Mark as business expense
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Sticky Thumb-Zone Footer CTA */}
          <div className="border-t border-slate-100 bg-white px-5 py-3.5 sm:flex sm:items-center sm:justify-end sm:gap-2 sm:px-6 dark:border-slate-800 dark:bg-[#111827]">
            <button
              type="button"
              onClick={onClose}
              className="hidden min-h-[44px] rounded-xl border border-slate-200 px-4 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex sm:items-center dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[48px] w-full rounded-2xl bg-emerald-600 px-6 text-sm font-semibold text-white transition-transform active:scale-[0.98] hover:bg-emerald-700 sm:min-h-[44px] sm:w-auto sm:rounded-xl"
            >
              Save {type === 'credit' ? 'Income' : type === 'transfer' ? 'Transfer' : 'Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
