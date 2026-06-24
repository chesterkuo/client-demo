/**
 * ENH-07 PR 25 Task 25.3 — Dual-embed monitor widget.
 *
 * Renders three Statistics (with-rewriter hit@5, without-rewriter hit@5,
 * sample size) plus an optional warning Alert when the with-rewriter hit
 * rate trails the without-rewriter baseline by > 5 percentage points —
 * the dual-embed-indexing trigger.
 *
 * Data: GET /api/v1/kb/observability/dual-embed-monitor (last 30 days).
 * No props — same single-tenant scoping as the rest of the dashboard.
 */
import { useEffect, useState } from 'react';
import { Card, Col, Row, Statistic, Alert, Spin } from 'antd';
import { useApp } from '@/contexts/AppContext';
import { kbObservabilityApi } from '@/lib/api';

type Data = {
  withRewriterHitRate: number;
  withoutRewriterHitRate: number;
  sampleSize: number;
  withRewriterCount?: number;
  withoutRewriterCount?: number;
};

/** Hit-rate drop above which the dashboard recommends dual-embed indexing. */
const DUAL_EMBED_TRIGGER_DROP = 0.05;

/**
 * Minimum events per cohort before the alert is statistically defensible.
 * A 0-event with-rewriter cohort + 100% without-rewriter cohort would
 * otherwise look like a 100-point drop and trigger a false alert (the
 * exact failure mode we hit on 2026-05-16 with rewriterEnabled=false
 * across the tenant — 4 total events, 0 in the with-rewriter bucket).
 */
const MIN_COHORT_SAMPLE = 30;

export function DualEmbedMonitor() {
  const { t } = useApp();
  const labels = t.admin?.kbObservability;

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    kbObservabilityApi
      .dualEmbedMonitor()
      .then((r) => {
        if (cancelled) return;
        setData(r.data?.data ?? null);
      })
      .catch(() => {
        if (cancelled) return;
        setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const title = labels?.dualEmbedMonitor ?? 'Dual-Embed Monitor';
  const withTitle = labels?.withRewriterHitRate ?? 'with rewriter hit@5';
  const withoutTitle = labels?.withoutRewriterHitRate ?? 'without rewriter hit@5';
  const sampleTitle = labels?.sampleN ?? 'sample n';
  const recommendedMessage =
    labels?.dualEmbedRecommended ?? 'Dual-embed indexing recommended';
  const insufficientMessage =
    labels?.dualEmbedInsufficientData ??
    'Not enough rewriter events yet to compare hit rates. Enable rewriterEnabled on this tenant and wait until both cohorts have at least 30 retrievals.';

  if (loading) {
    return (
      <Card title={title}>
        <Spin />
      </Card>
    );
  }

  const withPct = data ? Number((data.withRewriterHitRate * 100).toFixed(1)) : 0;
  const withoutPct = data ? Number((data.withoutRewriterHitRate * 100).toFixed(1)) : 0;
  const sample = data?.sampleSize ?? 0;
  const withCount = data?.withRewriterCount ?? 0;
  const withoutCount = data?.withoutRewriterCount ?? 0;
  const drop = data ? data.withoutRewriterHitRate - data.withRewriterHitRate : 0;

  const bothCohortsHaveEnough =
    withCount >= MIN_COHORT_SAMPLE && withoutCount >= MIN_COHORT_SAMPLE;
  const triggerWarning = bothCohortsHaveEnough && drop > DUAL_EMBED_TRIGGER_DROP;
  const showInsufficientNote = !bothCohortsHaveEnough && sample > 0;

  return (
    <Card title={title}>
      <Row gutter={16}>
        <Col xs={24} sm={8}>
          <Statistic
            title={`${withTitle} (n=${withCount})`}
            value={withPct}
            precision={1}
            suffix="%"
          />
        </Col>
        <Col xs={24} sm={8}>
          <Statistic
            title={`${withoutTitle} (n=${withoutCount})`}
            value={withoutPct}
            precision={1}
            suffix="%"
          />
        </Col>
        <Col xs={24} sm={8}>
          <Statistic title={sampleTitle} value={sample} />
        </Col>
      </Row>
      {triggerWarning && (
        <Alert
          style={{ marginTop: 16 }}
          type="warning"
          showIcon
          message={recommendedMessage}
        />
      )}
      {showInsufficientNote && (
        <Alert
          style={{ marginTop: 16 }}
          type="info"
          showIcon
          message={insufficientMessage}
        />
      )}
    </Card>
  );
}
