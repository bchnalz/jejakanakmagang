// Brand mark: the JAM boy (cropped from the full logo) on the coral sun.
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/head.webp"
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-full bg-salmon ring-2 ring-white shadow-[0_2px_6px_-2px_rgba(15,73,83,0.35)]"
      style={{ width: size, height: size }}
    />
  );
}

// Full illustrated logo (character + wordmark), for hero and splash.
export function LogoFull({ size = 240, className = "" }: { size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/brand/logo-full.webp" alt="Jejak Anak Magang" width={size} height={size} className={className} style={{ width: size, height: size }} />
  );
}

export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark size={38} />
      <div className="leading-none">
        <div className="text-lg font-extrabold tracking-tight text-teal">JAM</div>
        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">Jejak Anak Magang</div>
      </div>
    </div>
  );
}
