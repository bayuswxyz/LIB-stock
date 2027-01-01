import * as XLSX from 'xlsx';
import type { Ingredient, Transaction } from '../types/inventory';
import {
  escapeCsvCell,
  formatCurrency,
  formatDateShort,
  formatDateTimeId,
  formatStockWithUnit,
  getLastFlowDates,
  getStatusLabel,
  getStockStatus,
} from './inventoryLogic';

export interface NextPurchaseSchedule {
  date: Date;
  dayName: 'Selasa' | 'Jumat';
  daysUntil: number;
  countdownLabel: string;
  formattedDate: string;
  scheduleSummary: string;
}

/**
 * Computes the next upcoming shopping day (Selasa = 2, Jumat = 5).
 */
export function getNextPurchaseDay(now = new Date()): NextPurchaseSchedule {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayOfWeek = today.getDay(); // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat

  let bestDiff = 7;
  let bestDay: 'Selasa' | 'Jumat' = 'Selasa';

  const targets: Array<{ idx: number; name: 'Selasa' | 'Jumat' }> = [
    { idx: 2, name: 'Selasa' },
    { idx: 5, name: 'Jumat' },
  ];

  for (const t of targets) {
    const diff = (t.idx - dayOfWeek + 7) % 7;
    if (diff < bestDiff) {
      bestDiff = diff;
      bestDay = t.name;
    }
  }

  const targetDate = new Date(today);
  targetDate.setDate(today.getDate() + bestDiff);

  const formattedDate = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(targetDate);

  const countdownLabel =
    bestDiff === 0
      ? 'Hari ini jadwal belanja!'
      : bestDiff === 1
      ? 'Besok'
      : `${bestDiff} hari lagi`;

  return {
    date: targetDate,
    dayName: bestDay,
    daysUntil: bestDiff,
    countdownLabel,
    formattedDate,
    scheduleSummary: `${bestDay}, ${new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
    }).format(targetDate)}`,
  };
}

export interface ShoppingItem {
  ingredient: Ingredient;
  status: 'habis' | 'menipis' | 'perlu_cek';
  suggestedOrderQty: number;
  estimatedCostIdr: number;
  reason: string;
}

export function getShoppingList(ingredients: Ingredient[]): {
  habis: ShoppingItem[];
  menipis: ShoppingItem[];
  perluCek: ShoppingItem[];
  totalToBuy: number;
  totalEstimatedCostIdr: number;
} {
  const habis: ShoppingItem[] = [];
  const menipis: ShoppingItem[] = [];
  const perluCek: ShoppingItem[] = [];

  for (const item of ingredients) {
    const status = getStockStatus(item);
    if (status === 'aman') continue;

    // Suggest topping up to ~2x minStock (rounded to nice precision)
    const rawTarget = Math.max(item.minStock * 2 - item.stock, item.minStock);
    const suggestedOrderQty = Number(
      (item.unit === 'gr' || item.unit === 'ml'
        ? Math.ceil(rawTarget / 50) * 50
        : rawTarget >= 1
        ? Math.ceil(rawTarget)
        : Math.max(0.5, Number(rawTarget.toFixed(1)))
      ).toFixed(2)
    );
    const estimatedCostIdr = Math.round(suggestedOrderQty * Math.max(0, item.unitCost));

    if (status === 'habis') {
      habis.push({
        ingredient: item,
        status,
        suggestedOrderQty,
        estimatedCostIdr,
        reason: 'Habis (0)',
      });
    } else if (status === 'menipis') {
      menipis.push({
        ingredient: item,
        status,
        suggestedOrderQty,
        estimatedCostIdr,
        reason: `Sisa ${item.note || formatStockWithUnit(item.stock, item.unit)}`,
      });
    } else {
      perluCek.push({
        ingredient: item,
        status,
        suggestedOrderQty,
        estimatedCostIdr,
        reason: item.note || 'Belum ada angka — cek fisik',
      });
    }
  }

  habis.sort((a, b) => a.ingredient.name.localeCompare(b.ingredient.name, 'id'));
  menipis.sort((a, b) => a.ingredient.name.localeCompare(b.ingredient.name, 'id'));
  perluCek.sort((a, b) => a.ingredient.name.localeCompare(b.ingredient.name, 'id'));

  const totalEstimatedCostIdr = [...habis, ...menipis].reduce(
    (sum, entry) => sum + entry.estimatedCostIdr,
    0
  );

  return {
    habis,
    menipis,
    perluCek,
    totalToBuy: habis.length + menipis.length,
    totalEstimatedCostIdr,
  };
}

