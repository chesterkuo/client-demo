/**
 * Shared types for the v2 WebChat page. Extracted from `page.tsx` so pure
 * helpers (e.g. `lib/sse-handler.ts`) can import the `ChatMessage` shape
 * without pulling in the React component tree.
 *
 * Only types that need to be referenced from outside `page.tsx` live here.
 * Component-local types (e.g. `VerificationPrompt`, `BrandingConfig`) stay
 * inline in `page.tsx`.
 */

import type { FlipbookPage } from '../components/FlipbookViewer';

export interface ChatMessageAttachment {
  type: 'image' | 'image_pending' | 'image_failed' | 'flipbook';
  url?: string;
  alt?: string;
  mimeType?: string;
  /** Server-issued id correlating image_pending → image */
  correlationId?: string;
  /** Phase 2: 3 LLM-suggested follow-up question chips */
  followUps?: string[];
  /** Phase 2 A3 — set when the cleanup cron has soft-deleted the image
   *  (ISO string). Client renders a localized placeholder instead of <img>. */
  deletedAt?: string | null;
  /** Phase 2 E4b — flipbook attachment payload (delivered via the named
   *  'flipbook' SSE event). Renders inline via <FlipbookViewer>. */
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
