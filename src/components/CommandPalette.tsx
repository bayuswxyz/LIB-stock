import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ClipboardList,
  FileSpreadsheet,
  LayoutDashboard,
  Package,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { AppView, Ingredient, TransactionType } from '../types/inventory';
import { formatStockWithUnit, getStockStatus } from '../utils/inventoryLogic';
import { StatusBadge } from './StatusBadge';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  ingredients: Ingredient[];
  onNavigate: (view: AppView) => void;
  onQuickTransaction: (ingredientId: string | undefined, presetType: TransactionType) => void;
  onAddIngredient: () => void;
  onRunAudit: () => void;
}

export function CommandPalette({
  open,
  onClose,
  ingredients,
  onNavigate,
  onQuickTransaction,
  onAddIngredient,
  onRunAudit,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const filteredIngredients = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ingredients.slice(0, 6);
    return ingredients
      .filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          i.sku.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q) ||
          i.storage.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [ingredients, query]);

  if (!open) return null;

  const quickActions = [
    {
      id: 'act-masuk',
      label: 'Catat Barang Masuk',
      hint: 'Restock',
      icon: ArrowDownLeft,
      color: 'text-emerald-600 dark:text-emerald-400',
      onSelect: () => {
        onClose();
        onQuickTransaction(undefined, 'masuk');
      },
    },
    {
      id: 'act-keluar',
      label: 'Catat Pemakaian Keluar',
      hint: 'Kitchen',
      icon: ArrowUpRight,
      color: 'text-slate-600 dark:text-zinc-300',
      onSelect: () => {
        onClose();
        onQuickTransaction(undefined, 'keluar');
      },
    },
    {
      id: 'act-waste',
      label: 'Catat Susut / Waste',
      hint: 'Loss',
      icon: Trash2,
      color: 'text-rose-600 dark:text-rose-400',
      onSelect: () => {
        onClose();
        onQuickTransaction(undefined, 'waste');
      },
    },
    {
      id: 'act-add',
      label: 'Tambah Bahan Baku Baru',
      hint: 'Master',
      icon: Plus,
      color: 'text-orange-600 dark:text-orange-400',
      onSelect: () => {
        onClose();
        onAddIngredient();
      },
    },
    {
      id: 'act-audit',
      label: 'Jalankan Audit AI Sekarang',
      hint: 'AI',
      icon: Sparkles,
      color: 'text-indigo-600 dark:text-indigo-400',
      onSelect: () => {
        onClose();
        onNavigate('audit');
        onRunAudit();
      },
    },
  ].filter((a) => !query.trim() || a.label.toLowerCase().includes(query.trim().toLowerCase()));

  const navActions = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'bahan', label: 'Master Bahan', icon: Package },
    { id: 'transaksi', label: 'Riwayat Transaksi', icon: ArrowRight },
    { id: 'opname', label: 'Stok Opname Fisik', icon: ClipboardList },
    { id: 'resep', label: 'Resep & BOM (ESB Core)', icon: BookOpen },
    { id: 'esb_sync', label: 'ESB Sync & Gap Analysis', icon: FileSpreadsheet },
    { id: 'audit', label: 'Audit AI & Rekomendasi', icon: Sparkles },
  ].filter((n) => !query.trim() || n.label.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center pt-[10vh] md:pt-[14vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian cepat"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Tutup pencarian cepat"
        className="fixed inset-0 bg-slate-900/45 dark:bg-black/70 backdrop-blur-[2px] animate-fade-in cursor-default"
      />

      <div className="relative z-10 w-full max-w-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-2xl overflow-hidden animate-scale-in">
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-zinc-800">
          <Search className="w-4 h-4 text-slate-400 dark:text-zinc-500 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari bahan baku, SKU, lokasi, atau aksi cepat..."
            aria-label="Cari bahan baku atau aksi"
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[11px] font-mono text-slate-500 dark:text-zinc-400 bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {filteredIngredients.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[11px] font-semibold text-slate-400 dark:text-zinc-500">
                Bahan Baku
              </p>
              <div className="space-y-0.5">
                {filteredIngredients.map((item) => {
                  const status = getStockStatus(item);
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl hover:bg-slate-100/80 dark:hover:bg-zinc-800/80 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onNavigate('bahan');
                        }}
                        className="flex-1 min-w-0 text-left flex items-center gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-slate-900 dark:text-zinc-100 truncate">
                              {item.name}
                            </span>
                            <StatusBadge status={status} compact />
                          </div>
                          <p className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums mt-0.5">
                            {formatStockWithUnit(item.stock, item.unit)} · {item.storage}
                          </p>
                        </div>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onQuickTransaction(item.id, 'masuk');
                          }}
                          className="px-2 py-1 text-xs font-medium rounded-lg text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:text-emerald-300 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          + Masuk
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onQuickTransaction(item.id, 'keluar');
                          }}
                          className="px-2 py-1 text-xs font-medium rounded-lg text-slate-700 bg-slate-100 hover:bg-slate-200 dark:text-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          − Keluar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {quickActions.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[11px] font-semibold text-slate-400 dark:text-zinc-500">
                Aksi Cepat
              </p>
              <div className="space-y-0.5">
                {quickActions.map((act) => {
                  const Icon = act.icon;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={act.onSelect}
                      className="w-full flex items-center justify-between gap-3 px-2.5 py-2.5 rounded-xl text-sm text-slate-800 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className={`w-4 h-4 ${act.color}`} aria-hidden="true" />
                        <span className="font-medium">{act.label}</span>
                      </span>
                      <span className="text-xs text-slate-400 dark:text-zinc-500">{act.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {navActions.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[11px] font-semibold text-slate-400 dark:text-zinc-500">
                Navigasi
              </p>
              <div className="space-y-0.5">
                {navActions.map((nav) => {
                  const Icon = nav.icon;
                  return (
                    <button
                      key={nav.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate(nav.id as AppView);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-sm text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                    >
                      <Icon className="w-4 h-4 text-slate-400 dark:text-zinc-500" aria-hidden="true" />
                      <span>{nav.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {filteredIngredients.length === 0 && quickActions.length === 0 && navActions.length === 0 && (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-zinc-400">
              Tidak ditemukan hasil untuk &ldquo;{query}&rdquo;.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
