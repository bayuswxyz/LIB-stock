import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  FileSpreadsheet,
  Link2Off,
  Search,
  Wallet,
} from 'lucide-react';
import type { BomGapAnalysis, BomRecipe, BomType, EsbSalesMenuItem } from '../types/inventory';
import { formatCurrency, formatNumber } from '../utils/inventoryLogic';
import { BomDetailDrawer, BomTypeBadge } from './BomDetailDrawer';

interface ResepBomViewProps {
  recipes: BomRecipe[];
  gapAnalysis: BomGapAnalysis;
  hasSalesData: boolean;
  onGoToEsbSync: () => void;
}

type FilterTab = 'all' | BomType;

export function ResepBomView({
  recipes,
  gapAnalysis,
  hasSalesData,
  onGoToEsbSync,
}: ResepBomViewProps) {
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [query, setQuery] = useState('');
  const [onlyMissingCode, setOnlyMissingCode] = useState(false);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const menu = recipes.filter((r) => r.type === 'Menu').length;
    const assembly = recipes.filter((r) => r.type === 'Assembly').length;
    const disassembly = recipes.filter((r) => r.type === 'Disassembly').length;
    const missingCode = recipes.filter((r) => !r.bomCode.trim()).length;
    const costed = recipes.filter((r) => r.bomCostTotal > 0);
    const avgCost =
      costed.length > 0
        ? Math.round(costed.reduce((sum, r) => sum + r.bomCostTotal, 0) / costed.length)
        : 0;
    return { all: recipes.length, menu, assembly, disassembly, missingCode, avgCost };
  }, [recipes]);

  const linkedSalesByRecipeId = useMemo(() => {
    const map = new Map<string, EsbSalesMenuItem>();
    for (const item of gapAnalysis.items) {
      if (item.matchedRecipe) {
        map.set(item.matchedRecipe.id, item.salesMenu);
      }
    }
    return map;
  }, [gapAnalysis.items]);

  const filteredRecipes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recipes.filter((r) => {
      if (activeTab !== 'all' && r.type !== activeTab) return false;
      if (onlyMissingCode && r.bomCode.trim()) return false;
      if (!q) return true;
      if (
        r.name.toLowerCase().includes(q) ||
        r.bomCode.toLowerCase().includes(q) ||
        r.mainProduct.toLowerCase().includes(q) ||
        r.productCode.toLowerCase().includes(q)
      ) {
        return true;
      }
      return r.materials.some(
        (m) =>
          m.materialName.toLowerCase().includes(q) ||
          m.productCode.toLowerCase().includes(q)
      );
    });
  }, [recipes, activeTab, onlyMissingCode, query]);

  const selectedRecipe = useMemo(
    () => (selectedRecipeId ? recipes.find((r) => r.id === selectedRecipeId) ?? null : null),
    [recipes, selectedRecipeId]
  );

  const tabs: Array<{ id: FilterTab; label: string; count: number }> = [
    { id: 'all', label: 'Semua', count: counts.all },
    { id: 'Menu', label: 'Menu', count: counts.menu },
    { id: 'Assembly', label: 'Assembly / Prep', count: counts.assembly },
    { id: 'Disassembly', label: 'Disassembly', count: counts.disassembly },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Resep &amp; BOM
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Master Bill of Material dari ESB Core beserta takaran bahan baku, waste, dan estimasi HPP.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToEsbSync}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 active:scale-[0.98] text-white text-sm font-semibold shadow-sm shadow-orange-600/20 transition-all cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
          Import / ESB Sync
        </button>
      </div>

      {/* Empty State */}
      {recipes.length === 0 ? (
        <section className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="max-w-md mx-auto">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-zinc-100">
              Belum ada data Master BOM ESB
            </h2>
            <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
              Import file Excel <strong className="font-semibold text-slate-700 dark:text-zinc-200">Export-*-Master Bill of Material-*.xlsx</strong> dari ESB Core untuk melihat daftar resep, takaran bahan, HPP, dan deteksi menu yang belum ter-link.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToEsbSync}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold transition-all cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            Buka ESB Sync &amp; Import Excel
          </button>
        </section>
      ) : (
        <>
          {/* KPI Summary Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Ringkasan resep BOM">
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">Total Resep</span>
                <BookOpen className="w-4 h-4 text-orange-600 dark:text-orange-400" aria-hidden="true" />
              </div>
              <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100 tabular-nums mt-2">
                {formatNumber(counts.all)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                {counts.menu} Menu · {counts.assembly} Prep · {counts.disassembly} Dis.
              </p>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">Tanpa Bom Code</span>
                <AlertTriangle
                  className={`w-4 h-4 ${
                    counts.missingCode > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                  aria-hidden="true"
                />
              </div>
              <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100 tabular-nums mt-2">
                {formatNumber(counts.missingCode)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                {counts.missingCode > 0 ? 'Perlu dilengkapi di ESB Core' : 'Semua resep berkode lengkap'}
              </p>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">Menu Belum Ter-Link</span>
                <Link2Off
                  className={`w-4 h-4 ${
                    gapAnalysis.riskyItems.length > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                  aria-hidden="true"
                />
              </div>
              <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100 tabular-nums mt-2">
                {hasSalesData ? formatNumber(gapAnalysis.riskyItems.length) : '—'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                {hasSalesData
                  ? gapAnalysis.riskyItems.length > 0
                    ? 'Berisiko belum memotong stok'
                    : 'Seluruh menu kasir ter-link'
                  : 'Import Sales Recap dulu'}
              </p>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">Rata-rata HPP</span>
                <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              </div>
              <p className="text-2xl font-bold text-slate-900 dark:text-zinc-100 tabular-nums mt-2">
                {counts.avgCost > 0 ? formatCurrency(counts.avgCost) : '—'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                Berdasarkan Bom Cost Total
              </p>
            </div>
          </section>

          {/* Filter Tabs & Search */}
          <section className="space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              {/* Type Tabs */}
              <div
                role="tablist"
                aria-label="Filter tipe resep BOM"
                className="flex items-center gap-1.5 overflow-x-auto flex-nowrap bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-xl p-1"
              >
                {tabs.map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-orange-600 text-white shadow-sm'
                          : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`text-[10px] tabular-nums px-1.5 py-0.5 rounded-md ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Search & Warning Filter */}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <div className="relative flex-1 sm:w-72">
                  <Search
                    className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari resep atau bahan..."
                    aria-label="Cari resep atau bahan baku"
                    className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                  />
                </div>
                {counts.missingCode > 0 && (
                  <button
                    type="button"
                    onClick={() => setOnlyMissingCode((v) => !v)}
                    aria-pressed={onlyMissingCode}
                    className={`h-10 px-3 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      onlyMissingCode
                        ? 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700'
                        : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-400 border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    Tanpa Kode ({counts.missingCode})
                  </button>
                )}
              </div>
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
              {filteredRecipes.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500 dark:text-zinc-400">
                  Tidak ada resep yang cocok dengan filter pencarian.
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                      <th className="py-3 px-4">Resep / Produk Utama</th>
                      <th className="py-3 px-3">Tipe</th>
                      <th className="py-3 px-3">Bom Code</th>
                      <th className="py-3 px-3 text-right">Bahan</th>
                      <th className="py-3 px-3 text-right">HPP (Total)</th>
                      <th className="py-3 px-3">Link ESB POS</th>
                      <th className="py-3 px-4 w-10" aria-label="Detail" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80 text-sm">
                    {filteredRecipes.map((r) => {
                      const linked = linkedSalesByRecipeId.get(r.id);
                      const missingCode = !r.bomCode.trim();
                      return (
                        <tr
                          key={r.id}
                          onClick={() => setSelectedRecipeId(r.id)}
                          className="hover:bg-slate-50/90 dark:hover:bg-zinc-800/50 transition-colors cursor-pointer"
                        >
                          <td className="py-3 px-4 min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-zinc-100 leading-snug truncate max-w-[300px]">
                              {r.name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-zinc-400 truncate max-w-[300px]">
                              {r.mainProduct} · per {r.unit}
                            </p>
                          </td>
                          <td className="py-3 px-3">
                            <BomTypeBadge type={r.type} />
                          </td>
                          <td className="py-3 px-3">
                            {missingCode ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70 whitespace-nowrap">
                                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                                Kosong
                              </span>
                            ) : (
                              <span className="font-mono text-xs text-slate-700 dark:text-zinc-300">
                                {r.bomCode}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums text-slate-700 dark:text-zinc-300 font-medium whitespace-nowrap">
                            {r.materials.length} item
                          </td>
                          <td className="py-3 px-3 text-right tabular-nums font-semibold text-slate-900 dark:text-zinc-100 whitespace-nowrap">
                            {r.bomCostTotal > 0 ? formatCurrency(r.bomCostTotal) : '—'}
                          </td>
                          <td className="py-3 px-3">
                            {r.type !== 'Menu' ? (
                              <span className="text-xs text-slate-400 dark:text-zinc-500">—</span>
                            ) : linked ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70 whitespace-nowrap">
                                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                                Ter-link
                              </span>
                            ) : hasSalesData ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70 whitespace-nowrap">
                                <Link2Off className="w-3 h-3" aria-hidden="true" />
                                Belum
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400 dark:text-zinc-500">Menunggu</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-400 dark:text-zinc-500">
                            <ChevronRight className="w-4 h-4 inline-block" aria-hidden="true" />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden space-y-2.5">
              {filteredRecipes.length === 0 ? (
                <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl py-10 px-4 text-center text-sm text-slate-500 dark:text-zinc-400">
                  Tidak ada resep yang cocok.
                </div>
              ) : (
                filteredRecipes.map((r) => {
                  const linked = linkedSalesByRecipeId.get(r.id);
                  const missingCode = !r.bomCode.trim();
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedRecipeId(r.id)}
                      className="w-full text-left bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] active:scale-[0.99] transition-all cursor-pointer space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-zinc-100 leading-snug">
                            {r.name}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 truncate">
                            {r.mainProduct} · {r.materials.length} bahan
                          </p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-zinc-800/80">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <BomTypeBadge type={r.type} />
                          {missingCode && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70">
                              No Code
                            </span>
                          )}
                          {r.type === 'Menu' && hasSalesData && !linked && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70">
                              Unlinked
                            </span>
                          )}
                        </div>
                        <span className="text-sm font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                          {r.bomCostTotal > 0 ? formatCurrency(r.bomCostTotal) : '—'}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>
        </>
      )}

      {/* Recipe Detail Slide-Over Drawer */}
      <BomDetailDrawer
        recipe={selectedRecipe}
        onClose={() => setSelectedRecipeId(null)}
        hasSalesData={hasSalesData}
        linkedSalesMenu={selectedRecipe ? linkedSalesByRecipeId.get(selectedRecipe.id) : undefined}
        onGoToEsbSync={onGoToEsbSync}
      />
    </div>
  );
}
