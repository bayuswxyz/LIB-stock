import type {
  AuditChecklistItem,
  AuditFinding,
  AuditReport,
  BomAuditSnapshot,
  Ingredient,
  IngredientCategory,
  StockStatus,
  Transaction,
  TransactionType,
} from '../types/inventory';

/**
 * Determine primary operational status for an ingredient.
 * Priority: habis (0 or below) > menipis (below minStock) > perlu_cek > aman.
 */
export function getStockStatus(
  item: Pick<Ingredient, 'stock' | 'minStock' | 'needsPhysicalCheck'> & { note?: string }
): StockStatus {
  const uncounted = item.needsPhysicalCheck && Boolean(item.note && /belum ada angka/i.test(item.note));
  if (uncounted) return 'perlu_cek';
  if (item.stock <= 0) return 'habis';
  if (item.stock <= item.minStock) return 'menipis';
  if (item.needsPhysicalCheck) return 'perlu_cek';
  return 'aman';
}

export function getStatusLabel(status: StockStatus): string {
  switch (status) {
    case 'habis':
      return 'Habis';
    case 'menipis':
      return 'Menipis';
    case 'perlu_cek':
      return 'Perlu Cek Fisik';
    case 'aman':
      return 'Aman';
  }
}

export function formatNumber(value: number, maxFractionDigits = 0): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: maxFractionDigits,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatCurrency(value: number): string {
  const abs = Math.abs(Math.round(Number.isFinite(value) ? value : 0));
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  return value < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function formatStockWithUnit(stock: number, unit: string): string {
  const digits = stock % 1 === 0 ? 0 : 2;
  return `${formatNumber(stock, digits)} ${unit}`;
}

export function formatPackHint(item: Pick<Ingredient, 'stock' | 'packSize' | 'unit' | 'note' | 'storage'>): string {
  const parts: string[] = [];
  if (item.note.trim()) {
    parts.push(item.note.trim());
  }
  parts.push(item.storage);
  if (item.unit !== 'pack' && item.packSize && item.packSize > 1) {
    const packs = item.stock / item.packSize;
    if (packs >= 0.05) {
      parts.push(`${formatNumber(packs, packs < 10 ? 1 : 0)} pack`);
    }
  }
  return parts.join(' • ');
}

export function formatRelativeTime(isoDate: string, nowMs = Date.now()): string {
  const ts = new Date(isoDate).getTime();
  if (!Number.isFinite(ts)) return '-';
  const diffMin = Math.round((nowMs - ts) / 60000);
  if (diffMin < 1) return 'Baru saja';
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  const diffDays = Math.round(diffHours / 24);
  if (diffDays === 1) return 'Kemarin';
  if (diffDays < 7) return `${diffDays} hari lalu`;
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(new Date(ts));
}

/** Formats a Date or ISO string into local YYYY-MM-DD suitable for <input type="date">. */
export function toDateInputValue(value: Date | string = new Date()): string {
  const d = typeof value === 'string' ? new Date(value) : value;
  if (!Number.isFinite(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Converts a local YYYY-MM-DD date string to an ISO timestamp preserving local time-of-day. */
export function dateInputToIso(dateStr: string, referenceNow = new Date()): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return referenceNow.toISOString();
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const combined = new Date(
    year,
    month,
    day,
    referenceNow.getHours(),
    referenceNow.getMinutes(),
    referenceNow.getSeconds(),
    0
  );
  return Number.isFinite(combined.getTime()) ? combined.toISOString() : referenceNow.toISOString();
}

export function formatDateShort(isoDate?: string): string {
  if (!isoDate) return '—';
  const d = new Date(isoDate);
  if (!Number.isFinite(d.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatDateTimeId(isoDate: string): { date: string; time: string } {
  const d = new Date(isoDate);
  if (!Number.isFinite(d.getTime())) return { date: '—', time: '' };
  return {
    date: new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d),
    time: new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(d),
  };
}

/** Inclusive local YYYY-MM-DD date-range filter for transactions. */
export function filterTransactionsByDateRange(
  transactions: Transaction[],
  fromDate: string,
  toDate: string
): Transaction[] {
  const from = fromDate.trim();
  const to = toDate.trim();
  if (!from && !to) return transactions;
  return transactions.filter((tx) => {
    const key = toDateInputValue(tx.createdAt);
    if (!key) return false;
    if (from && key < from) return false;
    if (to && key > to) return false;
    return true;
  });
}

/** Computes latest incoming & outgoing dates per ingredient from transaction history. */
export function getLastFlowDates(
  ingredient: Pick<Ingredient, 'id' | 'lastInAt' | 'lastOutAt'>,
  transactions: Transaction[]
): { lastInAt?: string; lastOutAt?: string } {
  let lastInAt = ingredient.lastInAt;
  let lastOutAt = ingredient.lastOutAt;
  for (const tx of transactions) {
    if (tx.ingredientId !== ingredient.id) continue;
    const txTime = new Date(tx.createdAt).getTime();
    if (!Number.isFinite(txTime)) continue;
    if (tx.type === 'masuk') {
      if (!lastInAt || txTime > new Date(lastInAt).getTime()) {
        lastInAt = tx.createdAt;
      }
    } else if (tx.type === 'keluar' || tx.type === 'waste') {
      if (!lastOutAt || txTime > new Date(lastOutAt).getTime()) {
        lastOutAt = tx.createdAt;
      }
    }
  }
  return { lastInAt, lastOutAt };
}

export interface InventoryKPIs {
  totalItems: number;
  totalValueIdr: number;
  habisCount: number;
  menipisCount: number;
  perluCekCount: number;
  amanCount: number;
  restockUrgentCount: number;
  healthScore: number;
  wasteValue7dIdr: number;
}

export function calculateKPIs(
  ingredients: Ingredient[],
  transactions: Transaction[],
  nowMs = Date.now()
): InventoryKPIs {
  let totalValueIdr = 0;
  let habisCount = 0;
  let menipisCount = 0;
  let perluCekCount = 0;
  let amanCount = 0;

  for (const item of ingredients) {
    totalValueIdr += Math.max(0, item.stock) * item.unitCost;
    const status = getStockStatus(item);
    if (status === 'habis') habisCount += 1;
    else if (status === 'menipis') menipisCount += 1;
    else if (status === 'perlu_cek') perluCekCount += 1;
    else amanCount += 1;
  }

  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  const wasteValue7dIdr = transactions
    .filter((tx) => tx.type === 'waste' && nowMs - new Date(tx.createdAt).getTime() <= sevenDaysMs)
    .reduce((sum, tx) => sum + tx.valueIdr, 0);

  // Proportional health score (0-100) scaling cleanly for any SKU count
  const restockUrgentCount = habisCount + menipisCount;
  const total = Math.max(1, ingredients.length);
  const stockOutPenalty = (habisCount / total) * 220;
  const lowStockPenalty = (menipisCount / total) * 95;
  const checkPenalty = (perluCekCount / total) * 60;
  const wasteRatioPenalty = totalValueIdr > 0 ? Math.min(18, (wasteValue7dIdr / totalValueIdr) * 180) : 0;
  const rawScore = 100 - stockOutPenalty - lowStockPenalty - checkPenalty - wasteRatioPenalty;
  const healthScore = Math.max(12, Math.min(100, ingredients.length === 0 ? 100 : Math.round(rawScore)));

  return {
    totalItems: ingredients.length,
    totalValueIdr: Math.round(totalValueIdr),
    habisCount,
    menipisCount,
    perluCekCount,
    amanCount,
    restockUrgentCount,
    healthScore,
    wasteValue7dIdr: Math.round(wasteValue7dIdr),
  };
}

export interface CategoryBreakdownItem {
  category: IngredientCategory;
  itemCount: number;
  valueIdr: number;
  sharePercent: number;
  urgentCount: number;
}

export function getCategoryBreakdown(ingredients: Ingredient[]): CategoryBreakdownItem[] {
  const map = new Map<IngredientCategory, { itemCount: number; valueIdr: number; urgentCount: number }>();
  let totalValue = 0;

  for (const item of ingredients) {
    const val = Math.max(0, item.stock) * item.unitCost;
    totalValue += val;
    const prev = map.get(item.category) ?? { itemCount: 0, valueIdr: 0, urgentCount: 0 };
    const status = getStockStatus(item);
    map.set(item.category, {
      itemCount: prev.itemCount + 1,
      valueIdr: prev.valueIdr + val,
      urgentCount: prev.urgentCount + (status === 'habis' || status === 'menipis' ? 1 : 0),
    });
  }

  return Array.from(map.entries())
    .map(([category, stats]) => ({
      category,
      itemCount: stats.itemCount,
      valueIdr: Math.round(stats.valueIdr),
      sharePercent: totalValue > 0 ? Math.round((stats.valueIdr / totalValue) * 100) : 0,
      urgentCount: stats.urgentCount,
    }))
    .sort((a, b) => b.valueIdr - a.valueIdr);
}

export interface ApplyTransactionInput {
  ingredientId: string;
  type: TransactionType;
  quantity: number;
  staffName: string;
  notes: string;
  createdAt?: string;
}

export function applyTransaction(
  ingredients: Ingredient[],
  input: ApplyTransactionInput
): { ingredients: Ingredient[]; transaction: Transaction } | { error: string } {
  const target = ingredients.find((i) => i.id === input.ingredientId);
  if (!target) {
    return { error: 'Bahan baku tidak ditemukan.' };
  }
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    return { error: 'Jumlah harus lebih besar dari 0.' };
  }

  const nowIso = input.createdAt ?? new Date().toISOString();
  const signedDelta = input.type === 'masuk' ? input.quantity : -input.quantity;
  const stockBefore = target.stock;
  const stockAfter = Math.max(0, Number((stockBefore + signedDelta).toFixed(2)));
  const actualDelta = Number((stockAfter - stockBefore).toFixed(2));

  if ((input.type === 'keluar' || input.type === 'waste') && stockBefore === 0) {
    return { error: `Stok ${target.name} sudah habis (0 ${target.unit}).` };
  }

  const updatedIngredient: Ingredient = {
    ...target,
    stock: stockAfter,
    lastUpdatedAt: nowIso,
    lastInAt:
      input.type === 'masuk' &&
      (!target.lastInAt || new Date(nowIso).getTime() >= new Date(target.lastInAt).getTime())
        ? nowIso
        : target.lastInAt,
    lastOutAt:
      (input.type === 'keluar' || input.type === 'waste') &&
      (!target.lastOutAt || new Date(nowIso).getTime() >= new Date(target.lastOutAt).getTime())
        ? nowIso
        : target.lastOutAt,
  };

  const transaction: Transaction = {
    id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ingredientId: target.id,
    ingredientName: target.name,
    unit: target.unit,
    type: input.type,
    delta: input.type === 'masuk' ? input.quantity : actualDelta,
    stockBefore,
    stockAfter,
    valueIdr: Math.round(Math.abs(input.type === 'masuk' ? input.quantity : actualDelta) * target.unitCost),
    staffName: input.staffName.trim() || 'Staf Dapur',
    notes: input.notes.trim(),
    createdAt: nowIso,
  };

  return {
    ingredients: ingredients.map((i) => (i.id === target.id ? updatedIngredient : i)),
    transaction,
  };
}

export interface OpnameSubmission {
  counts: Record<string, number>;
  staffName: string;
  nowIso?: string;
}

export function applyOpnameBatch(
  ingredients: Ingredient[],
  submission: OpnameSubmission
): {
  ingredients: Ingredient[];
  transactions: Transaction[];
  itemsChecked: number;
  adjustedCount: number;
  netVarianceIdr: number;
} {
  const nowIso = submission.nowIso ?? new Date().toISOString();
  const nextTransactions: Transaction[] = [];
  let itemsChecked = 0;
  let adjustedCount = 0;
  let netVarianceIdr = 0;

  const nextIngredients = ingredients.map((item) => {
    if (!(item.id in submission.counts)) return item;
    const rawPhysical = submission.counts[item.id];
    if (!Number.isFinite(rawPhysical) || rawPhysical < 0) return item;

    itemsChecked += 1;
    const physical = Number(rawPhysical.toFixed(2));
    const delta = Number((physical - item.stock).toFixed(2));

    if (delta !== 0) {
      adjustedCount += 1;
      const varianceValue = Math.round(delta * item.unitCost);
      netVarianceIdr += varianceValue;

      nextTransactions.push({
        id: `tx-op-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        ingredientId: item.id,
        ingredientName: item.name,
        unit: item.unit,
        type: 'penyesuaian',
        delta,
        stockBefore: item.stock,
        stockAfter: physical,
        valueIdr: Math.abs(varianceValue),
        staffName: submission.staffName.trim() || 'Tim Opname',
        notes: delta < 0 ? 'Selisih kurang saat stok opname fisik' : 'Selisih lebih saat stok opname fisik',
        createdAt: nowIso,
      });
    }

    return {
      ...item,
      stock: physical,
      needsPhysicalCheck: false,
      lastOpnameAt: nowIso,
      lastUpdatedAt: nowIso,
    };
  });

  return {
    ingredients: nextIngredients,
    transactions: nextTransactions,
    itemsChecked,
    adjustedCount,
    netVarianceIdr,
  };
}

export function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function transactionsToCsv(transactions: Transaction[]): string {
  const headers = ['Tanggal', 'Jam', 'Bahan Baku', 'Tipe', 'Delta', 'Satuan', 'Stok Sebelum', 'Stok Sesudah', 'Nilai (IDR)', 'PIC', 'Catatan'];
  const rows = transactions.map((tx) => {
    const dt = formatDateTimeId(tx.createdAt);
    return [
      dt.date,
      dt.time,
      tx.ingredientName,
      tx.type.toUpperCase(),
      tx.delta,
      tx.unit,
      tx.stockBefore,
      tx.stockAfter,
      tx.valueIdr,
      tx.staffName,
      tx.notes,
    ];
  });

  return [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
}

/**
 * Deterministic Smart Local Audit engine used when Gemini API is unavailable
 * or when running offline in the kitchen.
 */
export function runLocalAudit(
  ingredients: Ingredient[],
  transactions: Transaction[],
  nowIso = new Date().toISOString(),
  bomSnapshot?: BomAuditSnapshot
): AuditReport {
  const kpis = calculateKPIs(ingredients, transactions, new Date(nowIso).getTime());
  const findings: AuditFinding[] = [];
  const checklist: AuditChecklistItem[] = [];

  const habisItems = ingredients.filter((i) => getStockStatus(i) === 'habis');
  const menipisItems = ingredients.filter((i) => getStockStatus(i) === 'menipis');
  const checkItems = ingredients.filter((i) => getStockStatus(i) === 'perlu_cek');

  if (habisItems.length > 0) {
    const names = habisItems.map((i) => i.name).slice(0, 3).join(', ');
    findings.push({
      id: 'find-habis',
      severity: 'MERAH',
      title: `${habisItems.length} bahan mentah sudah habis (0 stok)`,
      problem: `Stok gudang kosong pada: ${names}${habisItems.length > 3 ? ` dan ${habisItems.length - 3} lainnya` : ''}.`,
      impact: 'Ketersediaan stok bahan baku terputus dan menghambat distribusi pengambilan harian dari gudang.',
      recommendation: 'Ajukan pembelian ulang (PO) segera ke supplier terkait atau pengadaan cepat hari ini.',
      relatedIngredientIds: habisItems.map((i) => i.id),
      actionType: 'restock',
    });

    for (const item of habisItems.slice(0, 2)) {
      checklist.push({
        id: `chk-restock-${item.id}`,
        label: `Restock ${item.name} (target min. ${formatStockWithUnit(item.minStock * 2, item.unit)})`,
        priority: 'Tinggi',
        completed: false,
        relatedIngredientId: item.id,
      });
    }
  }

  const recentWaste = transactions.filter((t) => t.type === 'waste');
  const wasteByIngredient = new Map<string, { name: string; value: number; count: number; id: string }>();
  for (const tx of recentWaste) {
    const prev = wasteByIngredient.get(tx.ingredientId) ?? {
      id: tx.ingredientId,
      name: tx.ingredientName,
      value: 0,
      count: 0,
    };
    wasteByIngredient.set(tx.ingredientId, {
      ...prev,
      value: prev.value + tx.valueIdr,
      count: prev.count + 1,
    });
  }

  const topWaste = Array.from(wasteByIngredient.values()).sort((a, b) => b.value - a.value);
  if (kpis.wasteValue7dIdr >= 50000 && topWaste.length > 0) {
    const leader = topWaste[0];
    findings.push({
      id: 'find-waste',
      severity: kpis.wasteValue7dIdr >= 150000 ? 'MERAH' : 'KUNING',
      title: `Susut / waste bahan mentah 7 hari: ${formatCurrency(kpis.wasteValue7dIdr)}`,
      problem: `Nilai susut terbesar berasal dari ${leader.name} (${formatCurrency(leader.value)}) dari ${leader.count} pencatatan.`,
      impact: 'Menambah kehilangan nilai aset persediaan di gudang jika penyimpanan dan sortir penerimaan tidak diperbaiki.',
      recommendation: 'Periksa suhu penyimpanan, perketat cek kondisi barang saat bongkar muat, dan terapkan rotasi FIFO.',
      relatedIngredientIds: topWaste.slice(0, 3).map((w) => w.id),
      actionType: 'waste',
    });

    checklist.push({
      id: `chk-waste-${leader.id}`,
      label: `Cek kondisi simpan, suhu & rotasi FIFO untuk ${leader.name}`,
      priority: 'Tinggi',
      completed: false,
      relatedIngredientId: leader.id,
    });
  }

  if (menipisItems.length > 0) {
    const names = menipisItems.map((i) => i.name).slice(0, 3).join(', ');
    findings.push({
      id: 'find-menipis',
      severity: 'KUNING',
      title: `${menipisItems.length} bahan mentah mendekati batas minimum`,
      problem: `Sisa stok di bawah batas aman: ${names}${menipisItems.length > 3 ? ` dan ${menipisItems.length - 3} lainnya` : ''}.`,
      impact: 'Berisiko habis sebelum jadwal pengiriman supplier berikutnya tiba.',
      recommendation: 'Gabungkan permintaan restock dalam satu PO supplier agar pengiriman lebih efisien.',
      relatedIngredientIds: menipisItems.map((i) => i.id),
      actionType: 'restock',
    });

    checklist.push({
      id: 'chk-batch-po',
      label: `Buat daftar PO gabungan untuk ${menipisItems.length} bahan mentah menipis`,
      priority: 'Sedang',
      completed: false,
      relatedIngredientId: menipisItems[0].id,
    });
  }

  if (checkItems.length > 0) {
    const names = checkItems.map((i) => i.name).slice(0, 3).join(', ');
    findings.push({
      id: 'find-opname',
      severity: 'KUNING',
      title: `${checkItems.length} item perlu verifikasi fisik (opname)`,
      problem: `Jadwal hitung fisik tertunda atau berpotensi selisih pada: ${names}.`,
      impact: 'Selisih catatan dan stok nyata menyebabkan ketidakakuratan pengadaan barang.',
      recommendation: 'Timbang ulang item terkait di lokasi penyimpanan masing-masing dan perbarui hasil opname.',
      relatedIngredientIds: checkItems.map((i) => i.id),
      actionType: 'opname',
    });

    checklist.push({
      id: 'chk-opname-all',
      label: `Selesaikan stok opname fisik untuk ${checkItems.length} bahan tertunda`,
      priority: 'Sedang',
      completed: false,
      relatedIngredientId: checkItems[0].id,
    });
  }

  if (bomSnapshot && bomSnapshot.unlinkedSalesMenus.length > 0) {
    const topUnlinked = bomSnapshot.unlinkedSalesMenus.slice(0, 3);
    const totalRiskyQty = bomSnapshot.unlinkedSalesMenus.reduce((s, m) => s + m.qtySold, 0);
    const previewNames = topUnlinked
      .map((m) =>
        m.suggestedRecipeName
          ? `${m.menuName} (mirip ${m.suggestedRecipeName})`
          : m.menuName
      )
      .join(', ');
    findings.push({
      id: 'find-bom-unlinked',
      severity: totalRiskyQty >= 50 || bomSnapshot.unlinkedSalesMenus.length >= 3 ? 'MERAH' : 'KUNING',
      title: `${bomSnapshot.unlinkedSalesMenus.length} menu terjual berisiko belum memotong stok BOM`,
      problem: `Ditemukan perbedaan nama / belum ter-mapping pada ${formatNumber(totalRiskyQty)} porsi terjual: ${previewNames}.`,
      impact: 'Penjualan kasir ESB POS berpotensi tidak memotong stok bahan baku otomatis sehingga memicu selisih opname dan kebocoran stok tersembunyi.',
      recommendation: 'Buka tab ESB Sync dan hubungkan manual menu kasir ke resep BOM terkait agar pemotongan stok akurat.',
      relatedIngredientIds: [],
      actionType: 'bom_sync',
    });
    checklist.push({
      id: 'chk-bom-link',
      label: `Sinkronkan mapping ${bomSnapshot.unlinkedSalesMenus.length} menu ESB POS ke resep BOM di ESB Sync`,
      priority: 'Tinggi',
      completed: false,
    });
  }

  if (bomSnapshot && bomSnapshot.missingBomCodeCount > 0) {
    const names = bomSnapshot.missingBomCodeNames.slice(0, 3).join(', ');
    findings.push({
      id: 'find-bom-code',
      severity: 'KUNING',
      title: `${bomSnapshot.missingBomCodeCount} resep BOM belum memiliki Bom Code`,
      problem: `Resep tanpa kode referensi ESB Core antara lain: ${names}${bomSnapshot.missingBomCodeCount > 3 ? ` dan ${bomSnapshot.missingBomCodeCount - 3} lainnya` : ''}.`,
      impact: 'Menyulitkan pelacakan otomatis antar sistem ERP dan audit HPP bahan baku.',
      recommendation: 'Lengkapi Bom Code di ESB Core lalu import ulang Master Bill of Material.',
      relatedIngredientIds: [],
      actionType: 'bom_sync',
    });
    checklist.push({
      id: 'chk-bom-code',
      label: `Lengkapi Bom Code untuk ${bomSnapshot.missingBomCodeCount} resep di ESB Core`,
      priority: 'Sedang',
      completed: false,
    });
  }

  if (checklist.length === 0) {
    checklist.push({
      id: 'chk-routine-fifo',
      label: 'Pertahankan cek suhu chiller/freezer dan rotasi FIFO gudang',
      priority: 'Rutin',
      completed: false,
    });
  } else {
    checklist.push({
      id: 'chk-routine-closing',
      label: 'Pastikan setiap susut dan selisih bongkar muat langsung dicatat di Transaksi',
      priority: 'Rutin',
      completed: false,
    });
  }

  const bomNote =
    bomSnapshot && bomSnapshot.unlinkedSalesMenus.length > 0
      ? ` Selain itu, ${bomSnapshot.unlinkedSalesMenus.length} menu terjual ESB POS berisiko belum memotong stok BOM.`
      : bomSnapshot && bomSnapshot.totalRecipes > 0
      ? ` ${bomSnapshot.totalRecipes} resep BOM telah diperiksa.`
      : '';

  const summary =
    habisItems.length > 0
      ? `Prioritas gudang: ${habisItems.length} bahan mentah habis dan ${menipisItems.length} menipis perlu segera di-restock. Nilai stok bahan mentah aktif ${formatCurrency(kpis.totalValueIdr)}.${bomNote}`
      : menipisItems.length > 0 || checkItems.length > 0
      ? `Stok bahan mentah cukup terkendali dengan ${menipisItems.length} item perlu PO terjadwal dan ${checkItems.length} item menunggu opname fisik. Nilai stok aktif ${formatCurrency(kpis.totalValueIdr)}.${bomNote}`
      : `Seluruh bahan mentah berada pada batas aman. Nilai stok aktif ${formatCurrency(kpis.totalValueIdr)}.${bomNote}`;

  return {
    id: `audit-local-${Date.now()}`,
    generatedAt: nowIso,
    engine: 'smart_local',
    healthScore: kpis.healthScore,
    summary,
    findings,
    checklist,
  };
}
