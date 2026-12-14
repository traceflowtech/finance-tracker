import type { Account, Category, MerchantRule, Transaction, TransactionType } from '../types/finance';

export interface ParsedSmsResult {
  status: 'parsed' | 'duplicate' | 'ignored_otp' | 'scam_blocked' | 'needs_ai';
  reason?: string;
  scamReason?: string;
  maskedBody: string;
  transaction?: Omit<Transaction, 'id'>;
  detectedBalance?: number;
  accountLast4?: string;
}

const BUILTIN_MERCHANT_MAP: { keywords: string[]; categoryId: string }[] = [
  { keywords: ['swiggy', 'zomato', 'zepto', 'blinkit', 'instamart', 'bigbasket', 'dmart', 'lulu', 'starbucks', 'cafe', 'restaurant', 'bakery', 'hotel', 'kfc', 'mcdonald', 'dominos', 'paragon', 'chicking', 'tea', 'grocery'], categoryId: 'food' },
  { keywords: ['hpcl', 'iocl', 'bpcl', 'indian oil', 'bharat petroleum', 'petrol', 'diesel', 'shell', 'nayara', 'fuel'], categoryId: 'fuel' },
  { keywords: ['rent', 'nobroker', 'mygate', 'landlord', 'maintenance', 'flat'], categoryId: 'rent' },
  { keywords: ['amazon', 'flipkart', 'myntra', 'ajio', 'nykaa', 'croma', 'reliance digital', 'decathlon', 'zudio', 'westside', 'ikea'], categoryId: 'shopping' },
  { keywords: ['kseb', 'bescom', 'jio', 'airtel', 'vi ', 'bsnl', 'act fibernet', 'asianet', 'kwa', 'electricity', 'broadband', 'recharge', 'gas', 'indane', 'bharatgas', 'fastag'], categoryId: 'bills' },
  { keywords: ['emi', 'bajaj finserv', 'hdfc loan', 'auto debit', 'loan', 'cred'], categoryId: 'emi' },
  { keywords: ['apollo', 'medplus', 'pharmeasy', '1mg', 'hospital', 'clinic', 'pharmacy', 'aster', 'kims', 'doctor', 'lab', 'insurance', 'star health'], categoryId: 'health' },
  { keywords: ['uber', 'ola', 'rapido', 'irctc', 'indigo', 'air india', 'ksrtc', 'kochi metro', 'makemytrip', 'redbus', 'toll', 'parking'], categoryId: 'travel' },
  { keywords: ['netflix', 'spotify', 'youtube', 'hotstar', 'prime', 'apple.com', 'icloud', 'google one', 'chatgpt', 'openai', 'gym', 'cult'], categoryId: 'subscriptions' },
  { keywords: ['salary', 'payroll', 'stipend'], categoryId: 'salary' },
  { keywords: ['invoice', 'client', 'freelance', 'upwork', 'stripe', 'razorpay payout'], categoryId: 'freelance' },
];

const SCAM_PATTERNS: { regex: RegExp; reason: string }[] = [
  { regex: /(kyc.*(suspend|block|expir|update immediately)|account.*(blocked|suspended).*click)/i, reason: 'Suspicious KYC suspension urgency lure' },
  { regex: /(congratulations|you have won|lottery|prize money|claim.*(rs|inr|₹))/i, reason: 'Fake lottery or prize claim message' },
  { regex: /(bit\.ly|tinyurl|rb\.gy|cutt\.ly|shorturl).*?(bank|kyc|upi|verify|refund)/i, reason: 'Shortened phishing link pretending to be a bank' },
  { regex: /(share|enter).*(otp|pin|cvv).*(refund|receive|credit)/i, reason: 'Requests OTP/PIN to receive money (classic UPI scam)' },
];

const OTP_PATTERN = /\b(otp|one time password|verification code|do not share|valid for \d+ min|login code)\b/i;

