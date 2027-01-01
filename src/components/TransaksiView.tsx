import { useMemo, useState } from 'react';
import { Download, Plus, Search, X } from 'lucide-react';
import type { Transaction, TransactionType } from '../types/inventory';
import {
  formatCurrency,
  formatRelativeTime,
  formatStockWithUnit,
  transactionsToCsv,
} from '../utils/inventoryLogic';
import { TransactionTypeBadge } from './StatusBadge';

type TxFilter = 'semua' | TransactionType;

interface TransaksiViewProps {
  transactions: Transaction[];
  onOpenNewTransaction: (presetType?: TransactionType) => void;
  onExportSuccess: (count: number) => void;
}

export function TransaksiView({
  transactions,
  onOpenNewTransaction,
  onExportSuccess,
}: TransaksiViewProps) {
  const [filter, setFilter] = useState<TxFilter>('semua');
  const [search, setSearch] = useState('');

  const stats = useMemo(() => {
    let masukVal = 0;
    let keluarVal = 0;
    let wasteVal = 0;
    let adjustCount = 0;
    const counts: Record<TxFilter, number> = {
      semua: transactions.length,
      masuk: 0,
      keluar: 0,
      waste: 0,
      penyesuaian: 0,
    };

    for (const tx of transactions) {
      counts[tx.type] += 1;
      if (tx.type === 'masuk') masukVal += tx.valueIdr;
      else if (tx.type === 'keluar') keluarVal += tx.valueIdr;
      else if (tx.type === 'waste') wasteVal += tx.valueIdr;
      else adjustCount += 1;
    }

    return { masukVal, keluarVal, wasteVal, adjustCount, counts };
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filter !== 'semua' && tx.type !== filter) return false;
      if (
        q &&
        !tx.ingredientName.toLowerCase().includes(q) &&
        !tx.staffName.toLowerCase().includes(q) &&
        !tx.notes.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [transactions, filter, search]);

  const handleExportCsv = () => {
    const csv = transactionsToCsv(filtered);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const dateTag = new Date().toISOString().slice(0, 10);
    link.download = `kuroda-transaksi-${dateTag}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onExportSuccess(filtered.length);
  };

  const pills: Array<{ id: TxFilter; label: string }> = [
    { id: 'semua', label: 'Semua' },
    { id: 'masuk', label: 'Masuk' },
    { id: 'keluar', label: 'Keluar' },
    { id: 'waste', label: 'Waste' },
    { id: 'penyesuaian', label: 'Opname' },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Riwayat Transaksi
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Buku besar pergerakan stok masuk, pemakaian dapur, waste, dan penyesuaian opname.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-sm font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={() => onOpenNewTransaction('masuk')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 active:scale-[0.98] text-white text-sm font-semibold shadow-sm shadow-orange-600/20 transition-all cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Catat Transaksi
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-zinc-400">Total Masuk</p>
          <p className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {formatCurrency(stats.masukVal)}
          </p>
        </div>
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-zinc-400">Pemakaian Keluar</p>
          <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-zinc-100 mt-1">
            {formatCurrency(stats.keluarVal)}
          </p>
        </div>
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-zinc-400">Total Waste / Susut</p>
          <p className="text-lg font-bold tabular-nums text-rose-600 dark:text-rose-400 mt-1">
            {formatCurrency(stats.wasteVal)}
          </p>
        </div>
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-zinc-400">Koreksi Opname</p>
          <p className="text-lg font-bold tabular-nums text-indigo-600 dark:text-indigo-400 mt-1">
            {stats.adjustCount} kali
          </p>
        </div>
      </div>

      {/* Filter Pills + Search */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 md:pb-0">
          {pills.map((pill) => {
            const active = filter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilter(pill.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100'
                    : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-800'
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums leading-none ${
                    active
                      ? 'bg-white/20'
                      : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400'
                  }`}
                >
                  {stats.counts[pill.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative flex-1 md:max-w-xs md:ml-auto">
          <Search
            className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari bahan, PIC, atau catatan..."
            aria-label="Cari riwayat transaksi"
            className="w-full h-9 pl-9 pr-8 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Hapus pencarian"
              className="w-6 h-6 flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl py-16 px-6 text-center">
          <p className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Belum ada transaksi yang sesuai
          </p>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Catat barang masuk, pemakaian dapur, atau reset filter untuk melihat semua riwayat.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Ledger Table */}
          <div className="hidden md:block bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
            <div className="max-h-[calc(100vh-330px)] overflow-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-zinc-950 border-b border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-500 dark:text-zinc-400">
                  <tr>
                    <th className="py-3 pl-5 pr-3">Waktu</th>
                    <th className="py-3 px-3">Bahan Baku</th>
                    <th className="py-3 px-3">Tipe</th>
                    <th className="py-3 px-3 text-right">Perubahan</th>
                    <th className="py-3 px-3 text-right">Saldo Akhir</th>
                    <th className="py-3 px-3 text-right">Nilai</th>
                    <th className="py-3 pl-3 pr-5">PIC &amp; Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80 text-sm">
                  {filtered.map((tx) => (
                    <tr
                      key={tx.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                    >
                      <td className="py-3 pl-5 pr-3 text-xs text-slate-500 dark:text-zinc-400 whitespace-nowrap tabular-nums">
                        <div>{formatRelativeTime(tx.createdAt)}</div>
                        <div className="text-[11px] text-slate-400 dark:text-zinc-500">
                          {new Intl.DateTimeFormat('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          }).format(new Date(tx.createdAt))}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-900 dark:text-zinc-100 whitespace-nowrap">
                        {tx.ingredientName}
                      </td>
                      <td className="py-3 px-3">
                        <TransactionTypeBadge type={tx.type} />
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-semibold tabular-nums whitespace-nowrap ${
                          tx.delta > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : tx.type === 'waste'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-800 dark:text-zinc-200'
                        }`}
                      >
                        {tx.delta > 0
                          ? `+${formatStockWithUnit(tx.delta, tx.unit)}`
                          : formatStockWithUnit(tx.delta, tx.unit)}
                      </td>
                      <td className="py-3 px-3 text-right text-xs text-slate-500 dark:text-zinc-400 tabular-nums whitespace-nowrap">
                        {formatStockWithUnit(tx.stockAfter, tx.unit)}
                      </td>
                      <td className="py-3 px-3 text-right text-xs font-medium text-slate-700 dark:text-zinc-300 tabular-nums whitespace-nowrap">
                        {formatCurrency(tx.valueIdr)}
                      </td>
                      <td className="py-3 pl-3 pr-5 max-w-[260px]">
                        <div className="text-xs font-medium text-slate-800 dark:text-zinc-200 truncate">
                          {tx.staffName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-zinc-400 truncate">
                          {tx.notes || '—'}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden space-y-2.5">
            {filtered.map((tx) => (
              <article
                key={tx.id}
                className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <TransactionTypeBadge type={tx.type} />
                      <span className="text-xs text-slate-500 dark:text-zinc-400">
                        {formatRelativeTime(tx.createdAt)}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 mt-1.5">
                      {tx.ingredientName}
                    </h3>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-bold tabular-nums ${
                        tx.delta > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : tx.type === 'waste'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-900 dark:text-zinc-100'
                      }`}
                    >
                      {tx.delta > 0
                        ? `+${formatStockWithUnit(tx.delta, tx.unit)}`
                        : formatStockWithUnit(tx.delta, tx.unit)}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums mt-0.5">
                      {formatCurrency(tx.valueIdr)}
                    </p>
                  </div>
                </div>
                <div className="text-xs text-slate-500 dark:text-zinc-400 pt-1.5 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                  <span className="truncate">{tx.notes || tx.staffName}</span>
                  <span className="tabular-nums whitespace-nowrap shrink-0">
                    Sisa: {formatStockWithUnit(tx.stockAfter, tx.unit)}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
