import { AlertOctagon, AlertTriangle, CheckCircle2, ClipboardCheck } from 'lucide-react';
import type { StockStatus, TransactionType } from '../types/inventory';
import { getStatusLabel } from '../utils/inventoryLogic';

interface StatusBadgeProps {
  status: StockStatus;
  compact?: boolean;
}

const STATUS_STYLES: Record<StockStatus, string> = {
  aman: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
  menipis: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
  habis: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
  perlu_cek: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70',
};

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const Icon =
    status === 'aman'
      ? CheckCircle2
      : status === 'menipis'
      ? AlertTriangle
      : status === 'habis'
      ? AlertOctagon
      : ClipboardCheck;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border font-medium whitespace-nowrap shrink-0 ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-0.5 text-xs'
      } ${STATUS_STYLES[status]}`}
    >
      <Icon className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} aria-hidden="true" />
      {getStatusLabel(status)}
    </span>
  );
}

const TX_STYLES: Record<TransactionType, { label: string; className: string }> = {
  masuk: {
    label: 'Masuk',
    className:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
  },
  keluar: {
    label: 'Keluar',
    className:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
  },
  waste: {
    label: 'Waste',
    className:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
  },
  penyesuaian: {
    label: 'Opname',
    className:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70',
  },
};

export function TransactionTypeBadge({ type }: { type: TransactionType }) {
  const cfg = TX_STYLES[type];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}
