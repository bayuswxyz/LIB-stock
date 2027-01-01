import { useMemo, useState } from 'react';
import { ChevronDown, MessageCircle, Minus, Pencil, Plus, Search, X } from 'lucide-react';
import type { Ingredient, IngredientCategory, StockStatus } from '../types/inventory';
import {
  formatCurrency,
  formatPackHint,
  formatStockWithUnit,
  getStockStatus,
} from '../utils/inventoryLogic';
import { StatusBadge } from './StatusBadge';

type StatusFilter = 'semua' | StockStatus;
type SortKey = 'kritis' | 'nama' | 'nilai_desc' | 'stok_asc';

const CATEGORIES: Array<'Semua' | IngredientCategory> = [
  'Semua',
  'Tepung & Kering',
  'Daging & Seafood',
  'Sayuran Segar',
  'Bumbu & Rempah',
  'Saus, Kecap & Minyak',
  'Minuman & Sirup',
  'Dairy & Pelengkap',
  'Operasional & Gas',
];

interface BahanViewProps {
  ingredients: Ingredient[];
  onAddIngredient: () => void;
  onEditIngredient: (item: Ingredient) => void;
  onQuickTransaction: (ingredientId: string, type: 'masuk' | 'keluar') => void;
  onOpenShare?: () => void;
}

