import { useState, type ChangeEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  MessageSquareText,
  Mic,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react';
import { formatINR } from '../lib/i18n';
import {
  SAMPLE_INDIAN_SMS,
  SAMPLE_STATEMENT_CSV,
  maskPiiInSms,
  parseBankSmsOnDevice,
  parseCsvStatement,
  type ParsedSmsResult,
} from '../lib/smsParser';
import type { FinanceState, RawMessageLog, Transaction } from '../types/finance';

interface CaptureViewProps {
  state: FinanceState;
  onAddTransaction: (
    tx: Omit<Transaction, 'id'>,
    options?: { detectedBalance?: number }
  ) => string;
  onLogRawMessage: (entry: Omit<RawMessageLog, 'id'>) => void;
}

type CaptureTab = 'sms' | 'csv' | 'receipt_voice';

export function CaptureView({
  state,
  onAddTransaction,
  onLogRawMessage,
}: CaptureViewProps) {
  const [tab, setTab] = useState<CaptureTab>('sms');

  // SMS state
  const [sender, setSender] = useState('XX-HDFCBK');
  const [smsText, setSmsText] = useState('');
  const [smsResult, setSmsResult] = useState<ParsedSmsResult | null>(null);
  const [aiParsingSms, setAiParsingSms] = useState(false);
  const [aiSmsError, setAiSmsError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // CSV state
  const [csvAccountId, setCsvAccountId] = useState(state.accounts[0]?.id ?? 'acc-hdfc');
  const [csvPreview, setCsvPreview] = useState<Omit<Transaction, 'id'>[]>([]);
  const [csvImportedMsg, setCsvImportedMsg] = useState<string | null>(null);

  // Receipt & Voice state
  const [voiceInput, setVoiceInput] = useState('');
  const [listening, setListening] = useState(false);
  const [parsingNl, setParsingNl] = useState(false);
  const [nlDraft, setNlDraft] = useState<Omit<Transaction, 'id'> | null>(null);
  const [receiptLoading, setReceiptLoading] = useState(false);
  const [receiptDraft, setReceiptDraft] = useState<Omit<Transaction, 'id'> | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);

  const notify = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 4000);
  };

  const handleParseSms = () => {
    setAiSmsError(null);
    if (!smsText.trim()) return;
    const res = parseBankSmsOnDevice(
      smsText,
      sender,
      state.accounts,
      state.transactions,
      state.merchantRules,
      state.categories
    );
    setSmsResult(res);

    if (res.status !== 'parsed') {
      onLogRawMessage({
        sender: sender || 'UNKNOWN',
        preview: res.maskedBody.slice(0, 90),
        receivedAt: new Date().toISOString().slice(0, 16),
        status: res.status,
        reason: res.reason,
      });
    }
  };

  const handleSaveParsedSms = () => {
    if (!smsResult?.transaction) return;
    const txId = onAddTransaction(smsResult.transaction, {
      detectedBalance: smsResult.detectedBalance,
    });
    onLogRawMessage({
      sender: sender || 'SMS',
      preview: smsResult.maskedBody.slice(0, 90),
      receivedAt: new Date().toISOString().slice(0, 16),
      status: 'parsed',
      transactionId: txId,
    });
    notify(`Saved ${smsResult.transaction.merchant} (${formatINR(smsResult.transaction.amount)}) to ledger.`);
    setSmsResult(null);
    setSmsText('');
  };

  const handleAiSmsFallback = async () => {
    setAiParsingSms(true);
    setAiSmsError(null);
    try {
      const masked = maskPiiInSms(smsText);
      const res = await fetch('/api/ai/parse-sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          maskedSms: masked,
          sender,
          categories: state.categories.map((c) => c.id),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI SMS parsing failed');

      if (data.isScam) {
        setSmsResult({
          status: 'scam_blocked',
          reason: data.scamReason || 'Flagged as potential fraud SMS by AI.',
          scamReason: data.scamReason,
          maskedBody: masked,
        });
      } else if (!data.isTransaction || !data.amount) {
        setSmsResult({
          status: 'ignored_otp',
          reason: 'AI confirmed this is not a financial transaction.',
          maskedBody: masked,
        });
      } else {
        const matchedAcc =
          state.accounts.find((a) => data.accountLast4 && a.last4 === data.accountLast4) ||
          state.accounts[0];
        const catExists = state.categories.some((c) => c.id === data.category);
        setSmsResult({
          status: 'parsed',
          maskedBody: masked,
          accountLast4: data.accountLast4,
          transaction: {
            accountId: matchedAcc?.id ?? 'acc-hdfc',
            amount: Number(data.amount),
            type: data.type === 'credit' || data.type === 'transfer' ? data.type : 'debit',
            categoryId: catExists ? data.category : 'others',
            merchant: data.merchant || 'Parsed Merchant',
            note: `AI-parsed (masked) from ${sender || 'SMS'}`,
            date: new Date().toISOString().slice(0, 16),
            source: 'sms',
            refNo: data.refNo || undefined,
            tags: [],
            needsReview: Number(data.confidence ?? 0.8) < 0.75,
            confidence: Number(data.confidence ?? 0.85),
          },
        });
      }
    } catch (err) {
      setAiSmsError(err instanceof Error ? err.message : 'Failed to parse with AI');
    } finally {
      setAiParsingSms(false);
    }
  };

  const handleCsvFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const parsed = parseCsvStatement(text, csvAccountId, state.merchantRules, state.categories);
      setCsvPreview(parsed);
      setCsvImportedMsg(null);
    };
    reader.readAsText(file);
  };

  const handleLoadSampleCsv = () => {
    const parsed = parseCsvStatement(
      SAMPLE_STATEMENT_CSV,
      csvAccountId,
      state.merchantRules,
      state.categories
    );
    setCsvPreview(parsed);
    setCsvImportedMsg(null);
  };

  const handleImportCsvRows = () => {
    let added = 0;
    let skipped = 0;
    for (const row of csvPreview) {
      const isDup =
        row.refNo &&
        state.transactions.some((t) => t.refNo && t.refNo.toLowerCase() === row.refNo!.toLowerCase());
      if (isDup) {
        skipped++;
        continue;
      }
      onAddTransaction(row);
      added++;
    }
    setCsvImportedMsg(`Imported ${added} transactions${skipped ? ` (${skipped} duplicates skipped)` : ''}.`);
    setCsvPreview([]);
  };

  const handleParseNl = async () => {
    if (!voiceInput.trim()) return;
    setParsingNl(true);
    setCaptureError(null);
    try {
      const res = await fetch('/api/ai/parse-nl', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: voiceInput,
          categories: state.categories.map((c) => c.id),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not parse phrase');
      const catId = state.categories.some((c) => c.id === data.category) ? data.category : 'others';
      setNlDraft({
        accountId: state.accounts[0]?.id ?? 'acc-hdfc',
        amount: Number(data.amount) || 0,
        type: data.type === 'credit' || data.type === 'transfer' ? data.type : 'debit',
        categoryId: catId,
        merchant: data.merchant || 'Quick Entry',
        note: data.note || voiceInput,
        date: new Date().toISOString().slice(0, 16),
        source: 'voice',
        tags: Array.isArray(data.tags) ? data.tags : [],
      });
    } catch (err) {
      setCaptureError(err instanceof Error ? err.message : 'Failed to parse input');
    } finally {
      setParsingNl(false);
    }
  };

  const handleStartVoice = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setCaptureError('Browser voice dictation is unavailable here. Type your phrase directly below.');
      return;
    }
    const recognition = new SpeechRec() as {
      lang: string;
      onresult: (e: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void;
      onend: () => void;
      onerror: () => void;
      start: () => void;
    };
    recognition.lang = state.profile.language === 'ml' ? 'ml-IN' : 'en-IN';
    setListening(true);
    setCaptureError(null);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? '';
      setVoiceInput(transcript);
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognition.start();
  };

  const handleReceiptUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptLoading(true);
    setCaptureError(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64 = String(reader.result ?? '');
        const res = await fetch('/api/ai/parse-receipt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: base64,
            mimeType: file.type || 'image/jpeg',
            categories: state.categories.map((c) => c.id),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Receipt scan failed');
        const catId = state.categories.some((c) => c.id === data.category) ? data.category : 'others';
        let warrantyUntil: string | undefined;
        if (Number(data.warrantyMonths) > 0) {
          const d = new Date();
          d.setMonth(d.getMonth() + Number(data.warrantyMonths));
          warrantyUntil = d.toISOString().slice(0, 10);
        }
        setReceiptDraft({
          accountId: state.accounts[0]?.id ?? 'acc-hdfc',
          amount: Number(data.amount) || 0,
          type: 'debit',
          categoryId: catId,
          merchant: data.merchant || 'Scanned Receipt',
          note: data.note || 'Scanned via Gemini Vision',
          date: data.date ? `${data.date}T12:00` : new Date().toISOString().slice(0, 16),
          source: 'receipt',
          tags: [],
          warrantyUntil,
        });
      } catch (err) {
        setCaptureError(err instanceof Error ? err.message : 'Receipt scan failed');
      } finally {
        setReceiptLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="space-y-2.5">
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 lg:mx-0 lg:px-0">
          <button
            type="button"
            onClick={() => setTab('sms')}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition-all active:scale-95 whitespace-nowrap ${
              tab === 'sms'
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200/80 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300'
            }`}
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            Bank & UPI SMS
          </button>
          <button
            type="button"
            onClick={() => setTab('csv')}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition-all active:scale-95 whitespace-nowrap ${
              tab === 'csv'
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200/80 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300'
            }`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            CSV Import
          </button>
          <button
            type="button"
            onClick={() => setTab('receipt_voice')}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition-all active:scale-95 whitespace-nowrap ${
              tab === 'receipt_voice'
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200/80 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300'
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            Receipt & Voice
          </button>
        </div>

        {savedNotice && (
          <p className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            {savedNotice}
          </p>
        )}
      </div>

      {/* TAB 1: ON-DEVICE SMS PARSER */}
      {tab === 'sms' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
          <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#111827]">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                On-Device Indian Bank & UPI SMS Parser
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Parses HDFC, SBI, ICICI, Federal, Axis, Kotak, and UPI alerts locally in your browser.
                OTPs are ignored, scams are flagged, duplicates are blocked, and raw SMS never leaves your device.
              </p>
            </div>

            {/* Quick Indian SMS Test Samples */}
            <div>
              <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                Test with sample Indian bank SMS formats:
              </p>
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap">
                {SAMPLE_INDIAN_SMS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => {
                      setSender(sample.sender);
                      setSmsText(sample.body);
                      setSmsResult(null);
                      setAiSmsError(null);
                    }}
                    className="min-h-[36px] shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition-colors active:scale-95 hover:border-emerald-400 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-emerald-600"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Sender ID
                </label>
                <input
                  type="text"
                  value={sender}
                  onChange={(e) => setSender(e.target.value)}
                  placeholder="XX-HDFCBK"
                  className="num mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Paste Bank or UPI SMS
                </label>
                <textarea
                  rows={3}
                  value={smsText}
                  onChange={(e) => setSmsText(e.target.value)}
                  placeholder="Paste SMS e.g. Amt Sent Rs.485.00 From HDFC Bank A/C *4821 To SWIGGY..."
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleParseSms}
                disabled={!smsText.trim()}
                className="min-h-[44px] flex-1 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white active:scale-[0.98] hover:bg-emerald-700 disabled:opacity-50 sm:flex-none"
              >
                Parse On-Device
              </button>
              <button
                type="button"
                onClick={handleAiSmsFallback}
                disabled={!smsText.trim() || aiParsingSms}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 active:scale-[0.98] hover:bg-slate-50 disabled:opacity-50 sm:flex-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {aiParsingSms ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                AI (Masked)
              </button>
            </div>

            {aiSmsError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{aiSmsError}</p>
            )}

            {/* Parse Result */}
            {smsResult && (
              <div className="border-t border-slate-100 pt-5 dark:border-slate-800">
                {smsResult.status === 'scam_blocked' && (
                  <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-900/60 dark:bg-red-950/30">
                    <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
                    <div>
                      <p className="text-sm font-semibold text-red-800 dark:text-red-300">
                        Fraud / Scam SMS Warning
                      </p>
                      <p className="mt-1 text-xs text-red-700 dark:text-red-400">
                        {smsResult.scamReason || smsResult.reason} — Blocked from ledger. Do not click links or share OTP/PIN.
                      </p>
                    </div>
                  </div>
                )}

                {(smsResult.status === 'ignored_otp' || smsResult.status === 'duplicate') && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {smsResult.status === 'duplicate' ? 'Duplicate Blocked' : 'Ignored Automatically'}
                    </p>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{smsResult.reason}</p>
                  </div>
                )}

                {smsResult.status === 'needs_ai' && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/30">
                    <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                      Unrecognized Bank Format — Ready for Masked AI Fallback
                    </p>
                    <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                      {smsResult.reason} Click "Parse with AI (PII Masked)" above to extract via Gemini.
                    </p>
                    <p className="num mt-2 text-xs text-slate-600 dark:text-slate-400">
                      Masked preview: {smsResult.maskedBody}
                    </p>
                  </div>
                )}

                {smsResult.status === 'parsed' && smsResult.transaction && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          Parsed on device · Confidence {Math.round((smsResult.transaction.confidence ?? 0.9) * 100)}%
                        </p>
                        <h4 className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
                          {smsResult.transaction.merchant}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {smsResult.transaction.type.toUpperCase()} · Category: {smsResult.transaction.categoryId}
                          {smsResult.accountLast4 ? ` · A/c *${smsResult.accountLast4}` : ''}
                          {smsResult.transaction.refNo ? ` · Ref ${smsResult.transaction.refNo}` : ''}
                          {smsResult.detectedBalance ? ` · Avl Bal ${formatINR(smsResult.detectedBalance)}` : ''}
                        </p>
                      </div>
                      <p className="num text-2xl font-semibold text-slate-900 dark:text-slate-50">
                        {formatINR(smsResult.transaction.amount)}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={handleSaveParsedSms}
                        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                      >
                        Add to Ledger
                      </button>
                      <button
                        type="button"
                        onClick={() => setSmsResult(null)}
                        className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                      >
                        Discard
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Device-Only Raw SMS Processing Log */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white lg:col-span-5 dark:border-slate-800 dark:bg-[#111827]">
            <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                On-Device Capture Log
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Stored strictly in local device storage; never synced externally.
              </p>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[420px] overflow-y-auto">
              {state.rawMessages.length === 0 ? (
                <p className="px-5 py-8 text-xs text-slate-500">No SMS processed yet.</p>
              ) : (
                state.rawMessages.map((msg) => (
                  <div key={msg.id} className="px-5 py-3.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="num font-semibold text-slate-800 dark:text-slate-200">
                        {msg.sender}
                      </span>
                      <span
                        className={`font-medium ${
                          msg.status === 'parsed'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : msg.status === 'scam_blocked'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-slate-500'
                        }`}
                      >
                        {msg.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                      {msg.preview}
                    </p>
                    {msg.reason && (
                      <p className="mt-0.5 text-[11px] text-slate-400">{msg.reason}</p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CSV STATEMENT IMPORT */}
      {tab === 'csv' && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#111827]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Bank Statement CSV Importer
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Zero-permission fallback: upload a bank statement CSV (`Date,Description,Type,Amount,RefNo`) to auto-categorise and deduplicate rows.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={csvAccountId}
                onChange={(e) => setCsvAccountId(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} (*{a.last4})
                  </option>
                ))}
              </select>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700">
                <Upload className="h-3.5 w-3.5" />
                Upload CSV
                <input type="file" accept=".csv,text/csv" onChange={handleCsvFile} className="hidden" />
              </label>
              <button
                type="button"
                onClick={handleLoadSampleCsv}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Load Sample Statement
              </button>
            </div>
          </div>

          {csvImportedMsg && (
            <p className="mt-4 text-sm font-medium text-emerald-700 dark:text-emerald-400">
              {csvImportedMsg}
            </p>
          )}

          {csvPreview.length > 0 && (
            <div className="mt-6">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Previewing {csvPreview.length} rows ready to import
                </p>
                <button
                  type="button"
                  onClick={handleImportCsvRows}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  Import All Rows
                </button>
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Date</th>
                      <th className="px-4 py-2.5 font-medium">Merchant</th>
                      <th className="px-4 py-2.5 font-medium">Auto-Category</th>
                      <th className="px-4 py-2.5 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {csvPreview.map((row, idx) => (
                      <tr key={idx}>
                        <td className="num px-4 py-2.5 text-slate-600 dark:text-slate-400">
                          {row.date.slice(0, 10)}
                        </td>
                        <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                          {row.merchant}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600 dark:text-slate-400">
                          {row.categoryId}
                        </td>
                        <td
                          className={`num px-4 py-2.5 text-right font-semibold ${
                            row.type === 'credit'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {row.type === 'credit' ? '+' : '-'}
                          {formatINR(row.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: RECEIPT SCANNER & VOICE / NATURAL LANGUAGE ENTRY */}
      {tab === 'receipt_voice' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
          {/* Voice & Natural Language */}
          <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#111827]">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Voice & Natural-Language Entry
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Speak or type naturally in English, Manglish, or Malayalam (e.g., "spent 250 on petrol at HPCL" or "paid 600 for dinner #office").
              </p>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={voiceInput}
                onChange={(e) => setVoiceInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleParseNl()}
                placeholder='e.g. "Spent 250 on petrol at HPCL"'
                className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleStartVoice}
                aria-label="Dictate expense"
                className={`inline-flex items-center justify-center rounded-lg border px-3.5 py-2.5 text-sm transition-colors ${
                  listening
                    ? 'border-red-500 bg-red-50 text-red-600 dark:bg-red-950/40'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <Mic className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleParseNl}
              disabled={!voiceInput.trim() || parsingNl}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {parsingNl ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Extract with Gemini
            </button>

            {nlDraft && (
              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {nlDraft.merchant}
                    </p>
                    <p className="text-xs text-slate-500">
                      {nlDraft.type.toUpperCase()} · {nlDraft.categoryId}
                      {nlDraft.tags.length > 0 ? ` · ${nlDraft.tags.join(' ')}` : ''}
                    </p>
                  </div>
                  <p className="num text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {formatINR(nlDraft.amount)}
                  </p>
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onAddTransaction(nlDraft);
                      notify(`Added ${nlDraft.merchant} (${formatINR(nlDraft.amount)})`);
                      setNlDraft(null);
                      setVoiceInput('');
                    }}
                    className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                  >
                    Save to Ledger
                  </button>
                  <button
                    type="button"
                    onClick={() => setNlDraft(null)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Receipt Photo Scanner & Warranty Extractor */}
          <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#111827]">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Receipt Photo & Warranty Scanner
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Upload a photo of a bill or invoice. Gemini Vision extracts merchant, total, date, category, and product warranty period.
              </p>
            </div>

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition-colors hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-900/50">
              {receiptLoading ? (
                <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
              ) : (
                <Camera className="h-6 w-6 text-slate-400" />
              )}
              <span className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                {receiptLoading ? 'Scanning receipt with Gemini...' : 'Choose receipt image (JPG / PNG)'}
              </span>
              <span className="mt-1 text-xs text-slate-500">Extracts total & warranty dates</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleReceiptUpload}
                className="hidden"
                disabled={receiptLoading}
              />
            </label>

            {receiptDraft && (
              <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {receiptDraft.merchant}
                    </p>
                    <p className="text-xs text-slate-500">
                      {receiptDraft.categoryId} · {receiptDraft.date.slice(0, 10)}
                      {receiptDraft.warrantyUntil ? ` · Warranty until ${receiptDraft.warrantyUntil}` : ''}
                    </p>
                  </div>
                  <p className="num text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {formatINR(receiptDraft.amount)}
                  </p>
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onAddTransaction(receiptDraft);
                      notify(`Saved scanned bill: ${receiptDraft.merchant}`);
                      setReceiptDraft(null);
                    }}
                    className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                  >
                    Save Bill
                  </button>
                  <button
                    type="button"
                    onClick={() => setReceiptDraft(null)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}

            {captureError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{captureError}</p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