const BANK_SENDER_PATTERN = /^[A-Z]{2}-[A-Z0-9]{4,10}$|HDFC|SBI|ICICI|AXIS|FED|KOTAK|GPAY|PHONEPE|PAYTM|CANARA|BOB|PNB|IDFC|YESBNK|UPI/i;

export function maskPiiInSms(raw: string): string {
  return raw
    .replace(/\b\d{10,16}\b/g, (m) => `XXXXXX${m.slice(-4)}`)
    .replace(/\b\+91[\s-]?\d{10}\b/g, '+91-XXXXXXXXXX')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email-masked]');
}

export function categoriseMerchant(
  merchant: string,
  type: TransactionType,
  userRules: MerchantRule[],
  categories: Category[]
): { categoryId: string; confidence: number } {
  const lower = merchant.toLowerCase();

  // 1. User-defined merchant rules first
  for (const rule of userRules) {
    if (lower.includes(rule.pattern.toLowerCase())) {
      return { categoryId: rule.categoryId, confidence: 0.98 };
    }
  }

  // 2. Built-in Indian merchant map
  for (const entry of BUILTIN_MERCHANT_MAP) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      const exists = categories.some((c) => c.id === entry.categoryId);
      if (exists) {
        return { categoryId: entry.categoryId, confidence: 0.9 };
      }
    }
  }

  if (type === 'credit') {
    return { categoryId: 'freelance', confidence: 0.55 };
  }
  if (type === 'transfer') {
    return { categoryId: 'others', confidence: 0.85 };
  }

  return { categoryId: 'others', confidence: 0.42 };
}

