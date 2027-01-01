import { useMemo, useState } from 'react';
import { Check, ChevronDown, MessageCircle, Minus, Pencil, Plus, Search, X } from 'lucide-react';
import type { Ingredient, IngredientCategory, StockStatus, Transaction } from '../types/inventory';
import {
  formatCurrency,
  formatDateShort,
  formatPackHint,
  formatStockWithUnit,
  getLastFlowDates,
  getStockStatus,
} from '../utils/inventoryLogic';
import { StatusBadge } from './StatusBadge';

type StatusFilter = 'semua' | StockStatus;
type SortKey = 'kritis' | 'nama' | 'nilai_desc' | 'harga_desc' | 'stok_asc';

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
  transactions?: Transaction[];
  onAddIngredient: () => void;
  onEditIngredient: (item: Ingredient) => void;
  onQuickTransaction: (ingredientId: string, type: 'masuk' | 'keluar') => void;
  onUpdatePrice?: (ingredientId: string, newUnitCost: number) => void;
  onOpenShare?: () => void;
}

export function BahanView({
  ingredients,
  transactions = [],
  onAddIngredient,
  onEditIngredient,
  onQuickTransaction,
  onUpdatePrice,
  onOpenShare,
}: BahanViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('semua');
  const [categoryFilter, setCategoryFilter] = useState<'Semua' | IngredientCategory>('Semua');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('kritis');
  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [priceDraft, setPriceDraft] = useState('');

  const startPriceEdit = (item: Ingredient) => {
    if (!onUpdatePrice) return;
    setEditingPriceId(item.id);
    setPriceDraft(String(item.unitCost));
  };

  const cancelPriceEdit = () => {
    setEditingPriceId(null);
    setPriceDraft('');
  };

  const commitPriceEdit = (item: Ingredient) => {
    if (!onUpdatePrice) {
      cancelPriceEdit();
      return;
    }
    const parsed = Number(priceDraft.replace(/[^\d.]/g, ''));
    if (Number.isFinite(parsed) && parsed >= 0) {
      onUpdatePrice(item.id, Math.round(parsed));
    }
    cancelPriceEdit();
  };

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
      if (sortBy === 'harga_desc') return b.unitCost - a.unitCost;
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
              <option value="harga_desc">Harga Tertinggi</option>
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
                    <th className="py-3 pl-4 pr-2.5">Bahan Baku</th>
                    <th className="hidden xl:table-cell py-3 px-2.5">Kategori</th>
                    <th className="py-3 px-2.5 text-right">Stok Aktif</th>
                    <th className="py-3 px-2.5 text-right">Harga / Satuan</th>
                    <th className="py-3 px-2.5 text-right">Nilai Aset</th>
                    <th className="py-3 px-2.5">Status</th>
                    <th className="py-3 pl-2 pr-4 text-right">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80 text-sm">
                  {filtered.map((item) => {
                    const status = getStockStatus(item);
                    const totalValue = Math.max(0, item.stock) * item.unitCost;
                    const isEditingPrice = editingPriceId === item.id;
                    const flow = getLastFlowDates(item, transactions);
                    const flowHint = [
                      flow.lastInAt ? `Masuk: ${formatDateShort(flow.lastInAt)}` : null,
                      flow.lastOutAt ? `Keluar: ${formatDateShort(flow.lastOutAt)}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ');
                    return (
                      <tr
                        key={item.id}
                        className="group hover:bg-slate-50/80 dark:hover:bg-zinc-800/50 transition-colors"
                      >
                        <td className="py-3 pl-4 pr-2.5 max-w-[240px]">
                          <div className="font-semibold text-slate-900 dark:text-zinc-100 truncate" title={item.name}>
                            {item.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 flex items-center gap-1.5 whitespace-nowrap overflow-hidden">
                            <span className="font-mono shrink-0">{item.sku}</span>
                            <span aria-hidden="true" className="shrink-0">·</span>
                            <span className="truncate">{item.supplier}</span>
                          </div>
                        </td>
                        <td className="hidden xl:table-cell py-3 px-2.5 text-xs text-slate-600 dark:text-zinc-300 whitespace-nowrap">
                          {item.category}
                        </td>
                        <td className="py-3 px-2.5 text-right max-w-[180px]">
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
                          <div
                            className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 truncate"
                            title={`Min ${formatStockWithUnit(item.minStock, item.unit)} · ${formatPackHint(item)}${flowHint ? ` · ${flowHint}` : ''}`}
                          >
                            Min {formatStockWithUnit(item.minStock, item.unit)} · {item.storage}
                          </div>
                          {flowHint && (
                            <div className="text-[10px] text-slate-400 dark:text-zinc-500 mt-0.5 truncate tabular-nums">
                              {flowHint}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-2.5 text-right whitespace-nowrap w-[144px]">
                          {isEditingPrice ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                commitPriceEdit(item);
                              }}
                              className="inline-flex items-center justify-end gap-1"
                            >
                              <input
                                type="number"
                                inputMode="numeric"
                                min="0"
                                step="any"
                                autoFocus
                                aria-label={`Ubah harga ${item.name}`}
                                value={priceDraft}
                                onChange={(e) => setPriceDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Escape') cancelPriceEdit();
                                }}
                                className="w-[74px] h-7 px-1.5 rounded-lg bg-white dark:bg-zinc-950 border border-orange-500 text-xs font-semibold text-right tabular-nums text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                              />
                              <button
                                type="submit"
                                aria-label={`Simpan harga ${item.name}`}
                                className="w-6 h-6 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center cursor-pointer shrink-0"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={cancelPriceEdit}
                                aria-label="Batal ubah harga"
                                className="w-6 h-6 rounded-md border border-slate-200 dark:border-zinc-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800 flex items-center justify-center cursor-pointer shrink-0"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startPriceEdit(item)}
                              title={onUpdatePrice ? `Klik untuk ubah harga ${item.name}` : undefined}
                              className={`inline-flex flex-col items-end rounded-lg px-1.5 py-0.5 -mr-1.5 transition-colors ${
                                onUpdatePrice
                                  ? 'hover:bg-orange-50 dark:hover:bg-orange-950/40 cursor-pointer'
                                  : 'cursor-default'
                              }`}
                            >
                              <span
                                className={`text-xs font-semibold tabular-nums ${
                                  item.unitCost > 0
                                    ? 'text-slate-800 dark:text-zinc-200'
                                    : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {item.unitCost > 0 ? formatCurrency(item.unitCost) : 'Belum diisi'}
                              </span>
                              <span className="text-[10px] text-slate-400 dark:text-zinc-500">
                                per {item.unit}
                              </span>
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-2.5 text-right text-xs font-medium text-slate-700 dark:text-zinc-300 tabular-nums whitespace-nowrap">
                          {formatCurrency(totalValue)}
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <StatusBadge status={status} />
                        </td>
                        <td className="py-3 pl-2 pr-4 whitespace-nowrap">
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
              const flow = getLastFlowDates(item, transactions);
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
                      <div className="font-semibold text-slate-800 dark:text-zinc-200">
                        {item.unitCost > 0
                          ? `${formatCurrency(item.unitCost)} / ${item.unit}`
                          : 'Harga belum diisi'}
                      </div>
                      <div className="mt-0.5">
                        Min {formatStockWithUnit(item.minStock, item.unit)} · {formatCurrency(totalValue)}
                      </div>
                    </div>
                  </div>

                  {(flow.lastInAt || flow.lastOutAt) && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                      {flow.lastInAt && (
                        <span>
                          Masuk terakhir:{' '}
                          <strong className="font-medium text-emerald-700 dark:text-emerald-400">
                            {formatDateShort(flow.lastInAt)}
                          </strong>
                        </span>
                      )}
                      {flow.lastOutAt && (
                        <span>
                          Keluar terakhir:{' '}
                          <strong className="font-medium text-slate-700 dark:text-zinc-300">
                            {formatDateShort(flow.lastOutAt)}
                          </strong>
                        </span>
                      )}
                    </div>
                  )}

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
