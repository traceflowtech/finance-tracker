import { useState } from 'react';
import { Download, Eye, EyeOff, Lock, Moon, RotateCcw, ShieldCheck, Sun, Trash2 } from 'lucide-react';
import type { FinanceState, ProfileMode, UserProfile } from '../types/finance';

interface SettingsViewProps {
  state: FinanceState;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onLockNow: () => void;
  onResetSample: () => void;
  onDeleteAll: () => void;
}

export function SettingsView({
  state,
  onUpdateProfile,
  onLockNow,
  onResetSample,
  onDeleteAll,
}: SettingsViewProps) {
  const { profile } = state;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setExportNote(`Downloaded ${filename}`);
    setTimeout(() => setExportNote(null), 3500);
  };

  const handleExportCsv = () => {
    const headers = ['Date', 'Merchant', 'Type', 'Category', 'Amount', 'Account', 'Source', 'RefNo', 'TaxSection', 'Business', 'Note'];
    const rows = state.transactions.map((t) => {
      const acc = state.accounts.find((a) => a.id === t.accountId)?.name ?? t.accountId;
      const cat = state.categories.find((c) => c.id === t.categoryId)?.name ?? t.categoryId;
      return [
        t.date,
        `"${t.merchant.replace(/"/g, '""')}"`,
        t.type,
        `"${cat}"`,
        t.amount,
        `"${acc}"`,
        t.source,
        t.refNo ?? '',
        t.taxSection ?? '',
        t.isBusiness ? 'Yes' : 'No',
        `"${(t.note ?? '').replace(/"/g, '""')}"`,
      ].join(',');
    });
    downloadFile('kaasu-transactions.csv', [headers.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
  };

  const handleExportJson = () => {
    const { rawMessages: _omitted, ...exportable } = state;
    downloadFile(
      'kaasu-backup.json',
      JSON.stringify(exportable, null, 2),
      'application/json'
    );
  };

  return (
    <div className="space-y-6">
      {/* Financial Profile */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Budget & Income Profile
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Used to calculate your daily Safe-to-Spend limit, alerts, and cash-flow forecast.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Your Name
            </label>
            <input
              type="text"
              value={profile.name}
              onChange={(e) => onUpdateProfile({ name: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Expected Monthly Income (₹)
            </label>
            <input
              type="number"
              min="0"
              value={profile.monthlyIncome}
              onChange={(e) => onUpdateProfile({ monthlyIncome: Number(e.target.value) || 0 })}
              className="num mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Overall Monthly Budget (₹)
            </label>
            <input
              type="number"
              min="0"
              value={profile.overallMonthlyBudget}
              onChange={(e) =>
                onUpdateProfile({ overallMonthlyBudget: Number(e.target.value) || 0 })
              }
              className="num mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Low Balance Alert Threshold (₹)
            </label>
            <input
              type="number"
              min="0"
              value={profile.lowBalanceThreshold}
              onChange={(e) =>
                onUpdateProfile({ lowBalanceThreshold: Number(e.target.value) || 0 })
              }
              className="num mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
        </div>
      </section>

      {/* Preferences: Theme, Language, Business/Personal Mode */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Display, Language & Workspace Mode
        </h3>
        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Theme</p>
            <div className="mt-2 inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => onUpdateProfile({ theme: 'light' })}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                  profile.theme === 'light'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                Light
              </button>
              <button
                type="button"
                onClick={() => onUpdateProfile({ theme: 'dark' })}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                  profile.theme === 'dark'
                    ? 'bg-slate-700 text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                Dark
              </button>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">App Language</p>
            <div className="mt-2 inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => onUpdateProfile({ language: 'en' })}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  profile.language === 'en'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onUpdateProfile({ language: 'ml' })}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  profile.language === 'ml'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500'
                }`}
              >
                മലയാളം
              </button>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Personal vs Business Filter
            </p>
            <div className="mt-2 inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(['all', 'personal', 'business'] as ProfileMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateProfile({ profileMode: mode })}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium capitalize ${
                    profile.profileMode === mode
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-500'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Security & Privacy (DPDP Act Compliant Controls) */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Privacy, App Lock & Data Controls
          </h3>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Local-first architecture: your ledger lives in browser storage, only the last 4 digits of accounts are stored, and raw SMS text is never sent unmasked to AI.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Hide Rupee Amounts
                </p>
                <p className="text-xs text-slate-500">
                  Masks all balances and transactions on screen for public spaces.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onUpdateProfile({ hideAmounts: !profile.hideAmounts })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {profile.hideAmounts ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {profile.hideAmounts ? 'Show' : 'Hide'}
              </button>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  4-Digit App PIN Lock
                </p>
                <p className="text-xs text-slate-500">
                  Require a PIN to unlock Kaasu on this device.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  maxLength={4}
                  value={profile.pinCode}
                  onChange={(e) =>
                    onUpdateProfile({ pinCode: e.target.value.replace(/\D/g, '').slice(0, 4) })
                  }
                  aria-label="4 digit PIN"
                  className="num w-16 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-center text-xs dark:border-slate-700 dark:bg-slate-900"
                />
                <button
                  type="button"
                  onClick={() => onUpdateProfile({ pinEnabled: !profile.pinEnabled })}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    profile.pinEnabled
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
                  }`}
                >
                  {profile.pinEnabled ? 'Enabled' : 'Enable'}
                </button>
                {profile.pinEnabled && (
                  <button
                    type="button"
                    onClick={onLockNow}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Lock
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0 dark:border-slate-800">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Export & Data Ownership (DPDP Act)
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV (Accountant)
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON Backup
              </button>
              <button
                type="button"
                onClick={onResetSample}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restore Sample Data
              </button>
            </div>

            {exportNote && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {exportNote}
              </p>
            )}

            <div className="pt-2">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete all my local data
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-red-600 dark:text-red-400">
                    Clear all transactions, IOUs & goals?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteAll();
                      setConfirmDelete(false);
                    }}
                    className="rounded-md bg-red-600 px-3 py-1 text-xs font-medium text-white"
                  >
                    Yes, Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs text-slate-500"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
