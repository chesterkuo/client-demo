/**
 * Phase 2 E6 — FlipbookViewer
 * ============================
 *
 * Renders a multi-page tutor flipbook delivered via SSE 'flipbook'
 * event. We use Ant Design's `<Carousel>` (already in the bundle) as
 * the page-turn widget — swipe on mobile, arrow buttons on desktop,
 * pageIndex indicator below. A future polish PR can swap in the
 * `react-pageflip` library for a real book-flip animation; the
 * current shape preserves all the same props so it's a drop-in.
 *
 * Each page lazily fetches its hotspots when first viewed:
 *   GET /api/v1/channelvex/webhook/webchat/:tenantId/flipbook/:flipbookId/hotspots/:pageIdx?sessionId=...
 *
 * Hotspots render as transparent SVG <polygon>s overlaid on the page
 * image with `pointer-events: all`. Clicking sends the polygon's
 * `suggestedFollowUp` via the parent's `sendMessage` callback (which
 * is the same code path as a typed student message — keeps the
 * conversation flow consistent).
 */

import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Carousel } from 'antd';
import type { CarouselRef } from 'antd/es/carousel';

export interface FlipbookPage {
  imageUrl: string | null;
  alt?: string;
  imageCacheId?: string;
}

export interface FlipbookHotspot {
  label: string;
  polygon: Array<[number, number]>;
  suggestedFollowUp: string;
}

export interface FlipbookViewerProps {
  flipbookId: string;
  tenantSlug: string;
  sessionId: string;
  title?: string;
  pages: FlipbookPage[];
  primaryColor: string;
  /** Called with the suggestedFollowUp text when the student taps a
   *  hotspot. Wired by page.tsx to `sendUserMessage`. */
  onHotspotClick: (text: string) => void;
  /** Disables hotspot interactions while a message is mid-flight. */
  sending?: boolean;
  /** i18n strings injected from page.tsx so the viewer has no static text. */
  strings: {
    pageIndicator: (current: number, total: number) => string;
    failedPagePlaceholder: string;
    loadingHotspots: string;
    swipeHint: string;
  };
  /** Override the fetch URL (tests inject a stub). */
  apiBase?: string;
}

// Resting fill is intentionally noticeable so students can tell where to
// tap — 10% was invisible against busy illustrations and the feature
// looked broken even when working correctly.
const HOTSPOT_FILL = 'rgba(24, 144, 255, 0.22)';
const HOTSPOT_STROKE = 'rgba(24, 144, 255, 0.85)';
const HOTSPOT_HOVER_FILL = 'rgba(24, 144, 255, 0.42)';

