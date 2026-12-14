export function formatINR(amount: number, hideAmounts = false, showSign = false): string {
  if (hideAmounts) return '₹ •••••';
  const abs = Math.abs(Math.round(amount));
  const formatted = abs.toLocaleString('en-IN');
  if (amount < 0) return `-₹${formatted}`;
  if (showSign && amount > 0) return `+₹${formatted}`;
  return `₹${formatted}`;
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00`);
  const today = new Date();
  const todayIso = today.toISOString().slice(0, 10);
  const yest = new Date(today);
  yest.setDate(today.getDate() - 1);
  const yestIso = yest.toISOString().slice(0, 10);

  if (isoDate === todayIso) return 'Today';
  if (isoDate === yestIso) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: d.getFullYear() !== today.getFullYear() ? 'numeric' : undefined });
}

export function daysUntil(isoDate: string): number {
  const target = new Date(`${isoDate}T00:00:00`);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function buildWhatsappReminderText(params: {
  personName: string;
  remaining: number;
  note?: string | null;
  dueDate?: string | null;
  language: 'en' | 'ml';
}): string {
  const amt = `₹${Math.round(params.remaining).toLocaleString('en-IN')}`;
  if (params.language === 'ml') {
    return `ഹായ് ${params.personName}, ${params.note ? `"${params.note}" എന്നതിന് ` : ''}${amt} ബാക്കി നിൽക്കുന്നുണ്ട്.${params.dueDate ? ` അവസാന തീയതി: ${params.dueDate}.` : ''} സൗകര്യം പോലെ UPI ചെയ്യാമോ? നന്ദി!`;
  }
  return `Hi ${params.personName}, quick reminder about ${amt}${params.note ? ` for "${params.note}"` : ''}${params.dueDate ? ` (due ${params.dueDate})` : ''}. Please UPI whenever convenient. Thanks!`;
}
