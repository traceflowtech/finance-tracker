import { useMemo, useState, type FormEvent } from 'react';
import { Bell, CheckCircle2, Plus, Repeat, Target, Trash2 } from 'lucide-react';
import { computeDashboardMetrics, detectSubscriptions } from '../lib/analytics';
import { formatINR, formatShortDate, getCopy } from '../lib/i18n';
import type { Budget, FinanceState, Goal, Reminder } from '../types/finance';

interface BudgetsViewProps {
  state: FinanceState;
  onUpsertBudget: (b: Omit<Budget, 'id'> & { id?: string }) => void;
  onDeleteBudget: (id: string) => void;
  onAddGoal: (g: Omit<Goal, 'id'>) => void;
  onContributeGoal: (goalId: string, amount: number, fromAccountId?: string) => void;
  onDeleteGoal: (id: string) => void;
  onAddReminder: (r: Omit<Reminder, 'id'>) => void;
  onMarkReminderPaid: (id: string) => void;
  onDeleteReminder: (id: string) => void;
}

type SubTab = 'budgets' | 'goals' | 'reminders' | 'subs_tax';

export function BudgetsView({
  state,
  onUpsertBudget,
  onDeleteBudget,
  onAddGoal,
  onContributeGoal,
  onDeleteGoal,
  onAddReminder,
  onMarkReminderPaid,
  onDeleteReminder,
}: BudgetsViewProps) {
  const { language, hideAmounts } = state.profile;
  const copy = getCopy(language);
  const metrics = useMemo(() => computeDashboardMetrics(state), [state]);
  const subscriptions = useMemo(() => detectSubscriptions(state.transactions), [state.transactions]);

  const [subTab, setSubTab] = useState<SubTab>('budgets');

  // New Budget form
  const [showBudgetForm, setShowBudgetForm] = useState(false);
  const [bPeriod, setBPeriod] = useState<'monthly' | 'event'>('monthly');
  const [bCategoryId, setBCategoryId] = useState('others');
  const [bName, setBName] = useState('');
  const [bAmount, setBAmount] = useState('');
  const [bTag, setBTag] = useState('#event');
  const [bRollover, setBRollover] = useState(true);

  // New Goal form
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [gName, setGName] = useState('');
  const [gTarget, setGTarget] = useState('');
  const [gSaved, setGSaved] = useState('0');
  const [gDate, setGDate] = useState('2027-06-30');
  const [topUpGoalId, setTopUpGoalId] = useState<string | null>(null);
  const [topUpAmt, setTopUpAmt] = useState('2000');

  // New Reminder form
  const [showRemForm, setShowRemForm] = useState(false);
  const [rTitle, setRTitle] = useState('');
  const [rAmount, setRAmount] = useState('');
  const [rDate, setRDate] = useState('2026-12-25');
  const [rRepeat, setRRepeat] = useState<Reminder['repeatRule']>('monthly');
  const [rCategoryId, setRCategoryId] = useState('bills');

  const monthlyBudgets = state.budgets.filter((b) => b.period === 'monthly');
  const eventBudgets = state.budgets.filter((b) => b.period === 'event');

  // Tax 80C / 80D / HRA totals
  const taxTotals = useMemo(() => {
    const totals = { '80C': 0, '80D': 0, HRA: 0 };
    for (const tx of state.transactions) {
      if (tx.taxSection === '80C') totals['80C'] += tx.amount;
      if (tx.taxSection === '80D') totals['80D'] += tx.amount;
      if (tx.taxSection === 'HRA') totals.HRA += tx.amount;
    }
    return totals;
  }, [state.transactions]);

  const handleSaveBudget = (e: FormEvent) => {
    e.preventDefault();
    const amt = Number(bAmount);
    if (!amt || amt <= 0) return;
    if (bPeriod === 'monthly') {
      const cat = state.categories.find((c) => c.id === bCategoryId);
      onUpsertBudget({
        categoryId: bCategoryId,
        name: cat?.name ?? 'Category',
        period: 'monthly',
        amount: amt,
        rollover: bRollover,
        rolloverAmount: 0,
      });
    } else {
      onUpsertBudget({
        categoryId: null,
        name: bName.trim() || 'Special Event',
        period: 'event',
        amount: amt,
        rollover: false,
        rolloverAmount: 0,
        tag: bTag.startsWith('#') ? bTag : `#${bTag}`,
      });
    }
    setBAmount('');
    setBName('');
    setShowBudgetForm(false);
  };

  const handleSaveGoal = (e: FormEvent) => {
    e.preventDefault();
    const target = Number(gTarget);
    if (!gName.trim() || !target) return;
    onAddGoal({
      name: gName.trim(),
      targetAmount: target,
      savedAmount: Number(gSaved) || 0,
      targetDate: gDate,
    });
    setGName('');
    setGTarget('');
    setGSaved('0');
    setShowGoalForm(false);
  };

  const handleSaveReminder = (e: FormEvent) => {
    e.preventDefault();
    const amt = Number(rAmount);
    if (!rTitle.trim() || !amt) return;
    onAddReminder({
      title: rTitle.trim(),
      amount: amt,
      dueDate: rDate,
      repeatRule: rRepeat,
      categoryId: rCategoryId,
      accountId: state.accounts[0]?.id,
      status: 'upcoming',
    });
    setRTitle('');
    setRAmount('');
    setShowRemForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 lg:mx-0 lg:px-0">
        {([
          { id: 'budgets', label: 'Budgets' },
          { id: 'goals', label: 'Goals' },
          { id: 'reminders', label: 'Reminders' },
          { id: 'subs_tax', label: 'Subs & Tax' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`min-h-[40px] shrink-0 rounded-xl px-4 text-xs font-semibold transition-all active:scale-95 whitespace-nowrap ${
              subTab === t.id
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200/80 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: CATEGORY & EVENT BUDGETS */}
      {subTab === 'budgets' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.budgets.categoryBudgets}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Alerts fire automatically at 50%, 80%, and 100%. Rollover carries unused funds forward.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowBudgetForm((v) => !v)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white active:scale-95 hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              {copy.budgets.addBudget}
            </button>
          </div>

          {showBudgetForm && (
            <form
              onSubmit={handleSaveBudget}
              className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:grid-cols-4 sm:p-5 dark:border-slate-800 dark:bg-[#111827]"
            >
              <div>
                <label className="block text-xs font-medium text-slate-500">Type</label>
                <select
                  value={bPeriod}
                  onChange={(e) => setBPeriod(e.target.value as 'monthly' | 'event')}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="monthly">Monthly Category</option>
                  <option value="event">Special Event (Trip / Festival)</option>
                </select>
              </div>
              {bPeriod === 'monthly' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-500">Category</label>
                  <select
                    value={bCategoryId}
                    onChange={(e) => setBCategoryId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    {state.categories
                      .filter((c) => c.type === 'expense')
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-500">Event Name & Tag</label>
                  <div className="mt-1 flex gap-1.5">
                    <input
                      type="text"
                      required
                      value={bName}
                      onChange={(e) => setBName(e.target.value)}
                      placeholder="Onam Shopping"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                    <input
                      type="text"
                      value={bTag}
                      onChange={(e) => setBTag(e.target.value)}
                      placeholder="#onam"
                      className="w-24 rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-500">Limit (₹)</label>
                <input
                  type="number"
                  required
                  min="100"
                  value={bAmount}
                  onChange={(e) => setBAmount(e.target.value)}
                  placeholder="5000"
                  className="num mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="flex items-end justify-between gap-2">
                {bPeriod === 'monthly' && (
                  <label className="inline-flex items-center gap-1.5 pb-2 text-xs text-slate-600 dark:text-slate-400">
                    <input
                      type="checkbox"
                      checked={bRollover}
                      onChange={(e) => setBRollover(e.target.checked)}
                    />
                    Rollover
                  </label>
                )}
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          {/* Monthly Category Grid */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {monthlyBudgets.map((b) => {
              const spent = b.categoryId ? metrics.spendByCategory[b.categoryId] || 0 : 0;
              const effectiveLimit = b.amount + (b.rollover ? b.rolloverAmount : 0);
              const pct = effectiveLimit > 0 ? Math.round((spent / effectiveLimit) * 100) : 0;
              const remaining = effectiveLimit - spent;
              const barColor =
                pct >= 100 ? 'bg-red-600' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-600';
              const statusText =
                pct >= 100 ? 'Over budget' : pct >= 80 ? 'Approaching limit' : 'Safe';

              return (
                <div
                  key={b.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#111827]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {b.name}
                      </h4>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {statusText}
                        {b.rollover && b.rolloverAmount > 0
                          ? ` · Includes ${formatINR(b.rolloverAmount, hideAmounts)} rollover`
                          : b.rollover
                            ? ' · Rollover on'
                            : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="num text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {formatINR(spent, hideAmounts)}{' '}
                        <span className="text-xs font-normal text-slate-400">
                          / {formatINR(effectiveLimit, hideAmounts)}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteBudget(b.id)}
                        aria-label={`Delete ${b.name} budget`}
                        className="rounded p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="num">{pct}% used</span>
                    <span className="num">
                      {remaining >= 0
                        ? `${formatINR(remaining, hideAmounts)} left (${formatINR(remaining / metrics.daysLeft, hideAmounts)}/day)`
                        : `Over by ${formatINR(Math.abs(remaining), hideAmounts)}`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Special Event Budgets */}
          {eventBudgets.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.budgets.eventBudgets}
              </h3>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {eventBudgets.map((eb) => {
                  const spent = state.transactions
                    .filter((t) => t.type === 'debit' && eb.tag && t.tags.includes(eb.tag))
                    .reduce((s, t) => s + t.amount, 0);
                  const pct = eb.amount > 0 ? Math.round((spent / eb.amount) * 100) : 0;
                  return (
                    <div
                      key={eb.id}
                      className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#111827]"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {eb.name}
                          </h4>
                          <p className="text-xs text-slate-500">
                            Tracked via tag {eb.tag}
                            {eb.endDate ? ` · Ends ${formatShortDate(eb.endDate)}` : ''}
                          </p>
                        </div>
                        <span className="num text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {formatINR(spent, hideAmounts)} / {formatINR(eb.amount, hideAmounts)}
                        </span>
                      </div>
                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                        <div
                          className={`h-full rounded-full ${pct >= 100 ? 'bg-red-600' : 'bg-emerald-600'}`}
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SAVINGS GOALS WITH AUTO-PLAN */}
      {subTab === 'goals' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.budgets.goals}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Auto-plan calculates the exact daily and weekly saving needed to hit your target date.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowGoalForm((v) => !v)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white active:scale-95 hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              {copy.budgets.addGoal}
            </button>
          </div>

          {showGoalForm && (
            <form
              onSubmit={handleSaveGoal}
              className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:grid-cols-5 sm:p-5 dark:border-slate-800 dark:bg-[#111827]"
            >
              <input
                type="text"
                required
                value={gName}
                onChange={(e) => setGName(e.target.value)}
                placeholder="Goal name (e.g. Bike Fund)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="number"
                required
                min="500"
                value={gTarget}
                onChange={(e) => setGTarget(e.target.value)}
                placeholder="Target ₹ (e.g. 100000)"
                className="num rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="date"
                value={gDate}
                onChange={(e) => setGDate(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Create Goal
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {state.goals.map((g) => {
              const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.savedAmount / g.targetAmount) * 100)) : 0;
              const remaining = Math.max(0, g.targetAmount - g.savedAmount);
              const daysUntil = Math.max(
                1,
                Math.ceil((new Date(g.targetDate).getTime() - Date.now()) / 86400000)
              );
              const perDay = Math.ceil(remaining / daysUntil);
              const perWeek = Math.ceil(perDay * 7);

              return (
                <div
                  key={g.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#111827]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Target className="h-4 w-4 text-emerald-600" />
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {g.name}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(g.id)}
                      aria-label={`Delete ${g.name}`}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <p className="num mt-3 text-xl font-semibold text-slate-900 dark:text-slate-50">
                    {formatINR(g.savedAmount, hideAmounts)}{' '}
                    <span className="text-xs font-normal text-slate-400">
                      of {formatINR(g.targetAmount, hideAmounts)} ({pct}%)
                    </span>
                  </p>

                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }} />
                  </div>

                  <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    Target {g.targetDate} · Auto-plan:{' '}
                    <span className="num font-medium text-slate-800 dark:text-slate-200">
                      {formatINR(perDay, hideAmounts)}/day
                    </span>{' '}
                    or{' '}
                    <span className="num font-medium text-slate-800 dark:text-slate-200">
                      {formatINR(perWeek, hideAmounts)}/week
                    </span>
                  </p>

                  {topUpGoalId === g.id ? (
                    <div className="mt-3 flex items-center gap-2">
                      <input
                        type="number"
                        value={topUpAmt}
                        onChange={(e) => setTopUpAmt(e.target.value)}
                        className="num w-28 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onContributeGoal(g.id, Number(topUpAmt), state.accounts[0]?.id);
                          setTopUpGoalId(null);
                        }}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white"
                      >
                        Add ₹
                      </button>
                      <button
                        type="button"
                        onClick={() => setTopUpGoalId(null)}
                        className="text-xs text-slate-500"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setTopUpGoalId(g.id)}
                      className="mt-3 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Top up savings
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: PAYMENT REMINDERS */}
      {subTab === 'reminders' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.budgets.reminders}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Auto-marks paid when a matching bank SMS arrives, or mark paid in one tap.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRemForm((v) => !v)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white active:scale-95 hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              {copy.budgets.addReminder}
            </button>
          </div>

          {showRemForm && (
            <form
              onSubmit={handleSaveReminder}
              className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 sm:grid-cols-5 sm:p-5 dark:border-slate-800 dark:bg-[#111827]"
            >
              <input
                type="text"
                required
                value={rTitle}
                onChange={(e) => setRTitle(e.target.value)}
                placeholder="Bill name (e.g. Broadband)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="number"
                required
                min="1"
                value={rAmount}
                onChange={(e) => setRAmount(e.target.value)}
                placeholder="Amount ₹"
                className="num rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="date"
                value={rDate}
                onChange={(e) => setRDate(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <div className="flex gap-2">
                <select
                  value={rRepeat}
                  onChange={(e) => setRRepeat(e.target.value as Reminder['repeatRule'])}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                  <option value="once">Once</option>
                </select>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#111827]">
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {state.reminders
                .slice()
                .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
                .map((rem) => (
                  <div
                    key={rem.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Bell
                        className={`h-4 w-4 shrink-0 ${
                          rem.status === 'paid' ? 'text-slate-300' : 'text-amber-600'
                        }`}
                      />
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-medium ${
                            rem.status === 'paid'
                              ? 'text-slate-400 line-through'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {rem.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          Due {formatShortDate(rem.dueDate)} · {rem.repeatRule} ·{' '}
                          {rem.status === 'paid' ? 'Paid' : 'Upcoming'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="num text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {formatINR(rem.amount, hideAmounts)}
                      </span>
                      {rem.status !== 'paid' && (
                        <button
                          type="button"
                          onClick={() => onMarkReminderPaid(rem.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          Mark Paid
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteReminder(rem.id)}
                        aria-label={`Delete ${rem.title}`}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: SUBSCRIPTION DETECTOR & INDIA TAX HELPER */}
      {subTab === 'subs_tax' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Subscription Detector */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {copy.budgets.subscriptions}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Auto-detected from repeating charges across months.
                </p>
              </div>
              <span className="num text-sm font-semibold text-slate-900 dark:text-slate-100">
                {formatINR(
                  subscriptions.reduce((s, x) => s + x.yearlyCost, 0),
                  hideAmounts
                )}
                /yr
              </span>
            </div>

            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {subscriptions.length === 0 ? (
                <p className="py-6 text-xs text-slate-500">No recurring subscriptions detected yet.</p>
              ) : (
                subscriptions.map((sub) => (
                  <div key={sub.merchant} className="flex items-center justify-between py-3.5">
                    <div>
                      <p className="flex items-center gap-1.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                        <Repeat className="h-3.5 w-3.5 text-slate-400" />
                        {sub.merchant}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatINR(sub.monthlyAmount, hideAmounts)}/month · Seen {sub.occurrences}x
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="num text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {formatINR(sub.yearlyCost, hideAmounts)}/yr
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          onAddReminder({
                            title: `Review / Cancel ${sub.merchant}`,
                            amount: sub.monthlyAmount,
                            dueDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
                            repeatRule: 'once',
                            categoryId: sub.categoryId,
                            status: 'upcoming',
                          })
                        }
                        className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                      >
                        Remind to review
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* India Tax Helper (80C, 80D, HRA) */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#111827]">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.budgets.taxHelper}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Tag any transaction with 80C, 80D, or HRA to build your ITR summary automatically.
            </p>

            <div className="mt-5 space-y-5">
              {[
                { label: 'Section 80C (ELSS, PPF, EPF)', spent: taxTotals['80C'], cap: 150000 },
                { label: 'Section 80D (Health Insurance)', spent: taxTotals['80D'], cap: 25000 },
                { label: 'HRA Rent Receipts Logged', spent: taxTotals.HRA, cap: 180000 },
              ].map((item) => {
                const pct = Math.min(100, Math.round((item.spent / item.cap) * 100));
                return (
                  <div key={item.label}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {item.label}
                      </span>
                      <span className="num text-slate-600 dark:text-slate-400">
                        {formatINR(item.spent, hideAmounts)} / {formatINR(item.cap, hideAmounts)} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
