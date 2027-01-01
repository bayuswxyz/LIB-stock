import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calendar,
  ClipboardCheck,
  MessageCircle,
  Plus,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type { AppView, Ingredient, Transaction } from '../types/inventory';
import {
  calculateKPIs,
  formatCurrency,
  formatRelativeTime,
  formatStockWithUnit,
  getCategoryBreakdown,
  getStockStatus,
} from '../utils/inventoryLogic';
import { getNextPurchaseDay, getShoppingList } from '../utils/exportAndSchedule';
import { StatusBadge, TransactionTypeBadge } from './StatusBadge';

interface DashboardViewProps {
  ingredients: Ingredient[];
  transactions: Transaction[];
  latestHealthScore?: number;
  onNavigate: (view: AppView) => void;
  onQuickRestock: (ingredientId: string) => void;
  onRunAudit: () => void;
  onOpenShare?: () => void;
}

export function DashboardView({
  ingredients,
  transactions,
  latestHealthScore,
  onNavigate,
  onQuickRestock,
  onRunAudit,
  onOpenShare,
}: DashboardViewProps) {
  const kpis = calculateKPIs(ingredients, transactions);
  const score = latestHealthScore ?? kpis.healthScore;
  const breakdown = getCategoryBreakdown(ingredients);
  const schedule = getNextPurchaseDay();
  const shopping = getShoppingList(ingredients);

  const urgentItems = ingredients
    .filter((i) => getStockStatus(i) !== 'aman')
    .sort((a, b) => {
      const rank = { habis: 0, menipis: 1, perlu_cek: 2, aman: 3 };
      return rank[getStockStatus(a)] - rank[getStockStatus(b)];
    })
    .slice(0, 6);

  const recentTx = transactions.slice(0, 6);

  const kpiCards = [
    {
      label: 'Nilai Aset Inventaris',
      value: formatCurrency(kpis.totalValueIdr),
      sub: `${kpis.totalItems} SKU aktif terdaftar`,
      icon: Wallet,
      iconBg: 'bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400',
    },
    {
      label: 'Perlu Restock Segera',
      value: `${kpis.restockUrgentCount} item`,
      sub: `${kpis.habisCount} habis · ${kpis.menipisCount} menipis`,
      icon: AlertTriangle,
      iconBg:
        kpis.habisCount > 0
          ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
          : 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    },
    {
      label: 'Perlu Cek Fisik',
      value: `${kpis.perluCekCount} item`,
      sub: kpis.perluCekCount > 0 ? 'Jadwal opname tertunda' : 'Semua rak sudah terverifikasi',
      icon: ClipboardCheck,
      iconBg: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
    },
    {
      label: 'Skor Kesehatan Stok',
      value: `${score}/100`,
      sub: `Waste 7 hari: ${formatCurrency(kpis.wasteValue7dIdr)}`,
      icon: Activity,
      iconBg:
        score >= 80
          ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
          : score >= 60
          ? 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400'
          : 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Dashboard Operasional
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Pantau stok bahan mentah, pergerakan gudang, dan prioritas restock hari ini.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onNavigate('audit');
            onRunAudit();
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 active:scale-[0.98] text-white text-sm font-semibold shadow-sm shadow-orange-600/20 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          Jalankan Audit AI
        </button>
      </div>

      {/* KPI Cards */}
      <section aria-label="Ringkasan metrik inventaris" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  {card.label}
                </span>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg}`}>
                  <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                </div>
              </div>
              <div>
                <p className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                  {card.value}
                </p>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 tabular-nums">
                  {card.sub}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Jadwal Beli Selasa & Jumat */}
      <section
        aria-label="Jadwal belanja bahan baku"
        className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 border-l-4 border-l-orange-500 dark:border-l-orange-500 rounded-2xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col md:flex-row md:items-center md:justify-between gap-4"
      >
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                Jadwal Beli Rutin: Selasa &amp; Jumat
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/70 whitespace-nowrap">
                {schedule.countdownLabel}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1 tabular-nums">
              Belanja berikutnya: <strong className="font-semibold text-slate-900 dark:text-zinc-100">{schedule.formattedDate}</strong>
              {' '}· {shopping.habis.length} habis · {shopping.menipis.length} menipis · {shopping.perluCek.length} cek fisik
              {' '}· Est. belanja: <strong className="font-semibold text-emerald-700 dark:text-emerald-400">{formatCurrency(shopping.totalEstimatedCostIdr)}</strong>
            </p>
          </div>
        </div>
        {onOpenShare && (
          <button
            type="button"
            onClick={onOpenShare}
            className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            Kirim Daftar Beli ke WA
          </button>
        )}
      </section>

      {/* Main 2-Column Operational Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Urgent Restock & Physical Check */}
        <section className="lg:col-span-7 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Prioritas Restock &amp; Cek
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                {urgentItems.length > 0
                  ? `${urgentItems.length} item teratas membutuhkan perhatian`
                  : 'Semua stok berada pada batas aman'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('bahan')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 dark:text-orange-400 hover:text-orange-700 dark:hover:text-orange-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              Lihat Semua
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {urgentItems.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 px-4 text-center">
              <p className="text-sm font-medium text-slate-900 dark:text-zinc-100">
                Kondisi inventaris sangat sehat
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                Tidak ada bahan baku yang habis, menipis, atau menunggu opname.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-zinc-800/80">
              {urgentItems.map((item) => {
                const status = getStockStatus(item);
                return (
                  <div
                    key={item.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                          {item.name}
                        </span>
                        <StatusBadge status={status} compact />
                      </div>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                        {formatStockWithUnit(item.stock, item.unit)} / min {formatStockWithUnit(item.minStock, item.unit)}
                        {item.unitCost > 0 ? ` · ${formatCurrency(item.unitCost)}/${item.unit}` : ''} · {item.storage}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        status === 'perlu_cek' ? onNavigate('opname') : onQuickRestock(item.id)
                      }
                      className="min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {status === 'perlu_cek' ? (
                        'Cek Fisik'
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          Restock
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Transactions */}
        <section className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Aktivitas Gudang Terbaru
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Log keluar, masuk, dan waste shift berjalan
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('transaksi')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 dark:text-orange-400 hover:text-orange-700 dark:hover:text-orange-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              Semua Log
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-zinc-800/80">
            {recentTx.map((tx) => (
              <div
                key={tx.id}
                className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <TransactionTypeBadge type={tx.type} />
                    <span className="text-sm font-medium text-slate-900 dark:text-zinc-100 truncate">
                      {tx.ingredientName}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 truncate">
                    {tx.staffName} · {formatRelativeTime(tx.createdAt)}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p
                    className={`text-sm font-semibold tabular-nums ${
                      tx.delta > 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : tx.type === 'waste'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-700 dark:text-zinc-300'
                    }`}
                  >
                    {tx.delta > 0 ? `+${formatStockWithUnit(tx.delta, tx.unit)}` : formatStockWithUnit(tx.delta, tx.unit)}
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-zinc-500 tabular-nums">
                    {formatCurrency(tx.valueIdr)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Category Asset Breakdown */}
      <section className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
              Distribusi Nilai per Kategori
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Proporsi modal bahan baku berdasarkan nilai stok aktif saat ini
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-4">
          {breakdown.map((cat) => (
            <div key={cat.category} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium text-slate-800 dark:text-zinc-200 truncate">
                  {cat.category}
                </span>
                <span className="text-xs font-semibold tabular-nums text-slate-900 dark:text-zinc-100 shrink-0">
                  {formatCurrency(cat.valueIdr)}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-orange-600/85 dark:bg-orange-500 transition-all duration-300"
                  style={{ width: `${Math.max(4, cat.sharePercent)}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                <span>
                  {cat.itemCount} item · {cat.sharePercent}%
                </span>
                {cat.urgentCount > 0 && (
                  <span className="font-medium text-amber-600 dark:text-amber-400">
                    {cat.urgentCount} perlu restock
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
