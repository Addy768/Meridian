/** Meridian mark: a globe outline cut by a single meridian, with a position marker. */
export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9.5" stroke="var(--color-glow)" strokeOpacity=".55" />
      <ellipse cx="12" cy="12" rx="4" ry="9.5" stroke="var(--color-glow)" strokeOpacity=".35" />
      <line x1="12" y1="1" x2="12" y2="23" stroke="var(--color-ice)" strokeWidth="1.4" />
      <circle cx="12" cy="8.5" r="2" fill="var(--color-pulse)" />
    </svg>
  );
}
