import {
  ArrowLeftRight,
  BookOpen,
  ClipboardList,
  Cpu,
  FileSpreadsheet,
  LayoutDashboard,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { AppView, EngineMode } from '../types/inventory';
import { BrandMark } from './BrandMark';

export interface NavItem {
  id: AppView;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  badgeCount?: number;
}

interface SidebarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  engineMode: EngineMode;
  urgentCount: number;
  checkCount: number;
  unlinkedCount?: number;
  onOpenSearch: () => void;
}

export function getNavItems(
  urgentCount: number,
  checkCount: number,
  unlinkedCount = 0
): NavItem[] {
  return [
    { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard },
    { id: 'bahan', label: 'Master Bahan', shortLabel: 'Bahan', icon: Package, badgeCount: urgentCount },
    { id: 'transaksi', label: 'Transaksi', shortLabel: 'Transaksi', icon: ArrowLeftRight },
    { id: 'opname', label: 'Stok Opname', shortLabel: 'Opname', icon: ClipboardList, badgeCount: checkCount },
    { id: 'resep', label: 'Resep & BOM', shortLabel: 'Resep', icon: BookOpen },
    { id: 'esb_sync', label: 'ESB Sync', shortLabel: 'ESB Sync', icon: FileSpreadsheet, badgeCount: unlinkedCount },
    { id: 'audit', label: 'Audit AI', shortLabel: 'Audit AI', icon: Sparkles },
  ];
}

