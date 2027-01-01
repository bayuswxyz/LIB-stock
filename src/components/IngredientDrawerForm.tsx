import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type {
  Ingredient,
  IngredientCategory,
  IngredientUnit,
  StorageZone,
} from '../types/inventory';
import { SlideOver } from './SlideOver';

const CATEGORIES: IngredientCategory[] = [
  'Tepung & Kering',
  'Daging & Seafood',
  'Sayuran Segar',
  'Bumbu & Rempah',
  'Saus, Kecap & Minyak',
  'Minuman & Sirup',
  'Dairy & Pelengkap',
  'Operasional & Gas',
];

const STORAGES: StorageZone[] = ['Chiller', 'Freezer', 'Gudang Kering', 'Rak Bumbu'];
const UNITS: IngredientUnit[] = [
  'gr',
  'kg',
  'ml',
  'L',
  'pcs',
  'biji',
  'lembar',
  'pack',
  'karung',
  'krat',
  'drigen',
  'tabung',
  'bungkus',
  'kaleng',
  'karton',
  'kotak',
  'botol',
  'galon',
];

interface IngredientDrawerFormProps {
  open: boolean;
  onClose: () => void;
  editingIngredient: Ingredient | null;
  onSave: (data: Omit<Ingredient, 'id' | 'lastUpdatedAt' | 'lastOpnameAt'>, existingId?: string) => void;
  onDelete?: (id: string) => void;
}

