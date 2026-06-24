/**
 * WebChat v2 TypingIndicator — Figma node 38:1615.
 *
 * Right-aligned, 12px Regular, Text/Note. Renders nothing when `visible`
 * is false so the parent can mount it unconditionally.
 */

import { v2Colors, v2Typography } from '../../styles/tokens';

interface TypingIndicatorProps {
  visible: boolean;
  text: string;
}

export function TypingIndicator({ visible, text }: TypingIndicatorProps) {
  if (!visible) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        display: 'flex',
        justifyContent: 'flex-end',
        padding: '0 16px 8px',
        color: v2Colors.textNote,
        fontFamily: v2Typography.fontFamily,
        fontSize: v2Typography.buttonSmall.fontSize,
        fontWeight: v2Typography.buttonSmall.fontWeight,
        letterSpacing: v2Typography.buttonSmall.letterSpacing,
        animation: 'webchat-v2-fade-in 160ms ease-out',
      }}
    >
      {text}
    </div>
  );
}