export function DesktopSidebar({
  activeView,
  onNavigate,
  collapsed,
  onToggleCollapse,
  isDark,
  onToggleTheme,
  engineMode,
  urgentCount,
  checkCount,
  unlinkedCount = 0,
  onOpenSearch,
}: SidebarProps) {
  const navItems = getNavItems(urgentCount, checkCount, unlinkedCount);
  const isGeminiLive = engineMode === 'gemini_live';

  return (
    <aside
      className={`hidden md:flex flex-col shrink-0 h-screen sticky top-0 bg-white dark:bg-zinc-900 border-r border-slate-200 dark:border-zinc-800 transition-[width] duration-200 ease-out z-30 ${
        collapsed ? 'w-[72px]' : 'w-[248px]'
      }`}
      aria-label="Navigasi utama"
    >
      {/* Brand Row */}
      <div
        className={`h-16 flex items-center border-b border-slate-200 dark:border-zinc-800 shrink-0 ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer"
          aria-label="LIB opname Bahan baku Beranda"
        >
          <BrandMark />
          {!collapsed && (
            <div className="min-w-0 text-left">
              <div className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-zinc-100 whitespace-nowrap leading-tight">
                LIB opname
              </div>
              <div className="text-[11px] text-slate-500 dark:text-zinc-400 whitespace-nowrap leading-tight">
                Bahan baku
              </div>
            </div>
          )}
        </button>

        {!collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Ciutkan sidebar"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:text-zinc-500 dark:hover:text-zinc-200 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Expand button when collapsed */}
      {collapsed && (
        <div className="flex justify-center pt-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Perluas sidebar"
            className="w-10 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search shortcut button */}
      <div className="px-3 pt-3 pb-1">
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Buka pencarian cepat"
          className={`w-full flex items-center gap-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-950/60 hover:bg-slate-100 dark:hover:bg-zinc-800/70 text-slate-500 dark:text-zinc-400 transition-colors cursor-pointer ${
            collapsed ? 'justify-center h-10 px-0' : 'justify-between h-9 px-3'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="text-xs truncate">Cari cepat...</span>}
          </span>
          {!collapsed && (
            <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-slate-500 dark:text-zinc-400 shrink-0">
              ⌘K
            </kbd>
          )}
        </button>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              title={collapsed ? item.label : undefined}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer relative ${
                collapsed ? 'justify-center h-11 px-0' : 'justify-between px-3 py-2.5'
              } ${
                active
                  ? 'bg-orange-600 text-white shadow-sm shadow-orange-600/20'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800/70'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                {!collapsed && <span className="whitespace-nowrap truncate">{item.label}</span>}
              </span>
              {!collapsed && item.badgeCount !== undefined && item.badgeCount > 0 && (
                <span
                  className={`text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md min-w-[20px] text-center ${
                    active
                      ? 'bg-white/20 text-white'
                      : item.id === 'bahan'
                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                      : item.id === 'esb_sync'
                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                      : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                  }`}
                >
                  {item.badgeCount}
                </span>
              )}
              {collapsed && item.badgeCount !== undefined && item.badgeCount > 0 && (
                <span
                  className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${
                    active
                      ? 'bg-white'
                      : item.id === 'bahan'
                      ? 'bg-rose-500'
                      : item.id === 'esb_sync'
                      ? 'bg-amber-500'
                      : 'bg-indigo-500'
                  }`}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Engine Status + Theme Toggle */}
      <div className="p-3 border-t border-slate-200 dark:border-zinc-800 space-y-2 shrink-0">
        {!collapsed ? (
          <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-zinc-950/60 border border-slate-200/80 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isGeminiLive ? 'bg-emerald-500' : 'bg-indigo-500'
                }`}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200 whitespace-nowrap">
                {isGeminiLive ? 'Gemini AI Live' : 'Smart Local'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 leading-snug">
              {isGeminiLive ? 'Audit cloud terhubung' : 'Analisis cepat lokal aktif'}
            </p>
          </div>
        ) : (
          <div
            className="flex justify-center py-2"
            title={isGeminiLive ? 'Mesin: Gemini AI Live' : 'Mesin: Smart Local'}
          >
            <Cpu
              className={`w-4 h-4 ${isGeminiLive ? 'text-emerald-600 dark:text-emerald-400' : 'text-indigo-600 dark:text-indigo-400'}`}
              aria-hidden="true"
            />
          </div>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          className={`w-full flex items-center rounded-xl text-xs font-medium text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer ${
            collapsed ? 'justify-center h-10 px-0' : 'justify-between px-3 py-2.5'
          }`}
        >
          <span className="flex items-center gap-2.5">
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            )}
            {!collapsed && (
              <span className="whitespace-nowrap">{isDark ? 'Mode Terang' : 'Mode Gelap'}</span>
            )}
          </span>
          {!collapsed && (
            <span className="text-[11px] text-slate-400 dark:text-zinc-500">
              {isDark ? 'Dark' : 'Light'}
            </span>
          )}
        </button>
      </div>
    </aside>
  );
}

interface MobileChromeProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  urgentCount: number;
  checkCount: number;
}

export function MobileTopBar({
  onOpenSearch,
  isDark,
  onToggleTheme,
}: Pick<MobileChromeProps, 'onOpenSearch' | 'isDark' | 'onToggleTheme'>) {
  return (
    <header className="md:hidden sticky top-0 z-30 h-[52px] px-4 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 min-w-0">
        <BrandMark className="w-7 h-7" />
        <span className="text-[14px] font-bold tracking-tight text-slate-900 dark:text-zinc-100 whitespace-nowrap truncate">
          LIB opname Bahan baku
        </span>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Pencarian cepat"
          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          <Search className="w-[18px] h-[18px]" />
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          {isDark ? <Sun className="w-[18px] h-[18px] text-amber-400" /> : <Moon className="w-[18px] h-[18px]" />}
        </button>
      </div>
    </header>
  );
}

export function MobileBottomNav({
  activeView,
  onNavigate,
  urgentCount,
  checkCount,
}: Pick<MobileChromeProps, 'activeView' | 'onNavigate' | 'urgentCount' | 'checkCount'>) {
  const mobileIds: AppView[] = ['dashboard', 'bahan', 'resep', 'opname', 'audit'];
  const navItems = getNavItems(urgentCount, checkCount).filter((item) =>
    mobileIds.includes(item.id)
  );
  return (
    <nav
      aria-label="Navigasi bawah"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[64px] bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border-t border-slate-200 dark:border-zinc-800 px-1.5"
    >
      <div className="grid grid-cols-5 h-full items-center">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 relative transition-colors cursor-pointer ${
                active
                  ? 'text-orange-600 dark:text-orange-500'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.85} aria-hidden="true" />
                {item.badgeCount !== undefined && item.badgeCount > 0 && (
                  <span
                    className={`absolute -top-1 -right-2 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-bold tabular-nums flex items-center justify-center text-white ${
                      item.id === 'bahan' ? 'bg-rose-600' : 'bg-indigo-600'
                    }`}
                  >
                    {item.badgeCount}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-semibold tracking-tight leading-none whitespace-nowrap">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
