import { useMemo, useState, type FormEvent } from 'react';
import { Check, Copy, Link2, MessageCircle, Plus, UserPlus } from 'lucide-react';
import { getIouRemaining } from '../lib/analytics';
import { formatINR, formatShortDate, getCopy } from '../lib/i18n';
import type { FinanceState, IouEntry } from '../types/finance';

interface PeopleViewProps {
  state: FinanceState;
  onAddPerson: (p: { name: string; phone: string; relation?: string }) => string;
  onAddIou: (entry: Omit<IouEntry, 'id' | 'status' | 'payments'>) => void;
  onAddIouPayment: (iouId: string, amount: number, note?: string, transactionId?: string) => void;
  onSettleIou: (iouId: string) => void;
}

export function PeopleView({
  state,
  onAddPerson,
  onAddIou,
  onAddIouPayment,
  onSettleIou,
}: PeopleViewProps) {
  const { language, hideAmounts } = state.profile;
  const copy = getCopy(language);

  const [showForm, setShowForm] = useState(false);
  const [personId, setPersonId] = useState(state.people[0]?.id ?? 'new');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [direction, setDirection] = useState<'lent' | 'borrowed'>('lent');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
  );
  const [note, setNote] = useState('');

  const [payingIouId, setPayingIouId] = useState<string | null>(null);
  const [payAmt, setPayAmt] = useState('');
  const [linkTxId, setLinkTxId] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'open' | 'settled' | 'all'>('open');

  const totals = useMemo(() => {
    const lent = state.ious
      .filter((i) => i.direction === 'lent')
      .reduce((s, i) => s + getIouRemaining(i), 0);
    const borrowed = state.ious
      .filter((i) => i.direction === 'borrowed')
      .reduce((s, i) => s + getIouRemaining(i), 0);
    return { lent, borrowed, net: lent - borrowed };
  }, [state.ious]);

  const unlinkedTxs = useMemo(
    () => state.transactions.filter((t) => !t.linkedIouId).slice(0, 15),
    [state.transactions]
  );

  const visibleIous = useMemo(
    () =>
      state.ious.filter((i) => {
        if (filterStatus === 'open') return i.status !== 'settled';
        if (filterStatus === 'settled') return i.status === 'settled';
        return true;
      }),
    [state.ious, filterStatus]
  );

  const handleCreateIou = (e: FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!numeric || numeric <= 0) return;

    let finalPersonId = personId;
    if (personId === 'new') {
      if (!newName.trim()) return;
      finalPersonId = onAddPerson({
        name: newName.trim(),
        phone: newPhone.trim(),
      });
    }

    onAddIou({
      personId: finalPersonId,
      direction,
      amount: numeric,
      date: new Date().toISOString().slice(0, 10),
      dueDate,
      note: note.trim() || (direction === 'lent' ? 'Money lent' : 'Money borrowed'),
    });

    setAmount('');
    setNote('');
    setNewName('');
    setNewPhone('');
    setShowForm(false);
  };

  const handleCopyReminder = async (iou: IouEntry) => {
    const person = state.people.find((p) => p.id === iou.personId);
    const rem = getIouRemaining(iou);
    const msg =
      language === 'ml'
        ? `ഹായ് ${person?.name ?? ''}, "${iou.note}" എന്നതിന്റെ ബാക്കി തുകയായ ₹${rem.toLocaleString('en-IN')} (${formatShortDate(iou.dueDate)} വരെ) സൗകര്യം പോലെ UPI അയക്കാമോ? നന്ദി!`
        : `Hi ${person?.name ?? ''}, friendly reminder for ₹${rem.toLocaleString('en-IN')} remaining from "${iou.note}" (due ${formatShortDate(iou.dueDate)}). Please share via UPI whenever convenient. Thanks!`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedId(iou.id);
      setTimeout(() => setCopiedId(null), 3000);
    } catch {
      setCopiedId(iou.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* 3-Metric Summary Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {copy.people.totalLent}
          </p>
          <p className="num mt-2 text-2xl font-semibold text-emerald-700 dark:text-emerald-400">
            {formatINR(totals.lent, hideAmounts)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Money to receive back</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {copy.people.totalBorrowed}
          </p>
          <p className="num mt-2 text-2xl font-semibold text-red-600 dark:text-red-400">
            {formatINR(totals.borrowed, hideAmounts)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Money you need to repay</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {copy.people.netBalance}
          </p>
          <p
            className={`num mt-2 text-2xl font-semibold ${
              totals.net >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatINR(totals.net, hideAmounts, true)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Across {state.people.length} contacts</p>
        </div>
      </section>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {(['open', 'settled', 'all'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilterStatus(status)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                filterStatus === status
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
        >
          <Plus className="h-3.5 w-3.5" />
          {copy.people.addIou}
        </button>
      </div>

      {/* Add IOU Form */}
      {showForm && (
        <form
          onSubmit={handleCreateIou}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-500">Direction</label>
              <select
                value={direction}
                onChange={(e) => setDirection(e.target.value as 'lent' | 'borrowed')}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="lent">I Lent (They owe me)</option>
                <option value="borrowed">I Borrowed (I owe them)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500">Person</label>
              <select
                value={personId}
                onChange={(e) => setPersonId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                {state.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
                <option value="new">+ Add New Person</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500">Amount (₹)</label>
              <input
                type="number"
                required
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="2000"
                className="num mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>

          {personId === 'new' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Person name"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="text"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Phone (optional, stored locally)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note (e.g. Goa villa advance)"
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Save Entry
            </button>
          </div>
        </form>
      )}

      {/* IOU Ledger List */}
      {visibleIous.length === 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-sm text-slate-500">{copy.people.empty}</p>
        </section>
      ) : (
        <div className="space-y-4">
          {visibleIous.map((iou) => {
            const person = state.people.find((p) => p.id === iou.personId);
            const remaining = getIouRemaining(iou);
            const paid = iou.amount - remaining;
            const isPaying = payingIouId === iou.id;

            return (
              <section
                key={iou.id}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        {person?.name ?? 'Unknown Contact'}
                      </h4>
                      <span
                        className={`text-xs font-medium ${
                          iou.status === 'settled'
                            ? 'text-slate-400'
                            : iou.direction === 'lent'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        · {iou.status === 'settled' ? 'Settled' : iou.direction === 'lent' ? 'Owes you' : 'You owe'}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{iou.note}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Recorded {formatShortDate(iou.date)} · Due {formatShortDate(iou.dueDate)}
                      {paid > 0 ? ` · Repaid ${formatINR(paid, hideAmounts)} of ${formatINR(iou.amount, hideAmounts)}` : ''}
                    </p>
                  </div>

                  <div className="sm:text-right">
                    <p className="num text-xl font-semibold text-slate-900 dark:text-slate-50">
                      {formatINR(remaining > 0 ? remaining : iou.amount, hideAmounts)}
                    </p>
                    {iou.status !== 'settled' && (
                      <div className="mt-3 flex flex-wrap gap-2 sm:justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setPayingIouId(isPaying ? null : iou.id);
                            setPayAmt(String(remaining));
                            setLinkTxId('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          {copy.people.addPayment}
                        </button>

                        {iou.direction === 'lent' && (
                          <button
                            type="button"
                            onClick={() => handleCopyReminder(iou)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            {copiedId === iou.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                                Copied reminder
                              </>
                            ) : (
                              <>
                                <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                                {copy.people.whatsappRemind}
                              </>
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onSettleIou(iou.id)}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                        >
                          {copy.people.settle}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Partial Repayment + Link UPI Transaction Drawer */}
                {isPaying && (
                  <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3 dark:border-slate-800">
                    <div>
                      <label className="block text-xs font-medium text-slate-500">
                        Repayment Amount (₹)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max={remaining}
                        value={payAmt}
                        onChange={(e) => setPayAmt(e.target.value)}
                        className="num mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-500">
                        Link UPI Transaction (optional)
                      </label>
                      <select
                        value={linkTxId}
                        onChange={(e) => {
                          setLinkTxId(e.target.value);
                          const tx = unlinkedTxs.find((t) => t.id === e.target.value);
                          if (tx) setPayAmt(String(Math.min(remaining, tx.amount)));
                        }}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <option value="">No linked transaction</option>
                        {unlinkedTxs.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.merchant} ({formatINR(t.amount)}) · {formatShortDate(t.date)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onAddIouPayment(
                            iou.id,
                            Number(payAmt),
                            linkTxId ? 'Linked UPI transaction' : 'Partial repayment',
                            linkTxId || undefined
                          );
                          setPayingIouId(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        <Copy className="hidden" />
                        Record Payment
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayingIouId(null)}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Repayment History */}
                {iou.payments.length > 0 && (
                  <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <p className="text-xs font-medium text-slate-500">Repayment history</p>
                    <div className="mt-1.5 space-y-1">
                      {iou.payments.map((p) => (
                        <p key={p.id} className="text-xs text-slate-600 dark:text-slate-400">
                          <span className="num font-medium text-slate-800 dark:text-slate-200">
                            {formatINR(p.amount, hideAmounts)}
                          </span>{' '}
                          · {formatShortDate(p.date)}
                          {p.note ? ` · ${p.note}` : ''}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