export type WaMessageScope = 'beli_dan_cek' | 'beli_saja' | 'semua';

export function buildWhatsAppMessage(
  ingredients: Ingredient[],
  scope: WaMessageScope = 'beli_dan_cek',
  now = new Date()
): string {
  const schedule = getNextPurchaseDay(now);
  const list = getShoppingList(ingredients);
  const todayLabel = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(now);

  const lines: string[] = [
    `*LIB opname Bahan baku*`,
    `Tanggal: ${todayLabel}`,
    `Jadwal Beli Berikutnya: *${schedule.formattedDate}* (${schedule.countdownLabel})`,
    `Jadwal Rutin: Setiap Selasa & Jumat`,
    ``,
    `Ringkasan: ${ingredients.length} item | ${list.habis.length} Habis | ${list.menipis.length} Menipis | ${list.perluCek.length} Cek Fisik`,
    `Estimasi Total Belanja: *${formatCurrency(list.totalEstimatedCostIdr)}*`,
    ``,
  ];

  if (list.habis.length > 0) {
    lines.push(`*WAJIB BELI — HABIS (${list.habis.length})*`);
    list.habis.forEach((s, i) => {
      const priceText = s.ingredient.unitCost > 0
        ? ` | ${formatCurrency(s.ingredient.unitCost)}/${s.ingredient.unit} (Est. ${formatCurrency(s.estimatedCostIdr)})`
        : '';
      lines.push(
        `${i + 1}. ${s.ingredient.name} — stok 0 | Saran beli: ${formatStockWithUnit(s.suggestedOrderQty, s.ingredient.unit)}${priceText}`
      );
    });
    lines.push(``);
  }

  if (list.menipis.length > 0) {
    lines.push(`*PERLU BELI — MENIPIS (${list.menipis.length})*`);
    list.menipis.forEach((s, i) => {
      const priceText = s.ingredient.unitCost > 0
        ? ` | ${formatCurrency(s.ingredient.unitCost)}/${s.ingredient.unit} (Est. ${formatCurrency(s.estimatedCostIdr)})`
        : '';
      lines.push(
        `${i + 1}. ${s.ingredient.name} (${s.ingredient.note || formatStockWithUnit(s.ingredient.stock, s.ingredient.unit)}) | Saran beli: ${formatStockWithUnit(s.suggestedOrderQty, s.ingredient.unit)}${priceText}`
      );
    });
    lines.push(``);
  }

  if (scope !== 'beli_saja' && list.perluCek.length > 0) {
    lines.push(`*PERLU CEK FISIK DULU (${list.perluCek.length})*`);
    list.perluCek.forEach((s, i) => {
      lines.push(`${i + 1}. ${s.ingredient.name} — ${s.reason}`);
    });
    lines.push(``);
  }

  if (scope === 'semua') {
    lines.push(`*REKAP LENGKAP SEMUA BAHAN (${ingredients.length})*`);
    const sorted = [...ingredients].sort((a, b) => a.name.localeCompare(b.name, 'id'));
    sorted.forEach((item, i) => {
      const status = getStatusLabel(getStockStatus(item));
      const qtyText = item.note ? item.note : formatStockWithUnit(item.stock, item.unit);
      const unitPrice = item.unitCost > 0 ? ` · ${formatCurrency(item.unitCost)}/${item.unit}` : '';
      lines.push(`${i + 1}. ${item.name} — ${qtyText}${unitPrice} [${status}]`);
    });
    lines.push(``);
  }

  if (list.habis.length === 0 && list.menipis.length === 0 && scope !== 'semua') {
    lines.push(`Semua stok bahan baku berada di atas batas minimum.`);
    lines.push(``);
  }

  lines.push(`_File Excel/CSV dapat dilampirkan dari menu Ekspor di LIB opname Bahan baku._`);
  return lines.join('\n');
}

