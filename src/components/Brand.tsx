import iconUrl from '../assets/emedconnect-icon.png';

// emedconnect brand: icon + "emed" (navy) "connect" (blue) wordmark, set in Poppins.
export const BRAND_NAME = 'emedconnect';

export function BrandIcon({ size = 32, style }: { size?: number; style?: React.CSSProperties }) {
  return <img src={iconUrl} alt="emedconnect logo" height={size} style={{ height: size, width: 'auto', display: 'block', ...style }} />;
}

/** onDark: render "emed" in white for dark/navy backgrounds. */
export function BrandWordmark({ onDark = false, size = '1.35rem' }: { onDark?: boolean; size?: string }) {
  return (
    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: size, letterSpacing: '-0.02em', lineHeight: 1 }}>
      <span style={{ color: onDark ? '#fff' : '#0B1B4D' }}>emed</span>
      <span style={{ color: onDark ? '#5B9BFF' : '#2563EB' }}>connect</span>
    </span>
  );
}

export default function Brand({ onDark = false, iconSize = 34, textSize }: { onDark?: boolean; iconSize?: number; textSize?: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <BrandIcon size={iconSize} />
      <BrandWordmark onDark={onDark} size={textSize} />
    </span>
  );
}
