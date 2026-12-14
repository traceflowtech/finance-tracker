import type {
  CashFlowPoint,
  DetectedSubscription,
  FinanceAlert,
  FinanceState,
  FinancialHealthBreakdown,
  IouEntry,
  Transaction,
} from '../types/finance';

export const REFERENCE_TODAY = '2026-12-13';

export function getReferenceDate(): Date {
  // Align with current local clock if >= 2026-12-13 else use today's real date
  const now = new Date();
  return now;
}

export function getMonthKey(isoDate: string): string {
  return isoDate.slice(0, 7); // YYYY-MM
}

export function getCurrentMonthKey(transactions: Transaction[]): string {
  const nowKey = new Date().toISOString().slice(0, 7);
  const hasCurrent = transactions.some((t) => t.date.startsWith(nowKey));
  if (hasCurrent) return nowKey;
  // Fallback to latest transaction month
  const sorted = [...transactions].sort((a, b) => b.date.localeCompare(a.date));
  return sorted[0]?.date.slice(0, 7) ?? nowKey;
}

export function getPreviousMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const prev = new Date(y, m - 2, 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
}

export function filterTransactionsByProfile(
  transactions: Transaction[],
  mode: FinanceState['profile']['profileMode']
): Transaction[] {
  if (mode === 'all') return transactions;
  if (mode === 'business') return transactions.filter((t) => Boolean(t.isBusiness));
  return transactions.filter((t) => !t.isBusiness);
}

export function getIouRemaining(iou: IouEntry): number {
  if (iou.status === 'settled') return 0;
  const paid = iou.payments.reduce((sum, p) => sum + p.amount, 0);
  return Math.max(0, iou.amount - paid);
}

