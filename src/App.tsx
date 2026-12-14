import { useState } from 'react';
import {
  ArrowLeftRight,
  Eye,
  EyeOff,
  Home,
  Landmark,
  Lock,
  MessageSquareText,
  Moon,
  PieChart,
  Plus,
  Settings,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react';
import { AccountsView } from './components/AccountsView';
import { AiInsightsView } from './components/AiInsightsView';
import { BudgetsView } from './components/BudgetsView';
import { CaptureView } from './components/CaptureView';
import { DashboardView } from './components/DashboardView';
import { PeopleView } from './components/PeopleView';
import { PinLockOverlay } from './components/PinLockOverlay';
import { QuickAddModal } from './components/QuickAddModal';
import { SettingsView } from './components/SettingsView';
import { TransactionsView } from './components/TransactionsView';
import { useFinanceStore } from './hooks/useFinanceStore';
import { getCopy } from './lib/i18n';
import type { NavTab } from './types/finance';

export default function App() {
  const store = useFinanceStore();
  const { state } = store;
  const { language, theme, hideAmounts, pinEnabled, pinCode, profileMode } = state.profile;
  const copy = getCopy(language);

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [locked, setLocked] = useState(() => state.profile.pinEnabled);

  const primaryTabs: { id: NavTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: copy.nav.home, icon: Home },
    { id: 'transactions', label: copy.nav.transactions, icon: ArrowLeftRight },
    { id: 'budgets', label: copy.nav.budgets, icon: PieChart },
    { id: 'people', label: copy.nav.people, icon: Users },
    { id: 'ai', label: copy.nav.ai, icon: Sparkles },
  ];

  const workspaceTabs: { id: NavTab; label: string; icon: typeof Home }[] = [
    { id: 'capture', label: copy.nav.capture, icon: MessageSquareText },
    { id: 'accounts', label: copy.nav.accounts, icon: Landmark },
    { id: 'settings', label: copy.nav.settings, icon: Settings },
  ];

  const allTabs = [...primaryTabs, ...workspaceTabs];
  const currentTabMeta = allTabs.find((t) => t.id === activeTab) ?? primaryTabs[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B1120] dark:text-slate-100">
      {locked && pinEnabled && (
        <PinLockOverlay expectedPin={pinCode} onUnlock={() => setLocked(false)} />
      )}

      <div className="flex min-h-screen">
        {/* Desktop Sidebar Navigation (248px) */}
        <aside className="hidden w-[248px] shrink-0 flex-col justify-between border-r border-slate-200 bg-white px-4 py-5 lg:flex dark:border-slate-800 dark:bg-[#0F172A]">
          <div>
            {/* Brand Wordmark */}
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="font-display px-2 text-left text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
            >
              {copy.appName}
            </button>

            {/* Primary 5 Tabs */}
            <nav className="mt-7 space-y-1" aria-label="Main navigation">
              {primaryTabs.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Secondary Workspace Views */}
            <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
              <p className="px-3 text-xs font-medium text-slate-400">Workspace</p>
              <nav className="mt-2 space-y-1" aria-label="Workspace navigation">
                {workspaceTabs.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>

          {/* Quiet Sidebar Utilities (Privacy, Language, Theme) */}
          <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between gap-1 px-1">
              <button
                type="button"
                onClick={() => store.updateProfile({ hideAmounts: !hideAmounts })}
                aria-label={hideAmounts ? copy.privacy.showAmounts : copy.privacy.hideAmounts}
                title={hideAmounts ? copy.privacy.showAmounts : copy.privacy.hideAmounts}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {hideAmounts ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                <span>{hideAmounts ? 'Show ₹' : 'Mask ₹'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  store.updateProfile({ language: language === 'en' ? 'ml' : 'en' })
                }
                aria-label="Toggle language"
                className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {language === 'en' ? 'മല' : 'EN'}
              </button>

              <button
                type="button"
                onClick={() =>
                  store.updateProfile({ theme: theme === 'light' ? 'dark' : 'light' })
                }
                aria-label="Toggle theme"
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {theme === 'light' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              </button>

              {pinEnabled && (
                <button
                  type="button"
                  onClick={() => setLocked(true)}
                  aria-label="Lock app"
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Lock className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Clean Top Bar: Contextual Breadcrumb on Left, Single Primary Action on Right */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-5 py-3.5 backdrop-blur-xs lg:px-8 dark:border-slate-800 dark:bg-[#0B1120]/95">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display text-base font-bold text-slate-900 lg:hidden dark:text-white whitespace-nowrap shrink-0">
                {copy.appName}
              </span>
              <span className="text-slate-300 lg:hidden dark:text-slate-700">/</span>
              <h1 className="truncate text-base font-semibold text-slate-900 lg:text-lg dark:text-slate-100">
                {currentTabMeta.label}
              </h1>
              {profileMode !== 'all' && (
                <span className="hidden text-xs text-slate-500 sm:inline">
                  · {profileMode === 'business' ? 'Business mode' : 'Personal mode'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Mobile quick access to workspace tabs (SMS, Accounts, Settings) */}
              <div className="flex items-center gap-1 lg:hidden">
                <button
                  type="button"
                  onClick={() => setActiveTab('capture')}
                  aria-label="SMS & Import"
                  className={`rounded-lg p-2 ${
                    activeTab === 'capture'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'text-slate-500'
                  }`}
                >
                  <MessageSquareText className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('accounts')}
                  aria-label="Accounts"
                  className={`rounded-lg p-2 ${
                    activeTab === 'accounts'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'text-slate-500'
                  }`}
                >
                  <Landmark className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  aria-label="Settings"
                  className={`rounded-lg p-2 ${
                    activeTab === 'settings'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'text-slate-500'
                  }`}
                >
                  <Settings className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setQuickAddOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0 sm:px-4 sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                {copy.quickAdd}
              </button>
            </div>
          </header>

          {/* Main Workspace Container */}
          <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 pb-24 lg:px-8 lg:pb-10">
            {activeTab === 'home' && (
              <DashboardView
                state={state}
                onNavigate={setActiveTab}
                onDismissAlert={store.dismissAlert}
                onMarkReminderPaid={(id) => store.markReminderPaid(id, true)}
                onOpenQuickAdd={() => setQuickAddOpen(true)}
              />
            )}

            {activeTab === 'transactions' && (
              <TransactionsView
                state={state}
                onUpdateTransaction={store.updateTransaction}
                onDeleteTransaction={store.deleteTransaction}
                onLearnMerchantRule={store.addMerchantRule}
                onOpenQuickAdd={() => setQuickAddOpen(true)}
              />
            )}

            {activeTab === 'budgets' && (
              <BudgetsView
                state={state}
                onUpsertBudget={store.upsertBudget}
                onDeleteBudget={store.deleteBudget}
                onAddGoal={store.addGoal}
                onContributeGoal={store.contributeToGoal}
                onDeleteGoal={store.deleteGoal}
                onAddReminder={store.addReminder}
                onMarkReminderPaid={(id) => store.markReminderPaid(id, true)}
                onDeleteReminder={store.deleteReminder}
              />
            )}

            {activeTab === 'people' && (
              <PeopleView
                state={state}
                onAddPerson={store.addPerson}
                onAddIou={store.addIou}
                onAddIouPayment={store.addIouPayment}
                onSettleIou={store.settleIou}
              />
            )}

            {activeTab === 'ai' && <AiInsightsView state={state} />}

            {activeTab === 'capture' && (
              <CaptureView
                state={state}
                onAddTransaction={store.addTransaction}
                onLogRawMessage={store.logRawMessage}
              />
            )}

            {activeTab === 'accounts' && (
              <AccountsView
                state={state}
                onAddAccount={store.addAccount}
                onAddCategory={store.addCategory}
                onAddMerchantRule={store.addMerchantRule}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                state={state}
                onUpdateProfile={store.updateProfile}
                onLockNow={() => setLocked(true)}
                onResetSample={store.resetToSampleData}
                onDeleteAll={store.deleteAllData}
              />
            )}
          </main>
        </div>
      </div>

      {/* Mobile Bottom 5-Tab Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur-xs lg:hidden dark:border-slate-800 dark:bg-[#0F172A]/95"
      >
        {primaryTabs.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Quick Add Modal */}
      <QuickAddModal
        open={quickAddOpen}
        state={state}
        onClose={() => setQuickAddOpen(false)}
        onSave={store.addTransaction}
      />
    </div>
  );
}
