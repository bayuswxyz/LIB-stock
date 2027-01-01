import { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Trash2 } from 'lucide-react';
import type { Ingredient, TransactionType } from '../types/inventory';
import {
  dateInputToIso,
  formatCurrency,
  formatStockWithUnit,
  toDateInputValue,
} from '../utils/inventoryLogic';
import { SlideOver } from './SlideOver';

interface TransactionDrawerFormProps {
  open: boolean;
  onClose: () => void;
  ingredients: Ingredient[];
  presetIngredientId?: string;
  presetType?: TransactionType;
  onSubmit: (payload: {
    ingredientId: string;
    type: TransactionType;
    quantity: number;
    staffName: string;
    notes: string;
    dateIso: string;
  }) => { ok: boolean; error?: string };
}

export function TransactionDrawerForm({
  open,
  onClose,
  ingredients,
  presetIngredientId,
  presetType = 'masuk',
  onSubmit,
}: TransactionDrawerFormProps) {
  const [txType, setTxType] = useState<TransactionType>('masuk');
  const [ingredientId, setIngredientId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [txDate, setTxDate] = useState(() => toDateInputValue(new Date()));
  const [staffName, setStaffName] = useState('Raka Pratama');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  const todayStr = toDateInputValue(new Date());
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayStr = toDateInputValue(yesterdayDate);

  useEffect(() => {
    if (!open) {
      setError('');
      return;
    }
    setTxType(presetType === 'penyesuaian' ? 'keluar' : presetType);
    setIngredientId(presetIngredientId || ingredients[0]?.id || '');
    setQuantity('');
    setTxDate(toDateInputValue(new Date()));
    setNotes('');
    setError('');
  }, [open, presetIngredientId, presetType, ingredients]);

  const selected = useMemo(
    () => ingredients.find((i) => i.id === ingredientId) ?? null,
    [ingredients, ingredientId]
  );

  const parsedQty = Number(quantity);
  const hasValidQty = quantity.trim() !== '' && Number.isFinite(parsedQty) && parsedQty > 0;
  const previewStock = selected && hasValidQty
    ? Math.max(0, Number((selected.stock + (txType === 'masuk' ? parsedQty : -parsedQty)).toFixed(2)))
    : selected?.stock ?? 0;
  const previewValueIdr = selected && hasValidQty ? Math.round(parsedQty * selected.unitCost) : 0;

  const quickPresets = useMemo(() => {
    if (!selected) return [];
    const base =
      selected.unit === 'gr' || selected.unit === 'ml'
        ? [100, 250, 500, 1000]
        : [5, 10, 20, 50];
    if (selected.packSize && selected.packSize > 1 && !base.includes(selected.packSize)) {
      return [...base.slice(0, 3), selected.packSize];
    }
    return base;
  }, [selected]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ingredientId) {
      setError('Pilih bahan baku terlebih dahulu.');
      return;
    }
    if (!hasValidQty) {
      setError('Masukkan jumlah lebih besar dari 0.');
      return;
    }
    const result = onSubmit({
      ingredientId,
      type: txType,
      quantity: parsedQty,
      staffName: staffName.trim() || 'Staf Dapur',
      notes: notes.trim(),
      dateIso: dateInputToIso(txDate),
    });
    if (!result.ok) {
      setError(result.error || 'Gagal mencatat transaksi.');
      return;
    }
    onClose();
  };

  const inputClass =
    'w-full h-10 px-3 rounded-lg bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 transition-colors';

  const typeOptions: Array<{
    id: TransactionType;
    label: string;
    icon: typeof ArrowDownLeft;
    activeClass: string;
  }> = [
    {
      id: 'masuk',
      label: 'Masuk',
      icon: ArrowDownLeft,
      activeClass:
        'bg-emerald-600 text-white shadow-sm',
    },
    {
      id: 'keluar',
      label: 'Keluar',
      icon: ArrowUpRight,
      activeClass:
        'bg-slate-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-sm',
    },
    {
      id: 'waste',
      label: 'Waste',
      icon: Trash2,
      activeClass:
        'bg-rose-600 text-white shadow-sm',
    },
  ];

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      title="Catat Pergerakan Stok"
      subtitle={selected ? `${selected.name} · ${selected.storage}` : 'Masuk, pemakaian dapur, atau susut/waste'}
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            form="tx-form"
            className="px-4 py-2 text-sm font-semibold rounded-lg bg-orange-600 text-white hover:bg-orange-700 active:scale-[0.98] transition-all cursor-pointer shadow-sm"
          >
            Simpan Transaksi
          </button>
        </div>
      }
    >
      <form id="tx-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs font-medium text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        {/* Type Segmented Control */}
        <div>
          <span className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
            Jenis Transaksi
          </span>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800">
            {typeOptions.map((opt) => {
              const Icon = opt.icon;
              const active = txType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTxType(opt.id);
                    setError('');
                  }}
                  className={`min-h-[40px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    active
                      ? opt.activeClass
                      : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Tanggal Masuk / Keluar / Waste */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="tx-date" className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              {txType === 'masuk'
                ? 'Tanggal Masuk Barang'
                : txType === 'waste'
                ? 'Tanggal Waste / Susut'
                : 'Tanggal Keluar Barang'}
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTxDate(todayStr)}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                  txDate === todayStr
                    ? 'bg-orange-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300'
                }`}
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => setTxDate(yesterdayStr)}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                  txDate === yesterdayStr
                    ? 'bg-orange-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-zinc-800 dark:text-zinc-300'
                }`}
              >
                Kemarin
              </button>
            </div>
          </div>
          <input
            id="tx-date"
            type="date"
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            className={`${inputClass} tabular-nums`}
          />
        </div>

        {/* Ingredient Select */}
        <div>
          <label htmlFor="tx-ingredient" className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
            Bahan Baku
          </label>
          <select
            id="tx-ingredient"
            value={ingredientId}
            onChange={(e) => {
              setIngredientId(e.target.value);
              setError('');
            }}
            className={inputClass}
          >
            {ingredients.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({formatStockWithUnit(item.stock, item.unit)})
              </option>
            ))}
          </select>
        </div>

        {/* Quantity Input + Quick Presets */}
        <div>
          <label htmlFor="tx-qty" className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
            Jumlah {selected ? `(${selected.unit})` : ''}
          </label>
          <input
            id="tx-qty"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={quantity}
            onChange={(e) => {
              setQuantity(e.target.value);
              setError('');
            }}
            placeholder={selected ? `Masukkan dalam ${selected.unit}` : '0'}
            className={`${inputClass} h-12 text-lg font-semibold tabular-nums`}
          />
          {selected && (
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              {quickPresets.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setQuantity(String(val))}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium tabular-nums bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 transition-colors cursor-pointer"
                >
                  {val === selected.packSize && selected.packSize > 1
                    ? `1 pack (${val})`
                    : `${val} ${selected.unit}`}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Live Stock Preview */}
        {selected && (
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-950/70 border border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Estimasi Stok Akhir
              </p>
              <div className="flex items-center gap-2 mt-1 text-sm font-semibold tabular-nums">
                <span className="text-slate-500 dark:text-zinc-400">
                  {formatStockWithUnit(selected.stock, selected.unit)}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                <span
                  className={
                    previewStock === 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : previewStock <= selected.minStock
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }
                >
                  {formatStockWithUnit(previewStock, selected.unit)}
                </span>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                Nilai Transaksi
              </p>
              <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-zinc-100 mt-1">
                {formatCurrency(previewValueIdr)}
              </p>
            </div>
          </div>
        )}

        {/* Staff & Notes */}
        <div>
          <label htmlFor="tx-staff" className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
            Nama Staf / PIC
          </label>
          <input
            id="tx-staff"
            type="text"
            value={staffName}
            onChange={(e) => setStaffName(e.target.value)}
            placeholder="Nama penanggung jawab"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="tx-notes" className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
            Catatan
          </label>
          <textarea
            id="tx-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={
              txType === 'masuk'
                ? 'Nomor PO / kondisi barang diterima'
                : txType === 'waste'
                ? 'Alasan susut (kedaluwarsa, salah prep, tumpah)'
                : 'Kebutuhan batch / shift'
            }
            className="w-full p-3 rounded-lg bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 transition-colors resize-none"
          />
        </div>
      </form>
    </SlideOver>
  );
}
