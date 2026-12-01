export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="18" fill="#0f4953" />
      <circle cx="32" cy="32" r="19" fill="#cbf5ef" />
      <circle cx="32" cy="32" r="19" fill="none" stroke="#f9fcfb" strokeWidth="2" strokeDasharray="2 7.95" />
      <path d="M32 32V20" stroke="#0f4953" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M32 32l9 6" stroke="#f98e6e" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="32" cy="32" r="3.5" fill="#f98e6e" />
    </svg>
  );
}

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark size={36} />
      <div className="leading-none">
        <div className="text-lg font-extrabold tracking-tight text-teal">JAM</div>
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Jejak Anak Magang</div>
      </div>
    </div>
  );
}
