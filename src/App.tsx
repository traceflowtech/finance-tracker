import { useState } from 'react';
import {
  ArrowLeftRight,
  ChevronLeft,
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
import { OnboardingFlow } from './components/OnboardingFlow';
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
  const isSecondaryRoute = activeTab === 'capture' || activeTab === 'accounts' || activeTab === 'settings';
  const showMobileFab = activeTab !== 'ai' && activeTab !== 'settings';

  if (!state.profile.onboarded) {
    return (
      <OnboardingFlow
        initialProfile={state.profile}
        onUpdateProfile={store.updateProfile}
        onCompleteNew={store.completeOnboarding}
        onImportBackupJson={store.importBackupJson}
        onLoadSampleDemo={store.resetToSampleData}
      />
    );
  }

  const userInitial = (state.profile.name?.trim()[0] || 'K').toUpperCase();

  return (
    <div className="min-h-screen bg-[#F4F6F8] text-slate-900 dark:bg-[#090E1A] dark:text-slate-100">
      {locked && pinEnabled && (
        <PinLockOverlay expectedPin={pinCode} onUnlock={() => setLocked(false)} />
      )}

      <div className="flex min-h-screen">
        {/* Desktop Sidebar Navigation (248px) */}
        <aside className="hidden w-[248px] shrink-0 flex-col justify-between border-r border-slate-200 bg-white px-4 py-5 lg:flex dark:border-slate-800 dark:bg-[#0F172A]">
          <div>
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="font-display px-2 text-left text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
            >
              {copy.appName}
            </button>

            <nav className="mt-7 space-y-1" aria-label="Main navigation">
              {primaryTabs.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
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
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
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
          {/* Native Mobile App Bar (<lg, 52px compact chrome) */}
          <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between gap-2 border-b border-slate-200/70 bg-white/90 px-3 backdrop-blur-md lg:hidden dark:border-slate-800/80 dark:bg-[#090E1A]/90">
            <div className="flex min-w-0 items-center gap-2">
              {isSecondaryRoute ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('home')}
                  aria-label="Back to Home"
                  className="flex h-11 w-11 -ml-1 items-center justify-center rounded-full text-slate-700 active:bg-slate-100 dark:text-slate-200 dark:active:bg-slate-800"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              ) : activeTab === 'home' ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  aria-label="Profile and Settings"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white active:scale-95"
                >
                  {userInitial}
                </button>
              ) : null}

              <div className="min-w-0 pl-0.5">
                {activeTab === 'home' ? (
                  <div className="leading-tight">
                    <p className="font-display truncate text-base font-bold tracking-tight text-slate-900 dark:text-white">
                      {copy.appName}
                    </p>
                    {profileMode !== 'all' && (
                      <p className="text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                        {profileMode === 'business' ? 'Business mode' : 'Personal mode'}
                      </p>
                    )}
                  </div>
                ) : (
                  <h1 className="font-display truncate text-[17px] font-bold tracking-tight text-slate-900 dark:text-white">
                    {currentTabMeta.label}
                  </h1>
                )}
              </div>
            </div>

            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => store.updateProfile({ hideAmounts: !hideAmounts })}
                aria-label={hideAmounts ? copy.privacy.showAmounts : copy.privacy.hideAmounts}
                className="flex h-11 w-11 items-center justify-center rounded-full text-slate-600 active:bg-slate-100 dark:text-slate-300 dark:active:bg-slate-800"
              >
                {hideAmounts ? <Eye className="h-[18px] w-[18px]" /> : <EyeOff className="h-[18px] w-[18px]" />}
              </button>

              {activeTab !== 'settings' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  aria-label="Settings"
                  className="flex h-11 w-11 items-center justify-center rounded-full text-slate-600 active:bg-slate-100 dark:text-slate-300 dark:active:bg-slate-800"
                >
                  <Settings className="h-[18px] w-[18px]" />
                </button>
              )}
            </div>
          </header>

          {/* Desktop Top Bar (lg+) */}
          <header className="sticky top-0 z-30 hidden items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-8 py-3.5 backdrop-blur-xs lg:flex dark:border-slate-800 dark:bg-[#090E1A]/95">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="truncate text-lg font-semibold text-slate-900 dark:text-slate-100">
                {currentTabMeta.label}
              </h1>
              {profileMode !== 'all' && (
                <span className="text-xs text-slate-500">
                  · {profileMode === 'business' ? 'Business mode' : 'Personal mode'}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              {copy.quickAdd}
            </button>
          </header>

          {/* Main Workspace Container */}
          <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pt-4 pb-28 lg:px-8 lg:py-6 lg:pb-10">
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
                onImportBackupJson={store.importBackupJson}
                onRestartOnboarding={store.restartOnboarding}
                onResetSample={store.resetToSampleData}
                onDeleteAll={store.deleteAllData}
              />
            )}
          </main>
        </div>
      </div>

      {/* Mobile Floating Thumb-Zone Quick Add Action Button */}
      {showMobileFab && (
        <button
          type="button"
          onClick={() => setQuickAddOpen(true)}
          aria-label={copy.quickAdd}
          className="fixed right-4 bottom-[74px] z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 transition-transform active:scale-95 hover:bg-emerald-700 lg:hidden"
        >
          <Plus className="h-6 w-6" strokeWidth={2.5} />
        </button>
      )}

      {/* Native Mobile Bottom 5-Tab Bar (60px height) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid h-[60px] grid-cols-5 items-center border-t border-slate-200/80 bg-white/95 px-1 backdrop-blur-md lg:hidden dark:border-slate-800/80 dark:bg-[#0F172A]/95"
      >
        {primaryTabs.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex h-full min-h-[48px] flex-col items-center justify-center gap-0.5 transition-transform active:scale-95 ${
                active
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <span
                className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                  active ? 'bg-emerald-100/90 dark:bg-emerald-950/80' : ''
                }`}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.3 : 1.9} />
              </span>
              <span className="max-w-full truncate text-[10px] font-semibold tracking-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Quick Add Sheet (Bottom Sheet on Mobile, Centered Modal on Desktop) */}
      <QuickAddModal
        open={quickAddOpen}
        state={state}
        onClose={() => setQuickAddOpen(false)}
        onSave={store.addTransaction}
      />
    </div>
  );
}
