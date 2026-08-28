export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <path d="M32 4c-9 0-16 10-18 22-3 15 5 34 18 34s21-19 18-34C48 14 41 4 32 4z" fill="var(--color-avo-600)" />
      <path d="M32 12c-6 0-11 8-12 17-2 11 4 25 12 25s14-14 12-25c-1-9-6-17-12-17z" fill="var(--color-avo-100)" />
      <circle cx="32" cy="38" r="9" fill="var(--color-pit)" />
    </svg>
  );
}
