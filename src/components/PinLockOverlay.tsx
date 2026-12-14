import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';

interface PinLockOverlayProps {
  expectedPin: string;
  onUnlock: () => void;
}

export function PinLockOverlay({ expectedPin, onUnlock }: PinLockOverlayProps) {
  const [entered, setEntered] = useState('');
  const [error, setError] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (entered === expectedPin) {
      setError(false);
      setEntered('');
      onUnlock();
    } else {
      setError(true);
      setEntered('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xs rounded-2xl border border-slate-800 bg-[#111827] p-6 text-center text-slate-100"
      >
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600/20 text-emerald-400">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="mt-4 text-lg font-semibold">Kaasu is Locked</h2>
        <p className="mt-1 text-xs text-slate-400">Enter your 4-digit PIN to view your finances.</p>
        <input
          type="password"
          inputMode="numeric"
          maxLength={4}
          autoFocus
          value={entered}
          onChange={(e) => {
            setError(false);
            setEntered(e.target.value.replace(/\D/g, '').slice(0, 4));
          }}
          placeholder="••••"
          className="num mt-4 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-center text-2xl tracking-[0.5em] text-white focus:border-emerald-500 focus:outline-none"
        />
        {error && <p className="mt-2 text-xs text-red-400">Incorrect PIN. Try again.</p>}
        <button
          type="submit"
          className="mt-4 w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
        >
          Unlock
        </button>
      </form>
    </div>
  );
}
