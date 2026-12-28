// The product mark: the orb from the landing page, reduced to four waves in a circle.
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="14.6" fill="#07130e" stroke="#10b981" strokeWidth="1.3" />
      <g strokeLinecap="round" strokeWidth="1.9">
        <path d="M6.6 10.6c3.2-2.6 6-2.4 9.2-.4s6.2 2.2 9.6-.2" stroke="#0b7f59" />
        <path d="M4.2 15.8c4-3 7.4-2.6 11.4-.1s7.8 2.5 12.2-.5" stroke="#10b981" />
        <path d="M5.3 21c3.8-2.8 7-2.4 10.7 0s7 2.3 10.7-.4" stroke="#6ee7b7" />
      </g>
    </svg>
  );
}

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="logo">
      <LogoMark size={size} />
      <span className="logo-name">FraudGuard</span>
    </span>
  );
}