export function computeDashboardMetrics(state: FinanceState) {
  const txs = filterTransactionsByProfile(state.transactions, state.profile.profileMode);
  const currentMonth = getCurrentMonthKey(txs);
  const prevMonth = getPreviousMonthKey(currentMonth);

  const todayDateStr = new Date().toISOString().slice(0, 10);
  const latestDay = txs.some((t) => t.date.startsWith(todayDateStr))
    ? todayDateStr
    : [...txs].sort((a, b) => b.date.localeCompare(a.date))[0]?.date.slice(0, 10) ?? todayDateStr;

  const currentMonthTxs = txs.filter((t) => t.date.startsWith(currentMonth));
  const prevMonthTxs = txs.filter((t) => t.date.startsWith(prevMonth));

  const monthSpend = currentMonthTxs
    .filter((t) => t.type === 'debit')
    .reduce((s, t) => s + t.amount, 0);

  const monthIncome = currentMonthTxs
    .filter((t) => t.type === 'credit')
    .reduce((s, t) => s + t.amount, 0);

  const prevMonthSpend = prevMonthTxs
    .filter((t) => t.type === 'debit')
    .reduce((s, t) => s + t.amount, 0);

  const todaySpend = txs
    .filter((t) => t.type === 'debit' && t.date.startsWith(latestDay))
    .reduce((s, t) => s + t.amount, 0);

  const [year, month] = currentMonth.split('-').map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const currentDayNum = Number(latestDay.slice(8, 10)) || 13;
  const daysLeft = Math.max(1, daysInMonth - currentDayNum + 1);

  const upcomingUnpaidBills = state.reminders
    .filter((r) => r.status !== 'paid' && r.dueDate.startsWith(currentMonth))
    .reduce((s, r) => s + r.amount, 0);

  const upcomingBills7d = state.reminders
    .filter((r) => {
      if (r.status === 'paid') return false;
      const diff = (new Date(r.dueDate).getTime() - new Date(latestDay).getTime()) / (1000 * 60 * 60 * 24);
      return diff >= -7 && diff <= 7;
    })
    .reduce((s, r) => s + r.amount, 0);

  const totalBudget = state.profile.overallMonthlyBudget;
  const remainingBudget = totalBudget - monthSpend;
  const disposableAfterBills = Math.max(0, remainingBudget - Math.min(upcomingUnpaidBills, Math.max(0, remainingBudget * 0.5)));
  const safeToSpendToday = Math.max(0, Math.round(disposableAfterBills / daysLeft));

  const budgetRatio = totalBudget > 0 ? (monthSpend / totalBudget) * 100 : 0;

  // IOUs
  const totalLentOpen = state.ious
    .filter((i) => i.direction === 'lent')
    .reduce((s, i) => s + getIouRemaining(i), 0);
  const totalBorrowedOpen = state.ious
    .filter((i) => i.direction === 'borrowed')
    .reduce((s, i) => s + getIouRemaining(i), 0);
  const netIou = totalLentOpen - totalBorrowedOpen;

  // Net Worth
  const totalAssets =
    state.accounts.filter((a) => a.currentBalance > 0).reduce((s, a) => s + a.currentBalance, 0) +
    totalLentOpen +
    state.goals.reduce((s, g) => s + g.savedAmount, 0);
  const totalLiabilities =
    state.accounts.filter((a) => a.currentBalance < 0).reduce((s, a) => s + Math.abs(a.currentBalance), 0) +
    totalBorrowedOpen;
  const netWorth = totalAssets - totalLiabilities;

  // Category spend map
  const spendByCategory: Record<string, number> = {};
  const prevSpendByCategory: Record<string, number> = {};
  for (const t of currentMonthTxs) {
    if (t.type === 'debit') {
      spendByCategory[t.categoryId] = (spendByCategory[t.categoryId] || 0) + t.amount;
    }
  }
  for (const t of prevMonthTxs) {
    if (t.type === 'debit') {
      prevSpendByCategory[t.categoryId] = (prevSpendByCategory[t.categoryId] || 0) + t.amount;
    }
  }

  // Daily trend for current month (days 1..currentDayNum)
  const dailyTrend: { day: string; date: string; spend: number }[] = [];
  for (let d = 1; d <= currentDayNum; d++) {
    const dayStr = `${currentMonth}-${String(d).padStart(2, '0')}`;
    const dayTotal = currentMonthTxs
      .filter((t) => t.type === 'debit' && t.date.startsWith(dayStr))
      .reduce((s, t) => s + t.amount, 0);
    dailyTrend.push({ day: `${d} ${new Date(year, month - 1, d).toLocaleDateString('en-IN', { month: 'short' })}`, date: dayStr, spend: dayTotal });
  }

  // Month vs Last Month by top categories
  const comparisonData = state.categories
    .filter((c) => c.type === 'expense')
    .map((c) => ({
      categoryId: c.id,
      name: c.name.split(' ')[0],
      fullName: c.name,
      color: c.color,
      thisMonth: spendByCategory[c.id] || 0,
      lastMonth: prevSpendByCategory[c.id] || 0,
    }))
    .filter((row) => row.thisMonth > 0 || row.lastMonth > 0)
    .sort((a, b) => b.thisMonth - a.thisMonth)
    .slice(0, 6);

  const reviewCount = txs.filter((t) => t.needsReview).length;

  return {
    currentMonth,
    prevMonth,
    latestDay,
    daysInMonth,
    currentDayNum,
    daysLeft,
    monthSpend,
    monthIncome,
    prevMonthSpend,
    todaySpend,
    totalBudget,
    remainingBudget,
    budgetRatio,
    safeToSpendToday,
    upcomingUnpaidBills,
    upcomingBills7d,
    totalLentOpen,
    totalBorrowedOpen,
    netIou,
    totalAssets,
    totalLiabilities,
    netWorth,
    spendByCategory,
    prevSpendByCategory,
    dailyTrend,
    comparisonData,
    reviewCount,
  };
}

export function detectSubscriptions(transactions: Transaction[]): DetectedSubscription[] {
  const byMerchant = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    if (tx.type !== 'debit') continue;
    const key = tx.merchant.trim().toLowerCase();
    const list = byMerchant.get(key) ?? [];
    list.push(tx);
    byMerchant.set(key, list);
  }

  const subs: DetectedSubscription[] = [];
  for (const [, list] of byMerchant) {
    const isMarkedSub = list.some((t) => t.categoryId === 'subscriptions' || t.isRecurring);
    const months = new Set(list.map((t) => t.date.slice(0, 7)));
    if ((months.size >= 2 && list.some((t) => t.categoryId !== 'rent')) || (isMarkedSub && list.some((t) => t.categoryId === 'subscriptions'))) {
      const sorted = [...list].sort((a, b) => b.date.localeCompare(a.date));
      const latest = sorted[0];
      if (latest.categoryId === 'rent' || latest.categoryId === 'family') continue;
      const avg = Math.round(list.reduce((s, t) => s + t.amount, 0) / list.length);
      subs.push({
        merchant: latest.merchant,
        categoryId: latest.categoryId,
        monthlyAmount: avg,
        yearlyCost: avg * 12,
        occurrences: list.length,
        lastDate: latest.date,
      });
    }
  }
  return subs.sort((a, b) => b.yearlyCost - a.yearlyCost);
}

