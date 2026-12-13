/** Shield pops in and the check draws itself. Respects reduced motion (globals.css). */
export function SuccessShield({ size = 88 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="wasl-pop">
      <path d="M24 4 L40 10 V23 C40 33 33 40 24 44 C15 40 8 33 8 23 V10 Z" fill="var(--brand)" />
      <path
        className="wasl-draw"
        d="M16 24 L22 30 L32 18"
        fill="none"
        stroke="var(--brand-ink)"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="39" cy="9" r="5" fill="var(--accent)" />
    </svg>
  );
}
