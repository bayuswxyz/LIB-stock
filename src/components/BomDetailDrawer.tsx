import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Link2Off,
  Package,
  RefreshCw,
} from 'lucide-react';
import type { BomRecipe, EsbSalesMenuItem } from '../types/inventory';
import { formatCurrency, formatNumber } from '../utils/inventoryLogic';
import { SlideOver } from './SlideOver';

interface BomDetailDrawerProps {
  recipe: BomRecipe | null;
  onClose: () => void;
  hasSalesData: boolean;
  linkedSalesMenu?: EsbSalesMenuItem;
  onGoToEsbSync: () => void;
}

export function BomTypeBadge({ type }: { type: BomRecipe['type'] }) {
  const styles =
    type === 'Menu'
      ? 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/70'
      : type === 'Assembly'
      ? 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70'
      : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700';

  const label = type === 'Assembly' ? 'Assembly / Prep' : type;

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${styles}`}>
      {label}
    </span>
  );
}

export function BomDetailDrawer({
  recipe,
  onClose,
  hasSalesData,
  linkedSalesMenu,
  onGoToEsbSync,
}: BomDetailDrawerProps) {
  const missingCode = Boolean(recipe && !recipe.bomCode.trim());
  const isUnlinkedMenu = Boolean(recipe && recipe.type === 'Menu' && !linkedSalesMenu);

  return (
    <SlideOver
      open={Boolean(recipe)}
      onClose={onClose}
      title={recipe?.name ?? 'Detail Resep BOM'}
      subtitle={
        recipe
          ? `${recipe.mainProduct}${recipe.productCode ? ` · ${recipe.productCode}` : ''} · per ${recipe.unit}`
          : undefined
      }
      widthClass="md:max-w-[580px]"
      footer={
        recipe ? (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[11px] font-medium text-slate-500 dark:text-zinc-400 block">
                Estimasi HPP (Bom Cost Total)
              </span>
              <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums">
                {recipe.bomCostTotal > 0 ? formatCurrency(recipe.bomCostTotal) : 'Belum tercatat'}
              </span>
            </div>
            {(missingCode || isUnlinkedMenu) && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToEsbSync();
                }}
                className="min-h-[40px] px-3.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Tinjau di ESB Sync
              </button>
            )}
          </div>
        ) : undefined
      }
    >
      {recipe && (
        <div className="space-y-5">
          {/* Meta Chips */}
          <div className="flex flex-wrap items-center gap-2">
            <BomTypeBadge type={recipe.type} />
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${
                recipe.status.toLowerCase().includes('inactive') || recipe.status.toLowerCase().includes('non')
                  ? 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70'
              }`}
            >
              {recipe.status || 'Active'}
            </span>
            {recipe.bomId && (
              <span className="text-[11px] font-mono text-slate-500 dark:text-zinc-400 bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 rounded-md tabular-nums">
                ID: {recipe.bomId}
              </span>
            )}
            {recipe.bomCode && (
              <span className="text-[11px] font-mono text-slate-700 dark:text-zinc-300 bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 rounded-md">
                {recipe.bomCode}
              </span>
            )}
          </div>

          {/* Warning Banners */}
          {missingCode && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs leading-relaxed">
                <p className="font-semibold">Belum memiliki Bom Code</p>
                <p className="mt-0.5 text-amber-700/90 dark:text-amber-300/90">
                  Lengkapi kode referensi BOM di ESB Core agar mudah dilacak dan diaudit secara otomatis.
                </p>
              </div>
            </div>
          )}

          {linkedSalesMenu ? (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-xs leading-relaxed min-w-0">
                <p className="font-semibold">Terhubung ke menu penjualan ESB POS</p>
                <p className="mt-0.5 text-emerald-700/90 dark:text-emerald-300/90 tabular-nums">
                  {linkedSalesMenu.menuName} · {formatNumber(linkedSalesMenu.qtySold)} porsi terjual
                  {linkedSalesMenu.totalSalesIdr > 0
                    ? ` · ${formatCurrency(linkedSalesMenu.totalSalesIdr)}`
                    : ''}
                </p>
              </div>
            </div>
          ) : (
            isUnlinkedMenu && (
              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50/85 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-800/70 text-rose-800 dark:text-rose-200">
                <Link2Off className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-xs leading-relaxed">
                  <p className="font-semibold">
                    {hasSalesData
                      ? 'Belum terhubung ke menu penjualan ESB POS'
                      : 'Laporan penjualan ESB POS belum di-import'}
                  </p>
                  <p className="mt-0.5 text-rose-700/90 dark:text-rose-300/90">
                    {hasSalesData
                      ? 'Tidak ditemukan kecocokan nama otomatis di Sales Menu Recapitulation Report. Periksa tab ESB Sync untuk menghubungkan manual.'
                      : 'Import Sales Menu Recapitulation Report di tab ESB Sync untuk memverifikasi apakah menu ini memotong stok kasir.'}
                  </p>
                </div>
              </div>
            )
          )}

          {/* HPP Summary Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-950/70 border border-slate-200/80 dark:border-zinc-800">
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Bom Cost Total (HPP)
              </p>
              <p className="text-lg font-bold text-slate-900 dark:text-zinc-100 tabular-nums mt-0.5">
                {recipe.bomCostTotal > 0 ? formatCurrency(recipe.bomCostTotal) : '—'}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-950/70 border border-slate-200/80 dark:border-zinc-800">
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Jumlah Bahan Baku
              </p>
              <p className="text-lg font-bold text-slate-900 dark:text-zinc-100 tabular-nums mt-0.5">
                {recipe.materials.length} item
              </p>
            </div>
          </div>

          {/* Materials List */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Komposisi Bahan Baku
              </h3>
              <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                per 1 {recipe.unit}
              </span>
            </div>

            {recipe.materials.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-slate-200 dark:border-zinc-700 text-center text-xs text-slate-500 dark:text-zinc-400">
                Resep ini tidak memiliki baris bahan baku pada file export.
              </div>
            ) : (
              <div className="border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-zinc-800">
                {recipe.materials.map((mat, idx) => (
                  <div
                    key={`${mat.productCode || mat.materialName}-${idx}`}
                    className="px-3.5 py-3 flex items-start justify-between gap-3 bg-white dark:bg-zinc-900 hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 flex items-center justify-center shrink-0 mt-0.5">
                        <Package className="w-3.5 h-3.5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100 leading-snug">
                          {mat.materialName}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                          {mat.productCode && (
                            <span className="font-mono">{mat.productCode}</span>
                          )}
                          {mat.productCode && mat.role && <span aria-hidden="true">·</span>}
                          {mat.role && <span>{mat.role}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-zinc-100 tabular-nums whitespace-nowrap">
                        {formatNumber(mat.qty, mat.qty % 1 === 0 ? 0 : 2)} {mat.unit}
                      </p>
                      {mat.wastePercent > 0 || mat.wasteQty > 0 ? (
                        <p
                          className={`text-[11px] font-medium tabular-nums whitespace-nowrap mt-0.5 ${
                            mat.wastePercent >= 8
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          Waste {formatNumber(mat.wastePercent, 1)}%
                          {mat.wasteQty > 0
                            ? ` (${formatNumber(mat.wasteQty, mat.wasteQty % 1 === 0 ? 0 : 2)} ${mat.unit})`
                            : ''}
                        </p>
                      ) : (
                        <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5 tabular-nums">
                          Waste 0%
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {recipe.type === 'Menu' && !linkedSalesMenu && hasSalesData && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoToEsbSync();
              }}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950/60 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-semibold text-slate-700 dark:text-zinc-200 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              Hubungkan dengan Menu Penjualan ESB POS
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </SlideOver>
  );
}