export function generateAlerts(state: FinanceState): FinanceAlert[] {
  const metrics = computeDashboardMetrics(state);
  const alerts: FinanceAlert[] = [];

  // 1. Category budget thresholds (50%, 80%, 100%)
  for (const budget of state.budgets) {
    if (budget.period !== 'monthly' || !budget.categoryId) continue;
    const spent = metrics.spendByCategory[budget.categoryId] || 0;
    const effectiveLimit = budget.amount + (budget.rollover ? budget.rolloverAmount : 0);
    if (effectiveLimit <= 0) continue;
    const pct = Math.round((spent / effectiveLimit) * 100);
    if (pct >= 100) {
      alerts.push({
        id: `alert-budget-100-${budget.id}`,
        severity: 'critical',
        type: 'budget',
        title: `${budget.name} budget exceeded (${pct}%)`,
        detail: `Spent ₹${spent.toLocaleString('en-IN')} of ₹${effectiveLimit.toLocaleString('en-IN')} limit.`,
        actionTab: 'budgets',
      });
    } else if (pct >= 80) {
      alerts.push({
        id: `alert-budget-80-${budget.id}`,
        severity: 'warning',
        type: 'budget',
        title: `${budget.name} at ${pct}% of monthly budget`,
        detail: `₹${Math.max(0, effectiveLimit - spent).toLocaleString('en-IN')} left for the rest of the month.`,
        actionTab: 'budgets',
      });
    }
  }

  // 2. Unusual spend / Z-score anomaly
  const debits = state.transactions.filter((t) => t.type === 'debit' && t.categoryId !== 'rent');
  const byCat = new Map<string, number[]>();
  for (const d of debits) {
    const arr = byCat.get(d.categoryId) ?? [];
    arr.push(d.amount);
    byCat.set(d.categoryId, arr);
  }
  for (const tx of debits.filter((t) => t.date.startsWith(metrics.currentMonth))) {
    const vals = byCat.get(tx.categoryId) ?? [];
    if (vals.length >= 2) {
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      if (tx.amount >= mean * 1.9 && tx.amount >= 2500) {
        alerts.push({
          id: `alert-anomaly-${tx.id}`,
          severity: 'warning',
          type: 'anomaly',
          title: `Unusual spend at ${tx.merchant}`,
          detail: `₹${tx.amount.toLocaleString('en-IN')} is ${Math.round(tx.amount / mean)}x higher than your usual average in this category.`,
          actionTab: 'transactions',
        });
      }
    }
  }

  // 3. Low balance alert
  for (const acc of state.accounts) {
    if (acc.type === 'bank' && acc.currentBalance < state.profile.lowBalanceThreshold) {
      alerts.push({
        id: `alert-lowbal-${acc.id}`,
        severity: 'critical',
        type: 'low_balance',
        title: `Low balance on ${acc.name}`,
        detail: `Current balance ₹${acc.currentBalance.toLocaleString('en-IN')} is below your ₹${state.profile.lowBalanceThreshold.toLocaleString('en-IN')} alert threshold.`,
        actionTab: 'accounts',
      });
    }
  }

  // 4. Upcoming / Overdue bills within 5 days
  for (const rem of state.reminders) {
    if (rem.status === 'paid') continue;
    const diff = Math.round((new Date(rem.dueDate).getTime() - new Date(metrics.latestDay).getTime()) / (1000 * 60 * 60 * 24));
    if (diff <= 5) {
      alerts.push({
        id: `alert-rem-${rem.id}`,
        severity: diff < 0 ? 'critical' : 'warning',
        type: 'reminder',
        title: diff < 0 ? `Overdue bill: ${rem.title}` : `Due in ${diff === 0 ? 'today' : `${diff}d`}: ${rem.title}`,
        detail: `₹${rem.amount.toLocaleString('en-IN')} due on ${rem.dueDate}.`,
        actionTab: 'budgets',
      });
    }
  }

  // 5. Overdue IOUs
  for (const iou of state.ious) {
    const rem = getIouRemaining(iou);
    if (rem <= 0) continue;
    if (iou.dueDate < metrics.latestDay) {
      const person = state.people.find((p) => p.id === iou.personId);
      alerts.push({
        id: `alert-iou-${iou.id}`,
        severity: 'info',
        type: 'iou',
        title: `${person?.name ?? 'Contact'} IOU past due date`,
        detail:
          iou.direction === 'lent'
            ? `₹${rem.toLocaleString('en-IN')} owed to you since ${iou.dueDate}.`
            : `You owe ₹${rem.toLocaleString('en-IN')} (due ${iou.dueDate}).`,
        actionTab: 'people',
      });
    }
  }

  return alerts.filter((a) => !state.dismissedAlertIds.includes(a.id));
}

