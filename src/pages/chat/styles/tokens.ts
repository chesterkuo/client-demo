/**
 * WebChat v2 design tokens — sourced from the Figma file
 * "AI 遊戲陪聊 UI / 第二版" (fileKey: mtqF9xk34HC2Zkw9ZOpy0q, node 38:1537).
 *
 * v1 (client/src/pages/chat/page.tsx) does NOT consume this module.
 * It exists solely for v2 (client/src/pages/chat/v2/*) so reverting via
 * VITE_WEBCHAT_DESIGN_VERSION=v1 leaves zero residue.
 *
 * Variable names below preserve the Figma path (e.g. Common/Primary/Primary)
 * in comments so design ↔ code drift is reviewable.
 */

export const v2Colors = {
  /** Common/Primary/Primary — user bubble, send button, focus ring */
  primary: '#4f84bd',
  /** Background/000 — page base */
  bgBase: '#ffffff',
  /** Neutral/050 — voice mode sheet background */
  bgSurface: '#fafafa',
  /** Neutral/100 — AI bubble background */
  bgBubbleAi: '#f4f5f6',
  /** Background/300 — voice bar mute mic background */
  bgIconButton: '#eff0f0',
  /** Text/Title */
  textPrimary: '#242424',
  /** Text/Note — subtitle, placeholder, typing indicator */
  textNote: '#838383',
  /** Text on primary (user bubble) */
  textOnPrimary: '#ffffff',
  /** Common/Message/Success/200 — listening waveform */
  waveformActive: '#0ad6bb',
  /** Idle waveform / disabled bars */
  waveformIdle: '#cbcbcb',
  /** Common/Message/Error/200 — voice close X */
  destructive: '#ec5454',
  /** Hairline divider under header */
  divider: '#eff0f0',
} as const;

export const v2Typography = {
  fontFamily:
    '"Noto Sans TC", -apple-system, BlinkMacSystemFont, "PingFang TC", "Microsoft JhengHei", sans-serif',
  /** Subtitle2/Medium — chat bubble emphasis, button label */
  subtitle2Medium: {
    fontSize: 16,
    fontWeight: 500,
    lineHeight: 1.5,
    letterSpacing: 0.15,
  },
  /** Subtitle2/Regular — chat bubble body */
  subtitle2Regular: {
    fontSize: 16,
    fontWeight: 400,
    lineHeight: 1.5,
    letterSpacing: 0.15,
  },
  /** Subtitle3/Medium — voice mode title */
  subtitle3Medium: {
    fontSize: 15,
    fontWeight: 500,
    lineHeight: 1.5,
    letterSpacing: 0.15,
  },
  /** Button/Small — voice subtitle, typing hint */
  buttonSmall: {
    fontSize: 12,
    fontWeight: 400,
    lineHeight: 1,
    letterSpacing: 0.5,
  },
  /** Header title — Subtitle2/Medium with tighter line-height */
  headerTitle: {
    fontSize: 16,
    fontWeight: 500,
    lineHeight: 1.5,
    letterSpacing: 0.15,
  },
} as const;

export const v2Spacing = {
  0: 0,
  4: 4,
  8: 8,
  12: 12,
  16: 16,
  20: 20,
  24: 24,
} as const;

export const v2Radii = {
  /** Chat bubble corner */
  bubble: 20,
  /** Voice sheet top corners */
  voiceSheet: 20,
  /** Circular icon button (mute mic, close X) */
  iconBtn: 100,
  /** Waveform bar pill */
  waveBar: 40,
  /** Input pill */
  inputPill: 22,
} as const;

export const v2Effects = {
  /** InnerShadow/Button — inner highlight on rounded buttons */
  innerShadowButton: 'inset 0 -5px 13px rgba(255, 255, 255, 0.2)',
  /** Voice sheet drop shadow above chat */
  voiceSheetShadow: '0 -4px 16px rgba(36, 36, 36, 0.06)',
} as const;

/** WebChat v2 hard-coded width: matches Figma mobile frame (390 × 700). */
export const v2Layout = {
  shellWidth: 390,
  shellMaxHeight: '100vh',
  headerHeight: 52,
  voiceBarHeight: 102,
  inputBarHeight: 60,
} as const;

export type V2Colors = { -readonly [K in keyof typeof v2Colors]: string };
export type V2Typography = typeof v2Typography;

/**
 * Tenant-override hook: only `primary` is open to per-tenant override via
 * `branding.primaryColor`. Other surfaces stay locked to the design system
 * so a red/orange tenant theme doesn't break the voice-mode green or the
 * grayscale chrome.
 */
export function withTenantPrimary(brandingPrimaryColor?: string): V2Colors {
  if (!brandingPrimaryColor) return v2Colors;
  return { ...v2Colors, primary: brandingPrimaryColor };
}
