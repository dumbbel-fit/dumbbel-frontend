export function Mark({ size = 28, color = 'currentColor' }) {
  return (
    <svg width={size * 1.6} height={size} viewBox="0 0 64 40" fill={color} aria-hidden="true">
      <rect x="1" y="11" width="6" height="18" rx="3" />
      <rect x="11" y="3" width="7.5" height="34" rx="3.75" />
      <path d="M35.5 4 25 22h7.5l-3.5 14L40.5 17H33l2.5-13z" />
      <rect x="45.5" y="3" width="7.5" height="34" rx="3.75" />
      <rect x="57" y="11" width="6" height="18" rx="3" />
    </svg>
  );
}

export function AppIcon({ size = 40 }) {
  return (
    <span className="app-icon" style={{ width: size, height: size, borderRadius: size * 0.28 }}>
      <Mark size={size * 0.36} color="#fff" />
    </span>
  );
}

export default function Logo({ size = 22, icon = true, inverse = false }) {
  return (
    <span className={`logo ${inverse ? 'logo-inverse' : ''}`} style={{ fontSize: size }}>
      {icon && <AppIcon size={size * 1.6} />}
      <span className="logo-word">Dumbbel<span className="logo-fit">.fit</span></span>
    </span>
  );
}
