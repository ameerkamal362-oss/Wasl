const PALETTE = ["#4F46E5", "#0E7490", "#7C3AED", "#BE185D", "#15803D", "#B45309", "#1D4ED8"];

function colorFor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

/** Initial in a circle, with a stable colour per person. */
export function Avatar({ id, name, size = 44 }: { id: string; name: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ width: size, height: size, background: colorFor(id), fontSize: size * 0.42 }}
    >
      {name.trim().charAt(0)}
    </span>
  );
}
