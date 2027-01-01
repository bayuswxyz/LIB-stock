import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, MessageCircle, Plus, Search } from 'lucide-react';
import type {
  AppView,
  AuditFinding,
  AuditReport,
  BomImportMeta,
  BomRecipe,
  DrawerState,
  EngineMode,
  EsbSalesImportMeta,
  EsbSalesMenuItem,
  Ingredient,
  OpnameLog,
  StorageZone,
  ToastMessage,
  Transaction,
  TransactionType,
} from './types/inventory';
import { SEED_INGREDIENTS, SEED_TRANSACTIONS } from './data/seedData';
import {
  applyOpnameBatch,
  applyTransaction,
  calculateKPIs,
  formatCurrency,
  getStockStatus,
  runLocalAudit,
} from './utils/inventoryLogic';
import {
  analyzeBomGaps,
  buildBomAuditSnapshot,
  getSalesMenuLinkKey,
} from './utils/esbBomParser';
import { DesktopSidebar, MobileBottomNav, MobileTopBar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { BahanView } from './components/BahanView';
import { TransaksiView } from './components/TransaksiView';
import { OpnameView } from './components/OpnameView';
import { ResepBomView } from './components/ResepBomView';
import { EsbSyncView } from './components/EsbSyncView';
import { AuditView } from './components/AuditView';
import { IngredientDrawerForm } from './components/IngredientDrawerForm';
import { TransactionDrawerForm } from './components/TransactionDrawerForm';
import { CommandPalette } from './components/CommandPalette';
import { ShareExportModal } from './components/ShareExportModal';
import { ToastContainer } from './components/ToastContainer';

const STORAGE_KEYS = {
  ingredients: 'lib_opname_ingredients_v3',
  transactions: 'lib_opname_transactions_v3',
  opnameLogs: 'lib_opname_opname_logs_v3',
  audit: 'lib_opname_audit_v3',
  theme: 'lib_opname_theme_v1',
  sidebarCollapsed: 'lib_opname_sidebar_v1',
  bomRecipes: 'lib_opname_bom_v1',
  bomMeta: 'lib_opname_bom_meta_v1',
  esbSales: 'lib_opname_esb_sales_v1',
  esbSalesMeta: 'lib_opname_esb_sales_meta_v1',
  bomManualLinks: 'lib_opname_bom_links_v1',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const VIEW_LABELS: Record<AppView, string> = {
  dashboard: 'Dashboard',
  bahan: 'Master Bahan',
  transaksi: 'Transaksi',
  opname: 'Stok Opname',
  resep: 'Resep & BOM',
  esb_sync: 'ESB Sync',
  audit: 'Audit AI',
};

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [ingredients, setIngredients] = useState<Ingredient[]>(() =>
    readJson<Ingredient[]>(STORAGE_KEYS.ingredients, SEED_INGREDIENTS)
  );
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    readJson<Transaction[]>(STORAGE_KEYS.transactions, SEED_TRANSACTIONS)
  );
  const [opnameLogs, setOpnameLogs] = useState<OpnameLog[]>(() =>
    readJson<OpnameLog[]>(STORAGE_KEYS.opnameLogs, [])
  );
  const [auditReport, setAuditReport] = useState<AuditReport | null>(() =>
    readJson<AuditReport | null>(STORAGE_KEYS.audit, null)
  );
  const [bomRecipes, setBomRecipes] = useState<BomRecipe[]>(() =>
    readJson<BomRecipe[]>(STORAGE_KEYS.bomRecipes, [])
  );
  const [bomMeta, setBomMeta] = useState<BomImportMeta | null>(() =>
    readJson<BomImportMeta | null>(STORAGE_KEYS.bomMeta, null)
  );
  const [esbSalesItems, setEsbSalesItems] = useState<EsbSalesMenuItem[]>(() =>
    readJson<EsbSalesMenuItem[]>(STORAGE_KEYS.esbSales, [])
  );
  const [esbSalesMeta, setEsbSalesMeta] = useState<EsbSalesImportMeta | null>(() =>
    readJson<EsbSalesImportMeta | null>(STORAGE_KEYS.esbSalesMeta, null)
  );
  const [bomManualLinks, setBomManualLinks] = useState<Record<string, string>>(() =>
    readJson<Record<string, string>>(STORAGE_KEYS.bomManualLinks, {})
  );
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.theme) === 'dark';
    } catch {
      return false;
    }
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.sidebarCollapsed) === '1';
    } catch {
      return false;
    }
  });
  const [engineMode, setEngineMode] = useState<EngineMode>('smart_local');
  const [isScanningAudit, setIsScanningAudit] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [drawer, setDrawer] = useState<DrawerState>({ kind: 'none' });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastTimersRef = useRef<Map<string, number>>(new Map());

  // Apply dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  // Persist operational state to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.ingredients, JSON.stringify(ingredients));
    } catch {
      // Ignore quota errors
    }
  }, [ingredients]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(transactions));
    } catch {
      // Ignore quota errors
    }
  }, [transactions]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.opnameLogs, JSON.stringify(opnameLogs));
    } catch {
      // Ignore quota errors
    }
  }, [opnameLogs]);

  useEffect(() => {
    try {
      if (auditReport) {
        window.localStorage.setItem(STORAGE_KEYS.audit, JSON.stringify(auditReport));
      }
    } catch {
      // Ignore quota errors
    }
  }, [auditReport]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.sidebarCollapsed, sidebarCollapsed ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.bomRecipes, JSON.stringify(bomRecipes));
    } catch {
      // Ignore quota errors
    }
  }, [bomRecipes]);

  useEffect(() => {
    try {
      if (bomMeta) {
        window.localStorage.setItem(STORAGE_KEYS.bomMeta, JSON.stringify(bomMeta));
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.bomMeta);
      }
    } catch {
      // Ignore quota errors
    }
  }, [bomMeta]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.esbSales, JSON.stringify(esbSalesItems));
    } catch {
      // Ignore quota errors
    }
  }, [esbSalesItems]);

  useEffect(() => {
    try {
      if (esbSalesMeta) {
        window.localStorage.setItem(STORAGE_KEYS.esbSalesMeta, JSON.stringify(esbSalesMeta));
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.esbSalesMeta);
      }
    } catch {
      // Ignore quota errors
    }
  }, [esbSalesMeta]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.bomManualLinks, JSON.stringify(bomManualLinks));
    } catch {
      // Ignore quota errors
    }
  }, [bomManualLinks]);

  // Check backend engine capability once on mount
  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { engine?: EngineMode } | null) => {
        if (active && data?.engine === 'gemini_live') {
          setEngineMode('gemini_live');
        }
      })
      .catch(() => {
        if (active) setEngineMode('smart_local');
      });
    return () => {
      active = false;
    };
  }, []);

  // Global Cmd/Ctrl + K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Cleanup toast timers on unmount
  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    const existing = toastTimersRef.current.get(id);
    if (existing) {
      window.clearTimeout(existing);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { ...toast, id }]);
      const timer = window.setTimeout(() => dismissToast(id), 3600);
      toastTimersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  const gapAnalysis = useMemo(
    () => analyzeBomGaps(bomRecipes, esbSalesItems, bomManualLinks),
    [bomRecipes, esbSalesItems, bomManualLinks]
  );

  const navBadges = useMemo(() => {
    let urgent = 0;
    let check = 0;
    for (const item of ingredients) {
      const s = getStockStatus(item);
      if (s === 'habis' || s === 'menipis') urgent += 1;
      else if (s === 'perlu_cek') check += 1;
    }
    return { urgent, check, unlinked: gapAnalysis.riskyItems.length };
  }, [ingredients, gapAnalysis.riskyItems.length]);

  const editingIngredient = useMemo(() => {
    if (drawer.kind !== 'ingredient_form' || !drawer.ingredientId) return null;
    return ingredients.find((i) => i.id === drawer.ingredientId) ?? null;
  }, [drawer, ingredients]);

  const handleSaveIngredient = (
    data: Omit<Ingredient, 'id' | 'lastUpdatedAt' | 'lastOpnameAt'>,
    existingId?: string
  ) => {
    const nowIso = new Date().toISOString();
    if (existingId) {
      setIngredients((prev) =>
        prev.map((item) =>
          item.id === existingId ? { ...item, ...data, lastUpdatedAt: nowIso } : item
        )
      );
      pushToast({
        variant: 'success',
        title: 'Bahan baku diperbarui',
        description: `${data.name} berhasil disimpan.`,
      });
    } else {
      const newItem: Ingredient = {
        ...data,
        id: `ing-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        lastUpdatedAt: nowIso,
        lastOpnameAt: nowIso,
      };
      setIngredients((prev) => [newItem, ...prev]);
      pushToast({
        variant: 'success',
        title: 'Bahan baku ditambahkan',
        description: `${data.name} (${data.sku}) siap dipantau.`,
      });
    }
  };

  const handleDeleteIngredient = (id: string) => {
    const target = ingredients.find((i) => i.id === id);
    setIngredients((prev) => prev.filter((i) => i.id !== id));
    pushToast({
      variant: 'info',
      title: 'Bahan baku dihapus',
      description: target ? `${target.name} dihapus dari master.` : undefined,
    });
  };

  const handleUpdatePrice = (id: string, newUnitCost: number) => {
    const target = ingredients.find((i) => i.id === id);
    if (!target || target.unitCost === newUnitCost) return;
    const nowIso = new Date().toISOString();
    setIngredients((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, unitCost: newUnitCost, lastUpdatedAt: nowIso } : item
      )
    );
    pushToast({
      variant: 'success',
      title: 'Harga satuan diperbarui',
      description: `${target.name}: ${formatCurrency(newUnitCost)} / ${target.unit}`,
    });
  };

  const handleRecordTransaction = (payload: {
    ingredientId: string;
    type: TransactionType;
    quantity: number;
    staffName: string;
    notes: string;
    dateIso?: string;
  }): { ok: boolean; error?: string } => {
    const res = applyTransaction(ingredients, {
      ingredientId: payload.ingredientId,
      type: payload.type,
      quantity: payload.quantity,
      staffName: payload.staffName,
      notes: payload.notes,
      createdAt: payload.dateIso,
    });
    if ('error' in res) {
      return { ok: false, error: res.error };
    }
    setIngredients(res.ingredients);
    setTransactions((prev) =>
      [res.transaction, ...prev].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
    );
    pushToast({
      variant: 'success',
      title:
        payload.type === 'masuk'
          ? 'Stok masuk dicatat'
          : payload.type === 'waste'
          ? 'Waste / susut dicatat'
          : 'Pemakaian keluar dicatat',
      description: `${res.transaction.ingredientName}: ${res.transaction.stockAfter} ${res.transaction.unit} tersisa.`,
    });
    return { ok: true };
  };

  const handleSubmitOpname = (
    counts: Record<string, number>,
    staffName: string,
    zone: StorageZone | 'Semua'
  ) => {
    const res = applyOpnameBatch(ingredients, { counts, staffName });
    if (res.itemsChecked === 0) return;

    setIngredients(res.ingredients);
    if (res.transactions.length > 0) {
      setTransactions((prev) => [...res.transactions, ...prev]);
    }
    const log: OpnameLog = {
      id: `op-log-${Date.now()}`,
      staffName,
      storageFilter: zone,
      itemsChecked: res.itemsChecked,
      adjustedCount: res.adjustedCount,
      netVarianceIdr: res.netVarianceIdr,
      createdAt: new Date().toISOString(),
    };
    setOpnameLogs((prev) => [log, ...prev]);

    pushToast({
      variant: 'success',
      title: 'Stok opname tersimpan',
      description: `${res.itemsChecked} item diverifikasi, ${res.adjustedCount} disesuaikan (${formatCurrency(res.netVarianceIdr)}).`,
    });
  };

  const handleImportBom = (recipes: BomRecipe[], meta: BomImportMeta) => {
    setBomRecipes(recipes);
    setBomMeta(meta);
    pushToast({
      variant: 'success',
      title: 'Master BOM berhasil di-import',
      description: `${meta.recipeCount} resep (${meta.menuCount} Menu, ${meta.assemblyCount} Assembly, ${meta.disassemblyCount} Disassembly).`,
    });
  };

  const handleClearBom = () => {
    setBomRecipes([]);
    setBomMeta(null);
    pushToast({
      variant: 'info',
      title: 'Data Master BOM dihapus',
      description: 'Upload file baru kapan saja di tab ESB Sync.',
    });
  };

  const handleImportSales = (items: EsbSalesMenuItem[], meta: EsbSalesImportMeta) => {
    setEsbSalesItems(items);
    setEsbSalesMeta(meta);
    pushToast({
      variant: 'success',
      title: 'Sales Menu Recap di-import',
      description: `${meta.menuCount} menu unik (${meta.totalQtySold} porsi terjual) siap dianalisis.`,
    });
  };

  const handleClearSales = () => {
    setEsbSalesItems([]);
    setEsbSalesMeta(null);
    pushToast({
      variant: 'info',
      title: 'Data laporan penjualan dihapus',
    });
  };

  const handleSetManualLink = (salesMenuName: string, recipeId: string) => {
    const key = getSalesMenuLinkKey(salesMenuName);
    const recipe = bomRecipes.find((r) => r.id === recipeId);
    setBomManualLinks((prev) => ({ ...prev, [key]: recipeId }));
    pushToast({
      variant: 'success',
      title: 'Menu berhasil dihubungkan',
      description: recipe ? `${salesMenuName} → ${recipe.name}` : salesMenuName,
    });
  };

  const handleRemoveManualLink = (salesMenuName: string) => {
    const key = getSalesMenuLinkKey(salesMenuName);
    setBomManualLinks((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    pushToast({
      variant: 'info',
      title: 'Tautan manual diputus',
      description: salesMenuName,
    });
  };

  const handleRunAudit = useCallback(async () => {
    setIsScanningAudit(true);
    const kpis = calculateKPIs(ingredients, transactions);
    const bomSnapshot = buildBomAuditSnapshot(bomRecipes, esbSalesItems, bomManualLinks);
    try {
      const response = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ingredients, transactions, kpis, bomSnapshot }),
      });

      if (response.ok) {
        const data = (await response.json()) as {
          engine?: EngineMode;
          report?: AuditReport;
        };
        if (data.engine === 'gemini_live' && data.report) {
          setEngineMode('gemini_live');
          setAuditReport(data.report);
          pushToast({
            variant: 'success',
            title: 'Audit AI selesai',
            description: `Skor kesehatan inventaris: ${data.report.healthScore}/100 (Gemini AI Live).`,
          });
          setIsScanningAudit(false);
          return;
        }
      }

      // Brief delay so skeleton loader reads naturally on Smart Local fallback
      await new Promise((r) => window.setTimeout(r, 420));
      const localReport = runLocalAudit(ingredients, transactions, new Date().toISOString(), bomSnapshot);
      setEngineMode('smart_local');
      setAuditReport(localReport);
      pushToast({
        variant: 'info',
        title: 'Audit Smart Local selesai',
        description: `Skor kesehatan inventaris: ${localReport.healthScore}/100.`,
      });
    } catch {
      await new Promise((r) => window.setTimeout(r, 380));
      const localReport = runLocalAudit(ingredients, transactions, new Date().toISOString(), bomSnapshot);
      setEngineMode('smart_local');
      setAuditReport(localReport);
      pushToast({
        variant: 'warning',
        title: 'Menggunakan analisis Smart Local',
        description: 'Koneksi ke layanan AI tidak tersedia saat ini.',
      });
    } finally {
      setIsScanningAudit(false);
    }
  }, [ingredients, transactions, bomRecipes, esbSalesItems, bomManualLinks, pushToast]);

  const handleToggleChecklist = (itemId: string) => {
    setAuditReport((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        checklist: prev.checklist.map((c) =>
          c.id === itemId ? { ...c, completed: !c.completed } : c
        ),
      };
    });
  };

  const handleFindingAction = (finding: AuditFinding) => {
    if (finding.actionType === 'restock') {
      setDrawer({
        kind: 'transaction_form',
        ingredientId: finding.relatedIngredientIds[0],
        presetTxType: 'masuk',
      });
    } else if (finding.actionType === 'opname') {
      setActiveView('opname');
    } else if (finding.actionType === 'bom_sync') {
      setActiveView('esb_sync');
    } else {
      setActiveView('transaksi');
    }
  };

  const openQuickTx = (ingredientId?: string, presetType: TransactionType = 'masuk') => {
    setDrawer({ kind: 'transaction_form', ingredientId, presetTxType: presetType });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 flex">
      {/* Desktop Collapsible Sidebar */}
      <DesktopSidebar
        activeView={activeView}
        onNavigate={setActiveView}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        engineMode={engineMode}
        urgentCount={navBadges.urgent}
        checkCount={navBadges.check}
        unlinkedCount={navBadges.unlinked}
        onOpenSearch={() => setCommandOpen(true)}
      />

      {/* Right Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Minimal Sticky Top Bar */}
        <MobileTopBar
          onOpenSearch={() => setCommandOpen(true)}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
        />

        {/* Desktop Subtle Top Header */}
        <header className="hidden md:flex items-center justify-between gap-6 h-16 px-8 sticky top-0 z-20 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md border-b border-slate-200 dark:border-zinc-800 shrink-0">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-400 dark:text-zinc-500 whitespace-nowrap">
              LIB opname Bahan baku
            </span>
            <span className="text-slate-300 dark:text-zinc-700" aria-hidden="true">
              /
            </span>
            <span className="font-semibold text-slate-900 dark:text-zinc-100 whitespace-nowrap">
              {VIEW_LABELS[activeView]}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs text-slate-500 dark:text-zinc-400 inline-flex items-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="inline-flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                Cari cepat...
              </span>
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-700 text-slate-500 dark:text-zinc-400">
                Ctrl+K
              </kbd>
            </button>
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="h-9 px-3 rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/70 text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              Kirim WA
            </button>
            <button
              type="button"
              onClick={() => openQuickTx(undefined, 'masuk')}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-semibold text-slate-800 dark:text-zinc-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400" aria-hidden="true" />
              Catat Stok
            </button>
            <button
              type="button"
              onClick={() => setDrawer({ kind: 'ingredient_form' })}
              className="h-9 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Bahan Baru
            </button>
          </div>
        </header>

        {/* Main Scrollable Viewport */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 py-5 md:px-8 md:py-7 pb-24 md:pb-10">
          {activeView === 'dashboard' && (
            <DashboardView
              ingredients={ingredients}
              transactions={transactions}
              latestHealthScore={auditReport?.healthScore}
              onNavigate={setActiveView}
              onQuickRestock={(id) => openQuickTx(id, 'masuk')}
              onRunAudit={handleRunAudit}
              onOpenShare={() => setShareOpen(true)}
            />
          )}

          {activeView === 'bahan' && (
            <BahanView
              ingredients={ingredients}
              transactions={transactions}
              onAddIngredient={() => setDrawer({ kind: 'ingredient_form' })}
              onEditIngredient={(item) =>
                setDrawer({ kind: 'ingredient_form', ingredientId: item.id })
              }
              onQuickTransaction={(id, type) => openQuickTx(id, type)}
              onUpdatePrice={handleUpdatePrice}
              onOpenShare={() => setShareOpen(true)}
            />
          )}

          {activeView === 'transaksi' && (
            <TransaksiView
              transactions={transactions}
              onOpenNewTransaction={(preset) => openQuickTx(undefined, preset)}
              onExportSuccess={(count) =>
                pushToast({
                  variant: 'success',
                  title: 'CSV berhasil diunduh',
                  description: `${count} baris riwayat transaksi diekspor.`,
                })
              }
            />
          )}

          {activeView === 'opname' && (
            <OpnameView
              ingredients={ingredients}
              opnameLogs={opnameLogs}
              onSubmitOpname={handleSubmitOpname}
              onOpenShare={() => setShareOpen(true)}
            />
          )}

          {activeView === 'resep' && (
            <ResepBomView
              recipes={bomRecipes}
              gapAnalysis={gapAnalysis}
              hasSalesData={esbSalesItems.length > 0}
              onGoToEsbSync={() => setActiveView('esb_sync')}
            />
          )}

          {activeView === 'esb_sync' && (
            <EsbSyncView
              recipes={bomRecipes}
              bomMeta={bomMeta}
              salesItems={esbSalesItems}
              salesMeta={esbSalesMeta}
              manualLinks={bomManualLinks}
              gapAnalysis={gapAnalysis}
              onImportBom={handleImportBom}
              onClearBom={handleClearBom}
              onImportSales={handleImportSales}
              onClearSales={handleClearSales}
              onSetManualLink={handleSetManualLink}
              onRemoveManualLink={handleRemoveManualLink}
              onNavigateToRecipes={() => setActiveView('resep')}
              onErrorToast={(title, description) =>
                pushToast({ variant: 'error', title, description })
              }
            />
          )}

          {activeView === 'audit' && (
            <AuditView
              report={auditReport}
              isScanning={isScanningAudit}
              engineMode={engineMode}
              bomRecipeCount={bomRecipes.length}
              unlinkedMenuCount={gapAnalysis.riskyItems.length}
              onRunAudit={handleRunAudit}
              onToggleChecklist={handleToggleChecklist}
              onFindingAction={handleFindingAction}
            />
          )}
        </main>
      </div>

      {/* Mobile Floating Bottom Navigation */}
      <MobileBottomNav
        activeView={activeView}
        onNavigate={setActiveView}
        urgentCount={navBadges.urgent}
        checkCount={navBadges.check}
      />

      {/* Global Command Palette (Cmd/Ctrl + K) */}
      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        ingredients={ingredients}
        onNavigate={setActiveView}
        onQuickTransaction={openQuickTx}
        onAddIngredient={() => setDrawer({ kind: 'ingredient_form' })}
        onRunAudit={handleRunAudit}
      />

      {/* Slide-Over / Bottom Sheet Drawers */}
      <IngredientDrawerForm
        open={drawer.kind === 'ingredient_form'}
        onClose={() => setDrawer({ kind: 'none' })}
        editingIngredient={editingIngredient}
        onSave={handleSaveIngredient}
        onDelete={handleDeleteIngredient}
      />

      <TransactionDrawerForm
        open={drawer.kind === 'transaction_form'}
        onClose={() => setDrawer({ kind: 'none' })}
        ingredients={ingredients}
        presetIngredientId={drawer.ingredientId}
        presetType={drawer.presetTxType}
        onSubmit={handleRecordTransaction}
      />

      <ShareExportModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        ingredients={ingredients}
        transactions={transactions}
        onToast={pushToast}
      />

      {/* Toast Notification Stack */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
