/** The Job Radar mark: two rings and a sweep. */
export function Radar({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="9.25" stroke="var(--seam-strong)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      <circle cx="11" cy="11" r="4.5" stroke="var(--seam-strong)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      <path d="M11 11L18 5" stroke="var(--signal)" strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx="11" cy="11" r="2" fill="var(--signal)" />
    </svg>
  );
}
