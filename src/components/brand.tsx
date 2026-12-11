export function Logo({ size = 32, withText = true, id = "lg" }: { size?: number; withText?: boolean; id?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#7c3aed" /><stop offset="1" stopColor="#22d3ee" /></linearGradient></defs>
        <polygon points="32,3 58,17.5 58,46.5 32,61 6,46.5 6,17.5" fill={`url(#${id})`} />
        <polygon points="32,15 47,23.5 47,40.5 32,49 17,40.5 17,23.5" fill="#080c22" />
        <path d="M25 24v16M39 24v16M25 32h14" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      </svg>
      {withText && (
        <span className="leading-none">
          <span className="font-display font-bold text-lg block">HexaVerse</span>
          <span className="text-[11px] text-muted">Segue Edition</span>
        </span>
      )}
    </span>
  );
}
