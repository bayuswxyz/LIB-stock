import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Check,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import type { AuditFinding, AuditReport, EngineMode } from '../types/inventory';
import { formatRelativeTime } from '../utils/inventoryLogic';

interface AuditViewProps {
  report: AuditReport | null;
  isScanning: boolean;
  engineMode: EngineMode;
  bomRecipeCount?: number;
  unlinkedMenuCount?: number;
  onRunAudit: () => void;
  onToggleChecklist: (itemId: string) => void;
  onFindingAction: (finding: AuditFinding) => void;
}

function HealthGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, score));
  const size = 148;
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const tone =
    clamped >= 80
      ? { stroke: '#10B981', text: 'text-emerald-600 dark:text-emerald-400', label: 'Sehat & Efisien' }
      : clamped >= 60
      ? { stroke: '#F59E0B', text: 'text-amber-600 dark:text-amber-400', label: 'Perlu Perhatian' }
      : { stroke: '#F43F5E', text: 'text-rose-600 dark:text-rose-400', label: 'Kritis / Mendesak' };

  return (
    <div className="relative w-[148px] h-[148px] shrink-0 flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-slate-100 dark:text-zinc-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tone.stroke}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-4xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-100 tabular-nums leading-none">
          {clamped}
        </span>
        <span className={`text-[11px] font-semibold mt-1.5 ${tone.text}`}>
          {tone.label}
        </span>
      </div>
    </div>
  );
}

