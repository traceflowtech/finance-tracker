import { useMemo, useState, type FormEvent } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Calculator, Loader2, Send, Sparkles } from 'lucide-react';
import {
  buildAnonymizedAiSummary,
  buildCashFlowForecast,
  computeFinancialHealth,
} from '../lib/analytics';
import { formatINR, getCopy } from '../lib/i18n';
import type { AffordabilityResult, AiReport, FinanceState, Language } from '../types/finance';

interface AiInsightsViewProps {
  state: FinanceState;
}

type AiSubTab = 'chat' | 'report' | 'forecast' | 'afford' | 'health';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export function AiInsightsView({ state }: AiInsightsViewProps) {
  const { hideAmounts } = state.profile;
  const [aiLang, setAiLang] = useState<Language>(state.profile.language);
  const copy = getCopy(aiLang);
  const [subTab, setSubTab] = useState<AiSubTab>('chat');

  const summary = useMemo(() => buildAnonymizedAiSummary(state), [state]);
  const health = useMemo(() => computeFinancialHealth(state), [state]);

  // Forecast state
  const [horizon, setHorizon] = useState<30 | 60 | 90>(30);
  const forecast = useMemo(() => buildCashFlowForecast(state, horizon), [state, horizon]);

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      text:
        aiLang === 'ml'
          ? 'നമസ്കാരം! നിങ്ങളുടെ ഈ മാസത്തെ ചെലവുകൾ, ബജറ്റ്, കടം/വായ്പ, സേവിംഗ്സ് എന്നിവയെക്കുറിച്ച് എന്തും ചോദിക്കാം.'
          : `Hi ${state.profile.name}, ask me anything about your spending pace, category budgets, subscriptions, or IOUs. I only read your anonymized summary — never raw SMS.`,
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Report state
  const [reportPeriod, setReportPeriod] = useState<'weekly' | 'monthly'>('monthly');
  const [report, setReport] = useState<AiReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  // Can I Afford It? / Loan Simulator state
  const [itemName, setItemName] = useState('Sony WH-1000XM5 Headphones');
  const [itemCost, setItemCost] = useState('24990');
  const [isEmi, setIsEmi] = useState(false);
  const [tenureMonths, setTenureMonths] = useState('12');
  const [interestRate, setInterestRate] = useState('10');
  const [affordResult, setAffordResult] = useState<AffordabilityResult | null>(null);
  const [affordLoading, setAffordLoading] = useState(false);
  const [affordError, setAffordError] = useState<string | null>(null);

  const sendChat = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || chatLoading) return;
    setChatError(null);
    const nextHistory = [...messages, { role: 'user' as const, text: clean }];
    setMessages(nextHistory);
    setChatInput('');
    setChatLoading(true);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          history: messages,
          summary,
          language: aiLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI chat failed');
      setMessages((prev) => [...prev, { role: 'model', text: data.reply }]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to reach Kaasu AI');
    } finally {
      setChatLoading(false);
    }
  };

  const handleGenerateReport = async () => {
    setReportLoading(true);
    setReportError(null);
    try {
      const res = await fetch('/api/ai/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary,
          period: reportPeriod,
          language: aiLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Report generation failed');
      setReport({
        ...data,
        generatedAt: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
        period: reportPeriod,
        language: aiLang,
      });
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Failed to generate AI report');
    } finally {
      setReportLoading(false);
    }
  };

  // Pure math EMI + Safe-to-Spend impact
  const purchaseMath = useMemo(() => {
    const principal = Math.max(0, Number(itemCost) || 0);
    const months = Math.max(1, Number(tenureMonths) || 1);
    const annualRate = Math.max(0, Number(interestRate) || 0);
    let monthlyImpact = principal;
    let totalPayable = principal;
    if (isEmi && months > 1) {
      const r = annualRate / 12 / 100;
      if (r === 0) {
        monthlyImpact = principal / months;
      } else {
        monthlyImpact = (principal * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
      }
      totalPayable = monthlyImpact * months;
    }
    const newMonthEndBalance = forecast.projectedMonthEndBalance - monthlyImpact;
    const newSafeDaily = Math.max(
      0,
      Math.round((summary.safeToSpendTodayInr * summary.daysLeftInMonth - monthlyImpact) / Math.max(1, summary.daysLeftInMonth))
    );
    return {
      monthlyImpact: Math.round(monthlyImpact),
      totalPayable: Math.round(totalPayable),
      interestTotal: Math.max(0, Math.round(totalPayable - principal)),
      newMonthEndBalance: Math.round(newMonthEndBalance),
      newSafeDaily,
    };
  }, [itemCost, isEmi, tenureMonths, interestRate, forecast.projectedMonthEndBalance, summary]);

  const handleCheckAffordability = async (e: FormEvent) => {
    e.preventDefault();
    if (!itemName.trim() || !Number(itemCost)) return;
    setAffordLoading(true);
    setAffordError(null);
    try {
      const res = await fetch('/api/ai/affordability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemName,
          amount: Number(itemCost),
          isEmi,
          tenureMonths: Number(tenureMonths) || 1,
          summary,
          language: aiLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Affordability check failed');
      setAffordResult(data);
    } catch (err) {
      setAffordError(err instanceof Error ? err.message : 'Could not run AI check');
    } finally {
      setAffordLoading(false);
    }
  };

  const quickPrompts =
    aiLang === 'ml'
      ? [
          'ഈ മാസം ഭക്ഷണത്തിനായി എത്ര ചെലവായി?',
          'ഈ മാസം ₹3,000 എങ്ങനെ ലാഭിക്കാം?',
          'എനിക്ക് ആരൊക്കെ പണം തരാനുണ്ട്?',
        ]
      : [
          'How much did I spend on food this month?',
          'Where can I save ₹3,000 before month end?',
          'Summarize my subscriptions and late-night spending.',
          'Who owes me money right now?',
        ];

  return (
    <div className="space-y-6">
      {/* Sub-Tabs & Language Selector */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:px-0">
          {([
            { id: 'chat', label: copy.ai.chatTab },
            { id: 'report', label: copy.ai.reportTab },
            { id: 'forecast', label: copy.ai.forecastTab },
            { id: 'afford', label: copy.ai.affordTab },
            { id: 'health', label: copy.ai.healthTab },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`min-h-[40px] shrink-0 rounded-xl px-3.5 text-xs font-semibold transition-all active:scale-95 whitespace-nowrap ${
                subTab === t.id
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200/80 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="inline-flex self-start rounded-xl border border-slate-200/80 bg-white p-1 text-xs sm:self-auto dark:border-slate-800 dark:bg-[#111827]">
          <button
            type="button"
            onClick={() => setAiLang('en')}
            className={`min-h-[32px] rounded-lg px-3 font-semibold ${
              aiLang === 'en' ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-slate-500'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setAiLang('ml')}
            className={`min-h-[32px] rounded-lg px-3 font-semibold ${
              aiLang === 'ml' ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900' : 'text-slate-500'
            }`}
          >
            മലയാളം
          </button>
        </div>
      </div>

      {/* TAB 1: AI CHAT ASSISTANT */}
      {subTab === 'chat' && (
        <section className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#111827]">
          <div className="border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Grounded on your anonymized {summary.month} ledger summary · Account numbers & raw SMS stay on device
            </p>
          </div>

          {/* Messages */}
          <div className="max-h-[440px] min-h-[280px] space-y-3.5 overflow-y-auto p-4 sm:p-5">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap sm:max-w-[82%] ${
                    m.role === 'user'
                      ? 'rounded-2xl rounded-br-md bg-emerald-600 text-white'
                      : 'rounded-2xl rounded-bl-md border border-slate-200/80 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600" />
                Analyzing your summary...
              </div>
            )}
            {chatError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{chatError}</p>
            )}
          </div>

          {/* Quick Prompt Suggestions */}
          <div className="no-scrollbar flex gap-2 overflow-x-auto border-t border-slate-100 px-4 py-3 sm:flex-wrap sm:px-5 dark:border-slate-800">
            {quickPrompts.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => sendChat(qp)}
                className="min-h-[36px] shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 active:scale-95 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
              >
                {qp}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendChat(chatInput);
            }}
            className="flex items-center gap-2 border-t border-slate-100 p-3.5 sm:p-4 dark:border-slate-800"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={copy.ai.askPlaceholder}
              className="min-h-[46px] flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={!chatInput.trim() || chatLoading}
              aria-label="Send message"
              className="inline-flex min-h-[46px] min-w-[46px] items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-3.5 text-sm font-semibold text-white active:scale-95 hover:bg-emerald-700 disabled:opacity-50 sm:px-4"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Ask</span>
            </button>
          </form>
        </section>
      )}

      {/* TAB 2: WEEKLY & MONTHLY AI EXPENSE ANALYSIS */}
      {subTab === 'report' && (
        <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                AI Expense Analysis & 3-Action Review
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Generates a plain-language report in English or Malayalam with 3 specific money actions based on your real data.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={reportPeriod}
                onChange={(e) => setReportPeriod(e.target.value as 'weekly' | 'monthly')}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="weekly">Weekly Report</option>
                <option value="monthly">Monthly Review</option>
              </select>
              <button
                type="button"
                onClick={handleGenerateReport}
                disabled={reportLoading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {reportLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                Generate Report
              </button>
            </div>
          </div>

          {reportError && <p className="text-xs font-medium text-red-600">{reportError}</p>}

          {!report && !reportLoading && (
            <div className="border-t border-slate-100 pt-6 dark:border-slate-800">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-slate-500">Late-night spending (10 PM–5 AM)</p>
                  <p className="num mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {formatINR(summary.lateNightSpendInr, hideAmounts)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Impulse-tagged spend</p>
                  <p className="num mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {formatINR(summary.impulseTaggedSpendInr, hideAmounts)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Recurring subscription run-rate</p>
                  <p className="num mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {formatINR(
                      summary.recurringSubscriptions.reduce((s, x) => s + x.yearlyInr, 0),
                      hideAmounts
                    )}
                    /yr
                  </p>
                </div>
              </div>
              <p className="mt-5 text-xs text-slate-500">
                Click "Generate Report" to get your personalized 3-action review in {aiLang === 'ml' ? 'Malayalam' : 'English'}.
              </p>
            </div>
          )}

          {report && (
            <div className="space-y-6 border-t border-slate-100 pt-5 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-400">
                  {report.period.toUpperCase()} REVIEW · Generated at {report.generatedAt}
                </p>
                <h4 className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {report.headline}
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {report.narrative}
                </p>
              </div>

              <div className="space-y-3">
                <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  3 Recommended Actions
                </h5>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  {report.actions.map((act, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50"
                    >
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        0{idx + 1}. {act.title}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {act.detail}
                      </p>
                      {act.estimatedImpactInr > 0 && (
                        <p className="num mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          Potential saving: {formatINR(act.estimatedImpactInr, hideAmounts)}/mo
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Observed Spending Patterns
                </h5>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
                  {report.patterns.map((p, i) => (
                    <li key={i}>• {p}</li>
                  ))}
                </ul>
              </div>

              <p className="text-xs text-slate-400">{report.disclaimer || copy.ai.disclaimer}</p>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: 30-90 DAY CASH-FLOW FORECAST */}
      {subTab === 'forecast' && (
        <section className="space-y-6 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                30 to 90 Day Cash-Flow Projection
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Combines your current liquid cash, average daily discretionary pace ({formatINR(forecast.averageDailyDiscretionary, hideAmounts)}/day), recurring bills, and expected monthly income.
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {([30, 60, 90] as const).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setHorizon(h)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                    horizon === h
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  {h} Days
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">Predicted Month-End Spend</p>
              <p className="num mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100">
                {formatINR(forecast.projectedMonthEndSpend, hideAmounts)}
              </p>
            </div>
            <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">Projected Month-End Cash Balance</p>
              <p
                className={`num mt-1 text-xl font-semibold ${
                  forecast.projectedMonthEndBalance < state.profile.lowBalanceThreshold
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {formatINR(forecast.projectedMonthEndBalance, hideAmounts)}
              </p>
            </div>
            <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
              <p className="text-xs text-slate-500">{horizon}-Day Ending Balance</p>
              <p className="num mt-1 text-xl font-semibold text-slate-900 dark:text-slate-100">
                {formatINR(forecast.points[forecast.points.length - 1]?.projectedBalance ?? 0, hideAmounts)}
              </p>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={forecast.points} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="kaasuForecastFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284C7" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0284C7" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (hideAmounts ? '•' : `₹${Math.round(v / 1000)}k`)}
                />
                <Tooltip
                  formatter={(value) => [formatINR(Number(value ?? 0), hideAmounts), 'Projected Cash']}
                  contentStyle={{ borderRadius: 8, border: '1px solid #E2E8F0', fontSize: 12 }}
                />
                <Area
                  type="monotone"
                  dataKey="projectedBalance"
                  stroke="#0284C7"
                  strokeWidth={2}
                  fill="url(#kaasuForecastFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* TAB 4: CAN I AFFORD IT? & LOAN SCENARIO SIMULATOR */}
      {subTab === 'afford' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleCheckAffordability}
            className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 lg:col-span-6 dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-emerald-600" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Purchase & Loan Scenario Simulator
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              Test a one-time purchase or multi-year loan before spending to see its exact effect on your monthly cash flow.
            </p>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                What do you want to buy or finance?
              </label>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Total Amount (₹)
              </label>
              <input
                type="number"
                required
                min="100"
                value={itemCost}
                onChange={(e) => setItemCost(e.target.value)}
                className="num mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={isEmi}
                onChange={(e) => setIsEmi(e.target.checked)}
              />
              Simulate as Loan / EMI
            </label>

            {isEmi && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-500">Tenure (Months)</label>
                  <input
                    type="number"
                    min="2"
                    max="120"
                    value={tenureMonths}
                    onChange={(e) => setTenureMonths(e.target.value)}
                    className="num mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500">Interest (% p.a.)</label>
                  <input
                    type="number"
                    min="0"
                    max="36"
                    step="0.5"
                    value={interestRate}
                    onChange={(e) => setInterestRate(e.target.value)}
                    className="num mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={affordLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {affordLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Run AI Affordability Check
            </button>
            {affordError && <p className="text-xs text-red-600">{affordError}</p>}
          </form>

          <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 lg:col-span-6 dark:border-slate-800 dark:bg-[#111827]">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Instant Cash-Flow Impact
            </h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-slate-500">
                  {isEmi ? 'Monthly EMI Outflow' : 'Immediate Outflow'}
                </p>
                <p className="num mt-1 text-xl font-semibold text-slate-900 dark:text-slate-50">
                  {formatINR(purchaseMath.monthlyImpact, hideAmounts)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Month-End Cash After Purchase</p>
                <p
                  className={`num mt-1 text-xl font-semibold ${
                    purchaseMath.newMonthEndBalance < state.profile.lowBalanceThreshold
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {formatINR(purchaseMath.newMonthEndBalance, hideAmounts)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">New Daily Safe-to-Spend</p>
                <p className="num mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {formatINR(purchaseMath.newSafeDaily, hideAmounts)}/day
                </p>
              </div>
              {isEmi && (
                <div>
                  <p className="text-xs text-slate-500">Total Interest Cost</p>
                  <p className="num mt-1 text-lg font-semibold text-amber-600 dark:text-amber-400">
                    {formatINR(purchaseMath.interestTotal, hideAmounts)}
                  </p>
                </div>
              )}
            </div>

            {affordResult && (
              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <p
                  className={`text-xs font-semibold uppercase tracking-wide ${
                    affordResult.verdict === 'comfortable'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : affordResult.verdict === 'tight'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  Verdict: {affordResult.verdict}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {affordResult.headline}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {affordResult.explanation}
                </p>
                <p className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Suggestion: {affordResult.suggestion}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: FINANCIAL HEALTH SCORE (TRANSPARENT DATA FORMULA) */}
      {subTab === 'health' && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Calculated strictly from your ledger</p>
              <div className="mt-1 flex items-baseline gap-3">
                <h3 className="num text-4xl font-semibold text-slate-900 dark:text-slate-50">
                  {health.score} / 100
                </h3>
                <span
                  className={`text-sm font-semibold ${
                    health.grade === 'Strong'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : health.grade === 'Steady'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {health.grade}
                </span>
              </div>
            </div>
            <p className="max-w-md text-xs text-slate-500">
              Weighted across monthly savings rate (36%), category budget discipline (28%), debt-to-asset ratio (20%), and on-time bill payment rate (16%).
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 border-t border-slate-100 pt-6 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
            {[
              { label: 'Monthly Savings Rate', val: `${health.savingsRatePct}%`, pct: health.savingsRatePct },
              { label: 'Budgets Within Limit', val: `${health.budgetAdherencePct}%`, pct: health.budgetAdherencePct },
              { label: 'Debt-to-Asset Ratio', val: `${health.debtRatioPct}%`, pct: 100 - health.debtRatioPct },
              { label: 'Bills Paid On Time', val: `${health.onTimeBillsPct}%`, pct: health.onTimeBillsPct },
            ].map((row) => (
              <div key={row.label}>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">{row.label}</span>
                  <span className="num font-semibold text-slate-900 dark:text-slate-100">{row.val}</span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{ width: `${Math.min(100, Math.max(0, row.pct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