export function IngredientDrawerForm({
  open,
  onClose,
  editingIngredient,
  onSave,
  onDelete,
}: IngredientDrawerFormProps) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState<IngredientCategory>('Bumbu & Rempah');
  const [storage, setStorage] = useState<StorageZone>('Chiller');
  const [unit, setUnit] = useState<IngredientUnit>('gr');
  const [stock, setStock] = useState('0');
  const [minStock, setMinStock] = useState('500');
  const [unitCost, setUnitCost] = useState('100');
  const [packSize, setPackSize] = useState('');
  const [note, setNote] = useState('');
  const [supplier, setSupplier] = useState('');
  const [needsPhysicalCheck, setNeedsPhysicalCheck] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) {
      setError('');
      setConfirmDelete(false);
      return;
    }
    if (editingIngredient) {
      setName(editingIngredient.name);
      setSku(editingIngredient.sku);
      setCategory(editingIngredient.category);
      setStorage(editingIngredient.storage);
      setUnit(editingIngredient.unit);
      setStock(String(editingIngredient.stock));
      setMinStock(String(editingIngredient.minStock));
      setUnitCost(String(editingIngredient.unitCost));
      setPackSize(editingIngredient.packSize ? String(editingIngredient.packSize) : '');
      setNote(editingIngredient.note);
      setSupplier(editingIngredient.supplier);
      setNeedsPhysicalCheck(editingIngredient.needsPhysicalCheck);
    } else {
      setName('');
      setSku('');
      setCategory('Bumbu & Rempah');
      setStorage('Chiller');
      setUnit('gr');
      setStock('0');
      setMinStock('500');
      setUnitCost('100');
      setPackSize('');
      setNote('');
      setSupplier('');
      setNeedsPhysicalCheck(false);
    }
    setError('');
    setConfirmDelete(false);
  }, [open, editingIngredient]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Nama bahan baku wajib diisi.');
      return;
    }
    const parsedStock = Number(stock);
    const parsedMin = Number(minStock);
    const parsedCost = Number(unitCost);
    const parsedPack = packSize.trim() ? Number(packSize) : undefined;

    if (!Number.isFinite(parsedStock) || parsedStock < 0) {
      setError('Stok saat ini harus berupa angka 0 atau lebih.');
      return;
    }
    if (!Number.isFinite(parsedMin) || parsedMin < 0) {
      setError('Batas stok minimum harus berupa angka 0 atau lebih.');
      return;
    }
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      setError('Harga modal per satuan tidak valid.');
      return;
    }
    if (parsedPack !== undefined && (!Number.isFinite(parsedPack) || parsedPack <= 0)) {
      setError('Ukuran konversi pack harus lebih besar dari 0.');
      return;
    }

    const generatedSku =
      sku.trim().toUpperCase() ||
      `${category.slice(0, 3).toUpperCase()}-${String(Math.floor(100 + Math.random() * 899))}`;

    onSave(
      {
        name: trimmedName,
        sku: generatedSku,
        category,
        storage,
        unit,
        stock: parsedStock,
        minStock: parsedMin,
        unitCost: parsedCost,
        packSize: parsedPack,
        note: note.trim(),
        supplier: supplier.trim() || 'Pemasok Umum',
        needsPhysicalCheck,
      },
      editingIngredient?.id
    );
    onClose();
  };

  const inputClass =
    'w-full h-10 px-3 rounded-lg bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 text-sm text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 transition-colors';
  const labelClass = 'block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5';

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      title={editingIngredient ? 'Edit Bahan Baku' : 'Tambah Bahan Baku Baru'}
      subtitle={editingIngredient ? `${editingIngredient.sku} · ${editingIngredient.storage}` : 'Masukkan detail master bahan & batas minimum'}
      footer={
        <div className="flex items-center justify-between gap-3">
          {editingIngredient && onDelete ? (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onDelete(editingIngredient.id);
                    onClose();
                  }}
                  className="px-3 py-2 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors cursor-pointer"
                >
                  Ya, Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-2.5 py-2 text-xs font-medium rounded-lg text-slate-600 dark:text-zinc-400 hover:bg-slate-200/70 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  Batal
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Hapus
              </button>
            )
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              form="ingredient-form"
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-orange-600 text-white hover:bg-orange-700 active:scale-[0.98] transition-all cursor-pointer shadow-sm"
            >
              {editingIngredient ? 'Simpan Perubahan' : 'Simpan Bahan'}
            </button>
          </div>
        </div>
      }
    >
      <form id="ingredient-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div role="alert" className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-xs font-medium text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="ing-name" className={labelClass}>
            Nama Bahan Baku <span className="text-rose-500">*</span>
          </label>
          <input
            id="ing-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Miso Base Paste"
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ing-sku" className={labelClass}>
              Kode SKU
            </label>
            <input
              id="ing-sku"
              type="text"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="Otomatis jika kosong"
              className={`${inputClass} font-mono uppercase`}
            />
          </div>
          <div>
            <label htmlFor="ing-unit" className={labelClass}>
              Satuan Pakai
            </label>
            <select
              id="ing-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value as IngredientUnit)}
              className={inputClass}
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ing-category" className={labelClass}>
              Kategori
            </label>
            <select
              id="ing-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as IngredientCategory)}
              className={inputClass}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ing-storage" className={labelClass}>
              Lokasi Simpan
            </label>
            <select
              id="ing-storage"
              value={storage}
              onChange={(e) => setStorage(e.target.value as StorageZone)}
              className={inputClass}
            >
              {STORAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ing-stock" className={labelClass}>
              Stok Saat Ini ({unit})
            </label>
            <input
              id="ing-stock"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="ing-min" className={labelClass}>
              Batas Minimum ({unit})
            </label>
            <input
              id="ing-min"
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={minStock}
              onChange={(e) => setMinStock(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ing-cost" className={labelClass}>
              Harga / {unit} (Rp)
            </label>
            <input
              id="ing-cost"
              type="number"
              inputMode="numeric"
              min="0"
              step="any"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="ing-pack" className={labelClass}>
              Isi / Pack ({unit})
            </label>
            <input
              id="ing-pack"
              type="number"
              inputMode="decimal"
              min="1"
              step="any"
              value={packSize}
              onChange={(e) => setPackSize(e.target.value)}
              placeholder="Opsional, mis. 1000"
              className={`${inputClass} tabular-nums`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="ing-note" className={labelClass}>
            Catatan Konversi / Jenis
          </label>
          <input
            id="ing-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Aka + Shiro blend"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="ing-supplier" className={labelClass}>
            Pemasok Utama
          </label>
          <input
            id="ing-supplier"
            type="text"
            value={supplier}
            onChange={(e) => setSupplier(e.target.value)}
            placeholder="Contoh: PT Yamato Bumbu"
            className={inputClass}
          />
        </div>

        <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/50 cursor-pointer">
          <input
            type="checkbox"
            checked={needsPhysicalCheck}
            onChange={(e) => setNeedsPhysicalCheck(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded accent-indigo-600 cursor-pointer"
          />
          <div>
            <span className="block text-sm font-medium text-slate-900 dark:text-zinc-100">
              Tandai Perlu Cek Fisik
            </span>
            <span className="block text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Bahan akan diprioritaskan pada halaman Stok Opname dan filter masalah.
            </span>
          </div>
        </label>
      </form>
    </SlideOver>
  );
}
