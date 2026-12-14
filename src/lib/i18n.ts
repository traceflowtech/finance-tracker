import type { Language } from '../types/finance';

export function formatINR(amount: number, hideAmounts = false, showSign = false): string {
  if (hideAmounts) return '₹ •••••';
  const abs = Math.abs(Math.round(amount));
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(abs);
  if (amount < 0) return `-₹${formatted}`;
  if (showSign && amount > 0) return `+₹${formatted}`;
  return `₹${formatted}`;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function formatFullDate(isoDate: string): string {
  if (!isoDate) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTime(isoDate: string): string {
  if (!isoDate || !isoDate.includes('T')) return '';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

const dict = {
  en: {
    appName: 'Kaasu',
    quickAdd: 'Quick Add',
    nav: {
      home: 'Home',
      transactions: 'Transactions',
      budgets: 'Budgets',
      people: 'People',
      ai: 'AI Insights',
      accounts: 'Accounts',
      capture: 'SMS & Import',
      settings: 'Settings',
    },
    home: {
      safeToSpendToday: 'Safe to spend today',
      spentToday: 'Spent today',
      monthSpent: 'Spent this month',
      remainingBudget: 'Remaining budget',
      upcomingBills: 'Upcoming bills (7d)',
      netIou: 'Net IOU balance',
      owedToYou: 'Owed to you',
      youOwe: 'You owe',
      monthlyProgress: 'Monthly budget progress',
      dailyTrend: 'Daily spend trend',
      categoryBreakdown: 'Top spending categories',
      monthComparison: 'This month vs last month',
      recentTransactions: 'Recent transactions',
      alertsTitle: 'Smart alerts',
      viewAll: 'View all',
      daysLeft: 'days left in month',
      statusSafe: 'On track',
      statusCaution: 'Watch pace',
      statusOver: 'Over budget',
      noAlerts: 'No active budget or balance alerts right now.',
      openAi: 'Ask Kaasu AI',
    },
    transactions: {
      title: 'Transactions',
      searchPlaceholder: 'Search merchant, note, tag, or UTR...',
      reviewQueue: 'Review queue',
      all: 'All',
      debit: 'Expenses',
      credit: 'Income',
      transfer: 'Transfers',
      empty: 'No matching transactions found.',
      learnRule: 'Always map merchant',
      markedReviewed: 'Reviewed',
    },
    budgets: {
      title: 'Budgets, Goals & Bills',
      categoryBudgets: 'Monthly category budgets',
      eventBudgets: 'Special event budgets',
      goals: 'Savings goals',
      reminders: 'Payment reminders',
      subscriptions: 'Detected subscriptions',
      taxHelper: 'India tax helper (80C / 80D)',
      addBudget: 'Add budget',
      addGoal: 'Add goal',
      addReminder: 'Add reminder',
    },
    people: {
      title: 'Borrowed & Lent (IOU)',
      totalLent: 'Others owe you',
      totalBorrowed: 'You owe others',
      netBalance: 'Net position',
      addIou: 'Record IOU',
      settle: 'Settle',
      addPayment: 'Log repayment',
      whatsappRemind: 'WhatsApp reminder',
      linkTx: 'Link UPI transfer',
      empty: 'No IOU entries recorded yet.',
    },
    ai: {
      title: 'AI Advisor & Forecasting',
      chatTab: 'AI Chat',
      reportTab: 'Weekly & Monthly Review',
      forecastTab: 'Cash-Flow Forecast',
      affordTab: 'Can I Afford It?',
      healthTab: 'Financial Health',
      askPlaceholder: 'Ask about your spending, budgets, or savings...',
      disclaimer: 'Informational guidance generated from your anonymized summary — not licensed financial advice.',
    },
    privacy: {
      hideAmounts: 'Hide amounts',
      showAmounts: 'Show amounts',
      lockApp: 'Lock app',
    },
  },
  ml: {
    appName: 'കാശ് · Kaasu',
    quickAdd: 'വേഗം ചേർക്കുക',
    nav: {
      home: 'ഹോം',
      transactions: 'ഇടപാടുകൾ',
      budgets: 'ബജറ്റ്',
      people: 'കടം / വായ്പ',
      ai: 'AI സഹായി',
      accounts: 'അക്കൗണ്ടുകൾ',
      capture: 'SMS & ഇമ്പോർട്ട്',
      settings: 'സെറ്റിംഗ്സ്',
    },
    home: {
      safeToSpendToday: 'ഇന്ന് സുരക്ഷിതമായി ചെലവാക്കാവുന്നത്',
      spentToday: 'ഇന്നത്തെ ചെലവ്',
      monthSpent: 'ഈ മാസത്തെ ചെലവ്',
      remainingBudget: 'ബാക്കിയുള്ള ബജറ്റ്',
      upcomingBills: 'വരാനിരിക്കുന്ന ബില്ലുകൾ',
      netIou: 'കടം / വായ്പ ബാക്കി',
      owedToYou: 'നിങ്ങൾക്ക് കിട്ടാനുള്ളത്',
      youOwe: 'നിങ്ങൾ കൊടുക്കാനുള്ളത്',
      monthlyProgress: 'മാസ ബജറ്റ് പുരോഗതി',
      dailyTrend: 'ദിവസേനയുള്ള ചെലവ്',
      categoryBreakdown: 'പ്രധാന ചെലവ് വിഭാഗങ്ങൾ',
      monthComparison: 'ഈ മാസം vs കഴിഞ്ഞ മാസം',
      recentTransactions: 'സമീപകാല ഇടപാടുകൾ',
      alertsTitle: 'പ്രധാന അറിയിപ്പുകൾ',
      viewAll: 'എല്ലാം കാണുക',
      daysLeft: 'ദിവസം ബാക്കി',
      statusSafe: 'സുരക്ഷിതം',
      statusCaution: 'ശ്രദ്ധിക്കുക',
      statusOver: 'ബജറ്റ് കവിഞ്ഞു',
      noAlerts: 'ഇപ്പോൾ മുന്നറിയിപ്പുകൾ ഒന്നുമില്ല.',
      openAi: 'AI-യോട് ചോദിക്കുക',
    },
    transactions: {
      title: 'ഇടപാടുകൾ',
      searchPlaceholder: 'വ്യാപാരി, കുറിപ്പ്, ടാഗ് തിരയുക...',
      reviewQueue: 'പരിശോധിക്കാനുള്ളവ',
      all: 'എല്ലാം',
      debit: 'ചെലവുകൾ',
      credit: 'വരുമാനം',
      transfer: 'ട്രാൻസ്ഫർ',
      empty: 'ഇടപാടുകൾ ഒന്നും കണ്ടെത്തിയില്ല.',
      learnRule: 'എപ്പോഴും ഈ വിഭാഗം',
      markedReviewed: 'ശരിയാക്കി',
    },
    budgets: {
      title: 'ബജറ്റ്, ലക്ഷ്യങ്ങൾ & ബില്ലുകൾ',
      categoryBudgets: 'മാസ വിഭാഗ ബജറ്റുകൾ',
      eventBudgets: 'പ്രത്യേക ബജറ്റുകൾ',
      goals: 'സേവിംഗ്സ് ലക്ഷ്യങ്ങൾ',
      reminders: 'പേയ്‌മെന്റ് റിമൈൻഡറുകൾ',
      subscriptions: 'ആവർത്തിക്കുന്ന സബ്സ്ക്രിപ്ഷനുകൾ',
      taxHelper: 'നികുതി സഹായി (80C / 80D)',
      addBudget: 'ബജറ്റ് ചേർക്കുക',
      addGoal: 'ലക്ഷ്യം ചേർക്കുക',
      addReminder: 'റിമൈൻഡർ ചേർക്കുക',
    },
    people: {
      title: 'കടം കൊടുത്തതും വാങ്ങിയതും',
      totalLent: 'കിട്ടാനുള്ളത്',
      totalBorrowed: 'കൊടുക്കാനുള്ളത്',
      netBalance: 'ആകെ ബാക്കി',
      addIou: 'പുതിയ എൻട്രി',
      settle: 'തീർക്കുക',
      addPayment: 'ഭാഗിക തിരിച്ചടവ്',
      whatsappRemind: 'WhatsApp സന്ദേശം',
      linkTx: 'UPI ലിങ്ക് ചെയ്യുക',
      empty: 'കടം / വായ്പ വിവരങ്ങൾ ഒന്നുമില്ല.',
    },
    ai: {
      title: 'AI ഉപദേശകനും പ്രവചനവും',
      chatTab: 'AI ചാറ്റ്',
      reportTab: 'മാസ / ആഴ്ച റിപ്പോർട്ട്',
      forecastTab: 'ക്യാഷ് ഫ്ലോ പ്രവചനം',
      affordTab: 'വാങ്ങാൻ കഴിയുമോ?',
      healthTab: 'സാമ്പത്തിക ആരോഗ്യം',
      askPlaceholder: 'നിങ്ങളുടെ ചെലവുകളെക്കുറിച്ച് ചോദിക്കുക...',
      disclaimer: 'നിങ്ങളുടെ കണക്കുകളെ അടിസ്ഥാനമാക്കിയുള്ള വിവരം മാത്രം — ഔദ്യോഗിക സാമ്പത്തിക ഉപദേശമല്ല.',
    },
    privacy: {
      hideAmounts: 'തുക മറയ്ക്കുക',
      showAmounts: 'തുക കാണിക്കുക',
      lockApp: 'ആപ്പ് ലോക്ക്',
    },
  },
} as const;

export function getCopy(lang: Language) {
  return dict[lang] ?? dict.en;
}
