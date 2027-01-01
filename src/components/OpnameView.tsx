import { useMemo, useState } from 'react';
import { Check, ClipboardCheck, MessageCircle, RotateCcw } from 'lucide-react';
import type { Ingredient, OpnameLog, StorageZone } from '../types/inventory';
import {
  formatCurrency,
  formatRelativeTime,
  formatStockWithUnit,
  getStockStatus,
} from '../utils/inventoryLogic';
import { StatusBadge } from './StatusBadge';

const ZONES: Array<'Semua' | StorageZone> = [
  'Semua',
  'Chiller',
  'Freezer',
  'Gudang Kering',
  'Rak Bumbu',
];

interface OpnameViewProps {
  ingredients: Ingredient[];
  opnameLogs: OpnameLog[];
  onSubmitOpname: (counts: Record<string, number>, staffName: string, zone: StorageZone | 'Semua') => void;
  onOpenShare?: () => void;
}

export function OpnameView({ ingredients, opnameLogs, onSubmitOpname, onOpenShare }: OpnameViewProps) {
  const [zone, setZone] = useState<'Semua' | StorageZone>('Semua');
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [staffName, setStaffName] = useState('Siti Aminah');
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const visibleItems = useMemo(() => {
    return ingredients.filter((item) => {
      if (zone !== 'Semua' && item.storage !== zone) return false;
      if (onlyFlagged && !item.needsPhysicalCheck) return false;
      return true;
    });
  }, [ingredients, zone, onlyFlagged]);

  const draftSummary = useMemo(() => {
    let counted = 0;
    let adjusted = 0;
    let netVarianceIdr = 0;
    const validCounts: Record<string, number> = {};

    for (const item of ingredients) {
      const raw = drafts[item.id];
      if (raw === undefined || raw.trim() === '') continue;
      const num = Number(raw);
      if (!Number.isFinite(num) || num < 0) continue;
      counted += 1;
      validCounts[item.id] = num;
      const delta = num - item.stock;
      if (delta !== 0) {
        adjusted += 1;
        netVarianceIdr += Math.round(delta * item.unitCost);
      }
    }
    return { counted, adjusted, netVarianceIdr, validCounts };
  }, [drafts, ingredients]);

  const handleSave = () => {
    if (draftSummary.counted === 0) return;
    onSubmitOpname(draftSummary.validCounts, staffName.trim() || 'Tim Opname', zone);
    setDrafts({});
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Stok Opname Fisik
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Input hasil hitung langsung di chiller atau gudang untuk sinkronisasi saldo sistem.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {onOpenShare && (
            <button
              type="button"
              onClick={onOpenShare}
              className="h-9 px-3 rounded-xl border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
              WA &amp; Excel
            </button>
          )}
          <label className="text-xs font-medium text-slate-500 dark:text-zinc-400" htmlFor="opname-pic">
            PIC:
          </label>
          <input
            id="opname-pic"
            type="text"
            value={staffName}
            onChange={(e) => setStaffName(e.target.value)}
            className="h-9 px-3 w-36 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-xs font-medium text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
          />
        </div>
      </div>

      {/* Zone Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {ZONES.map((z) => {
            const active = zone === z;
            const count =
              z === 'Semua'
                ? ingredients.length
                : ingredients.filter((i) => i.storage === z).length;
            return (
              <button
                key={z}
                type="button"
                onClick={() => setZone(z)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[38px] ${
                  active
                    ? 'bg-orange-600 text-white border-orange-600'
                    : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-800'
                }`}
              >
                <span>{z === 'Semua' ? 'Semua Lokasi' : z}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums leading-none ${
                    active
                      ? 'bg-white/20'
                      : 'bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-zinc-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlyFlagged}
            onChange={(e) => setOnlyFlagged(e.target.checked)}
            className="w-4 h-4 rounded accent-indigo-600 cursor-pointer"
          />
          Hanya Perlu Cek Fisik
        </label>
      </div>

      {/* Summary Action Bar */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
          <div>
            <span className="text-slate-500 dark:text-zinc-400">Dihitung</span>
            <p className="text-base font-bold tabular-nums text-slate-900 dark:text-zinc-100">
              {draftSummary.counted} / {visibleItems.length} item
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-zinc-400">Ada Selisih</span>
            <p className="text-base font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {draftSummary.adjusted} item
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-zinc-400">Dampak Selisih</span>
            <p
              className={`text-base font-bold tabular-nums ${
                draftSummary.netVarianceIdr < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : draftSummary.netVarianceIdr > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-900 dark:text-zinc-100'
              }`}
            >
              {draftSummary.netVarianceIdr > 0
                ? `+${formatCurrency(draftSummary.netVarianceIdr)}`
                : formatCurrency(draftSummary.netVarianceIdr)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {draftSummary.counted > 0 && (
            <button
              type="button"
              onClick={() => setDrafts({})}
              className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset
            </button>
          )}
          <button
            type="button"
            disabled={draftSummary.counted === 0}
            onClick={handleSave}
            className="min-h-[40px] px-4 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition-all cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shadow-sm"
          >
            <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
            Simpan Hasil Opname
          </button>
        </div>
      </div>

      {/* Count List */}
      {visibleItems.length === 0 ? (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl py-14 px-6 text-center">
          <p className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Tidak ada bahan pada filter lokasi ini
          </p>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
            Semua bahan di area terpilih sudah terverifikasi.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-zinc-800/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          {visibleItems.map((item) => {
            const raw = drafts[item.id] ?? '';
            const hasValue = raw.trim() !== '' && Number.isFinite(Number(raw)) && Number(raw) >= 0;
            const delta = hasValue ? Number((Number(raw) - item.stock).toFixed(2)) : null;
            const status = getStockStatus(item);

            return (
              <div
                key={item.id}
                className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-zinc-800/35 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                      {item.name}
                    </span>
                    <StatusBadge status={status} compact />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                    {item.storage} · Cek terakhir {formatRelativeTime(item.lastOpnameAt)} · Sistem:{' '}
                    <strong className="font-semibold text-slate-700 dark:text-zinc-200">
                      {formatStockWithUnit(item.stock, item.unit)}
                    </strong>
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="relative flex-1 sm:flex-none">
                    <label className="sr-only" htmlFor={`op-${item.id}`}>
                      Hitung fisik {item.name}
                    </label>
                    <input
                      id={`op-${item.id}`}
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      value={raw}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      placeholder={String(item.stock)}
                      className="w-full sm:w-32 h-11 md:h-9 pl-3 pr-10 rounded-xl bg-slate-50 dark:bg-zinc-950 border border-slate-200 dark:border-zinc-700 text-sm font-semibold text-right tabular-nums text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500"
                    />
                    <span className="text-[11px] font-medium text-slate-400 dark:text-zinc-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                      {item.unit}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setDrafts((prev) => ({
                        ...prev,
                        [item.id]: String(item.stock),
                      }))
                    }
                    title={`Tandai ${item.name} sesuai sistem`}
                    className={`min-h-[44px] md:min-h-[36px] px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center gap-1 whitespace-nowrap ${
                      hasValue && delta === 0
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-300'
                        : 'bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    Sesuai
                  </button>

                  <div className="w-20 text-right hidden sm:block">
                    {delta === null ? (
                      <span className="text-xs text-slate-400 dark:text-zinc-600">—</span>
                    ) : delta === 0 ? (
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        Cocok
                      </span>
                    ) : (
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          delta < 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-indigo-600 dark:text-indigo-400'
                        }`}
                      >
                        {delta > 0 ? `+${delta}` : delta} {item.unit}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Opname Session History */}
      {opnameLogs.length > 0 && (
        <section className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-zinc-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Riwayat Sesi Opname
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-zinc-800/80">
            {opnameLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-zinc-100">
                    {log.staffName}
                  </span>
                  <span className="text-slate-500 dark:text-zinc-400">
                    {' '}· {log.storageFilter} · {formatRelativeTime(log.createdAt)}
                  </span>
                </div>
                <div className="text-right tabular-nums">
                  <span className="text-slate-600 dark:text-zinc-300">
                    {log.itemsChecked} cek / {log.adjustedCount} koreksi
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
