/**
 * Phase 3 Lane E — System Resilience visibility page.
 *
 * platform_admin ONLY (system-wide state, not tenant-scoped — see server
 * route `admin-resilience-state.ts`). UI mirrors the kill-switch + breaker
 * + dbpool widgets and refreshes on independent intervals (kill-switch 30s
 * because env doesn't change unless restart; breakers 30s; dbpool 5s because
 * it's the highest-cardinality near-real-time signal).
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Col, Row, Space, Spin, Typography } from 'antd';
import { ReloadOutlined, SafetyOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import {
  resilienceApi,
  type ResilienceBreakerState,
  type ResilienceDbPoolState,
  type ResilienceKillSwitchState,
} from '@/lib/api';
import { isPlatformOperatorFromStorage } from '@/lib/auth/role-helpers';
import { KillSwitchCards } from './widgets/KillSwitchCards';
import { BreakerStateTable } from './widgets/BreakerStateTable';
import { DbPoolInflightTable } from './widgets/DbPoolInflightTable';

const KILL_SWITCH_INTERVAL_MS = 30_000;
const BREAKER_INTERVAL_MS = 30_000;
const DBPOOL_INTERVAL_MS = 5_000;

export default function SystemResiliencePage() {
  const navigate = useNavigate();
  const { t } = useApp();
  const labels = t.admin?.systemResilience;
  const helpLabels = labels?.help;

  // platform_admin only. tenant_admin gets 403 from the server and the
  // gate below pre-empts that to render a clean error UI.
  const [hasAccess, setHasAccess] = useState<boolean | null>(null);
  const [killSwitch, setKillSwitch] = useState<ResilienceKillSwitchState | null>(null);
  const [breakers, setBreakers] = useState<ResilienceBreakerState | null>(null);
  const [dbpool, setDbpool] = useState<ResilienceDbPoolState | null>(null);
  const [loadingKs, setLoadingKs] = useState(true);
  const [loadingBk, setLoadingBk] = useState(true);
  const [loadingDp, setLoadingDp] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // We track cancellation per timer so unmount doesn't race with in-flight
  // requests.
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Access gate — platform_admin ONLY (system resilience is global state).
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    setHasAccess(isPlatformOperatorFromStorage());
  }, [navigate]);

  // Kill-switch poller
  useEffect(() => {
    if (!hasAccess) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      try {
        const r = await resilienceApi.getKillSwitchState();
        if (!mountedRef.current) return;
        setKillSwitch(r.data?.data ?? null);
        setError(null);
      } catch (err) {
        if (!mountedRef.current) return;
        setError(
          err && typeof err === 'object' && 'message' in err
            ? String((err as { message?: unknown }).message)
            : 'kill-switch fetch failed',
        );
      } finally {
        if (mountedRef.current) {
          setLoadingKs(false);
          timer = setTimeout(tick, KILL_SWITCH_INTERVAL_MS);
        }
      }
    };
    tick();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [hasAccess, refreshTick]);

  // Breaker poller
  useEffect(() => {
    if (!hasAccess) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      try {
        const r = await resilienceApi.getBreakerStates();
        if (!mountedRef.current) return;
        setBreakers(r.data?.data ?? null);
      } catch {
        // suppressed — first poller surfaces the error banner
      } finally {
        if (mountedRef.current) {
          setLoadingBk(false);
          timer = setTimeout(tick, BREAKER_INTERVAL_MS);
        }
      }
    };
    tick();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [hasAccess, refreshTick]);

  // DB pool poller (5s)
  useEffect(() => {
    if (!hasAccess) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      try {
        const r = await resilienceApi.getDbpoolInflight();
        if (!mountedRef.current) return;
        setDbpool(r.data?.data ?? null);
      } catch {
        // suppressed
      } finally {
        if (mountedRef.current) {
          setLoadingDp(false);
          timer = setTimeout(tick, DBPOOL_INTERVAL_MS);
        }
      }
    };
    tick();
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [hasAccess, refreshTick]);

  if (hasAccess === null) {
    return (
      <div style={{ textAlign: 'center', padding: 100 }}>
        <Spin size="large" />
      </div>
    );
  }
  if (!hasAccess) {
    return (
      <Alert
        type="error"
        message={labels?.accessDeniedTitle ?? 'Access Denied'}
        description={
          labels?.accessDeniedDescription ??
          'This page requires platform_admin privileges. tenant_admin users cannot view system-wide resilience state.'
        }
        showIcon
      />
    );
  }

  const redisUnavailable =
    (breakers && breakers.redisAvailable === false) || (dbpool && dbpool.redisAvailable === false);

  return (
    <div style={{ padding: '0 8px' }}>
      <Row justify="space-between" align="middle" style={{ marginBottom: 16 }}>
        <Col>
          <Typography.Title level={3} style={{ marginBottom: 0 }}>
            <SafetyOutlined style={{ marginRight: 8 }} />
            {labels?.title ?? 'System Resilience'}
          </Typography.Title>
          {labels?.intro ? (
            <Typography.Text type="secondary">{labels.intro}</Typography.Text>
          ) : null}
        </Col>
        <Col>
          <Space>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {labels?.autoRefresh ?? 'Auto-refresh: kill-switch / breakers 30s, dbpool 5s'}
            </Typography.Text>
            <Button icon={<ReloadOutlined />} onClick={() => setRefreshTick((n) => n + 1)}>
              {t.common.refresh}
            </Button>
          </Space>
        </Col>
      </Row>

      {helpLabels?.intro ? (
        <Alert
          type="info"
          showIcon
          message={helpLabels.intro.title ?? 'What is this page?'}
          description={
            <>
              <div>{helpLabels.intro.description}</div>
              {helpLabels.howToConfigure ? (
                <div style={{ marginTop: 8 }}>
                  <Typography.Text strong>{helpLabels.howToConfigure}</Typography.Text>
                </div>
              ) : null}
            </>
          }
          style={{ marginBottom: 16 }}
        />
      ) : null}

      {error ? (
        <Alert type="error" message={error} showIcon style={{ marginBottom: 16 }} />
      ) : null}

      {redisUnavailable ? (
        <Alert
          type="warning"
          message={
            labels?.redisUnavailable ??
            'Redis unavailable — breaker and dbpool tables are showing cached/empty data.'
          }
          showIcon
          style={{ marginBottom: 16 }}
        />
      ) : null}

      <KillSwitchCards state={killSwitch} loading={loadingKs} />
      <BreakerStateTable state={breakers} loading={loadingBk} />
      <DbPoolInflightTable state={dbpool} loading={loadingDp} />
    </div>
  );
}