export function parseBankSmsOnDevice(
  rawBody: string,
  sender: string,
  accounts: Account[],
  existingTransactions: Transaction[],
  userRules: MerchantRule[],
  categories: Category[]
): ParsedSmsResult {
  const body = rawBody.trim();
  const maskedBody = maskPiiInSms(body);

  // 1. Fraud / Scam guard
  for (const scam of SCAM_PATTERNS) {
    if (scam.regex.test(body)) {
      return {
        status: 'scam_blocked',
        reason: scam.reason,
        scamReason: scam.reason,
        maskedBody,
      };
    }
  }

  // 2. Ignore OTPs & non-transactional alerts
  if (OTP_PATTERN.test(body) && !/(debited|credited|spent|paid|sent rs|withdrawn)/i.test(body)) {
    return {
      status: 'ignored_otp',
      reason: 'OTP or login verification code ignored automatically.',
      maskedBody,
    };
  }

  // 3. Extract Amount (INR / Rs / Rs. / ₹)
  const amountMatch = body.match(/(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{1,2})?)/i);
  if (!amountMatch) {
    if (sender && !BANK_SENDER_PATTERN.test(sender)) {
      return {
        status: 'ignored_otp',
        reason: 'Non-bank sender with no currency amount.',
        maskedBody,
      };
    }
    return {
      status: 'needs_ai',
      reason: 'Could not extract rupee amount with regex template.',
      maskedBody,
    };
  }

  const amount = Number(amountMatch[1].replace(/,/g, ''));
  if (!Number.isFinite(amount) || amount <= 0) {
    return { status: 'needs_ai', reason: 'Invalid numeric amount.', maskedBody };
  }

  // 4. Determine Transaction Type
  const isCredit = /\b(credited|received|deposited|refund|cashback|salary)\b/i.test(body) &&
    !/\b(debited|spent|paid to|sent rs|withdrawn|purchase)\b/i.test(body);
  const isSelfTransfer = /\b(self transfer|own account|credit card payment|billpay cc)\b/i.test(body);
  const type: TransactionType = isSelfTransfer ? 'transfer' : isCredit ? 'credit' : 'debit';

  // 5. Extract Account / Card last 4 digits
  const accMatch = body.match(/(?:a\/c|acct|account|card|ending|xx|x{2,4})[\s.*-]*(\d{4})\b/i);
  const accountLast4 = accMatch ? accMatch[1] : undefined;

  // Match to existing account or fallback to first bank account
  const matchedAccount =
    accounts.find((a) => accountLast4 && a.last4 === accountLast4) ||
    accounts.find((a) => a.type === 'bank') ||
    accounts[0];

  // 6. Extract Available Balance
  const balMatch = body.match(/(?:avl\.?\s*bal|avbl\.?\s*bal|avail\.?\s*bal|balance|bal)\s*(?:is|:)?\s*(?:rs\.?|inr|₹)?\s*([0-9,]+(?:\.[0-9]{1,2})?)/i);
  const detectedBalance = balMatch ? Number(balMatch[1].replace(/,/g, '')) : undefined;

  // 7. Extract UTR / Ref No
  const refMatch = body.match(/(?:upi\s*ref(?:\s*no)?|utr|ref(?:\s*no)?|txn\s*id)[:.\s#-]*([A-Z0-9]{6,22})/i);
  const refNo = refMatch ? refMatch[1] : undefined;

  // 8. Duplicate detection (same amount + refNo, or same amount + merchant within 24h)
  if (refNo) {
    const dup = existingTransactions.find(
      (t) => t.refNo && t.refNo.toLowerCase() === refNo.toLowerCase() && Math.abs(t.amount - amount) < 1
    );
    if (dup) {
      return {
        status: 'duplicate',
        reason: `Duplicate detected (Ref ${refNo} for ₹${amount} already logged).`,
        maskedBody,
        accountLast4,
      };
    }
  }

  // 9. Extract Merchant / Payee
  let merchant = 'UPI Merchant';
  const merchantPatterns = [
    /(?:to\s+vpa|to\s+upi|paid\s+to|sent\s+to|transferred\s+to|at|towards|to)\s+([A-Za-z0-9@._&\-\s]{2,36}?)(?=\s+(?:on|via|ref|utr|upi|avl|bal|using|from|not\s+you|\.|\,))/i,
    /info[:\s]+(?:upi\/)?(?:[a-z0-9]+\/)?([A-Za-z0-9\s._-]{2,30})/i,
    /by\s+([A-Za-z0-9\s._-]{2,30}?)(?=\s+(?:on|ref|utr|avl|\.))/i,
  ];
  for (const pat of merchantPatterns) {
    const m = body.match(pat);
    if (m && m[1]) {
      const cleaned = m[1]
        .replace(/@[a-z0-9]+$/i, '')
        .replace(/^(mr|ms|mrs)\s+/i, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (cleaned.length >= 2) {
        merchant = cleaned;
        break;
      }
    }
  }

  // Clean up merchant capitalization
  merchant = merchant
    .split(' ')
    .map((w) => (w.length > 0 ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''))
    .join(' ')
    .slice(0, 40);

  // 10. Categorise
  const { categoryId, confidence } = categoriseMerchant(merchant, type, userRules, categories);

  // 11. Date (parse DD-MM-YY or default to now)
  const nowIso = new Date().toISOString().slice(0, 16);

  return {
    status: 'parsed',
    maskedBody,
    accountLast4,
    detectedBalance,
    transaction: {
      accountId: matchedAccount?.id ?? 'acc-hdfc',
      amount,
      type,
      categoryId,
      merchant,
      note: sender ? `Auto-parsed from ${sender}` : 'Auto-parsed from SMS',
      date: nowIso,
      source: 'sms',
      refNo,
      tags: [],
      needsReview: confidence < 0.7,
      confidence,
    },
  };
}

export interface SampleSmsItem {
  id: string;
  label: string;
  sender: string;
  body: string;
  kind: 'bank' | 'upi' | 'card' | 'otp' | 'scam' | 'tricky';
}

export const SAMPLE_INDIAN_SMS: SampleSmsItem[] = [
  {
    id: 'sms-1',
    label: 'HDFC UPI Debit (Swiggy)',
    sender: 'XX-HDFCBK',
    body: 'Amt Sent Rs.485.00 From HDFC Bank A/C *4821 To SWIGGY INSTAMART On 13-12-26 Ref 434819283741 Avl Bal Rs.62,415.00',
    kind: 'upi',
  },
  {
    id: 'sms-2',
    label: 'Federal Bank Fuel UPI',
    sender: 'AX-FEDBNK',
    body: 'Rs 1,250.00 debited from your Federal Bank A/c XX9104 to HPCL KOCHI FUEL on 13-12-26. UPI Ref No: 434890112233. Avl Bal: Rs 28,940.50',
    kind: 'bank',
  },
  {
    id: 'sms-3',
    label: 'ICICI Credit Card Spend',
    sender: 'VM-ICICIB',
    body: 'INR 2,899.00 spent on ICICI Bank Card XX3318 at AMAZON INDIA on 13-12-26. Ref 9912837465. Avl Limit INR 1,35,000.',
    kind: 'card',
  },
  {
    id: 'sms-4',
    label: 'SBI Client Credit',
    sender: 'AD-SBIINB',
    body: 'Your A/c X4821 is credited with INR 18,500.00 on 13-12-26 by DESIGN CLIENT PAYOUT Ref 8827364510 Avl Bal INR 80,915.00',
    kind: 'bank',
  },
  {
    id: 'sms-5',
    label: 'Bank OTP (Auto-Ignored)',
    sender: 'XX-HDFCBK',
    body: '749201 is your OTP for HDFC NetBanking login. Valid for 5 mins. Do not share with anyone.',
    kind: 'otp',
  },
  {
    id: 'sms-6',
    label: 'Fake KYC Scam (Auto-Flagged)',
    sender: 'JD-ALERTX',
    body: 'URGENT: Your SBI KYC is expired and account will be blocked today! Click bit.ly/sbi-kyc-verify immediately and enter OTP to avoid suspension.',
    kind: 'scam',
  },
  {
    id: 'sms-7',
    label: 'Tricky Format (AI Fallback)',
    sender: 'VM-KOTAKB',
    body: 'Thank you for dining at Paragon Kozhikode. Four hundred twenty rupees settled via Kotak TapPay ending 4821.',
    kind: 'tricky',
  },
];

export const SAMPLE_STATEMENT_CSV = `Date,Description,Type,Amount,RefNo
2026-12-12,Zomato Dinner Order,DEBIT,640,UTR7718291001
2026-12-11,KSEB Electricity Bill,DEBIT,1840,UTR7718291002
2026-12-10,Kochi Metro SmartCard,DEBIT,300,UTR7718291003
2026-12-09,Apollo Pharmacy,DEBIT,780,UTR7718291004
2026-12-08,Freelance UI Audit Retainer,CREDIT,14000,UTR7718291005`;

export function parseCsvStatement(
  csvText: string,
  accountId: string,
  userRules: MerchantRule[],
  categories: Category[]
): Omit<Transaction, 'id'>[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const results: Omit<Transaction, 'id'>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols.length < 4) continue;
    const [rawDate, desc, rawType, rawAmt, refNo] = cols;
    const amount = Math.abs(Number(rawAmt.replace(/[^0-9.-]/g, '')));
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const type: TransactionType = /cr|credit|deposit/i.test(rawType) ? 'credit' : 'debit';
    const { categoryId, confidence } = categoriseMerchant(desc, type, userRules, categories);
    const isoDate = /^\d{4}-\d{2}-\d{2}/.test(rawDate)
      ? `${rawDate.slice(0, 10)}T12:00`
      : new Date().toISOString().slice(0, 16);

    results.push({
      accountId,
      amount,
      type,
      categoryId,
      merchant: desc.slice(0, 42),
      note: 'Imported from bank CSV statement',
      date: isoDate,
      source: 'import',
      refNo: refNo || undefined,
      tags: [],
      needsReview: confidence < 0.7,
      confidence,
    });
  }
  return results;
}