export function BahanView({
  ingredients,
  onAddIngredient,
  onEditIngredient,
  onQuickTransaction,
  onOpenShare,
}: BahanViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('semua');
  const [categoryFilter, setCategoryFilter] = useState<'Semua' | IngredientCategory>('Semua');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('kritis');

  const counts = useMemo(() => {
    let habis = 0;
    let menipis = 0;
    let perlu_cek = 0;
    let aman = 0;
    for (const item of ingredients) {
      const s = getStockStatus(item);
      if (s === 'habis') habis += 1;
      else if (s === 'menipis') menipis += 1;
      else if (s === 'perlu_cek') perlu_cek += 1;
      else aman += 1;
    }
    return { semua: ingredients.length, habis, menipis, perlu_cek, aman };
  }, [ingredients]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = ingredients.filter((item) => {
      const s = getStockStatus(item);
      if (statusFilter !== 'semua' && s !== statusFilter) return false;
      if (categoryFilter !== 'Semua' && item.category !== categoryFilter) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.sku.toLowerCase().includes(q) &&
        !item.storage.toLowerCase().includes(q) &&
        !item.note.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    const rank: Record<StockStatus, number> = { habis: 0, menipis: 1, perlu_cek: 2, aman: 3 };
    return [...list].sort((a, b) => {
      if (sortBy === 'kritis') {
        const diff = rank[getStockStatus(a)] - rank[getStockStatus(b)];
        if (diff !== 0) return diff;
        return a.name.localeCompare(b.name, 'id');
      }
      if (sortBy === 'nama') return a.name.localeCompare(b.name, 'id');
      if (sortBy === 'nilai_desc') return b.stock * b.unitCost - a.stock * a.unitCost;
      return a.stock - b.stock;
    });
  }, [ingredients, statusFilter, categoryFilter, search, sortBy]);

  const filterPills: Array<{ id: StatusFilter; label: string; count: number; activeTone: string }> = [
    {
      id: 'semua',
      label: 'Semua',
      count: counts.semua,
      activeTone: 'bg-slate-900 text-white border-slate-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100',
    },
    {
      id: 'habis',
      label: 'Habis',
      count: counts.habis,
      activeTone: 'bg-rose-600 text-white border-rose-600',
    },
    {
      id: 'menipis',
      label: 'Menipis',
      count: counts.menipis,
      activeTone: 'bg-amber-600 text-white border-amber-600',
    },
    {
      id: 'perlu_cek',
      label: 'Perlu Cek Fisik',
      count: counts.perlu_cek,
      activeTone: 'bg-indigo-600 text-white border-indigo-600',
    },
    {
      id: 'aman',
      label: 'Aman',
      count: counts.aman,
      activeTone: 'bg-emerald-600 text-white border-emerald-600',
    },
  ];

  const resetFilters = () => {
    setStatusFilter('semua');
    setCategoryFilter('Semua');
    setSearch('');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Master Bahan Baku
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1 tabular-nums">
            {ingredients.length} SKU aktif · kelola stok, batas minimum, dan aksi cepat harian.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {onOpenShare && (
            <button
              type="button"
              onClick={onOpenShare}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-sm font-semibold transition-all cursor-pointer whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" aria-hidden="true" />
              WA &amp; Excel
            </button>
          )}
          <button
            type="button"
            onClick={onAddIngredient}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 active:scale-[0.98] text-white text-sm font-semibold shadow-sm shadow-orange-600/20 transition-all cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Tambah Bahan
          </button>
        </div>
      </div>

      {/* Horizontal Filter Pills */}
      <div
        role="tablist"
        aria-label="Filter status stok"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
      >
        {filterPills.map((pill) => {
          const active = statusFilter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(pill.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full border text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 min-h-[38px] ${
                active
                  ? pill.activeTone
                  : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-800'
              }`}
            >
              <span>{pill.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums leading-none ${
                  active
                    ? 'bg-white/20 text-current'
                    : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400'
                }`}
              >
                {pill.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search + Category + Sort Toolbar */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari bahan, SKU, atau lokasi..."
            aria-label="Cari bahan baku"
            className="w-full h-10 pl-10 pr-9 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Hapus pencarian"
              className="w-7 h-7 rounded-md flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <div className="flex gap-2.5">
          <div className="relative flex-1 md:flex-none md:w-44">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'Semua' | IngredientCategory)}
              aria-label="Filter kategori"
              className="w-full h-10 pl-3 pr-9 rounded-xl appearance-none bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-sm text-slate-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 cursor-pointer"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c === 'Semua' ? 'Semua Kategori' : c}
                </option>
              ))}
            </select>
            <ChevronDown
              className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
          </div>
          <div className="relative flex-1 md:flex-none md:w-40">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Urutkan bahan"
              className="w-full h-10 pl-3 pr-9 rounded-xl appearance-none bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-sm text-slate-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 cursor-pointer"
            >
              <option value="kritis">Prioritas Kritis</option>
              <option value="nama">Nama (A–Z)</option>
              <option value="nilai_desc">Nilai Tertinggi</option>
              <option value="stok_asc">Stok Terkecil</option>
            </select>
            <ChevronDown
              className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl py-16 px-6 text-center">
          <p className="text-base font-semibold text-slate-900 dark:text-zinc-100">
            Tidak ada bahan baku yang cocok
          </p>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Ubah kata kunci pencarian atau reset filter untuk melihat seluruh inventaris.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 px-4 py-2 rounded-xl text-sm font-semibold border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
            <div className="max-h-[calc(100vh-290px)] overflow-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-zinc-950 border-b border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-500 dark:text-zinc-400">
                  <tr>
                    <th className="py-3 pl-5 pr-3">Bahan Baku</th>
                    <th className="py-3 px-3">Kategori</th>
                    <th className="py-3 px-3 text-right">Stok Aktif</th>
                    <th className="py-3 px-3 text-right">Minimum</th>
                    <th className="py-3 px-3 text-right">Nilai Aset</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 pr-5 text-right">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80 text-sm">
                  {filtered.map((item) => {
                    const status = getStockStatus(item);
                    const totalValue = Math.max(0, item.stock) * item.unitCost;
                    return (
                      <tr
                        key={item.id}
                        className="group hover:bg-slate-50/80 dark:hover:bg-zinc-800/50 transition-colors"
                      >
                        <td className="py-3 pl-5 pr-3">
                          <div className="font-semibold text-slate-900 dark:text-zinc-100">
                            {item.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 flex items-center gap-1.5">
                            <span className="font-mono text-[11px]">{item.sku}</span>
                            <span aria-hidden="true">·</span>
                            <span>{item.supplier}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600 dark:text-zinc-300 whitespace-nowrap">
                          {item.category}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div
                            className={`font-semibold tabular-nums whitespace-nowrap ${
                              status === 'habis'
                                ? 'text-rose-600 dark:text-rose-400'
                                : status === 'menipis'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-slate-900 dark:text-zinc-100'
                            }`}
                          >
                            {formatStockWithUnit(item.stock, item.unit)}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 whitespace-nowrap">
                            {formatPackHint(item)}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right text-xs text-slate-500 dark:text-zinc-400 tabular-nums whitespace-nowrap">
                          {formatStockWithUnit(item.minStock, item.unit)}
                        </td>
                        <td className="py-3 px-3 text-right text-xs font-medium text-slate-700 dark:text-zinc-300 tabular-nums whitespace-nowrap">
                          {formatCurrency(totalValue)}
                        </td>
                        <td className="py-3 px-3">
                          <StatusBadge status={status} />
                        </td>
                        <td className="py-3 pl-3 pr-5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => onQuickTransaction(item.id, 'masuk')}
                              title={`Tambah stok ${item.name}`}
                              aria-label={`Stok masuk ${item.name}`}
                              className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 hover:border-emerald-300 dark:hover:border-emerald-800 transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onQuickTransaction(item.id, 'keluar')}
                              title={`Catat pemakaian ${item.name}`}
                              aria-label={`Stok keluar ${item.name}`}
                              className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditIngredient(item)}
                              title={`Edit ${item.name}`}
                              aria-label={`Edit ${item.name}`}
                              className="w-8 h-8 rounded-lg flex items-center justify-center border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 hover:text-orange-600 dark:hover:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/40 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {filtered.map((item) => {
              const status = getStockStatus(item);
              const totalValue = Math.max(0, item.stock) * item.unitCost;
              return (
                <article
                  key={item.id}
                  className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 leading-snug">
                        {item.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                        {item.sku} · {item.category}
                      </p>
                    </div>
                    <StatusBadge status={status} compact />
                  </div>

                  <div className="flex items-end justify-between gap-3 pt-1">
                    <div>
                      <p
                        className={`text-xl font-bold tabular-nums leading-tight ${
                          status === 'habis'
                            ? 'text-rose-600 dark:text-rose-400'
                            : status === 'menipis'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-900 dark:text-zinc-100'
                        }`}
                      >
                        {formatStockWithUnit(item.stock, item.unit)}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                        {formatPackHint(item)}
                      </p>
                    </div>
                    <div className="text-right text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                      <div>Min {formatStockWithUnit(item.minStock, item.unit)}</div>
                      <div className="font-medium text-slate-700 dark:text-zinc-300 mt-0.5">
                        {formatCurrency(totalValue)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => onQuickTransaction(item.id, 'masuk')}
                      className="min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      Masuk
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickTransaction(item.id, 'keluar')}
                      className="min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 bg-slate-100 text-slate-800 dark:bg-zinc-800 dark:text-zinc-200 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <Minus className="w-4 h-4" aria-hidden="true" />
                      Keluar
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditIngredient(item)}
                      className="min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 active:scale-[0.98] transition-all cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
