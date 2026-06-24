/**
 * WebChat v2 Header — Figma node 38:1557 (Frame 2, 390×52).
 *
 * White surface, hairline divider, branding logo + name (from API), and
 * a right-aligned overflow button that opens the pairing modal. Figma
 * shows "Agent Coach" as placeholder; real text is branding.name.
 */

import { v2Colors, v2Layout, v2Typography } from '../../styles/tokens';

interface HeaderProps {
  name: string;
  logoUrl?: string;
  onOpenPairing?: () => void;
  /** Hide overflow button when the pairing feature is disabled. */
  showPairingEntry?: boolean;
}

export function Header({ name, logoUrl, onOpenPairing, showPairingEntry = true }: HeaderProps) {
  return (
    <div
      style={{
        height: v2Layout.headerHeight,
        padding: '0 16px',
        background: v2Colors.bgBase,
        borderBottom: `1px solid ${v2Colors.divider}`,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        flexShrink: 0,
      }}
    >
      {logoUrl && (
        <img
          src={logoUrl}
          alt=""
          style={{ height: 32, width: 32, borderRadius: 6, objectFit: 'cover' }}
        />
      )}
      <span
        style={{
          flex: 1,
          color: v2Colors.textPrimary,
          fontSize: v2Typography.headerTitle.fontSize,
          fontWeight: v2Typography.headerTitle.fontWeight,
          lineHeight: v2Typography.headerTitle.lineHeight,
          letterSpacing: v2Typography.headerTitle.letterSpacing,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {name}
      </span>
      {showPairingEntry && onOpenPairing && (
        <button
          type="button"
          onClick={onOpenPairing}
          aria-label="More options"
          style={{
            border: 'none',
            background: 'transparent',
            color: v2Colors.textNote,
            cursor: 'pointer',
            padding: 8,
            borderRadius: v2Layout.headerHeight / 2,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 20,
            lineHeight: 1,
          }}
        >
          ⋯
        </button>
      )}
    </div>
  );
}
