/** An open cardboard box with nothing inside. */
export function EmptyIllustration() {
  return (
    <>
      <circle cx="120" cy="88" r="72" className="fill-accent stroke-none" />
      <path d="M72 92 L120 76 L168 92 L120 108 Z" className="fill-muted" />
      <path d="M72 92 L120 108 L168 92 V138 L120 154 L72 138 Z" className="fill-card" />
      <path d="M120 108 V154" />
      <path d="M72 92 L50 72 L98 56 L120 76 Z" className="fill-brand" />
      <path d="M168 92 L190 72 L142 56 L120 76 Z" className="fill-brand" />
      <path d="M104 34 L110 44 M120 28 V40 M136 34 L130 44" className="stroke-muted-foreground" />
      <path d="M40 164 H200" />
    </>
  );
}
