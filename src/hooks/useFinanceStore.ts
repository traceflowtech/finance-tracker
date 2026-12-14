import { useCallback, useEffect, useState } from 'react';
import {
  createEmptyFinanceState,
  createInitialFinanceState,
  DEFAULT_CATEGORIES,
} from '../lib/seedData';
import type {
  Account,
  Budget,
  Category,
  FinanceState,
  Goal,
  IouEntry,
  MerchantRule,
  Person,
  RawMessageLog,
  Reminder,
  Transaction,
  UserProfile,
} from '../types/finance';

const STORAGE_KEY = 'kaasu_finance_state_v2';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function loadInitialState(): FinanceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FinanceState;
      if (parsed && parsed.profile && Array.isArray(parsed.transactions)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to clean onboarding state
  }
  return createEmptyFinanceState();
}

export function useFinanceStore() {
  const [state, setState] = useState<FinanceState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.profile.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.profile.theme]);

  const updateProfile = useCallback((patch: Partial<UserProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  }, []);

  const addTransaction = useCallback(
    (
      input: Omit<Transaction, 'id'>,
      options?: {
        splitWithPersonIds?: string[];
        detectedBalance?: number;
      }
    ): string => {
      const txId = makeId('tx');
      setState((prev) => {
        const nextAccounts = prev.accounts.map((acc) => {
          if (acc.id === input.accountId) {
            if (typeof options?.detectedBalance === 'number' && acc.type === 'bank') {
              return { ...acc, currentBalance: options.detectedBalance };
            }
            const delta =
              input.type === 'credit'
                ? input.amount
                : -input.amount;
            return { ...acc, currentBalance: acc.currentBalance + delta };
          }
          if (input.type === 'transfer' && input.toAccountId && acc.id === input.toAccountId) {
            return { ...acc, currentBalance: acc.currentBalance + input.amount };
          }
          return acc;
        });

        // Optional split bill -> auto-create IOU entries for each friend
        let nextIous = prev.ious;
        if (options?.splitWithPersonIds && options.splitWithPersonIds.length > 0 && input.type === 'debit') {
          const share = Math.round(input.amount / (options.splitWithPersonIds.length + 1));
          const dueDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
          const createdIous: IouEntry[] = options.splitWithPersonIds.map((pid) => ({
            id: makeId('iou'),
            personId: pid,
            direction: 'lent',
            amount: share,
            date: input.date.slice(0, 10),
            dueDate,
            note: `Split bill: ${input.merchant}`,
            status: 'open',
            payments: [],
          }));
          nextIous = [...createdIous, ...prev.ious];
        }

        // Auto-mark matching upcoming reminder if merchant/amount closely matches
        const nextReminders = prev.reminders.map((rem) => {
          if (
            rem.status !== 'paid' &&
            input.type === 'debit' &&
            Math.abs(rem.amount - input.amount) <= Math.max(50, rem.amount * 0.05) &&
            (input.merchant.toLowerCase().includes(rem.title.split(' ')[0].toLowerCase()) ||
              rem.categoryId === input.categoryId)
          ) {
            return { ...rem, status: 'paid' as const };
          }
          return rem;
        });

        return {
          ...prev,
          accounts: nextAccounts,
          transactions: [{ ...input, id: txId }, ...prev.transactions],
          ious: nextIous,
          reminders: nextReminders,
        };
      });
      return txId;
    },
    []
  );

  const updateTransaction = useCallback((id: string, patch: Partial<Transaction>) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.transactions.find((t) => t.id === id);
      if (!target) return prev;
      const nextAccounts = prev.accounts.map((acc) => {
        if (acc.id === target.accountId) {
          const reverse = target.type === 'credit' ? -target.amount : target.amount;
          return { ...acc, currentBalance: acc.currentBalance + reverse };
        }
        if (target.type === 'transfer' && target.toAccountId && acc.id === target.toAccountId) {
          return { ...acc, currentBalance: acc.currentBalance - target.amount };
        }
        return acc;
      });
      return {
        ...prev,
        accounts: nextAccounts,
        transactions: prev.transactions.filter((t) => t.id !== id),
      };
    });
  }, []);

  const addMerchantRule = useCallback((pattern: string, categoryId: string) => {
    const clean = pattern.trim().toLowerCase();
    if (!clean) return;
    setState((prev) => {
      const exists = prev.merchantRules.some((r) => r.pattern.toLowerCase() === clean);
      const nextRules: MerchantRule[] = exists
        ? prev.merchantRules.map((r) =>
            r.pattern.toLowerCase() === clean ? { ...r, categoryId, createdBy: 'user' } : r
          )
        : [{ id: makeId('rule'), pattern: clean, categoryId, createdBy: 'user' }, ...prev.merchantRules];

      // Also apply to matching transactions in review queue
      const nextTxs = prev.transactions.map((t) =>
        t.merchant.toLowerCase().includes(clean)
          ? { ...t, categoryId, needsReview: false, confidence: 0.98 }
          : t
      );

      return { ...prev, merchantRules: nextRules, transactions: nextTxs };
    });
  }, []);

  const addCategory = useCallback((name: string, type: 'expense' | 'income', color: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const id = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    setState((prev) => {
      if (prev.categories.some((c) => c.id === id)) return prev;
      const next: Category = { id, name: trimmed, mlName: trimmed, type, color, isCustom: true };
      return { ...prev, categories: [...prev.categories, next] };
    });
  }, []);

  const upsertBudget = useCallback((budget: Omit<Budget, 'id'> & { id?: string }) => {
    setState((prev) => {
      if (budget.id) {
        return {
          ...prev,
          budgets: prev.budgets.map((b) => (b.id === budget.id ? { ...b, ...budget } : b)),
        };
      }
      return {
        ...prev,
        budgets: [...prev.budgets, { ...budget, id: makeId('bud') }],
      };
    });
  }, []);

  const deleteBudget = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      budgets: prev.budgets.filter((b) => b.id !== id),
    }));
  }, []);

  const addPerson = useCallback((person: Omit<Person, 'id'>): string => {
    const id = makeId('p');
    setState((prev) => ({
      ...prev,
      people: [...prev.people, { ...person, id }],
    }));
    return id;
  }, []);

  const addIou = useCallback((entry: Omit<IouEntry, 'id' | 'status' | 'payments'>) => {
    setState((prev) => ({
      ...prev,
      ious: [
        { ...entry, id: makeId('iou'), status: 'open', payments: [] },
        ...prev.ious,
      ],
    }));
  }, []);

  const addIouPayment = useCallback(
    (iouId: string, amount: number, note?: string, transactionId?: string) => {
      if (amount <= 0) return;
      setState((prev) => ({
        ...prev,
        ious: prev.ious.map((iou) => {
          if (iou.id !== iouId) return iou;
          const nextPayments = [
            ...iou.payments,
            {
              id: makeId('pay'),
              amount,
              date: new Date().toISOString().slice(0, 10),
              note,
              transactionId,
            },
          ];
          const totalPaid = nextPayments.reduce((s, p) => s + p.amount, 0);
          const status = totalPaid >= iou.amount ? 'settled' : 'partial';
          return { ...iou, payments: nextPayments, status };
        }),
        transactions: transactionId
          ? prev.transactions.map((t) =>
              t.id === transactionId ? { ...t, linkedIouId: iouId, needsReview: false } : t
            )
          : prev.transactions,
      }));
    },
    []
  );

  const settleIou = useCallback((iouId: string) => {
    setState((prev) => ({
      ...prev,
      ious: prev.ious.map((iou) => {
        if (iou.id !== iouId) return iou;
        const paid = iou.payments.reduce((s, p) => s + p.amount, 0);
        const rem = Math.max(0, iou.amount - paid);
        return {
          ...iou,
          status: 'settled',
          payments:
            rem > 0
              ? [
                  ...iou.payments,
                  {
                    id: makeId('pay'),
                    amount: rem,
                    date: new Date().toISOString().slice(0, 10),
                    note: 'Marked settled',
                  },
                ]
              : iou.payments,
        };
      }),
    }));
  }, []);

  const addReminder = useCallback((rem: Omit<Reminder, 'id'>) => {
    setState((prev) => ({
      ...prev,
      reminders: [...prev.reminders, { ...rem, id: makeId('rem') }],
    }));
  }, []);

  const markReminderPaid = useCallback((id: string, logTransaction = true) => {
    setState((prev) => {
      const rem = prev.reminders.find((r) => r.id === id);
      if (!rem) return prev;
      let nextTxs = prev.transactions;
      let nextAccounts = prev.accounts;
      if (logTransaction && rem.status !== 'paid') {
        const accId = rem.accountId || prev.accounts[0]?.id || 'acc-hdfc';
        const tx: Transaction = {
          id: makeId('tx'),
          accountId: accId,
          amount: rem.amount,
          type: 'debit',
          categoryId: rem.categoryId,
          merchant: rem.title,
          note: 'Paid via payment reminder',
          date: new Date().toISOString().slice(0, 16),
          source: 'manual',
          tags: [],
          isRecurring: rem.repeatRule !== 'once',
        };
        nextTxs = [tx, ...prev.transactions];
        nextAccounts = prev.accounts.map((a) =>
          a.id === accId ? { ...a, currentBalance: a.currentBalance - rem.amount } : a
        );
      }
      return {
        ...prev,
        accounts: nextAccounts,
        transactions: nextTxs,
        reminders: prev.reminders.map((r) => (r.id === id ? { ...r, status: 'paid' } : r)),
      };
    });
  }, []);

  const deleteReminder = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      reminders: prev.reminders.filter((r) => r.id !== id),
    }));
  }, []);

  const addGoal = useCallback((goal: Omit<Goal, 'id'>) => {
    setState((prev) => ({
      ...prev,
      goals: [...prev.goals, { ...goal, id: makeId('goal') }],
    }));
  }, []);

  const contributeToGoal = useCallback((goalId: string, amount: number, fromAccountId?: string) => {
    if (amount <= 0) return;
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId ? { ...g, savedAmount: g.savedAmount + amount } : g
      ),
      accounts: fromAccountId
        ? prev.accounts.map((a) =>
            a.id === fromAccountId ? { ...a, currentBalance: a.currentBalance - amount } : a
          )
        : prev.accounts,
    }));
  }, []);

  const deleteGoal = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== id),
    }));
  }, []);

  const addAccount = useCallback((acc: Omit<Account, 'id'>) => {
    setState((prev) => ({
      ...prev,
      accounts: [...prev.accounts, { ...acc, id: makeId('acc') }],
    }));
  }, []);

  const logRawMessage = useCallback((entry: Omit<RawMessageLog, 'id'>) => {
    setState((prev) => ({
      ...prev,
      rawMessages: [{ ...entry, id: makeId('raw') }, ...prev.rawMessages].slice(0, 50),
    }));
  }, []);

  const dismissAlert = useCallback((alertId: string) => {
    setState((prev) => ({
      ...prev,
      dismissedAlertIds: [...prev.dismissedAlertIds, alertId],
    }));
  }, []);

  const completeOnboarding = useCallback(
    (payload: {
      profile: Partial<UserProfile>;
      accounts: Omit<Account, 'id'>[];
      budgets: Budget[];
      initialTransactions?: Omit<Transaction, 'id'>[];
    }) => {
      setState((prev) => {
        const createdAccounts: Account[] =
          payload.accounts.length > 0
            ? payload.accounts.map((a, idx) => ({ ...a, id: `acc-${idx + 1}-${Date.now().toString(36)}` }))
            : [
                {
                  id: 'acc-cash',
                  type: 'cash',
                  name: 'Cash Wallet',
                  institution: 'On Hand',
                  last4: 'CASH',
                  openingBalance: 0,
                  currentBalance: 0,
                },
              ];

        const firstAccId = createdAccounts[0].id;
        const importedTxs: Transaction[] = (payload.initialTransactions ?? []).map((tx, idx) => ({
          ...tx,
          id: `tx-init-${idx + 1}-${Date.now().toString(36)}`,
          accountId: tx.accountId || firstAccId,
        }));

        return {
          ...prev,
          profile: {
            ...prev.profile,
            ...payload.profile,
            onboarded: true,
          },
          accounts: createdAccounts,
          budgets: payload.budgets,
          transactions: importedTxs,
          ious: [],
          people: [],
          reminders: [],
          goals: [],
          rawMessages: [],
          dismissedAlertIds: [],
        };
      });
    },
    []
  );

  const importBackupJson = useCallback((jsonText: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<FinanceState>;
      if (!parsed || typeof parsed !== 'object' || !parsed.profile || !Array.isArray(parsed.accounts)) {
        return { ok: false, error: 'Invalid Kaasu backup file. Expected an exported kaasu-backup.json.' };
      }
      const empty = createEmptyFinanceState();
      const hydrated: FinanceState = {
        ...empty,
        ...parsed,
        profile: {
          ...empty.profile,
          ...parsed.profile,
          onboarded: true,
        },
        categories:
          Array.isArray(parsed.categories) && parsed.categories.length > 0
            ? parsed.categories
            : DEFAULT_CATEGORIES,
        accounts: parsed.accounts,
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        budgets: Array.isArray(parsed.budgets) ? parsed.budgets : [],
        people: Array.isArray(parsed.people) ? parsed.people : [],
        ious: Array.isArray(parsed.ious) ? parsed.ious : [],
        reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
        goals: Array.isArray(parsed.goals) ? parsed.goals : [],
        merchantRules: Array.isArray(parsed.merchantRules) ? parsed.merchantRules : empty.merchantRules,
        rawMessages: [],
        dismissedAlertIds: Array.isArray(parsed.dismissedAlertIds) ? parsed.dismissedAlertIds : [],
      };
      setState(hydrated);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Could not read JSON file. Please select a valid backup.' };
    }
  }, []);

  const restartOnboarding = useCallback(() => {
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, onboarded: false },
    }));
  }, []);

  const resetToSampleData = useCallback(() => {
    const fresh = createInitialFinanceState();
    setState(fresh);
  }, []);

  const deleteAllData = useCallback(() => {
    const empty = createEmptyFinanceState();
    setState(empty);
  }, []);

  return {
    state,
    updateProfile,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addMerchantRule,
    addCategory,
    upsertBudget,
    deleteBudget,
    addPerson,
    addIou,
    addIouPayment,
    settleIou,
    addReminder,
    markReminderPaid,
    deleteReminder,
    addGoal,
    contributeToGoal,
    deleteGoal,
    addAccount,
    logRawMessage,
    dismissAlert,
    completeOnboarding,
    importBackupJson,
    restartOnboarding,
    resetToSampleData,
    deleteAllData,
  };
}
