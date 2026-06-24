/**
 * WebChat v2 MessageList — scrollable chat surface between Header and
 * the bottom InputBar / VoiceModeBar.
 *
 * Auto-scrolls to bottom whenever children change. The scroll anchor is
 * exposed via the `bottomRef` prop so the parent page can still imperatively
 * pin to it (e.g. after sending a message, before async SSE chunks arrive).
 */

import { forwardRef, type ReactNode, type Ref } from 'react';
import { v2Colors } from '../../styles/tokens';

interface MessageListProps {
  children: ReactNode;
  padding?: number;
}

export const MessageList = forwardRef(function MessageList(
  { children, padding = 16 }: MessageListProps,
  bottomRef: Ref<HTMLDivElement>,
) {
  return (
    <div
      style={{
        flex: 1,
        overflow: 'auto',
        padding,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        background: v2Colors.bgBase,
      }}
    >
      {children}
      <div ref={bottomRef} />
    </div>
  );
});