export function buildCashFlowForecast(state: FinanceState, horizonDays: 30 | 60 | 90): {
  points: CashFlowPoint[];
  projectedMonthEndSpend: number;
  projectedMonthEndBalance: number;
  averageDailyDiscretionary: number;
} {
  const metrics = computeDashboardMetrics(state);
  const liquidCash = state.accounts
    .filter((a) => a.type === 'bank' || a.type === 'cash' || a.type === 'wallet')
    .reduce((s, a) => s + a.currentBalance, 0);

  // Average daily discretionary spend (excluding rent)
  const discretionaryMonth = state.transactions
    .filter((t) => t.type === 'debit' && t.date.startsWith(metrics.currentMonth) && t.categoryId !== 'rent')
    .reduce((s, t) => s + t.amount, 0);
  const averageDailyDiscretionary = Math.max(
    450,
    Math.round(discretionaryMonth / Math.max(1, metrics.currentDayNum))
  );

  const projectedMonthEndSpend =
    metrics.monthSpend +
    averageDailyDiscretionary * Math.max(0, metrics.daysLeft - 1) +
    metrics.upcomingUnpaidBills;

  const startDate = new Date(metrics.latestDay);
  const points: CashFlowPoint[] = [];
  let running = liquidCash;

  for (let i = 0; i <= horizonDays; i += 3) {
    const d = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
    const iso = d.toISOString().slice(0, 10);
    const dayOfMonth = d.getDate();

    let periodIncome = 0;
    let periodBills = 0;

    if (i > 0) {
      // 3-day window events
      for (let step = 1; step <= 3; step++) {
        const sd = new Date(startDate.getTime() + (i - 3 + step) * 24 * 60 * 60 * 1000);
        const sDay = sd.getDate();
        // Salary on 1st of month
        if (sDay === 1) {
          periodIncome += state.profile.monthlyIncome;
        }
        // Monthly reminders by day of month
        for (const rem of state.reminders) {
          const remDay = Number(rem.dueDate.slice(8, 10));
          if (remDay === sDay && (rem.repeatRule === 'monthly' || rem.dueDate === sd.toISOString().slice(0, 10))) {
            periodBills += rem.amount;
          }
        }
        // Daily discretionary spend
        running -= averageDailyDiscretionary;
      }
      running += periodIncome - periodBills;
    }

    points.push({
      date: iso,
      label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      projectedBalance: Math.round(running),
      expectedBills: periodBills,
      expectedIncome: periodIncome,
    });
    if (dayOfMonth === 0) break;
  }

  const monthEndIndex = Math.min(points.length - 1, Math.ceil(metrics.daysLeft / 3));
  const projectedMonthEndBalance = points[monthEndIndex]?.projectedBalance ?? Math.round(running);

  return {
    points,
    projectedMonthEndSpend: Math.round(projectedMonthEndSpend),
    projectedMonthEndBalance,
    averageDailyDiscretionary,
  };
}

