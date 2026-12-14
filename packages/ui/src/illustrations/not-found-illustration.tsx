/** A signpost on a hill: the top sign reads 404, the lower one points back the other way. */
export function NotFoundIllustration() {
  return (
    <>
      <circle cx="120" cy="84" r="72" className="fill-accent stroke-none" />
      <path d="M36 160 H204" />
      <path d="M120 24 V160" strokeWidth="6" />
      <circle cx="120" cy="22" r="6" className="fill-brand" />
      <path d="M64 34 H168 L184 52 L168 70 H64 Z" className="fill-card" />
      <path d="M92 42 L82 56 H100 M95 48 V62" />
      <ellipse cx="116" cy="52" rx="7" ry="10" />
      <path d="M144 42 L134 56 H152 M147 48 V62" />
      <path d="M80 84 H164 V114 H80 L62 99 Z" className="fill-brand" />
      <path d="M90 94 H148 M90 104 H132" />
      <path d="M48 160 Q54 148 60 160 M176 160 Q182 150 188 160" />
    </>
  );
}
