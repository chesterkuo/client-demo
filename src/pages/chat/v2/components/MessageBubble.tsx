/**
 * WebChat v2 MessageBubble — Figma node 38:1561 / 38:1563.
 *
 * Renders a single user or AI message bubble with the v2 token palette.
 * Attachment slots (image, image_pending, image_failed, flipbook,
 * follow-up chips, 🎨 ask-for-visual button) are preserved 1:1 from v1;
 * only the wrapper colors / radii / spacing flip to v2.
 */

import { FlipbookViewer, type FlipbookPage } from '../../components/FlipbookViewer';
import { v2Colors, v2Radii, v2Typography } from '../../styles/tokens';

export interface ChatMessageAttachment {
  type: 'image' | 'image_pending' | 'image_failed' | 'flipbook';
  url?: string;
  alt?: string;
  mimeType?: string;
  correlationId?: string;
  followUps?: string[];
  deletedAt?: string | null;
  flipbookId?: string;
  flipbookTitle?: string;
  flipbookPages?: FlipbookPage[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  content: string;
  timestamp: number;
  attachments?: ChatMessageAttachment[];
}

export interface ImagePlaceholders {
  softDeleted: string;
  hardDeleted: string;
  askForVisualButton: string;
  askForVisualLoading: string;
  quotaExhausted: string;
  derivationFailed: string;
}

export interface FlipbookStrings {
  pageIndicator: string;
  failedPagePlaceholder: string;
  loadingHotspots: string;
  swipeHint: string;
}

interface MessageBubbleProps {
  msg: ChatMessage;
  primaryColor: string;
  tenantSlug: string;
  sessionId: string;
  sending: boolean;
  askingForVisual: Set<string>;
  askVisualErrorByMessage: Record<string, string>;
  tutorImageOnDemandEnabled: boolean;
  imagePlaceholders: ImagePlaceholders;
  flipbookStrings: FlipbookStrings;
  onSendMessage: (text: string) => void;
  onAskForVisual: (messageId: string) => Promise<void> | void;
}

export function MessageBubble({
  msg,
  primaryColor,
  tenantSlug,
  sessionId,
  sending,
  askingForVisual,
  askVisualErrorByMessage,
  tutorImageOnDemandEnabled,
  imagePlaceholders,
  flipbookStrings,
  onSendMessage,
  onAskForVisual,
}: MessageBubbleProps) {
  const isUser = msg.role === 'user';

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'flex-start',
      }}
    >
      <div
        style={{
          padding: '12px 16px',
          borderRadius: v2Radii.bubble,
          background: isUser ? primaryColor : v2Colors.bgBubbleAi,
          color: isUser ? v2Colors.textOnPrimary : v2Colors.textPrimary,
          maxWidth: '80%',
          wordBreak: 'break-word',
          whiteSpace: 'pre-wrap',
          fontSize: v2Typography.subtitle2Regular.fontSize,
          fontWeight: v2Typography.subtitle2Regular.fontWeight,
          lineHeight: v2Typography.subtitle2Regular.lineHeight,
          letterSpacing: v2Typography.subtitle2Regular.letterSpacing,
        }}
      >
        {msg.content && <div>{msg.content}</div>}
        {msg.attachments?.map((att, i) => {
          if (att.type === 'image' && att.url) {
            const imgAlt = att.alt ?? 'Visual aid';
            const imgUrl = att.url;
            if (att.deletedAt) {
              return (
                <div
                  key={i}
                  className="tutor-image-soft-deleted"
                  style={{
                    marginTop: msg.content ? 8 : 0,
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: '#FFF8E1',
                    color: '#5D4037',
                    fontSize: 13,
                    lineHeight: 1.4,
                  }}
                >
                  🗑️ {imagePlaceholders.softDeleted}
                </div>
              );
            }
            return (
              <div key={i}>
                <img
                  src={imgUrl}
                  alt={imgAlt}
                  title="點圖追問 / Click to ask about this scene"
                  style={{
                    maxWidth: '100%',
                    borderRadius: 8,
                    marginTop: msg.content ? 8 : 0,
                    display: 'block',
                    cursor: 'pointer',
                  }}
                  onClick={() => onSendMessage('可以再說明一下這張圖中的細節嗎？')}
                  onError={(e) => {
                    const target = e.currentTarget;
                    target.style.display = 'none';
                    if (target.parentElement && !target.parentElement.querySelector('.tutor-image-fallback')) {
                      const fb = document.createElement('div');
                      fb.className = 'tutor-image-fallback';
                      fb.innerText = `🖼️ ${imagePlaceholders.hardDeleted}`;
                      target.parentElement.appendChild(fb);
                    }
                  }}
                />
                {att.followUps && att.followUps.length > 0 && (
                  <div
                    style={{
                      marginTop: 8,
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 6,
                    }}
                  >
                    {att.followUps.map((chip, ci) => (
                      <button
                        key={ci}
                        type="button"
                        onClick={() => onSendMessage(chip)}
                        disabled={sending}
                        style={{
                          padding: '4px 10px',
                          borderRadius: 14,
                          border: `1px solid ${primaryColor}40`,
                          background: v2Colors.bgBase,
                          color: primaryColor,
                          fontFamily: v2Typography.fontFamily,
                          fontSize: v2Typography.buttonSmall.fontSize,
                          lineHeight: 1.4,
                          letterSpacing: v2Typography.buttonSmall.letterSpacing,
                          cursor: sending ? 'not-allowed' : 'pointer',
                          opacity: sending ? 0.6 : 1,
                          maxWidth: '100%',
                          textAlign: 'left',
                        }}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          }
          if (att.type === 'image_pending') {
            return (
              <div
                key={i}
                className="tutor-image-pending"
                style={{
                  width: '100%',
                  aspectRatio: '16 / 9',
                  borderRadius: 8,
                  marginTop: msg.content ? 8 : 0,
                  background:
                    'linear-gradient(110deg, #d6d6d6 8%, #ececec 18%, #d6d6d6 33%)',
                  backgroundSize: '200% 100%',
                  animation: 'tutor-img-shimmer 1.4s linear infinite',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: v2Colors.textNote,
                  fontFamily: v2Typography.fontFamily,
                  fontSize: 13,
                }}
                role="status"
                aria-label="Generating visual aid"
              >
                <span style={{ opacity: 0.8 }}>🎨 正在繪製中...</span>
              </div>
            );
          }
          if (att.type === 'image_failed') {
            return (
              <div
                key={i}
                style={{
                  marginTop: msg.content ? 8 : 0,
                  padding: '6px 10px',
                  borderRadius: 6,
                  background: v2Colors.bgBubbleAi,
                  color: v2Colors.textNote,
                  fontSize: 12,
                }}
              >
                🖼️ Image unavailable
              </div>
            );
          }
          if (
            att.type === 'flipbook'
            && att.flipbookId
            && Array.isArray(att.flipbookPages)
            && att.flipbookPages.length > 0
          ) {
            return (
              <FlipbookViewer
                key={i}
                flipbookId={att.flipbookId}
                tenantSlug={tenantSlug}
                sessionId={sessionId}
                title={att.flipbookTitle}
                pages={att.flipbookPages}
                primaryColor={primaryColor}
                sending={sending}
                onHotspotClick={(text) => onSendMessage(text)}
                strings={{
                  pageIndicator: (current, total) =>
                    flipbookStrings.pageIndicator
                      .replace('{current}', String(current))
                      .replace('{total}', String(total)),
                  failedPagePlaceholder: flipbookStrings.failedPagePlaceholder,
                  loadingHotspots: flipbookStrings.loadingHotspots,
                  swipeHint: flipbookStrings.swipeHint,
                }}
              />
            );
          }
          return null;
        })}
        {/* Phase 2 C2 — student-triggered 🎨 ask-for-visual button.
            Visible only when the feature flag is on AND the AI bubble
            references a persisted ChannelVexMessage row. */}
        {msg.role === 'ai' && tutorImageOnDemandEnabled && /^c[a-z0-9]{20,}$/i.test(msg.id) &&
          !msg.attachments?.some((a) => a.type === 'image' || a.type === 'image_pending') &&
          (msg.content?.trim().length ?? 0) > 0 && (
            <div
              className="tutor-image-on-demand"
              style={{
                marginTop: 8,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <button
                type="button"
                onClick={() => { void onAskForVisual(msg.id); }}
                disabled={sending || askingForVisual.has(msg.id)}
                title={
                  sending || askingForVisual.has(msg.id)
                    ? imagePlaceholders.askForVisualLoading
                    : imagePlaceholders.askForVisualButton
                }
                aria-label={imagePlaceholders.askForVisualButton}
                style={{
                  padding: '4px 10px',
                  borderRadius: 14,
                  border: `1px solid ${primaryColor}40`,
                  background: v2Colors.bgBase,
                  color: primaryColor,
                  fontSize: 12,
                  lineHeight: 1.4,
                  cursor: sending || askingForVisual.has(msg.id) ? 'not-allowed' : 'pointer',
                  opacity: sending || askingForVisual.has(msg.id) ? 0.6 : 1,
                }}
              >
                🎨 {imagePlaceholders.askForVisualButton}
              </button>
              {askVisualErrorByMessage[msg.id] && (
                <span
                  className="tutor-image-on-demand-error"
                  style={{ fontSize: 12, color: '#a05a00' }}
                >
                  {askVisualErrorByMessage[msg.id]}
                </span>
              )}
            </div>
          )}
      </div>
    </div>
  );
}

interface WelcomeBubbleProps {
  text: string;
}

export function WelcomeBubble({ text }: WelcomeBubbleProps) {
  return (
    <div
      style={{
        padding: '12px 16px',
        background: v2Colors.bgBubbleAi,
        color: v2Colors.textPrimary,
        borderRadius: v2Radii.bubble,
        maxWidth: '80%',
        fontSize: v2Typography.subtitle2Regular.fontSize,
        fontWeight: v2Typography.subtitle2Regular.fontWeight,
        lineHeight: v2Typography.subtitle2Regular.lineHeight,
        letterSpacing: v2Typography.subtitle2Regular.letterSpacing,
      }}
    >
      {text}
    </div>
  );
}
