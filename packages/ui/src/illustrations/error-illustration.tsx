/** A plug pulled out of its socket, with small sparks in the gap. */
export function ErrorIllustration() {
  return (
    <>
      <circle cx="120" cy="84" r="72" className="fill-accent stroke-none" />
      <path d="M16 124 C48 124 56 92 84 92" />
      <rect x="84" y="76" width="30" height="32" rx="6" className="fill-card" />
      <path d="M114 85 H128 M114 99 H128" strokeWidth="4" />
      <rect x="148" y="72" width="34" height="40" rx="8" className="fill-brand" />
      <path d="M148 86 H156 M148 98 H156" strokeWidth="4" />
      <path d="M182 92 C206 92 210 132 228 132" />
      <path d="M134 70 L130 60 M140 68 V56 M146 70 L150 60" />
      <path d="M134 114 L130 124 M140 116 V128 M146 114 L150 124" />
      <path d="M40 160 H200" />
    </>
  );
}
