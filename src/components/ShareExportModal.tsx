import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  MessageCircle,
  RotateCcw,
} from 'lucide-react';
import type { Ingredient, ToastMessage, Transaction } from '../types/inventory';
import {
  buildWhatsAppMessage,
  downloadCsvFile,
  downloadExcelWorkbook,
  getNextPurchaseDay,
  getShoppingList,
  getWhatsAppUrl,
  ingredientsToCsv,
  normalizeWaPhone,
  shoppingListToCsv,
  type WaMessageScope,
} from '../utils/exportAndSchedule';
import { formatCurrency, formatStockWithUnit } from '../utils/inventoryLogic';
import { SlideOver } from './SlideOver';

const WA_PHONE_STORAGE_KEY = 'lib_opname_wa_phone_v1';

interface ShareExportModalProps {
  open: boolean;
  onClose: () => void;
  ingredients: Ingredient[];
  transactions: Transaction[];
  onToast: (toast: Omit<ToastMessage, 'id'>) => void;
}

const SCOPE_OPTIONS: Array<{ id: WaMessageScope; label: string }> = [
  { id: 'beli_dan_cek', label: 'Beli + Cek Fisik' },
  { id: 'beli_saja', label: 'Beli Saja' },
  { id: 'semua', label: 'Semua Item' },
];

