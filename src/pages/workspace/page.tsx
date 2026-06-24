/**
 * Workspace Selector Page (PR8 Task 8.3 — multi-tenant subdomain rollout)
 *
 * Lists the user's available workspaces fetched from `/api/profile/workspaces`.
 *
 * PR10 update — cross-subdomain handoff:
 *   Tenant cards no longer use a cross-origin `<a href>` to the tenant
 *   subdomain (which forced the user to re-authenticate because cookies are
 *   apex-scoped). Instead the click mints a one-time handoff token via
 *   `POST /api/v1/auth/workspace-handoff` and follows the returned
 *   `<sub>.<apex>/auth/handoff#token=...` URL, where the tenant landing page
 *   exchanges the token for a tenant-scoped JWT.
 *
 * Auto-redirect rules:
 *   - 0 workspaces  → empty state with link to /find-workspace
 *   - 1 workspace + apex   → in-app navigate to /dashboard
 *   - 1 workspace + tenant → mint handoff token, redirect to subdomain
 *   - >=2 workspaces       → render the picker grid
 *
 * E1 (single-workspace handoff failure): the auto-redirect path renders an
 * `<Empty>` failure card with a retry button instead of white-screening.
 */

import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, Row, Col, Typography, Spin, Empty, Tag, message } from 'antd';
import {
  BankOutlined,
  AppstoreOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { authApi, workspaceApi } from '@/lib/api';

const { Title, Text } = Typography;

interface WorkspaceItem {
  id: string;
  name: string;
  subdomain: string | null;
  type: 'apex' | 'tenant';
  role: string;
  isActive: boolean;
}

export default function WorkspacePage() {
  const navigate = useNavigate();
  const { isDark, t, isApexHost } = useApp();
  const [loading, setLoading] = useState(true);
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
  const [navigatingTo, setNavigatingTo] = useState<string | null>(null);
  const [handoffError, setHandoffError] = useState<string | null>(null);
  // The single auto-redirect target, kept in render scope so the failure-card
  // retry button can re-invoke the handoff without refetching the list.
  const [singleOnly, setSingleOnly] = useState<WorkspaceItem | null>(null);

  /**
   * Mint a one-time handoff token for `subdomain` and follow the redirect URL
   * to the tenant subdomain's `/auth/handoff` landing page.
   *
   * The two callers differ in how failure should be surfaced:
   *   - 'card-click' (multi-workspace): toast + stay on /workspace.
   *   - 'auto-redirect' (single-workspace): caller renders the E1 retry card.
   *     Skip the toast so the user only gets one error surface.
   */
  async function navigateToTenant(
    subdomain: string,
    mode: 'card-click' | 'auto-redirect' = 'card-click',
  ): Promise<boolean> {
    setNavigatingTo(subdomain);
    setHandoffError(null);
    try {
      const res = await authApi.requestWorkspaceHandoff(subdomain);
      // sendSuccess wrapper: { success, data: { redirectUrl }, metadata }.
      const body = res.data as { data?: { redirectUrl?: string } } | undefined;
      const redirectUrl = body?.data?.redirectUrl;
      if (!redirectUrl) {
        throw new Error('Missing redirectUrl in handoff response');
      }
      window.location.href = redirectUrl;
      return true;
    } catch {
      setNavigatingTo(null);
      if (mode === 'card-click') {
        message.error(
          t.auth?.handoff?.errorGeneric ||
            'Unable to enter workspace. Please try again.',
        );
      }
      return false;
    }
  }

  useEffect(() => {
    // The workspace selector is an apex-only page: cards mint a one-time
    // handoff token and redirect to the chosen tenant. When the user lands here
    // on a tenant subdomain (e.g. signed in via `<sub>.<apex>/login`), the
    // handoff endpoint returns 403 (`NOT_PLATFORM_OPERATOR`) because handoff is
    // restricted to apex. Skip straight to `/dashboard` — the user is already
    // on their target tenant.
    if (!isApexHost) {
      navigate('/dashboard', { replace: true });
      return;
    }

    let cancelled = false;
    const fetchWorkspaces = async () => {
      try {
        const response = await workspaceApi.getWorkspaces();
        // sendSuccess wrapper => `{ success, data, metadata }` so the array
        // lives at `response.data.data`.
        const raw: unknown = response.data?.data ?? response.data ?? [];
        const items: WorkspaceItem[] = Array.isArray(raw)
          ? (raw as WorkspaceItem[]).filter((w) => w && w.id && w.name && (w.type === 'apex' || w.type === 'tenant'))
          : [];

        if (cancelled) return;
        setWorkspaces(items);

        // Auto-redirect when there is exactly one workspace.
        if (items.length === 1) {
          const only = items[0];
          if (only.type === 'apex') {
            navigate('/dashboard');
          } else if (only.subdomain) {
            setSingleOnly(only);
            const ok = await navigateToTenant(only.subdomain, 'auto-redirect');
            if (!ok && !cancelled) {
              setHandoffError(
                t.auth?.handoff?.errorGeneric ||
                  'Unable to enter workspace. Please try again.',
              );
            }
          }
        }
      } catch {
        if (!cancelled) setWorkspaces([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchWorkspaces();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Apex card — already on apex host, just navigate in-app.
  const handleApexClick = () => navigate('/dashboard');

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
        <Spin size="large" />
      </div>
    );
  }

  // E1 fix — single-workspace handoff failure renders a retry card instead of
  // white-screening. Only triggered on the auto-redirect path (singleOnly set).
  if (handoffError && singleOnly) {
    return (
      <div style={{ minHeight: '100vh', background: isDark ? '#000' : '#f5f5f5', padding: '80px 24px' }}>
        <Empty
          description={
            t.auth?.handoff?.errorGeneric ||
              'Unable to enter workspace. Please try again.'
          }
        >
          <Button
            type="primary"
            loading={navigatingTo === singleOnly.subdomain}
            onClick={() => {
              if (singleOnly.subdomain) {
                void navigateToTenant(singleOnly.subdomain);
              }
            }}
          >
            {t.auth?.handoff?.retry || 'Return to workspace'}
          </Button>
        </Empty>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: isDark ? '#000' : '#f5f5f5' }}>
      <div style={{ maxWidth: 900, margin: '0 auto', padding: '80px 24px 0' }}>
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <Title level={2}>{t.tenantPortal?.selectWorkspace || 'Select Workspace'}</Title>
          <Text type="secondary">{t.tenantPortal?.welcomeBack || 'Welcome back! Choose a workspace to continue.'}</Text>
        </div>

        {workspaces.length === 0 ? (
          <Empty
            description={
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                <span>{t.workspace?.noWorkspaces || 'No workspaces available'}</span>
                <Link to="/find-workspace">
                  {t.auth?.loginFindWorkspaceLink || 'Find your workspace'}
                </Link>
              </div>
            }
          />
        ) : (
          <Row gutter={[24, 24]} justify="center">
            {workspaces.map((ws) => {
              const isApex = ws.type === 'apex';
              const subtitle = isApex
                ? (t.workspace?.apexDescription || 'Platform admin (Boxverse staff only)')
                : (ws.subdomain || '');
              const actionLabel = isApex
                ? (t.tenantPortal?.title || 'Open')
                : (t.workspace?.tenantOpenLink || 'Open workspace');
              const isNavigating = !isApex && ws.subdomain
                ? navigatingTo === ws.subdomain
                : false;

              const handleCardClick = () => {
                if (isApex) {
                  handleApexClick();
                  return;
                }
                if (!ws.subdomain || isNavigating) return;
                void navigateToTenant(ws.subdomain);
              };

              return (
                <Col xs={24} sm={12} md={8} key={ws.id}>
                  <Card
                    hoverable
                    loading={isNavigating}
                    onClick={handleCardClick}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleCardClick();
                      }
                    }}
                    style={{ textAlign: 'center', minHeight: 220, cursor: 'pointer' }}
                    styles={{
                      body: {
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: '100%',
                        gap: 8,
                      },
                    }}
                  >
                    {isApex ? (
                      <BankOutlined style={{ fontSize: 48, color: '#1890ff' }} />
                    ) : (
                      <AppstoreOutlined style={{ fontSize: 48, color: '#52c41a' }} />
                    )}
                    <Title level={4} style={{ margin: 0 }}>{ws.name}</Title>
                    {subtitle && (
                      <Text type="secondary" style={{ fontSize: 12 }}>{subtitle}</Text>
                    )}
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
                      <Tag color="blue">{ws.role}</Tag>
                      {!ws.isActive && (
                        <Tag color="default">{t.workspace?.inactiveBadge || 'Inactive'}</Tag>
                      )}
                    </div>
                    <Text strong style={{ marginTop: 4, color: isApex ? '#1890ff' : '#52c41a' }}>
                      {actionLabel} →
                    </Text>
                  </Card>
                </Col>
              );
            })}
          </Row>
        )}
      </div>
    </div>
  );
}