function AuditSkeleton() {
  return (
    <div className="space-y-5 animate-pulse" aria-label="Memindai inventaris">
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 flex flex-col sm:flex-row items-center gap-6">
        <div className="w-[148px] h-[148px] rounded-full bg-slate-200/80 dark:bg-zinc-800 shrink-0" />
        <div className="flex-1 w-full space-y-3">
          <div className="h-4 w-36 bg-slate-200/80 dark:bg-zinc-800 rounded-md" />
          <div className="h-6 w-3/4 bg-slate-200/80 dark:bg-zinc-800 rounded-md" />
          <div className="h-4 w-full bg-slate-200/80 dark:bg-zinc-800 rounded-md" />
          <div className="h-4 w-2/3 bg-slate-200/80 dark:bg-zinc-800 rounded-md" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-3">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-zinc-900 border-y border-r border-slate-200 dark:border-zinc-800 border-l-4 border-l-slate-300 dark:border-l-zinc-600 rounded-2xl p-5 space-y-2.5"
            >
              <div className="h-4 w-28 bg-slate-200/80 dark:bg-zinc-800 rounded" />
              <div className="h-5 w-2/3 bg-slate-200/80 dark:bg-zinc-800 rounded" />
              <div className="h-3.5 w-full bg-slate-200/80 dark:bg-zinc-800 rounded" />
              <div className="h-3.5 w-5/6 bg-slate-200/80 dark:bg-zinc-800 rounded" />
            </div>
          ))}
        </div>
        <div className="lg:col-span-5 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3">
          <div className="h-5 w-40 bg-slate-200/80 dark:bg-zinc-800 rounded" />
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-10 w-full bg-slate-100 dark:bg-zinc-800/70 rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function AuditView({
  report,
  isScanning,
  engineMode,
  bomRecipeCount = 0,
  unlinkedMenuCount = 0,
  onRunAudit,
  onToggleChecklist,
  onFindingAction,
}: AuditViewProps) {
  const completedCount = report?.checklist.filter((c) => c.completed).length ?? 0;
  const totalChecklist = report?.checklist.length ?? 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Audit AI Inventaris
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            {bomRecipeCount > 0
              ? `Deteksi stok habis, susut, serta kebocoran bahan berbasis ${bomRecipeCount} resep BOM${unlinkedMenuCount > 0 ? ` (${unlinkedMenuCount} menu belum ter-link)` : ''}.`
              : 'Deteksi bahan mentah habis, susut penyimpanan, dan prioritas restock gudang.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onRunAudit}
          disabled={isScanning}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 active:scale-[0.98] disabled:opacity-60 text-white text-sm font-semibold shadow-sm shadow-orange-600/20 transition-all cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          {isScanning ? (
            <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          )}
          {isScanning ? 'Memindai Stok...' : report ? 'Pindai Ulang Audit AI' : 'Jalankan Audit AI'}
        </button>
      </div>

      {/* Loading Skeleton */}
      {isScanning ? (
        <AuditSkeleton />
      ) : !report ? (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="max-w-md mx-auto">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-zinc-100">
              Siap memindai stok bahan mentah
            </h2>
            <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
              Sistem akan menganalisis stok aktif, susut bahan, dan item tertunda opname menggunakan mesin{' '}
              <strong className="text-slate-700 dark:text-zinc-200">
                {engineMode === 'gemini_live' ? 'Gemini AI Live' : 'Smart Local'}
              </strong>
              .
            </p>
          </div>
          <button
            type="button"
            onClick={onRunAudit}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            Mulai Audit Sekarang
          </button>
        </div>
      ) : (
        <>
          {/* Hero Score Gauge Card */}
          <section className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col sm:flex-row items-center gap-6">
            <HealthGauge score={report.healthScore} />

            <div className="flex-1 text-center sm:text-left space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                    report.engine === 'gemini_live'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                      : 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800'
                  }`}
                >
                  {report.engine === 'gemini_live' ? 'Gemini AI Live' : 'Smart Local'}
                </span>
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  Dipindai {formatRelativeTime(report.generatedAt)}
                </span>
              </div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-zinc-100">
                Skor Kesehatan Inventaris: {report.healthScore}/100
              </h2>
              <p className="text-sm text-slate-600 dark:text-zinc-300 leading-relaxed max-w-2xl">
                {report.summary}
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 pt-1 text-xs tabular-nums">
                <span className="font-semibold text-rose-600 dark:text-rose-400">
                  {report.findings.filter((f) => f.severity === 'MERAH').length} Temuan Kritis
                </span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  {report.findings.filter((f) => f.severity === 'KUNING').length} Temuan Waspada
                </span>
                <span className="text-slate-500 dark:text-zinc-400">
                  Checklist {completedCount}/{totalChecklist} selesai
                </span>
              </div>
            </div>
          </section>

          {/* Findings + Checklist Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Findings with thick left-border stripe as requested */}
            <section className="lg:col-span-7 space-y-3.5" aria-label="Temuan audit">
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Temuan &amp; Rekomendasi
              </h2>
              {report.findings.length === 0 ? (
                <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 text-sm text-slate-600 dark:text-zinc-300">
                  Tidak ditemukan anomali kritis atau peringatan stok pada pemindaian ini.
                </div>
              ) : (
                report.findings.map((finding) => {
                  const isRed = finding.severity === 'MERAH';
                  const Icon = isRed ? AlertOctagon : AlertTriangle;
                  return (
                    <article
                      key={finding.id}
                      className={`bg-white dark:bg-zinc-900 border-y border-r border-slate-200 dark:border-zinc-800 border-l-4 ${
                        isRed
                          ? 'border-l-rose-500 dark:border-l-rose-500'
                          : 'border-l-amber-500 dark:border-l-amber-500'
                      } rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                              isRed
                                ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70'
                                : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70'
                            }`}
                          >
                            <Icon className="w-3 h-3" aria-hidden="true" />
                            {isRed ? 'MERAH · KRITIS' : 'KUNING · WASPADA'}
                          </span>
                          <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100 leading-snug pt-0.5">
                            {finding.title}
                          </h3>
                        </div>
                      </div>

                      <dl className="space-y-2 text-sm">
                        <div>
                          <dt className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
                            Masalah
                          </dt>
                          <dd className="text-slate-700 dark:text-zinc-300 mt-0.5 leading-relaxed">
                            {finding.problem}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
                            Dampak Operasional
                          </dt>
                          <dd className="text-slate-700 dark:text-zinc-300 mt-0.5 leading-relaxed">
                            {finding.impact}
                          </dd>
                        </div>
                        <div className="pt-1">
                          <dt className="text-xs font-semibold text-slate-500 dark:text-zinc-400">
                            Rekomendasi
                          </dt>
                          <dd className="text-slate-900 dark:text-zinc-100 font-medium mt-0.5 leading-relaxed">
                            {finding.recommendation}
                          </dd>
                        </div>
                      </dl>

                      <div className="pt-2 border-t border-slate-100 dark:border-zinc-800 flex justify-end">
                        <button
                          type="button"
                          onClick={() => onFindingAction(finding)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-600 dark:text-orange-400 hover:text-orange-700 dark:hover:text-orange-300 transition-colors cursor-pointer"
                        >
                          {finding.actionType === 'restock'
                            ? 'Catat Restock Sekarang'
                            : finding.actionType === 'opname'
                            ? 'Buka Stok Opname'
                            : finding.actionType === 'bom_sync'
                            ? 'Buka ESB Sync'
                            : 'Tinjau Riwayat Waste'}
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </section>

            {/* Interactive Action Checklist */}
            <section className="lg:col-span-5 space-y-3.5" aria-label="Checklist tindakan">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                  Checklist Tindakan
                </h2>
                <span className="text-xs font-semibold tabular-nums text-slate-500 dark:text-zinc-400">
                  {completedCount}/{totalChecklist} selesai
                </span>
              </div>

              <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden divide-y divide-slate-100 dark:divide-zinc-800/80">
                {report.checklist.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onToggleChecklist(item.id)}
                    aria-pressed={item.completed}
                    className="w-full text-left px-4 py-3.5 flex items-start gap-3 hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer min-h-[52px]"
                  >
                    <span
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all duration-150 ${
                        item.completed
                          ? 'bg-emerald-600 border-emerald-600 text-white animate-check-pop'
                          : 'bg-white dark:bg-zinc-950 border-slate-300 dark:border-zinc-700'
                      }`}
                      aria-hidden="true"
                    >
                      {item.completed && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span
                        className={`block text-sm leading-snug transition-all duration-200 ${
                          item.completed
                            ? 'line-through text-slate-400 dark:text-zinc-500'
                            : 'text-slate-800 dark:text-zinc-100 font-medium'
                        }`}
                      >
                        {item.label}
                      </span>
                      <span className="block text-[11px] text-slate-400 dark:text-zinc-500 mt-1">
                        Prioritas {item.priority}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