export function ShareExportModal({
  open,
  onClose,
  ingredients,
  transactions,
  onToast,
}: ShareExportModalProps) {
  const [scope, setScope] = useState<WaMessageScope>('beli_dan_cek');
  const [phone, setPhone] = useState<string>(() => {
    try {
      return window.localStorage.getItem(WA_PHONE_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [customMessage, setCustomMessage] = useState('');
  const [isEdited, setIsEdited] = useState(false);
  const [copied, setCopied] = useState(false);

  const schedule = useMemo(() => getNextPurchaseDay(), [open]);
  const shopping = useMemo(() => getShoppingList(ingredients), [ingredients]);
  const defaultMessage = useMemo(
    () => buildWhatsAppMessage(ingredients, scope),
    [ingredients, scope]
  );

  useEffect(() => {
    if (!open) {
      setIsEdited(false);
      setCopied(false);
      return;
    }
    setCustomMessage(defaultMessage);
    setIsEdited(false);
  }, [open, defaultMessage]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WA_PHONE_STORAGE_KEY, phone);
    } catch {
      // Ignore storage errors
    }
  }, [phone]);

  const activeMessage = isEdited ? customMessage : defaultMessage;
  const normalizedPhone = normalizeWaPhone(phone);
  const waHref = getWhatsAppUrl(activeMessage, phone);

  const handleDownloadExcel = () => {
    const filename = downloadExcelWorkbook(ingredients, transactions, schedule);
    onToast({
      variant: 'success',
      title: 'Excel (.xlsx) berhasil diunduh',
      description: `${filename} siap dilampirkan ke WhatsApp.`,
    });
  };

  const handleDownloadFullCsv = () => {
    const dateTag = new Date().toISOString().slice(0, 10);
    const filename = `LIB-opname-semua-bahan-${dateTag}.csv`;
    downloadCsvFile(ingredientsToCsv(ingredients, transactions), filename);
    onToast({
      variant: 'success',
      title: 'CSV Opname berhasil diunduh',
      description: `${ingredients.length} bahan baku diekspor ke ${filename}.`,
    });
  };

  const handleDownloadShoppingCsv = () => {
    const dateTag = new Date().toISOString().slice(0, 10);
    const filename = `LIB-daftar-beli-${schedule.dayName.toLowerCase()}-${dateTag}.csv`;
    downloadCsvFile(shoppingListToCsv(ingredients, schedule), filename);
    onToast({
      variant: 'success',
      title: 'CSV Daftar Beli berhasil diunduh',
      description: `${shopping.habis.length + shopping.menipis.length + shopping.perluCek.length} item prioritas diekspor.`,
    });
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(activeMessage);
      setCopied(true);
      onToast({
        variant: 'success',
        title: 'Pesan disalin',
        description: 'Siap ditempel langsung di chat atau grup WhatsApp.',
      });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast({
        variant: 'warning',
        title: 'Gagal menyalin otomatis',
        description: 'Silakan blok dan salin teks pesan secara manual.',
      });
    }
  };

  const handleWaClick = () => {
    onToast({
      variant: 'info',
      title: 'Membuka WhatsApp',
      description: 'Lampirkan file Excel/CSV yang sudah diunduh bila diperlukan.',
    });
  };

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      widthClass="md:max-w-[540px]"
      title="Ekspor Excel/CSV & Kirim WA"
      subtitle="Rekap stok & daftar belanja Selasa & Jumat"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <button
            type="button"
            onClick={handleCopyMessage}
            className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-sm font-semibold text-slate-800 dark:text-zinc-100 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" aria-hidden="true" />
                Salin Pesan
              </>
            )}
          </button>

          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleWaClick}
            className="min-h-[42px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-all whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            Kirim ke WhatsApp
          </a>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Schedule Card */}
        <section className="rounded-2xl border border-orange-200/80 dark:border-orange-900/50 bg-orange-50/70 dark:bg-orange-950/25 p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-orange-700 dark:text-orange-400">
                  Jadwal Beli Berikutnya
                </p>
                <p className="text-base font-bold text-slate-900 dark:text-zinc-100 mt-0.5">
                  {schedule.formattedDate}
                </p>
                <p className="text-xs text-slate-600 dark:text-zinc-400 mt-0.5">
                  Rutin setiap <strong className="font-semibold text-slate-800 dark:text-zinc-200">Selasa &amp; Jumat</strong> · {schedule.countdownLabel}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="rounded-xl bg-white/90 dark:bg-zinc-900/90 border border-rose-200/70 dark:border-rose-900/50 px-3 py-2 text-center">
              <p className="text-lg font-bold tabular-nums text-rose-600 dark:text-rose-400 leading-tight">
                {shopping.habis.length}
              </p>
              <p className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">Habis</p>
            </div>
            <div className="rounded-xl bg-white/90 dark:bg-zinc-900/90 border border-amber-200/70 dark:border-amber-900/50 px-3 py-2 text-center">
              <p className="text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400 leading-tight">
                {shopping.menipis.length}
              </p>
              <p className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">Menipis</p>
            </div>
            <div className="rounded-xl bg-white/90 dark:bg-zinc-900/90 border border-indigo-200/70 dark:border-indigo-900/50 px-3 py-2 text-center">
              <p className="text-lg font-bold tabular-nums text-indigo-600 dark:text-indigo-400 leading-tight">
                {shopping.perluCek.length}
              </p>
              <p className="text-[11px] font-medium text-slate-600 dark:text-zinc-400">Cek Fisik</p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-white/90 dark:bg-zinc-900/90 border border-emerald-200/70 dark:border-emerald-900/50 px-3.5 py-2.5 text-xs">
            <span className="font-medium text-slate-600 dark:text-zinc-400">
              Estimasi Total Belanja (Habis + Menipis)
            </span>
            <span className="text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {formatCurrency(shopping.totalEstimatedCostIdr)}
            </span>
          </div>
        </section>

        {/* File Downloads */}
        <section className="space-y-2.5">
          <div>
            <h3 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
              Unduh File (Excel / Spreadsheet / CSV)
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              File yang diunduh dapat langsung dilampirkan di chat WhatsApp atau dibuka di Google Sheets / Excel.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleDownloadExcel}
              className="min-h-[44px] px-3 py-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/35 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/60 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="text-xs font-bold">Excel (.xlsx)</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-zinc-400 mt-1 leading-snug">
                Opname, Beli &amp; Log
              </p>
            </button>

            <button
              type="button"
              onClick={handleDownloadFullCsv}
              className="min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 text-slate-800 dark:text-zinc-100">
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="text-xs font-bold">CSV Semua</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 leading-snug tabular-nums">
                {ingredients.length} item opname
              </p>
            </button>

            <button
              type="button"
              onClick={handleDownloadShoppingCsv}
              className="min-h-[44px] px-3 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 text-slate-800 dark:text-zinc-100">
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="text-xs font-bold">CSV Belanja</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 leading-snug tabular-nums">
                {shopping.habis.length + shopping.menipis.length + shopping.perluCek.length} item prioritas
              </p>
            </button>
          </div>
        </section>

        {/* Optional Target Phone */}
        <section className="space-y-1.5">
          <label
            htmlFor="wa-phone"
            className="block text-xs font-semibold text-slate-900 dark:text-zinc-100"
          >
            Nomor WhatsApp Tujuan <span className="font-normal text-slate-400 dark:text-zinc-500">(opsional)</span>
          </label>
          <input
            id="wa-phone"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Contoh: 081234567890"
            className="w-full h-10 px-3 rounded-xl bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 tabular-nums"
          />
          <p className="text-[11px] text-slate-500 dark:text-zinc-400">
            {normalizedPhone
              ? `Tujuan: +${normalizedPhone} (format 08... otomatis diubah ke 628...)`
              : 'Kosongkan untuk memilih kontak atau grup langsung di WhatsApp.'}
          </p>
        </section>

        {/* Message Scope & Preview */}
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
              Format Pesan WhatsApp
            </h3>
            {isEdited && (
              <button
                type="button"
                onClick={() => {
                  setCustomMessage(defaultMessage);
                  setIsEdited(false);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Reset Template
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Cakupan pesan WhatsApp"
            className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-zinc-800/80"
          >
            {SCOPE_OPTIONS.map((opt) => {
              const active = scope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setScope(opt.id);
                    setIsEdited(false);
                  }}
                  className={`min-h-[34px] px-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-sm'
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <label htmlFor="wa-message-preview" className="sr-only">
            Pratinjau pesan WhatsApp
          </label>
          <textarea
            id="wa-message-preview"
            rows={10}
            value={activeMessage}
            onChange={(e) => {
              setCustomMessage(e.target.value);
              setIsEdited(true);
            }}
            className="w-full p-3 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-xs font-mono leading-relaxed text-slate-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 resize-y"
          />
        </section>

        {/* Compact Shopping List Preview */}
        {(shopping.habis.length > 0 || shopping.menipis.length > 0 || shopping.perluCek.length > 0) && (
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
              Ringkasan Bahan Perlu Dibeli / Dicek
            </h3>
            <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-zinc-800 divide-y divide-slate-100 dark:divide-zinc-800/80 bg-white dark:bg-zinc-900">
              {[...shopping.habis, ...shopping.menipis, ...shopping.perluCek].map((entry) => (
                <div
                  key={entry.ingredient.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-zinc-100 truncate">
                      {entry.ingredient.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate tabular-nums">
                      {entry.reason}
                      {entry.ingredient.unitCost > 0
                        ? ` · ${formatCurrency(entry.ingredient.unitCost)}/${entry.ingredient.unit}`
                        : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                        entry.status === 'habis'
                          ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70'
                          : entry.status === 'menipis'
                          ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70'
                          : 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70'
                      }`}
                    >
                      {entry.status === 'habis'
                        ? 'Habis'
                        : entry.status === 'menipis'
                        ? 'Menipis'
                        : 'Cek Fisik'}
                    </span>
                    {entry.status !== 'perlu_cek' && (
                      <p className="text-[11px] text-slate-600 dark:text-zinc-400 mt-0.5 tabular-nums">
                        Beli {formatStockWithUnit(entry.suggestedOrderQty, entry.ingredient.unit)}
                        {entry.estimatedCostIdr > 0 ? ` · ${formatCurrency(entry.estimatedCostIdr)}` : ''}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </SlideOver>
  );
}
