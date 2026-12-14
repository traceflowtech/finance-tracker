import { useState, type ChangeEvent } from 'react';
import {
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Lock,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type { FinanceState, ProfileMode, UserProfile } from '../types/finance';

interface SettingsViewProps {
  state: FinanceState;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onLockNow: () => void;
  onImportBackupJson: (jsonText: string) => { ok: boolean; error?: string };
  onRestartOnboarding: () => void;
  onResetSample: () => void;
  onDeleteAll: () => void;
}

export function SettingsView({
  state,
  onUpdateProfile,
  onLockNow,
  onImportBackupJson,
  onRestartOnboarding,
  onResetSample,
  onDeleteAll,
}: SettingsViewProps) {
  const { profile } = state;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [exportNote, setExportNote] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const handleImportJson = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const res = onImportBackupJson(String(reader.result ?? ''));
      if (!res.ok) {
        setImportError(res.error || 'Invalid backup file.');
      } else {
        setExportNote(`Restored data from ${file.name}`);
        setTimeout(() => setExportNote(null), 4000);
      }
    };
    reader.readAsText(file);
  };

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
    const headers = [
      'Date',
      'Merchant',
      'Type',
      'Category',
      'Amount',
      'Account',
      'Source',
      'RefNo',
      'TaxSection',
      'Business',
      'Note',
    ];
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
    downloadFile('kaasu-backup.json', JSON.stringify(exportable, null, 2), 'application/json');
  };

  return (
    <div className="space-y-6">
      {/* Feedback Banner */}
      {exportNote && (
        <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
          {exportNote}
        </p>
      )}
      {importError && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {importError}
        </p>
      )}

      {/* Section 1: Budget & Income Profile */}
      <section className="space-y-2">
        <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Budget & Income Profile
        </p>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-6 dark:border-slate-800 dark:bg-[#111827]">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Your Name
              </label>
              <input
                type="text"
                value={profile.name}
                onChange={(e) => onUpdateProfile({ name: e.target.value })}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Monthly Income (₹)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={profile.monthlyIncome}
                onChange={(e) => onUpdateProfile({ monthlyIncome: Number(e.target.value) || 0 })}
                className="num mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Monthly Budget (₹)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={profile.overallMonthlyBudget}
                onChange={(e) =>
                  onUpdateProfile({ overallMonthlyBudget: Number(e.target.value) || 0 })
                }
                className="num mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Low Balance Alert (₹)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={profile.lowBalanceThreshold}
                onChange={(e) =>
                  onUpdateProfile({ lowBalanceThreshold: Number(e.target.value) || 0 })
                }
                className="num mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Native Grouped Preferences List */}
      <section className="space-y-2">
        <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Display & Preferences
        </p>
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:divide-slate-800/80 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex min-h-[60px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Theme</p>
              <p className="text-xs text-slate-500">Light or dark interface</p>
            </div>
            <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => onUpdateProfile({ theme: 'light' })}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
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
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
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

          <div className="flex min-h-[60px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">App Language</p>
              <p className="text-xs text-slate-500">UI labels and AI summaries</p>
            </div>
            <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => onUpdateProfile({ language: 'en' })}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold ${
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
                className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold ${
                  profile.language === 'ml'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500'
                }`}
              >
                മലയാളം
              </button>
            </div>
          </div>

          <div className="flex min-h-[60px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Ledger Scope</p>
              <p className="text-xs text-slate-500">Separate personal and business spend</p>
            </div>
            <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {(['all', 'personal', 'business'] as ProfileMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdateProfile({ profileMode: mode })}
                  className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold capitalize ${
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

      {/* Section 3: Privacy & App Lock */}
      <section className="space-y-2">
        <p className="flex items-center gap-1.5 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          Privacy & Security
        </p>
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:divide-slate-800/80 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Hide Rupee Amounts
              </p>
              <p className="text-xs text-slate-500">Masks all balances for public spaces</p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateProfile({ hideAmounts: !profile.hideAmounts })}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 active:scale-95 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              {profile.hideAmounts ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              {profile.hideAmounts ? 'Show' : 'Hide'}
            </button>
          </div>

          <div className="flex min-h-[64px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                4-Digit App PIN Lock
              </p>
              <p className="text-xs text-slate-500">Require PIN to open Kaasu</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={profile.pinCode}
                onChange={(e) =>
                  onUpdateProfile({ pinCode: e.target.value.replace(/\D/g, '').slice(0, 4) })
                }
                aria-label="4 digit PIN"
                className="num min-h-[38px] w-16 rounded-xl border border-slate-200 bg-slate-50 px-2 text-center text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
              />
              <button
                type="button"
                onClick={() => onUpdateProfile({ pinEnabled: !profile.pinEnabled })}
                className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold active:scale-95 ${
                  profile.pinEnabled
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
                }`}
              >
                {profile.pinEnabled ? 'On' : 'Enable'}
              </button>
              {profile.pinEnabled && (
                <button
                  type="button"
                  onClick={onLockNow}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 active:scale-95 dark:border-slate-700 dark:text-slate-200"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Lock
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Data Backup, Export & Ownership (Native Mobile Action Rows) */}
      <section className="space-y-2">
        <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Data Export, Backup & Ownership
        </p>
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:divide-slate-800/80 dark:border-slate-800 dark:bg-[#111827]">
          <button
            type="button"
            onClick={handleExportJson}
            className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors active:bg-slate-50 hover:bg-slate-50/70 sm:px-5 dark:active:bg-slate-800/60 dark:hover:bg-slate-800/40"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Download className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Export Data (JSON Backup)
                </p>
                <p className="text-xs text-slate-500">Full backup to restore on any device</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors active:bg-slate-50 hover:bg-slate-50/70 sm:px-5 dark:active:bg-slate-800/60 dark:hover:bg-slate-800/40"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                <FileSpreadsheet className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Export CSV (Accountant / Tax)
                </p>
                <p className="text-xs text-slate-500">Spreadsheet with 80C, 80D, HRA & UTR refs</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>

          <label className="flex min-h-[58px] w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors active:bg-slate-50 hover:bg-slate-50/70 sm:px-5 dark:active:bg-slate-800/60 dark:hover:bg-slate-800/40">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <Upload className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Import JSON Backup
                </p>
                <p className="text-xs text-slate-500">Restore a previously exported Kaasu file</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleImportJson}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={onRestartOnboarding}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors active:bg-slate-50 hover:bg-slate-50/70 sm:px-5 dark:active:bg-slate-800/60 dark:hover:bg-slate-800/40"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <RotateCcw className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Re-run Setup Wizard
                </p>
                <p className="text-xs text-slate-500">Start fresh or import existing data</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={onResetSample}
            className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors active:bg-slate-50 hover:bg-slate-50/70 sm:px-5 dark:active:bg-slate-800/60 dark:hover:bg-slate-800/40"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Load Sample Indian Demo Data
                </p>
                <p className="text-xs text-slate-500">Preview with realistic INR transactions</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>

          <div className="px-4 py-3.5 sm:px-5">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex min-h-[40px] items-center gap-2 text-xs font-semibold text-red-600 dark:text-red-400"
              >
                <Trash2 className="h-4 w-4" />
                Delete all local data
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-medium text-red-600 dark:text-red-400">
                  Erase all transactions, IOUs & goals?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteAll();
                      setConfirmDelete(false);
                    }}
                    className="min-h-[36px] rounded-xl bg-red-600 px-3.5 text-xs font-semibold text-white"
                  >
                    Yes, Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[36px] px-2 text-xs font-medium text-slate-500"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
