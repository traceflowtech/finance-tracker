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
  ChevronRight,
  Landmark,
  MessageSquareText,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { computeDashboardMetrics, generateAlerts } from '../lib/analytics';
import { getCategoryVisual } from '../lib/categoryIcons';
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

  const clampedRatio = Math.min(100, Math.max(0, metrics.budgetRatio));
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - clampedRatio / 100);

  const budgetStatus =
    metrics.budgetRatio >= 100
      ? {
          label: copy.home.statusOver,
          heroTone: 'text-red-300',
          bar: 'bg-red-400',
          ringStroke: '#F87171',
        }
      : metrics.budgetRatio >= 80
        ? {
            label: copy.home.statusCaution,
            heroTone: 'text-amber-300',
            bar: 'bg-amber-400',
            ringStroke: '#FBBF24',
          }
        : {
            label: copy.home.statusSafe,
            heroTone: 'text-emerald-300',
            bar: 'bg-emerald-400',
            ringStroke: '#34D399',
          };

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

  const hasChartData = metrics.monthSpend > 0 || metrics.prevMonthSpend > 0;

  return (
    <div className="space-y-5 lg:space-y-6">
      {/* Native Fintech Hero Balance Card */}
      <section className="rounded-3xl bg-[#0B231E] p-5 text-white shadow-sm sm:p-6 dark:border dark:border-emerald-900/50 dark:bg-[#0D211D]">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-emerald-100/75 sm:text-sm">
              {copy.home.safeToSpendToday}
            </p>
            <h2 className="num mt-1.5 text-3xl font-bold tracking-tight text-white sm:text-5xl">
              {formatINR(metrics.safeToSpendToday, hideAmounts)}
            </h2>
            <p className={`mt-1.5 text-xs font-semibold sm:text-sm ${budgetStatus.heroTone}`}>
              {budgetStatus.label} · {metrics.daysLeft} {copy.home.daysLeft}
            </p>
          </div>

          {/* Budget Ring Gauge */}
          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center sm:h-[72px] sm:w-[72px]">
            <svg className="-rotate-90 h-full w-full" viewBox="0 0 64 64" aria-hidden="true">
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="5"
              />
              <circle
                cx="32"
                cy="32"
                r={ringRadius}
                fill="none"
                stroke={budgetStatus.ringStroke}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
              />
            </svg>
            <span className="num absolute text-xs font-bold text-white">
              {Math.round(metrics.budgetRatio)}%
            </span>
          </div>
        </div>

        {/* Spent Today & Net Worth Summary Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 sm:flex sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <div>
              <p className="text-[11px] text-emerald-100/65">{copy.home.spentToday}</p>
              <p className="num text-sm font-semibold text-white sm:text-base">
                {formatINR(metrics.todaySpend, hideAmounts)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-emerald-100/65">Net Worth</p>
              <p className="num text-sm font-semibold text-white sm:text-base">
                {formatINR(metrics.netWorth, hideAmounts)}
              </p>
            </div>
          </div>

          {/* Desktop Action Buttons */}
          <div className="hidden items-center gap-2.5 lg:flex">
            <button
              type="button"
              onClick={() => onNavigate('capture')}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/15 whitespace-nowrap shrink-0"
            >
              <MessageSquareText className="h-4 w-4" />
              Parse Bank SMS
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ai')}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0"
            >
              {copy.home.openAi}
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Monthly Budget Bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-[11px] text-emerald-100/75">
            <span>{copy.home.monthlyProgress}</span>
            <span className="num font-medium text-white">
              {formatINR(metrics.monthSpend, hideAmounts)} / {formatINR(metrics.totalBudget, hideAmounts)}
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className={`h-full rounded-full transition-all duration-300 ${budgetStatus.bar}`}
              style={{ width: `${clampedRatio}%` }}
            />
          </div>
        </div>
      </section>

      {/* Mobile Native Quick-Action Icon Strip (1-tap access to secondary screens) */}
      <section className="grid grid-cols-4 gap-2.5 lg:hidden" aria-label="Quick actions">
        <button
          type="button"
          onClick={() => onNavigate('capture')}
          className="flex flex-col items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-white px-2 py-3 text-center transition-transform active:scale-95 dark:border-slate-800 dark:bg-[#111827]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
            <MessageSquareText className="h-5 w-5" />
          </span>
          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            SMS / CSV
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('accounts')}
          className="flex flex-col items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-white px-2 py-3 text-center transition-transform active:scale-95 dark:border-slate-800 dark:bg-[#111827]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
            <Landmark className="h-5 w-5" />
          </span>
          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            Accounts
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ai')}
          className="flex flex-col items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-white px-2 py-3 text-center transition-transform active:scale-95 dark:border-slate-800 dark:bg-[#111827]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            Ask AI
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenQuickAdd}
          className="flex flex-col items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-white px-2 py-3 text-center transition-transform active:scale-95 dark:border-slate-800 dark:bg-[#111827]"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100">
            <Plus className="h-5 w-5" />
          </span>
          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
            Add Entry
          </span>
        </button>
      </section>

      {/* 2x2 Mobile Metric Grid / 4-Column Desktop KPI Strip */}
      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4 lg:gap-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-[11px] font-medium text-slate-500 sm:text-xs dark:text-slate-400">
            {copy.home.monthSpent}
          </p>
          <p className="num mt-1.5 text-lg font-bold text-slate-900 sm:text-2xl dark:text-slate-50">
            {formatINR(metrics.monthSpend, hideAmounts)}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
            Last mo: <span className="num">{formatINR(metrics.prevMonthSpend, hideAmounts)}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#111827]">
          <p className="text-[11px] font-medium text-slate-500 sm:text-xs dark:text-slate-400">
            {copy.home.remainingBudget}
          </p>
          <p
            className={`num mt-1.5 text-lg font-bold sm:text-2xl ${
              metrics.remainingBudget < 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {formatINR(metrics.remainingBudget, hideAmounts)}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
            Income: <span className="num">{formatINR(metrics.monthIncome, hideAmounts)}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('budgets')}
          className="rounded-2xl border border-slate-200/80 bg-white p-4 text-left transition-transform active:scale-[0.98] hover:border-slate-300 sm:p-5 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-slate-700"
        >
          <p className="text-[11px] font-medium text-slate-500 sm:text-xs dark:text-slate-400">
            {copy.home.upcomingBills}
          </p>
          <p className="num mt-1.5 text-lg font-bold text-slate-900 sm:text-2xl dark:text-slate-50">
            {formatINR(metrics.upcomingBills7d, hideAmounts)}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
            {upcomingReminders.length} due this cycle
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('people')}
          className="rounded-2xl border border-slate-200/80 bg-white p-4 text-left transition-transform active:scale-[0.98] hover:border-slate-300 sm:p-5 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-slate-700"
        >
          <p className="text-[11px] font-medium text-slate-500 sm:text-xs dark:text-slate-400">
            {copy.home.netIou}
          </p>
          <p
            className={`num mt-1.5 text-lg font-bold sm:text-2xl ${
              metrics.netIou >= 0
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {formatINR(metrics.netIou, hideAmounts, true)}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
            In <span className="num">{formatINR(metrics.totalLentOpen, hideAmounts)}</span> · Out{' '}
            <span className="num">{formatINR(metrics.totalBorrowedOpen, hideAmounts)}</span>
          </p>
        </button>
      </section>

      {/* Recent Transactions & Alerts/Bills (Placed higher for mobile scannability on small screens) */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Recent Transactions */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 sm:text-base dark:text-slate-100">
                {copy.home.recentTransactions}
              </h3>
              {metrics.reviewCount > 0 && (
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  {metrics.reviewCount} awaiting review
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400 whitespace-nowrap shrink-0"
            >
              {copy.home.viewAll}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentTxs.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                No transactions logged yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Tap + below to add an expense, or paste a bank SMS to test auto-parsing.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenQuickAdd}
                  className="min-h-[44px] rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white active:scale-[0.98] hover:bg-emerald-700"
                >
                  Log First Expense
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('capture')}
                  className="min-h-[44px] rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-700 active:scale-[0.98] dark:border-slate-700 dark:text-slate-200"
                >
                  Parse Bank SMS
                </button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {recentTxs.map((tx) => {
                const visual = getCategoryVisual(tx.categoryId, tx.type);
                const CatIcon = visual.icon;
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => onNavigate('transactions')}
                    className="flex min-h-[62px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors active:bg-slate-50 hover:bg-slate-50/70 sm:px-5 dark:active:bg-slate-800/60 dark:hover:bg-slate-800/40"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${visual.bg} ${visual.fg}`}
                      >
                        <CatIcon className="h-[18px] w-[18px]" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {tx.merchant}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                          {catName(tx.categoryId)} · {accLabel(tx.accountId)} · {formatShortDate(tx.date)}
                          {formatTime(tx.date) ? ` ${formatTime(tx.date)}` : ''}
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
                        <p className="text-[10px] font-medium uppercase text-slate-400">{tx.source}</p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-300 dark:text-slate-600" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Smart Alerts & Upcoming Bills */}
        <div className="space-y-5 lg:col-span-5 lg:space-y-6">
          {/* Smart Alerts */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#111827]">
            <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 sm:text-base dark:text-slate-100">
                {copy.home.alertsTitle}
              </h3>
            </div>
            {alerts.length === 0 ? (
              <p className="px-4 py-5 text-xs text-slate-500 sm:px-5 sm:text-sm dark:text-slate-400">
                {copy.home.noAlerts}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {alerts.slice(0, 4).map((alert) => (
                  <div key={alert.id} className="flex items-start justify-between gap-3 px-4 py-3.5 sm:px-5">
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
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {alert.title}
                        </p>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {alert.detail}
                      </p>
                      {alert.actionTab && (
                        <button
                          type="button"
                          onClick={() => onNavigate(alert.actionTab!)}
                          className="mt-1.5 min-h-[32px] text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                        >
                          Inspect
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDismissAlert(alert.id)}
                      aria-label="Dismiss alert"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Bills */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 sm:text-base dark:text-slate-100">
                {copy.budgets.reminders}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('budgets')}
                className="min-h-[32px] text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
              >
                Manage
              </button>
            </div>
            {upcomingReminders.length === 0 ? (
              <p className="px-4 py-5 text-xs text-slate-500 sm:px-5 sm:text-sm dark:text-slate-400">
                No upcoming bills due right now.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {upcomingReminders.map((rem) => (
                  <div key={rem.id} className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3 sm:px-5">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {rem.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Due {formatShortDate(rem.dueDate)} · {rem.repeatRule}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="num text-sm font-bold text-slate-900 dark:text-slate-100">
                        {formatINR(rem.amount, hideAmounts)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onMarkReminderPaid(rem.id)}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 active:scale-95 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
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

      {/* Spending Analytics Charts */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6 items-stretch">
        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 sm:text-base dark:text-slate-100">
                {copy.home.dailyTrend}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Outflow pace across {metrics.currentMonth}
              </p>
            </div>
            <span className="num text-xs font-medium text-slate-500 dark:text-slate-400">
              Avg {formatINR(metrics.monthSpend / Math.max(1, metrics.currentDayNum), hideAmounts)}/d
            </span>
          </div>
          {!hasChartData ? (
            <div className="flex h-44 items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-400 dark:bg-slate-900/50">
              Spending trend appears after your first expense
            </div>
          ) : (
            <div className="h-48 w-full sm:h-56">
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
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => (hideAmounts ? '•' : `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`)}
                  />
                  <Tooltip
                    formatter={(value) => [formatINR(Number(value ?? 0), hideAmounts), 'Spent']}
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #E2E8F0',
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="spend"
                    stroke="#059669"
                    strokeWidth={2.2}
                    fill="url(#kaasuSpendFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#111827]">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 sm:text-base dark:text-slate-100">
                {copy.home.monthComparison}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {metrics.currentMonth} vs {metrics.prevMonth}
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span>This mo</span>
              <span>·</span>
              <span>Last mo</span>
            </div>
          </div>
          {!hasChartData ? (
            <div className="flex h-44 items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-400 dark:bg-slate-900/50">
              Category comparison builds as transactions come in
            </div>
          ) : (
            <div className="h-48 w-full sm:h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.comparisonData} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => (hideAmounts ? '•' : `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`)}
                  />
                  <Tooltip
                    formatter={(value, name) => [
                      formatINR(Number(value ?? 0), hideAmounts),
                      name === 'thisMonth' ? 'This month' : 'Last month',
                    ]}
                    contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0', fontSize: 12 }}
                  />
                  <Bar dataKey="lastMonth" fill="#CBD5E1" radius={[6, 6, 0, 0]} maxBarSize={22} />
                  <Bar dataKey="thisMonth" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