export function normalizeWaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function getWhatsAppUrl(message: string, rawPhone?: string): string {
  const phone = rawPhone ? normalizeWaPhone(rawPhone) : '';
  const encoded = encodeURIComponent(message);
  return phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function ingredientsToCsv(ingredients: Ingredient[], transactions: Transaction[] = []): string {
  const headers = [
    'SKU',
    'Nama Item',
    'Kategori',
    'Lokasi Simpan',
    'Jenis Perhitungan / Satuan',
    'Stok Numerik',
    'Jumlah di Catatan',
    'Batas Minimum',
    'Harga / Satuan (IDR)',
    'Tgl Masuk Terakhir',
    'Tgl Keluar Terakhir',
    'Status',
    'Supplier',
    'Nilai Estimasi (IDR)',
  ];
  const rows = ingredients.map((item) => {
    const status = getStockStatus(item);
    const flow = getLastFlowDates(item, transactions);
    return [
      item.sku,
      item.name,
      item.category,
      item.storage,
      item.unit,
      item.stock,
      item.note || formatStockWithUnit(item.stock, item.unit),
      item.minStock,
      item.unitCost,
      formatDateShort(flow.lastInAt),
      formatDateShort(flow.lastOutAt),
      getStatusLabel(status),
      item.supplier,
      Math.round(Math.max(0, item.stock) * item.unitCost),
    ];
  });
  return [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
}

export function shoppingListToCsv(ingredients: Ingredient[], schedule: NextPurchaseSchedule): string {
  const list = getShoppingList(ingredients);
  const combined = [...list.habis, ...list.menipis, ...list.perluCek];
  const headers = [
    'Jadwal Beli',
    'Prioritas',
    'Nama Item',
    'Kategori',
    'Satuan',
    'Stok Saat Ini / Catatan',
    'Batas Minimum',
    'Saran Qty Beli',
    'Harga / Satuan (IDR)',
    'Est. Biaya Beli (IDR)',
    'Supplier',
  ];
  const rows = combined.map((s) => [
    schedule.formattedDate,
    s.status === 'habis' ? 'HABIS (WAJIB)' : s.status === 'menipis' ? 'MENIPIS' : 'CEK FISIK DULU',
    s.ingredient.name,
    s.ingredient.category,
    s.ingredient.unit,
    s.ingredient.note || formatStockWithUnit(s.ingredient.stock, s.ingredient.unit),
    s.ingredient.minStock,
    s.suggestedOrderQty,
    s.ingredient.unitCost,
    s.estimatedCostIdr,
    s.ingredient.supplier,
  ]);
  return [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
}

export function downloadCsvFile(csvContent: string, filename: string): void {
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function downloadExcelWorkbook(
  ingredients: Ingredient[],
  transactions: Transaction[],
  schedule = getNextPurchaseDay()
): string {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Full Opname Bahan Baku
  const opnameRows = ingredients.map((item) => {
    const flow = getLastFlowDates(item, transactions);
    return {
      SKU: item.sku,
      'Nama Item': item.name,
      Kategori: item.category,
      'Lokasi Simpan': item.storage,
      'Satuan': item.unit,
      'Stok Numerik': item.stock,
      'Jumlah di Catatan': item.note || formatStockWithUnit(item.stock, item.unit),
      'Batas Minimum': item.minStock,
      'Harga / Satuan (Rp)': item.unitCost,
      'Tgl Masuk Terakhir': formatDateShort(flow.lastInAt),
      'Tgl Keluar Terakhir': formatDateShort(flow.lastOutAt),
      Status: getStatusLabel(getStockStatus(item)),
      Supplier: item.supplier,
      'Estimasi Nilai (Rp)': Math.round(Math.max(0, item.stock) * item.unitCost),
    };
  });
  const wsOpname = XLSX.utils.json_to_sheet(opnameRows);
  wsOpname['!cols'] = [
    { wch: 10 },
    { wch: 30 },
    { wch: 22 },
    { wch: 15 },
    { wch: 10 },
    { wch: 12 },
    { wch: 28 },
    { wch: 13 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 16 },
    { wch: 20 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsOpname, 'Opname Bahan');

  // Sheet 2: Daftar Beli Selasa & Jumat
  const list = getShoppingList(ingredients);
  const buyRows: Array<Record<string, string | number>> = [...list.habis, ...list.menipis, ...list.perluCek].map((s) => ({
    'Jadwal Beli': schedule.formattedDate,
    Prioritas:
      s.status === 'habis' ? 'HABIS (WAJIB BELI)' : s.status === 'menipis' ? 'MENIPIS (BELI)' : 'CEK FISIK DULU',
    'Nama Item': s.ingredient.name,
    Kategori: s.ingredient.category,
    Satuan: s.ingredient.unit,
    'Stok / Catatan': s.ingredient.note || formatStockWithUnit(s.ingredient.stock, s.ingredient.unit),
    'Batas Minimum': s.ingredient.minStock,
    'Saran Qty Beli': s.suggestedOrderQty,
    'Harga / Satuan (Rp)': s.ingredient.unitCost,
    'Est. Biaya Beli (Rp)': s.estimatedCostIdr,
    Supplier: s.ingredient.supplier,
  }));
  if (buyRows.length > 0) {
    buyRows.push({
      'Jadwal Beli': '',
      Prioritas: 'TOTAL (HABIS + MENIPIS)',
      'Nama Item': '',
      Kategori: '',
      Satuan: '',
      'Stok / Catatan': '',
      'Batas Minimum': '',
      'Saran Qty Beli': '',
      'Harga / Satuan (Rp)': '',
      'Est. Biaya Beli (Rp)': list.totalEstimatedCostIdr,
      Supplier: '',
    });
  }
  const wsBuy = XLSX.utils.json_to_sheet(buyRows.length > 0 ? buyRows : [{ Info: 'Semua stok di atas batas minimum.' }]);
  wsBuy['!cols'] = [
    { wch: 24 },
    { wch: 22 },
    { wch: 30 },
    { wch: 22 },
    { wch: 10 },
    { wch: 26 },
    { wch: 13 },
    { wch: 14 },
    { wch: 18 },
    { wch: 18 },
    { wch: 20 },
  ];
  XLSX.utils.book_append_sheet(wb, wsBuy, `Beli ${schedule.dayName}`);

  // Sheet 3: Riwayat Transaksi
  const txRows = transactions.map((tx) => {
    const dt = formatDateTimeId(tx.createdAt);
    return {
      Tanggal: dt.date,
      Jam: dt.time,
      'Nama Item': tx.ingredientName,
      Tipe: tx.type.toUpperCase(),
      Perubahan: tx.delta,
      Satuan: tx.unit,
      'Stok Sebelum': tx.stockBefore,
      'Stok Sesudah': tx.stockAfter,
      'Nilai (Rp)': tx.valueIdr,
      PIC: tx.staffName,
      Catatan: tx.notes,
    };
  });
  const wsTx = XLSX.utils.json_to_sheet(txRows);
  XLSX.utils.book_append_sheet(wb, wsTx, 'Transaksi');

  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `LIB-opname-bahan-baku-${dateTag}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}
