interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = 'w-8 h-8' }: BrandMarkProps) {
  return (
    <div
      className={`${className} rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-orange-600/20`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 11h16" />
        <path d="M5 11a7 7 0 0 0 14 0" />
        <path d="M9 18h6" />
        <path d="M9 7c0-1.2.8-1.5.8-2.5" />
        <path d="M13 7c0-1.2.8-1.5.8-2.5" />
        <path d="M17 7c0-1.2.8-1.5.8-2.5" />
      </svg>
    </div>
  );
}
