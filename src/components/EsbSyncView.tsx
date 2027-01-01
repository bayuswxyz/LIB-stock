import { useMemo, useRef, useState, type DragEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Link2,
  Link2Off,
  Trash2,
  Unlink,
  Upload,
} from 'lucide-react';
import type {
  BomGapAnalysis,
  BomImportMeta,
  BomRecipe,
  EsbSalesImportMeta,
  EsbSalesMenuItem,
} from '../types/inventory';
import {
  downloadSampleEsbBomWorkbook,
  downloadSampleEsbSalesWorkbook,
  getSalesMenuLinkKey,
  parseEsbBomWorkbook,
  parseEsbSalesWorkbook,
} from '../utils/esbBomParser';
import { formatCurrency, formatDateTimeId, formatNumber } from '../utils/inventoryLogic';

interface EsbSyncViewProps {
  recipes: BomRecipe[];
  bomMeta: BomImportMeta | null;
  salesItems: EsbSalesMenuItem[];
  salesMeta: EsbSalesImportMeta | null;
  manualLinks: Record<string, string>;
  gapAnalysis: BomGapAnalysis;
  onImportBom: (recipes: BomRecipe[], meta: BomImportMeta, warnings: string[]) => void;
  onClearBom: () => void;
  onImportSales: (items: EsbSalesMenuItem[], meta: EsbSalesImportMeta, warnings: string[]) => void;
  onClearSales: () => void;
  onSetManualLink: (salesMenuName: string, recipeId: string) => void;
  onRemoveManualLink: (salesMenuName: string) => void;
  onNavigateToRecipes: () => void;
  onErrorToast: (title: string, description: string) => void;
}

type GapFilter = 'risky' | 'linked' | 'all';

