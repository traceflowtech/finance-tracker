import {
  ArrowDownLeft,
  ArrowLeftRight,
  Briefcase,
  Car,
  Film,
  GraduationCap,
  HeartPulse,
  Home,
  Receipt,
  ShoppingBag,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { TransactionType } from '../types/finance';

export interface CategoryVisual {
  icon: LucideIcon;
  bg: string;
  fg: string;
}

const CATEGORY_MAP: Record<string, CategoryVisual> = {
  food: {
    icon: Utensils,
    bg: 'bg-orange-100/80 dark:bg-orange-950/60',
    fg: 'text-orange-700 dark:text-orange-300',
  },
  groceries: {
    icon: ShoppingBag,
    bg: 'bg-emerald-100/80 dark:bg-emerald-950/60',
    fg: 'text-emerald-700 dark:text-emerald-300',
  },
  transport: {
    icon: Car,
    bg: 'bg-sky-100/80 dark:bg-sky-950/60',
    fg: 'text-sky-700 dark:text-sky-300',
  },
  bills: {
    icon: Receipt,
    bg: 'bg-amber-100/80 dark:bg-amber-950/60',
    fg: 'text-amber-700 dark:text-amber-300',
  },
  rent: {
    icon: Home,
    bg: 'bg-indigo-100/80 dark:bg-indigo-950/60',
    fg: 'text-indigo-700 dark:text-indigo-300',
  },
  shopping: {
    icon: ShoppingBag,
    bg: 'bg-rose-100/80 dark:bg-rose-950/60',
    fg: 'text-rose-700 dark:text-rose-300',
  },
  health: {
    icon: HeartPulse,
    bg: 'bg-red-100/80 dark:bg-red-950/60',
    fg: 'text-red-700 dark:text-red-300',
  },
  entertainment: {
    icon: Film,
    bg: 'bg-purple-100/80 dark:bg-purple-950/60',
    fg: 'text-purple-700 dark:text-purple-300',
  },
  education: {
    icon: GraduationCap,
    bg: 'bg-blue-100/80 dark:bg-blue-950/60',
    fg: 'text-blue-700 dark:text-blue-300',
  },
  investments: {
    icon: TrendingUp,
    bg: 'bg-teal-100/80 dark:bg-teal-950/60',
    fg: 'text-teal-700 dark:text-teal-300',
  },
  salary: {
    icon: Wallet,
    bg: 'bg-emerald-100/90 dark:bg-emerald-950/60',
    fg: 'text-emerald-700 dark:text-emerald-300',
  },
  freelance: {
    icon: Briefcase,
    bg: 'bg-emerald-100/90 dark:bg-emerald-950/60',
    fg: 'text-emerald-700 dark:text-emerald-300',
  },
};

export function getCategoryVisual(categoryId: string, txType?: TransactionType): CategoryVisual {
  if (txType === 'transfer') {
    return {
      icon: ArrowLeftRight,
      bg: 'bg-slate-100 dark:bg-slate-800',
      fg: 'text-slate-600 dark:text-slate-300',
    };
  }
  if (CATEGORY_MAP[categoryId]) {
    return CATEGORY_MAP[categoryId];
  }
  if (txType === 'credit') {
    return {
      icon: ArrowDownLeft,
      bg: 'bg-emerald-100/80 dark:bg-emerald-950/60',
      fg: 'text-emerald-700 dark:text-emerald-300',
    };
  }
  return {
    icon: Tag,
    bg: 'bg-slate-100 dark:bg-slate-800',
    fg: 'text-slate-600 dark:text-slate-300',
  };
}
