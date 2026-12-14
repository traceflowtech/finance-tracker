import { useState, type FormEvent } from 'react';
import { Loader2, Sparkles, Users, X } from 'lucide-react';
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
        accountId,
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
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Add Transaction"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Quick Add Transaction
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Natural-Language Quick Fill */}
        <div className="mt-4 flex gap-2">
          <input
            type="text"
            value={nlPhrase}
            onChange={(e) => setNlPhrase(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleNlAutofill())}
            placeholder='AI fill: "spent 250 on petrol at HPCL"'
            className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={handleNlAutofill}
            disabled={nlLoading || !nlPhrase.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0"
          >
            {nlLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-emerald-600" />}
            Auto-fill
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Type Switcher */}
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {([
              { id: 'debit', label: 'Expense' },
              { id: 'credit', label: 'Income' },
              { id: 'transfer', label: 'Self Transfer' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setType(item.id);
                  if (item.id === 'credit') setCategoryId('salary');
                  else if (item.id === 'debit') setCategoryId('food');
                }}
                className={`rounded-md py-2 text-xs font-medium transition-colors ${
                  type === item.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Tap 1: Amount */}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Amount (INR ₹)
            </label>
            <input
              type="number"
              min="1"
              step="any"
              required
              autoFocus
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="num mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-2xl font-semibold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50"
            />
          </div>

          {/* Tap 2: Category Grid (for Expense / Income) */}
          {type !== 'transfer' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Category
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {filteredCats.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`truncate rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                      categoryId === cat.id
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-300'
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
                Merchant / Description
              </label>
              <input
                type="text"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                placeholder={type === 'transfer' ? 'Self Transfer' : 'Swiggy, HPCL, Cash...'}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                {type === 'transfer' ? 'From Account' : 'Account'}
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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

          {/* Optional Metadata: Tags, Mood, Tax, Business */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Tags
              </label>
              <input
                type="text"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="#office #trip-goa"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Mood (optional)
              </label>
              <select
                value={mood}
                onChange={(e) => setMood(e.target.value as MoodTag | '')}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="">None</option>
                <option value="80C">80C</option>
                <option value="80D">80D</option>
                <option value="HRA">HRA</option>
              </select>
            </div>
          </div>

          {/* Split Bill with Friends -> Auto IOU */}
          {type === 'debit' && state.people.length > 0 && (
            <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                <Users className="h-3.5 w-3.5" />
                Split bill equally (auto-creates IOU entries):
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {state.people.map((p) => {
                  const active = splitIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleSplit(p.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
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

          <div className="flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
              <input
                type="checkbox"
                checked={isBusiness}
                onChange={(e) => setIsBusiness(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Business expense
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Save
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
