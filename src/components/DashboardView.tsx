import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  MessageSquareText,
  X,
} from 'lucide-react';
import { computeDashboardMetrics, generateAlerts } from '../lib/analytics';
import { formatINR, formatShortDate, formatTime, getCopy } from '../lib/i18n';
import type { FinanceState, NavTab } from '../types/finance';

interface DashboardViewProps {
  state: FinanceState;
  onNavigate: (tab: NavTab) => void;
  onDismissAlert: (id: string) => void;
  onMarkReminderPaid: (id: string) => void;
  onOpenQuickAdd: () => void;
}

export function DashboardView({
  state,
  onNavigate,
  onDismissAlert,
  onMarkReminderPaid,
  onOpenQuickAdd,
}: DashboardViewProps) {
  const { language, hideAmounts } = state.profile;
  const copy = getCopy(language);
  const metrics = useMemo(() => computeDashboardMetrics(state), [state]);
  const alerts = useMemo(() => generateAlerts(state), [state]);

  const budgetStatus =
    metrics.budgetRatio >= 100
      ? { label: copy.home.statusOver, tone: 'text-red-600 dark:text-red-400', bar: 'bg-red-600 dark:bg-red-500' }
      : metrics.budgetRatio >= 80
        ? { label: copy.home.statusCaution, tone: 'text-amber-600 dark:text-amber-400', bar: 'bg-amber-500' }
        : { label: copy.home.statusSafe, tone: 'text-emerald-700 dark:text-emerald-400', bar: 'bg-emerald-600 dark:bg-emerald-500' };

  const recentTxs = state.transactions.slice(0, 6);
  const upcomingReminders = state.reminders
    .filter((r) => r.status !== 'paid')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 4);

  const catName = (id: string) => {
    const c = state.categories.find((cat) => cat.id === id);
    if (!c) return 'Others';
    return language === 'ml' ? c.mlName : c.name;
  };

  const accLabel = (id: string) => {
    const a = state.accounts.find((acc) => acc.id === id);
    return a ? `${a.name.split(' ')[0]} ·${a.last4}` : '';
  };

  return (
    <div className="space-y-6">
      {/* Dominant Focal Anchor: Safe-to-Spend Today & Monthly Budget Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              {copy.home.safeToSpendToday}
            </p>
            <div className="mt-2 flex flex-wrap items-baseline gap-4">
              <h2 className="num text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl dark:text-slate-50">
                {formatINR(metrics.safeToSpendToday, hideAmounts)}
              </h2>
              <span className={`text-sm font-semibold ${budgetStatus.tone}`}>
                {budgetStatus.label} · {metrics.daysLeft} {copy.home.daysLeft}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {copy.home.spentToday}:{' '}
              <span className="num font-medium text-slate-800 dark:text-slate-200">
                {formatINR(metrics.todaySpend, hideAmounts)}
              </span>
              <span className="mx-2 text-slate-300 dark:text-slate-700">·</span>
              Net worth:{' '}
              <span className="num font-medium text-slate-800 dark:text-slate-200">
                {formatINR(metrics.netWorth, hideAmounts)}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('capture')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <MessageSquareText className="h-4 w-4" />
              Parse Bank SMS
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ai')}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              {copy.home.openAi}
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Monthly Budget Progress Bar */}
        <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
            <span>{copy.home.monthlyProgress}</span>
            <span className="num">
              {formatINR(metrics.monthSpend, hideAmounts)} / {formatINR(metrics.totalBudget, hideAmounts)} ({Math.round(metrics.budgetRatio)}%)
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-300 ${budgetStatus.bar}`}
              style={{ width: `${Math.min(100, Math.max(0, metrics.budgetRatio))}%` }}
            />
          </div>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{copy.home.monthSpent}</p>
          <p className="num mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-50">
            {formatINR(metrics.monthSpend, hideAmounts)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Last month: <span className="num">{formatINR(metrics.prevMonthSpend, hideAmounts)}</span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{copy.home.remainingBudget}</p>
          <p
            className={`num mt-2 text-2xl font-semibold ${
              metrics.remainingBudget < 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {formatINR(metrics.remainingBudget, hideAmounts)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Income logged: <span className="num">{formatINR(metrics.monthIncome, hideAmounts)}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('budgets')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-slate-700"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{copy.home.upcomingBills}</p>
          <p className="num mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-50">
            {formatINR(metrics.upcomingBills7d, hideAmounts)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {upcomingReminders.length} unpaid due this cycle
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('people')}
          className="rounded-xl border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-slate-700"
        >
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{copy.home.netIou}</p>
          <p
            className={`num mt-2 text-2xl font-semibold ${
              metrics.netIou >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatINR(metrics.netIou, hideAmounts, true)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {copy.home.owedToYou}: <span className="num">{formatINR(metrics.totalLentOpen, hideAmounts)}</span> ·{' '}
            {copy.home.youOwe}: <span className="num">{formatINR(metrics.totalBorrowedOpen, hideAmounts)}</span>
          </p>
        </button>
      </section>

      {/* Charts Row: Daily Spend Trend + Month vs Last Month */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-stretch">
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.home.dailyTrend}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Daily outflow pace across {metrics.currentMonth}
              </p>
            </div>
            <span className="num text-xs text-slate-500 dark:text-slate-400">
              Avg {formatINR(metrics.monthSpend / Math.max(1, metrics.currentDayNum), hideAmounts)}/day
            </span>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={metrics.dailyTrend} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="kaasuSpendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => (hideAmounts ? '•' : `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`)} />
                <Tooltip
                  formatter={(value) => [formatINR(Number(value ?? 0), hideAmounts), 'Spent']}
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #E2E8F0',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="spend"
                  stroke="#059669"
                  strokeWidth={2}
                  fill="url(#kaasuSpendFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.home.monthComparison}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {metrics.currentMonth} compared against {metrics.prevMonth}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span>This month</span>
              <span>·</span>
              <span>Last month</span>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.comparisonData} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} tickFormatter={(v) => (hideAmounts ? '•' : `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`)} />
                <Tooltip
                  formatter={(value, name) => [
                    formatINR(Number(value ?? 0), hideAmounts),
                    name === 'thisMonth' ? 'This month' : 'Last month',
                  ]}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Bar dataKey="lastMonth" fill="#CBD5E1" radius={[4, 4, 0, 0]} maxBarSize={22} />
                <Bar dataKey="thisMonth" fill="#059669" radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Bottom Split: Recent Transactions + Alerts & Upcoming Bills */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Transactions */}
        <div className="rounded-xl border border-slate-200 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.home.recentTransactions}
              </h3>
              {metrics.reviewCount > 0 && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  {metrics.reviewCount} items awaiting category review
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400 whitespace-nowrap shrink-0"
            >
              {copy.home.viewAll}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentTxs.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">No transactions yet.</p>
              <button
                type="button"
                onClick={onOpenQuickAdd}
                className="mt-3 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Log First Expense
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentTxs.map((tx) => (
                <div
                  key={tx.id}
                  onClick={() => onNavigate('transactions')}
                  className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {tx.merchant}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                      {catName(tx.categoryId)} · {accLabel(tx.accountId)} · {formatShortDate(tx.date)}
                      {formatTime(tx.date) ? ` ${formatTime(tx.date)}` : ''}
                      {tx.needsReview ? ' · Review needed' : ''}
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
                    <p className="text-[11px] text-slate-400 uppercase">{tx.source}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Smart Alerts & Upcoming Bills */}
        <div className="space-y-6 lg:col-span-5">
          {/* Smart Alerts */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
            <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.home.alertsTitle}
              </h3>
            </div>
            {alerts.length === 0 ? (
              <p className="px-5 py-6 text-sm text-slate-500 dark:text-slate-400">
                {copy.home.noAlerts}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {alerts.slice(0, 4).map((alert) => (
                  <div key={alert.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <AlertTriangle
                          className={`h-3.5 w-3.5 shrink-0 ${
                            alert.severity === 'critical'
                              ? 'text-red-600 dark:text-red-400'
                              : alert.severity === 'warning'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-500'
                          }`}
                        />
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {alert.title}
                        </p>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{alert.detail}</p>
                      {alert.actionTab && (
                        <button
                          type="button"
                          onClick={() => onNavigate(alert.actionTab!)}
                          className="mt-1.5 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                        >
                          Inspect
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDismissAlert(alert.id)}
                      aria-label="Dismiss alert"
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Bills */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.budgets.reminders}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('budgets')}
                className="text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
              >
                Manage
              </button>
            </div>
            {upcomingReminders.length === 0 ? (
              <p className="px-5 py-6 text-sm text-slate-500 dark:text-slate-400">
                All bills for this cycle are paid.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingReminders.map((rem) => (
                  <div key={rem.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {rem.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Due {formatShortDate(rem.dueDate)} · {rem.repeatRule}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="num text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {formatINR(rem.amount, hideAmounts)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onMarkReminderPaid(rem.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        Paid
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
