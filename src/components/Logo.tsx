export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="lg-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6E6BFF" /><stop offset="1" stopColor="#22D3B6" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="url(#lg-a)" />
      <path d="M10 35h10l4-9 6 18 6-24 5 15h13" fill="none" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo() {
  return (
    <div className="flex items-center gap-2">
      <LogoMark size={28} />
      <span className="text-[17px] font-bold tracking-tight">PressureLife<span className="gradient-text ml-1">AI</span></span>
    </div>
  );
}