export function FlipbookViewer(props: FlipbookViewerProps) {
  const { flipbookId, tenantSlug, sessionId, pages, title, primaryColor, onHotspotClick, sending, strings } = props;
  const apiBase = props.apiBase ?? (typeof window !== 'undefined' ? window.location.origin : '');
  const carouselRef = useRef<CarouselRef>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  // Map page-index → fetched hotspots. `undefined` = not yet fetched;
  // `null` = fetch in flight; `[]` = probed (no usable regions).
  const [hotspots, setHotspots] = useState<Record<number, FlipbookHotspot[] | null>>({});

  const fetchHotspots = useCallback(
    async (pageIdx: number) => {
      // Skip non-renderable pages — there's no image to annotate.
      const page = pages[pageIdx];
      if (!page || !page.imageUrl) return;
      if (hotspots[pageIdx] !== undefined) return;
      setHotspots((prev) => ({ ...prev, [pageIdx]: null }));
      try {
        const url = `${apiBase}/api/v1/channelvex/webhook/webchat/${encodeURIComponent(tenantSlug)}/flipbook/${encodeURIComponent(flipbookId)}/hotspots/${pageIdx}?sessionId=${encodeURIComponent(sessionId)}`;
        const res = await fetch(url, { method: 'GET', credentials: 'include' });
        if (!res.ok) {
          setHotspots((prev) => ({ ...prev, [pageIdx]: [] }));
          return;
        }
        const body = (await res.json()) as { data?: { hotspots?: FlipbookHotspot[] } };
        const hs = Array.isArray(body.data?.hotspots) ? body.data!.hotspots : [];
        setHotspots((prev) => ({ ...prev, [pageIdx]: hs }));
      } catch {
        // Network / parse error — fail soft to no-hotspot rendering.
        setHotspots((prev) => ({ ...prev, [pageIdx]: [] }));
      }
    },
    [apiBase, flipbookId, hotspots, pages, sessionId, tenantSlug],
  );

  useEffect(() => {
    // Lazy-fetch hotspots for the current page on mount + on every flip.
    void fetchHotspots(currentIdx);
  }, [currentIdx, fetchHotspots]);

  const indicator = useMemo(
    () => strings.pageIndicator(currentIdx + 1, pages.length),
    [currentIdx, pages.length, strings],
  );

  if (pages.length === 0) {
    return null;
  }

  return (
    <div
      className="tutor-flipbook-viewer"
      style={{
        width: '100%',
        maxWidth: 720,
        marginTop: 8,
        border: `1px solid ${primaryColor}33`,
        borderRadius: 10,
        overflow: 'hidden',
        background: '#fff',
      }}
    >
      {title && (
        <div
          style={{
            padding: '8px 12px',
            fontSize: 14,
            fontWeight: 500,
            borderBottom: `1px solid ${primaryColor}1f`,
            color: '#333',
          }}
        >
          📖 {title}
        </div>
      )}
      {/* Carousel handles the slide animation. We disable its built-in
          swipe gesture because the SVG hotspot polygons (with
          pointer-events: all) hijack pointerstart on the active slide —
          touch users would never get a clean swipe past a clickable
          region. Explicit prev/next chevrons + clickable dots are the
          discovery surface instead. */}
      <div style={{ position: 'relative' }}>
        <Carousel
          ref={carouselRef}
          dots={false}
          infinite={false}
          afterChange={(idx) => setCurrentIdx(idx)}
          adaptiveHeight
          swipe={false}
          draggable={false}
        >
          {pages.map((page, idx) => (
            <FlipbookPageSlide
              key={idx}
              page={page}
              pageIdx={idx}
              hotspots={hotspots[idx] ?? null}
              primaryColor={primaryColor}
              failedPagePlaceholder={strings.failedPagePlaceholder}
              loadingHotspots={strings.loadingHotspots}
              disabled={!!sending}
              onHotspotClick={onHotspotClick}
            />
          ))}
        </Carousel>
        {currentIdx > 0 && (
          <button
            type="button"
            aria-label="Previous page"
            onClick={() => carouselRef.current?.prev()}
            style={navArrowStyle('left', primaryColor)}
          >
            ‹
          </button>
        )}
        {currentIdx < pages.length - 1 && (
          <button
            type="button"
            aria-label="Next page"
            onClick={() => carouselRef.current?.next()}
            style={navArrowStyle('right', primaryColor)}
          >
            ›
          </button>
        )}
      </div>
      {/* Clickable page dots — sized + outlined so they're obvious. */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: 8,
          padding: '8px 12px',
          background: '#fafafa',
          borderTop: `1px solid ${primaryColor}1f`,
        }}
      >
        {pages.map((_, idx) => {
          const active = idx === currentIdx;
          return (
            <button
              key={idx}
              type="button"
              aria-label={`Go to page ${idx + 1}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => carouselRef.current?.goTo(idx)}
              style={{
                width: 14,
                height: 14,
                borderRadius: '50%',
                border: `2px solid ${primaryColor}`,
                background: active ? primaryColor : '#fff',
                cursor: 'pointer',
                padding: 0,
                transition: 'background 120ms ease',
              }}
            />
          );
        })}
      </div>
      <div
        style={{
          padding: '6px 12px',
          fontSize: 12,
          color: '#666',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderTop: `1px solid ${primaryColor}1f`,
          background: '#fafafa',
        }}
      >
        <span>{indicator}</span>
        <span style={{ fontSize: 11, opacity: 0.7 }}>{strings.swipeHint}</span>
      </div>
    </div>
  );
}

function navArrowStyle(side: 'left' | 'right', primaryColor: string): React.CSSProperties {
  return {
    position: 'absolute',
    top: '50%',
    [side]: 12,
    transform: 'translateY(-50%)',
    width: 40,
    height: 40,
    borderRadius: '50%',
    border: 'none',
    background: `${primaryColor}cc`,
    color: '#fff',
    fontSize: 28,
    lineHeight: '36px',
    cursor: 'pointer',
    boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
    zIndex: 5,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };
}

interface FlipbookPageSlideProps {
  page: FlipbookPage;
  pageIdx: number;
  hotspots: FlipbookHotspot[] | null;
  primaryColor: string;
  failedPagePlaceholder: string;
  loadingHotspots: string;
  disabled: boolean;
  onHotspotClick: (text: string) => void;
}

function FlipbookPageSlide(props: FlipbookPageSlideProps) {
  const { page, hotspots, primaryColor, failedPagePlaceholder, loadingHotspots, disabled, onHotspotClick } = props;

  if (!page.imageUrl) {
    return (
      <div
        style={{
          width: '100%',
          aspectRatio: '16 / 9',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#f5f5f5',
          color: '#999',
          fontSize: 14,
        }}
      >
        📖 {failedPagePlaceholder}
      </div>
    );
  }

  const fetching = hotspots === null;
  const usableHotspots = Array.isArray(hotspots) ? hotspots : [];

  // Image-anchored layout: the outer div sizes to the image's natural
  // aspect ratio so the SVG overlay covers exactly the visible pixels.
  // Earlier we hard-coded `aspectRatio: '16 / 9'` and used `object-fit:
  // contain`, which letterboxed 1:1 images and pushed the polygon
  // overlay outside the clickable area — the labels rendered but the
  // hit-test missed.
  return (
    <div style={{ position: 'relative', width: '100%', background: '#000' }}>
      <img
        src={page.imageUrl}
        alt={page.alt ?? ''}
        style={{
          width: '100%',
          height: 'auto',
          display: 'block',
        }}
        loading="lazy"
      />
      {/*
        IMPORTANT: do NOT set `pointer-events: none` on the SVG root.
        Doing so disables the hit-test for the entire subtree in every
        browser — the polygons can't re-enable themselves via
        `pointer-events: all` once the parent has opted out. Empty
        regions of the SVG remain click-transparent on their own because
        unpainted SVG areas don't catch events.
      */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
        }}
      >
        {usableHotspots.map((hs, i) => (
          <HotspotPolygon
            key={i}
            hotspot={hs}
            primaryColor={primaryColor}
            disabled={disabled}
            onClick={() => onHotspotClick(hs.suggestedFollowUp)}
          />
        ))}
      </svg>
      {fetching && (
        <div
          style={{
            position: 'absolute',
            bottom: 6,
            right: 8,
            fontSize: 11,
            color: '#fff',
            background: 'rgba(0,0,0,0.45)',
            padding: '2px 6px',
            borderRadius: 6,
            pointerEvents: 'none',
          }}
        >
          {loadingHotspots}
        </div>
      )}
    </div>
  );
}

interface HotspotPolygonProps {
  hotspot: FlipbookHotspot;
  primaryColor: string;
  disabled: boolean;
  onClick: () => void;
}

function HotspotPolygon(props: HotspotPolygonProps) {
  const { hotspot, disabled, onClick } = props;
  const [hover, setHover] = useState(false);
  const points = hotspot.polygon.map(([x, y]) => `${x},${y}`).join(' ');
  return (
    <polygon
      points={points}
      fill={hover ? HOTSPOT_HOVER_FILL : HOTSPOT_FILL}
      stroke={HOTSPOT_STROKE}
      strokeWidth={0.5}
      style={{
        cursor: disabled ? 'not-allowed' : 'pointer',
        pointerEvents: 'all',
        transition: 'fill 100ms ease-in-out',
      }}
      tabIndex={0}
      role="button"
      aria-label={hotspot.label}
      onClick={() => {
        if (!disabled) onClick();
      }}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
    />
  );
}