export function computeFinancialHealth(state: FinanceState): FinancialHealthBreakdown {
  const metrics = computeDashboardMetrics(state);
  const income = Math.max(metrics.monthIncome, state.profile.monthlyIncome, 1);
  const savingsRatePct = Math.max(0, Math.min(100, Math.round(((income - metrics.monthSpend) / income) * 100)));

  // Budget adherence across monthly category budgets
  const monthlyBudgets = state.budgets.filter((b) => b.period === 'monthly' && b.categoryId);
  const withinBudget = monthlyBudgets.filter((b) => {
    const spent = metrics.spendByCategory[b.categoryId!] || 0;
    return spent <= b.amount + (b.rollover ? b.rolloverAmount : 0);
  }).length;
  const budgetAdherencePct = monthlyBudgets.length
    ? Math.round((withinBudget / monthlyBudgets.length) * 100)
    : 80;

  const debtRatioPct = metrics.totalAssets > 0
    ? Math.min(100, Math.round((metrics.totalLiabilities / metrics.totalAssets) * 100))
    : 0;

  const overdueReminders = state.reminders.filter(
    (r) => r.status !== 'paid' && r.dueDate < metrics.latestDay
  ).length;
  const onTimeBillsPct = state.reminders.length
    ? Math.round(((state.reminders.length - overdueReminders) / state.reminders.length) * 100)
    : 100;

  const score = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        Math.min(savingsRatePct, 40) * 0.9 + // up to 36 pts
        budgetAdherencePct * 0.28 + // up to 28 pts
        (100 - Math.min(debtRatioPct, 100)) * 0.2 + // up to 20 pts
        onTimeBillsPct * 0.16 // up to 16 pts
      )
    )
  );

  const grade = score >= 75 ? 'Strong' : score >= 55 ? 'Steady' : 'Needs Focus';
  return {
    score,
    grade,
    savingsRatePct,
    budgetAdherencePct,
    debtRatioPct,
    onTimeBillsPct,
  };
}

/**
 * Builds a privacy-safe, anonymized summary strictly without raw SMS bodies,
 * phone numbers, or full account numbers before calling server-side Gemini API.
 */
export function buildAnonymizedAiSummary(state: FinanceState) {
  const metrics = computeDashboardMetrics(state);
  const subs = detectSubscriptions(state.transactions);
  const forecast = buildCashFlowForecast(state, 30);
  const health = computeFinancialHealth(state);

  const categoryTotals = state.categories
    .filter((c) => c.type === 'expense')
    .map((c) => {
      const budget = state.budgets.find((b) => b.categoryId === c.id && b.period === 'monthly');
      return {
        category: c.name,
        thisMonthInr: metrics.spendByCategory[c.id] || 0,
        lastMonthInr: metrics.prevSpendByCategory[c.id] || 0,
        monthlyBudgetInr: budget?.amount ?? 0,
      };
    })
    .filter((c) => c.thisMonthInr > 0 || c.lastMonthInr > 0 || c.monthlyBudgetInr > 0);

  // Mood / late-night impulse counts
  const currentTxs = state.transactions.filter(
    (t) => t.type === 'debit' && t.date.startsWith(metrics.currentMonth)
  );
  const lateNightSpend = currentTxs
    .filter((t) => {
      const hour = Number(t.date.slice(11, 13));
      return hour >= 22 || hour < 5;
    })
    .reduce((s, t) => s + t.amount, 0);
  const impulseSpend = currentTxs
    .filter((t) => t.mood === 'impulse')
    .reduce((s, t) => s + t.amount, 0);

  return {
    month: metrics.currentMonth,
    daysLeftInMonth: metrics.daysLeft,
    monthlyIncomeInr: metrics.monthIncome || state.profile.monthlyIncome,
    overallMonthlyBudgetInr: metrics.totalBudget,
    spentThisMonthInr: metrics.monthSpend,
    spentLastMonthInr: metrics.prevMonthSpend,
    spentTodayInr: metrics.todaySpend,
    safeToSpendTodayInr: metrics.safeToSpendToday,
    projectedMonthEndSpendInr: forecast.projectedMonthEndSpend,
    projectedMonthEndBalanceInr: forecast.projectedMonthEndBalance,
    netWorthInr: metrics.netWorth,
    totalAssetsInr: metrics.totalAssets,
    totalLiabilitiesInr: metrics.totalLiabilities,
    iousOwedToUserInr: metrics.totalLentOpen,
    iousUserOwesInr: metrics.totalBorrowedOpen,
    lateNightSpendInr: lateNightSpend,
    impulseTaggedSpendInr: impulseSpend,
    financialHealthScore: health.score,
    savingsRatePct: health.savingsRatePct,
    categories: categoryTotals,
    upcomingBills: state.reminders
      .filter((r) => r.status !== 'paid')
      .map((r) => ({ title: r.title, amountInr: r.amount, dueDate: r.dueDate })),
    goals: state.goals.map((g) => ({
      name: g.name,
      savedInr: g.savedAmount,
      targetInr: g.targetAmount,
      targetDate: g.targetDate,
    })),
    recurringSubscriptions: subs.map((s) => ({
      merchant: s.merchant,
      monthlyInr: s.monthlyAmount,
      yearlyInr: s.yearlyCost,
    })),
  };
}