export function EsbSyncView({
  recipes,
  bomMeta,
  salesItems,
  salesMeta,
  gapAnalysis,
  onImportBom,
  onClearBom,
  onImportSales,
  onClearSales,
  onSetManualLink,
  onRemoveManualLink,
  onNavigateToRecipes,
  onErrorToast,
}: EsbSyncViewProps) {
  const bomInputRef = useRef<HTMLInputElement>(null);
  const salesInputRef = useRef<HTMLInputElement>(null);

  const [dragTarget, setDragTarget] = useState<'none' | 'bom' | 'sales'>('none');
  const [bomWarnings, setBomWarnings] = useState<string[]>([]);
  const [salesWarnings, setSalesWarnings] = useState<string[]>([]);
  const [confirmClearBom, setConfirmClearBom] = useState(false);
  const [confirmClearSales, setConfirmClearSales] = useState(false);
  const [gapFilter, setGapFilter] = useState<GapFilter>('risky');
  const [selectedRecipeMap, setSelectedRecipeMap] = useState<Record<string, string>>({});

  const menuRecipeOptions = useMemo(() => {
    const menus = recipes.filter((r) => r.type === 'Menu');
    return (menus.length > 0 ? menus : recipes).slice().sort((a, b) => a.name.localeCompare(b.name));
  }, [recipes]);

  const handleBomFile = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const result = parseEsbBomWorkbook(buf, file.name);
      setBomWarnings(result.warnings);
      if (result.recipes.length === 0) {
        onErrorToast(
          'Format file BOM belum cocok',
          result.warnings[0] ?? 'Pastikan file adalah Export Master Bill of Material (.xlsx) dari ESB Core.'
        );
        return;
      }
      onImportBom(result.recipes, result.meta, result.warnings);
      setConfirmClearBom(false);
    } catch {
      onErrorToast('Gagal membaca file Excel', 'Pastikan file .xlsx tidak rusak atau terproteksi password.');
    }
  };

  const handleSalesFile = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const result = parseEsbSalesWorkbook(buf, file.name);
      setSalesWarnings(result.warnings);
      if (result.items.length === 0) {
        onErrorToast(
          'Format laporan penjualan belum cocok',
          result.warnings[0] ?? 'Pastikan file memiliki kolom "Menu Name" dan "Qty".'
        );
        return;
      }
      onImportSales(result.items, result.meta, result.warnings);
      setConfirmClearSales(false);
    } catch {
      onErrorToast('Gagal membaca laporan penjualan', 'Pastikan file .xlsx / .csv valid dan dapat dibuka.');
    }
  };

  const handleDrop = (target: 'bom' | 'sales') => (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragTarget('none');
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (target === 'bom') void handleBomFile(file);
    else void handleSalesFile(file);
  };

  const visibleGapItems = useMemo(() => {
    if (gapFilter === 'risky') return gapAnalysis.riskyItems;
    if (gapFilter === 'linked') {
      return gapAnalysis.items.filter(
        (it) => it.status === 'linked_exact' || it.status === 'linked_manual'
      );
    }
    return gapAnalysis.items;
  }, [gapAnalysis, gapFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            ESB Sync &amp; Gap Analysis
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Import Master Bill of Material (ESB Core) dan Sales Menu Recapitulation Report (ESB POS) untuk mendeteksi menu yang berisiko belum memotong stok.
          </p>
        </div>
        {recipes.length > 0 && (
          <button
            type="button"
            onClick={onNavigateToRecipes}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-100 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            Lihat {recipes.length} Resep BOM
            <ArrowRight className="w-4 h-4 text-orange-600 dark:text-orange-400" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Upload Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Card 1: Master BOM ESB Core */}
        <section
          onDragOver={(e) => {
            e.preventDefault();
            setDragTarget('bom');
          }}
          onDragLeave={() => setDragTarget('none')}
          onDrop={handleDrop('bom')}
          className={`bg-white dark:bg-zinc-900 border-2 border-dashed rounded-2xl p-5 transition-colors space-y-4 ${
            dragTarget === 'bom'
              ? 'border-orange-500 bg-orange-50/40 dark:bg-orange-950/20'
              : 'border-slate-200 dark:border-zinc-800'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
                  1. Master Bill of Material (BOM)
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Export dari <span className="font-mono">erp.esb.co.id/bom</span> (.xlsx, header baris ke-6)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={downloadSampleEsbBomWorkbook}
              className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300 hover:text-orange-600 dark:hover:text-orange-400 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="Unduh contoh format Excel ESB Master BOM"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Template
            </button>
          </div>

          <input
            ref={bomInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            aria-label="Upload file Excel Master BOM ESB"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleBomFile(f);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => bomInputRef.current?.click()}
            className="w-full py-6 px-4 rounded-xl bg-slate-50 dark:bg-zinc-950/60 hover:bg-orange-50/50 dark:hover:bg-orange-950/20 border border-slate-200 dark:border-zinc-800 transition-colors cursor-pointer flex flex-col items-center justify-center gap-2 text-center"
          >
            <Upload className="w-5 h-5 text-orange-600 dark:text-orange-400" aria-hidden="true" />
            <span className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
              {bomMeta ? 'Ganti file Master BOM (.xlsx)' : 'Pilih atau tarik file Master BOM (.xlsx)'}
            </span>
            <span className="text-xs text-slate-500 dark:text-zinc-400">
              Otomatis melewati 5 baris metadata &amp; mengelompokkan bahan per resep
            </span>
          </button>

          {bomMeta && (
            <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-200 truncate">
                    {bomMeta.filename}
                  </p>
                  <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 mt-0.5 tabular-nums">
                    Import {formatDateTimeId(bomMeta.importedAt).date} · {formatDateTimeId(bomMeta.importedAt).time} · Baris header: {bomMeta.headerRow}
                  </p>
                </div>
                {!confirmClearBom ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClearBom(true)}
                    className="text-xs text-slate-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 p-1 cursor-pointer"
                    aria-label="Hapus data Master BOM"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onClearBom();
                        setBomWarnings([]);
                        setConfirmClearBom(false);
                      }}
                      className="px-2 py-1 rounded-md bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearBom(false)}
                      className="px-2 py-1 rounded-md bg-white dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 text-[11px] border border-slate-200 dark:border-zinc-700 cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] font-semibold tabular-nums">
                <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-zinc-900/70 text-slate-800 dark:text-zinc-200">
                  {bomMeta.recipeCount} Resep ({bomMeta.materialRowCount} baris bahan)
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-zinc-900/70 text-orange-700 dark:text-orange-300">
                  Menu: {bomMeta.menuCount}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-zinc-900/70 text-indigo-700 dark:text-indigo-300">
                  Assembly: {bomMeta.assemblyCount}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-zinc-900/70 text-slate-700 dark:text-zinc-300">
                  Disassembly: {bomMeta.disassemblyCount}
                </span>
              </div>
            </div>
          )}

          {bomWarnings.length > 0 && (
            <div className="space-y-1">
              {bomWarnings.map((w, idx) => (
                <p key={idx} className="text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{w}</span>
                </p>
              ))}
            </div>
          )}
        </section>

        {/* Card 2: Sales Menu Recapitulation Report */}
        <section
          onDragOver={(e) => {
            e.preventDefault();
            setDragTarget('sales');
          }}
          onDragLeave={() => setDragTarget('none')}
          onDrop={handleDrop('sales')}
          className={`bg-white dark:bg-zinc-900 border-2 border-dashed rounded-2xl p-5 transition-colors space-y-4 ${
            dragTarget === 'sales'
              ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20'
              : 'border-slate-200 dark:border-zinc-800'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Link2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
                  2. Sales Menu Recapitulation Report
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                  Laporan penjualan kasir ESB POS (.xlsx / .csv) untuk Gap Analysis
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={downloadSampleEsbSalesWorkbook}
              className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              title="Unduh contoh format Excel Sales Menu Recap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Template
            </button>
          </div>

          <input
            ref={salesInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            aria-label="Upload file Sales Menu Recapitulation Report"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleSalesFile(f);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => salesInputRef.current?.click()}
            className="w-full py-6 px-4 rounded-xl bg-slate-50 dark:bg-zinc-950/60 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/20 border border-slate-200 dark:border-zinc-800 transition-colors cursor-pointer flex flex-col items-center justify-center gap-2 text-center"
          >
            <Upload className="w-5 h-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
              {salesMeta ? 'Ganti file Sales Menu Recap (.xlsx/.csv)' : 'Pilih atau tarik file Sales Menu Recap'}
            </span>
            <span className="text-xs text-slate-500 dark:text-zinc-400">
              Mendeteksi otomatis kolom Menu Name, Qty Sold, dan Net Sales
            </span>
          </button>

          {salesMeta && (
            <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/70 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-indigo-900 dark:text-indigo-200 truncate">
                    {salesMeta.filename}
                  </p>
                  <p className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80 mt-0.5 tabular-nums">
                    Import {formatDateTimeId(salesMeta.importedAt).date} · {formatDateTimeId(salesMeta.importedAt).time}
                  </p>
                </div>
                {!confirmClearSales ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClearSales(true)}
                    className="text-xs text-slate-500 hover:text-rose-600 dark:text-zinc-400 dark:hover:text-rose-400 p-1 cursor-pointer"
                    aria-label="Hapus data Sales Menu Recap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onClearSales();
                        setSalesWarnings([]);
                        setConfirmClearSales(false);
                      }}
                      className="px-2 py-1 rounded-md bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearSales(false)}
                      className="px-2 py-1 rounded-md bg-white dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 text-[11px] border border-slate-200 dark:border-zinc-700 cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] font-semibold tabular-nums">
                <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-zinc-900/70 text-slate-800 dark:text-zinc-200">
                  {salesMeta.menuCount} Menu Unik
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-zinc-900/70 text-indigo-700 dark:text-indigo-300">
                  {formatNumber(salesMeta.totalQtySold)} porsi terjual
                </span>
                {salesMeta.totalSalesIdr > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-zinc-900/70 text-emerald-700 dark:text-emerald-300">
                    {formatCurrency(salesMeta.totalSalesIdr)}
                  </span>
                )}
              </div>
            </div>
          )}

          {salesWarnings.length > 0 && (
            <div className="space-y-1">
              {salesWarnings.map((w, idx) => (
                <p key={idx} className="text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{w}</span>
                </p>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Gap Analysis Section */}
      <section className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-zinc-100">
              Menu Terlaris yang Berisiko Belum Memotong Stok
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums">
              {salesItems.length > 0 && recipes.length > 0
                ? `${gapAnalysis.riskyItems.length} perlu dicek (${gapAnalysis.mismatchCount} nama beda · ${gapAnalysis.unlinkedCount} tanpa resep) · ${gapAnalysis.linkedCount} sudah terhubung`
                : 'Bandingkan laporan penjualan kasir ESB POS dengan Master BOM untuk menemukan selisih nama'}
            </p>
          </div>

          {salesItems.length > 0 && (
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-950 rounded-xl p-1 self-start sm:self-auto">
              {[
                { id: 'risky' as GapFilter, label: `Berisiko (${gapAnalysis.riskyItems.length})` },
                { id: 'linked' as GapFilter, label: `Ter-link (${gapAnalysis.linkedCount})` },
                { id: 'all' as GapFilter, label: `Semua (${gapAnalysis.items.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGapFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                    gapFilter === tab.id
                      ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-xs'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {recipes.length === 0 || salesItems.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-2">
            <Link2Off className="w-6 h-6 text-slate-400 dark:text-zinc-500 mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-700 dark:text-zinc-200">
              Upload kedua file ESB di atas untuk menjalankan Gap Analysis otomatis
            </p>
            <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-lg mx-auto">
              Sistem otomatis menangkap perbedaan penulisan seperti <strong>LIB CREAMY MISO</strong> vs <strong>Resep Creamy Miso Mian</strong>, <strong>LIB SPICY NOODLE</strong> vs <strong>Resep Spicy Tang Mian</strong>, maupun <strong>OCHA TEA</strong> vs <strong>Resep Teh Ocha</strong>.
            </p>
          </div>
        ) : visibleGapItems.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-2">
            <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              {gapFilter === 'risky'
                ? 'Semua menu penjualan sudah terhubung ke resep BOM!'
                : 'Tidak ada item di filter ini.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-zinc-800/80">
            {visibleGapItems.map((item) => {
              const linkKey = getSalesMenuLinkKey(item.salesMenu.menuName);
              const isRisky = item.status === 'mismatch_suggested' || item.status === 'unlinked';
              const isManual = item.status === 'linked_manual';
              const draftRecipeId =
                selectedRecipeMap[linkKey] ?? item.suggestedRecipe?.id ?? '';

              return (
                <div
                  key={item.salesMenu.id}
                  className="px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-zinc-800/30 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                        {item.salesMenu.menuName}
                      </span>
                      {item.status === 'mismatch_suggested' && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70 whitespace-nowrap">
                          Nama Beda / Belum Ter-Link
                        </span>
                      )}
                      {item.status === 'unlinked' && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70 whitespace-nowrap">
                          Belum Ada Resep
                        </span>
                      )}
                      {item.status === 'linked_exact' && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70 whitespace-nowrap">
                          Terhubung Otomatis
                        </span>
                      )}
                      {item.status === 'linked_manual' && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70 whitespace-nowrap">
                          Terhubung Manual
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
                      Terjual <strong className="text-slate-800 dark:text-zinc-200">{formatNumber(item.salesMenu.qtySold)} porsi</strong>
                      {item.salesMenu.totalSalesIdr > 0
                        ? ` · ${formatCurrency(item.salesMenu.totalSalesIdr)}`
                        : ''}
                      {item.salesMenu.category ? ` · ${item.salesMenu.category}` : ''}
                    </p>

                    {item.status === 'mismatch_suggested' && item.suggestedRecipe && (
                      <p className="text-xs text-amber-700 dark:text-amber-300">
                        Saran kecocokan: <strong className="font-semibold">{item.suggestedRecipe.name}</strong> ({Math.round(item.matchScore * 100)}% mirip)
                      </p>
                    )}

                    {(item.status === 'linked_exact' || item.status === 'linked_manual') && item.matchedRecipe && (
                      <p className="text-xs text-emerald-700 dark:text-emerald-300">
                        Terhubung ke: <strong className="font-semibold">{item.matchedRecipe.name}</strong>
                      </p>
                    )}
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                    {isRisky ? (
                      <>
                        <select
                          aria-label={`Pilih resep BOM untuk ${item.salesMenu.menuName}`}
                          value={draftRecipeId}
                          onChange={(e) =>
                            setSelectedRecipeMap((prev) => ({ ...prev, [linkKey]: e.target.value }))
                          }
                          className="h-9 min-w-[210px] max-w-[280px] px-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-slate-800 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-orange-500/30"
                        >
                          <option value="">Pilih resep BOM...</option>
                          {menuRecipeOptions.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!draftRecipeId}
                          onClick={() => {
                            if (draftRecipeId) onSetManualLink(item.salesMenu.menuName, draftRecipeId);
                          }}
                          className="h-9 px-3.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Hubungkan
                        </button>
                      </>
                    ) : (
                      isManual && (
                        <button
                          type="button"
                          onClick={() => onRemoveManualLink(item.salesMenu.menuName)}
                          className="h-9 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold text-slate-600 hover:text-rose-600 dark:text-zinc-300 dark:hover:text-rose-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                          Putus Link
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recipes missing Bom Code */}
      {gapAnalysis.recipesMissingBomCode.length > 0 && (
        <section className="bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/70 rounded-2xl p-5 space-y-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                {gapAnalysis.recipesMissingBomCode.length} Resep BOM Belum Memiliki Bom Code
              </h3>
              <p className="text-xs text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                Disarankan melengkapi kode BOM di ESB Core untuk mempermudah audit dan sinkronisasi ERP.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {gapAnalysis.recipesMissingBomCode.slice(0, 18).map((r) => (
              <span
                key={r.id}
                className="px-2.5 py-1 rounded-lg bg-white/90 dark:bg-zinc-900 border border-amber-200/80 dark:border-amber-800/70 text-xs font-medium text-slate-800 dark:text-zinc-200"
              >
                {r.name}
              </span>
            ))}
            {gapAnalysis.recipesMissingBomCode.length > 18 && (
              <span className="px-2.5 py-1 rounded-lg text-xs font-semibold text-amber-800 dark:text-amber-300">
                +{gapAnalysis.recipesMissingBomCode.length - 18} lainnya
              </span>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
