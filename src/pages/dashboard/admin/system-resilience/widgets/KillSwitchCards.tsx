/**
 * Phase 3 Lane E — Kill-switch cards.
 *
 * Three Ant Cards summarising the current env-driven kill-switch state:
 * TENANT_QUOTA_ENFORCEMENT, RESILIENCE_REAPER_ENABLED, RESILIENCE_BREAKER_ENABLED,
 * plus the DB pool inflight threshold. `serverStartedAt` is shown as
 * "Last reload: X minutes ago" because env reload only happens on process
 * restart (PM2 cluster); changing the env without restart has no effect.
 */
import type { ReactNode } from 'react';
import { Card, Col, Row, Tag, Tooltip, Typography, type CardProps } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import type { ResilienceKillSwitchState } from '@/lib/api';

const MODE_COLOR: Record<string, string> = {
  off: 'default',
  shadow: 'gold',
  enforce: 'green',
};

interface Props {
  state: ResilienceKillSwitchState | null;
  loading: boolean;
}

function ModeTag({ value, labels }: { value: string; labels?: { off?: string; shadow?: string; enforce?: string } }) {
  const mapped: Record<string, string | undefined> = {
    off: labels?.off,
    shadow: labels?.shadow,
    enforce: labels?.enforce,
  };
  return <Tag color={MODE_COLOR[value] ?? 'default'}>{mapped[value] ?? value}</Tag>;
}

function relativeMinutes(iso: string | undefined, lastReloadLabel: string): string {
  if (!iso) return '—';
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return iso;
  const mins = Math.round(ms / 60000);
  if (mins < 1) return `${lastReloadLabel}: <1m ago`;
  if (mins < 60) return `${lastReloadLabel}: ${mins}m ago`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${lastReloadLabel}: ${hours}h ${rem}m ago`;
}

const CARD_STYLE: CardProps['styles'] = { body: { minHeight: 110 } };

/**
 * Renders a card title with a hover tooltip. Tip text is composed from the
 * card-specific blurb plus the three mode descriptions when present, so the
 * user sees `off | shadow | enforce` semantics in one place.
 */
function TitleWithTooltip({ label, tip }: { label: string; tip: ReactNode | undefined }) {
  if (!tip) return <>{label}</>;
  return (
    <span>
      {label}{' '}
      <Tooltip title={tip}>
        <QuestionCircleOutlined style={{ color: 'rgba(0,0,0,0.45)' }} />
      </Tooltip>
    </span>
  );
}

export function KillSwitchCards({ state, loading }: Props) {
  const { t } = useApp();
  const labels = t.admin?.systemResilience;
  const cardLabels = labels?.killSwitches;
  const modeLabels = cardLabels?.modes;
  const helpLabels = labels?.help;
  const helpCards = helpLabels?.cards;
  const helpModes = helpLabels?.modes;

  // Compose a tooltip body: card blurb + (where relevant) the 3 mode legends.
  const composeTip = (cardTip: string | undefined, includeModes: boolean): ReactNode | undefined => {
    if (!cardTip) return undefined;
    if (!includeModes || !helpModes) return cardTip;
    return (
      <div style={{ maxWidth: 340 }}>
        <div style={{ marginBottom: 6 }}>{cardTip}</div>
        {helpModes.off ? <div>• {helpModes.off}</div> : null}
        {helpModes.shadow ? <div>• {helpModes.shadow}</div> : null}
        {helpModes.enforce ? <div>• {helpModes.enforce}</div> : null}
      </div>
    );
  };

  return (
    <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
      <Col xs={24} md={12} xl={6}>
        <Card
          title={
            <TitleWithTooltip
              label={cardLabels?.quotaEnforcement ?? 'Quota Enforcement'}
              tip={composeTip(helpCards?.quotaEnforcement, true)}
            />
          }
          loading={loading}
          styles={CARD_STYLE}
        >
          <ModeTag value={state?.quotaEnforcement ?? 'off'} labels={modeLabels} />
          <Typography.Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0, fontSize: 12 }}>
            TENANT_QUOTA_ENFORCEMENT
          </Typography.Paragraph>
          <Typography.Paragraph type="secondary" style={{ marginBottom: 0, fontSize: 12 }}>
            {relativeMinutes(state?.serverStartedAt, cardLabels?.lastReload ?? 'Last reload')}
          </Typography.Paragraph>
        </Card>
      </Col>
      <Col xs={24} md={12} xl={6}>
        <Card
          title={
            <TitleWithTooltip
              label={cardLabels?.reaper ?? 'Reaper'}
              tip={composeTip(helpCards?.reaper, true)}
            />
          }
          loading={loading}
          styles={CARD_STYLE}
        >
          <ModeTag value={state?.reaper ?? 'off'} labels={modeLabels} />
          <Typography.Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0, fontSize: 12 }}>
            RESILIENCE_REAPER_ENABLED
          </Typography.Paragraph>
          <Typography.Paragraph type="secondary" style={{ marginBottom: 0, fontSize: 12 }}>
            {relativeMinutes(state?.serverStartedAt, cardLabels?.lastReload ?? 'Last reload')}
          </Typography.Paragraph>
        </Card>
      </Col>
      <Col xs={24} md={12} xl={6}>
        <Card
          title={
            <TitleWithTooltip
              label={cardLabels?.breaker ?? 'Circuit Breaker'}
              tip={composeTip(helpCards?.breaker, true)}
            />
          }
          loading={loading}
          styles={CARD_STYLE}
        >
          <ModeTag value={state?.breaker ?? 'off'} labels={modeLabels} />
          <Typography.Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0, fontSize: 12 }}>
            RESILIENCE_BREAKER_ENABLED
          </Typography.Paragraph>
          <Typography.Paragraph type="secondary" style={{ marginBottom: 0, fontSize: 12 }}>
            {relativeMinutes(state?.serverStartedAt, cardLabels?.lastReload ?? 'Last reload')}
          </Typography.Paragraph>
        </Card>
      </Col>
      <Col xs={24} md={12} xl={6}>
        <Card
          title={
            <TitleWithTooltip
              label={cardLabels?.dbpoolThreshold ?? 'DB Pool Inflight Threshold'}
              tip={composeTip(helpCards?.dbpoolThreshold, false)}
            />
          }
          loading={loading}
          styles={CARD_STYLE}
        >
          <Typography.Title level={3} style={{ marginBottom: 0 }}>
            {state?.dbpoolThreshold ?? '—'}
          </Typography.Title>
          <Typography.Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0, fontSize: 12 }}>
            DBPOOL_INFLIGHT_ALERT_THRESHOLD
          </Typography.Paragraph>
          <Typography.Paragraph type="secondary" style={{ marginBottom: 0, fontSize: 12 }}>
            {relativeMinutes(state?.serverStartedAt, cardLabels?.lastReload ?? 'Last reload')}
          </Typography.Paragraph>
        </Card>
      </Col>
    </Row>
  );
}
