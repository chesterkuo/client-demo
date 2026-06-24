
import React, { useState, useEffect, useCallback } from 'react';
import {
  Layout,
  Menu,
  Avatar,
  Dropdown,
  Breadcrumb,
  Badge,
  Space,
  Input,
  Drawer,
  List,
  Button,
  Empty,
  Tooltip,
  App,
  Tag,
  Spin,
} from 'antd';
import type { MenuProps } from 'antd';
import {
  DashboardOutlined,
  RocketOutlined,
  ThunderboltOutlined,
  BarChartOutlined,
  TeamOutlined,
  SafetyOutlined,
  UserOutlined,
  BellOutlined,
  SettingOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  HomeOutlined,
  SearchOutlined,
  BulbOutlined,
  GlobalOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  InfoCircleOutlined,
  DatabaseOutlined,
  RobotOutlined,
  MessageOutlined,
  CloudOutlined,
  ScheduleOutlined,
  AlertOutlined,
  MedicineBoxOutlined,
  BookOutlined,
  SolutionOutlined,
  ExclamationCircleOutlined,
  WarningOutlined,
  EyeOutlined,
  DeleteOutlined,
  ApiOutlined,
  AuditOutlined,
  FileSearchOutlined,
  SafetyCertificateOutlined,
  SoundOutlined,
  UnorderedListOutlined,
  CustomerServiceOutlined,
  ExperimentOutlined,
  LineChartOutlined,
  PictureOutlined,
  HistoryOutlined,
} from '@ant-design/icons';
import { useLocation, useNavigate, Outlet } from 'react-router-dom';
import { useApp } from '@/contexts/AppContext';
import { isPlatformOperatorFromStorage, isTenantAdminOrPlatform } from '@/lib/auth/role-helpers';
import { clearAuthSession } from '@/lib/auth/token-store';
import { localeNames } from '@/lib/i18n/locales';
import { LanguageSelector } from '@/components/LanguageSelector';
import { NotificationBell } from '@/components';
import { monitoringApi, type MonitoringAlert } from '@/lib/api';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

const { Header, Sider, Content } = Layout;

export default function DashboardLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [notificationDrawer, setNotificationDrawer] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [alerts, setAlerts] = useState<MonitoringAlert[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const location = useLocation();
  const navigate = useNavigate();
  const pathname = location.pathname;
  const { locale, setLocale, t, theme, setTheme, isDark, licenseFeatures, canAccessFeature, isApexHost, tenantRole } = useApp();
  const { message } = App.useApp();

  // Auto-collapse sidebar on immersive pages (Chat)
  const isImmersivePage = pathname.startsWith('/dashboard/chat') || pathname.startsWith('/dashboard/insightvex');

  useEffect(() => {
    if (isImmersivePage && !collapsed) {
      setCollapsed(true);
    }
  }, [isImmersivePage]);

  // Severity colors and icons
  const severityConfig: Record<string, { color: string; icon: React.ReactNode; emoji: string }> = {
    critical: { color: '#ff4d4f', icon: <ExclamationCircleOutlined />, emoji: '🔴' },
    high: { color: '#fa8c16', icon: <WarningOutlined />, emoji: '🟠' },
    medium: { color: '#faad14', icon: <InfoCircleOutlined />, emoji: '🟡' },
    low: { color: '#52c41a', icon: <CheckCircleOutlined />, emoji: '🟢' },
  };

  // Fetch monitoring alerts
  const fetchAlerts = useCallback(async () => {
    try {
      setAlertsLoading(true);
      const response = await monitoringApi.getAlerts({ limit: 20 });
      if (response.data?.data) {
        // Defensive check: ensure alerts is an array
        const alertsData = Array.isArray(response.data.data.alerts) ? response.data.data.alerts : [];
        setAlerts(alertsData);
        setUnreadCount(response.data.data.unreadCount || 0);
      }
    } catch {
      // 403 or unavailable — silently skip alerts
    } finally {
      setAlertsLoading(false);
    }
  }, []);

  // Fetch alerts on mount and periodically (deferred to not block initial render)
  useEffect(() => {
    // Defer initial fetch to allow main content to render first
    const timeoutId = setTimeout(() => {
      fetchAlerts();
    }, 300);
    // Refresh alerts every 60 seconds
    const interval = setInterval(fetchAlerts, 60000);
    return () => {
      clearTimeout(timeoutId);
      clearInterval(interval);
    };
  }, [fetchAlerts]);

  // Mark all alerts as read
  const markAllAsRead = async () => {
    try {
      await monitoringApi.markAlertsRead(undefined, true);
      setAlerts(alerts.map((a) => ({ ...a, isRead: true, readAt: new Date().toISOString() })));
      setUnreadCount(0);
      message.success(t.messages.allMarkedAsRead);
    } catch (error) {
      console.error('Failed to mark alerts as read:', error);
    }
  };

  // Mark single alert as read and navigate
  const handleAlertClick = async (alert: MonitoringAlert) => {
    // Mark as read if unread
    if (!alert.isRead) {
      try {
        await monitoringApi.markAlertsRead([alert.id]);
        setAlerts(alerts.map((a) =>
          a.id === alert.id ? { ...a, isRead: true, readAt: new Date().toISOString() } : a
        ));
        setUnreadCount(Math.max(0, unreadCount - 1));
      } catch (error) {
        console.error('Failed to mark alert as read:', error);
      }
    }
    // Navigate to monitor detail
    const targetPath = `/dashboard/monitoring/${alert.monitorId}`;
    setNotificationDrawer(false);

    // Check if already on the target page
    if (window.location.pathname === targetPath) {
      // Already on the page, force reload to refresh data
      window.location.reload();
    } else {
      // Navigate to the new page
      navigate(targetPath);
    }
  };

  // Delete all read alerts
  const deleteAllReadAlerts = async (olderThanDays?: number) => {
    try {
      const result = await monitoringApi.deleteAlerts({ deleteAllRead: true, olderThanDays });
      if (result.data?.deletedCount && result.data.deletedCount > 0) {
        // Remove deleted alerts from local state (only read ones, optionally older than X days)
        const cutoffDate = olderThanDays ? new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000) : null;
        setAlerts(alerts.filter((a) => {
          if (!a.isRead) return true; // Keep unread
          if (cutoffDate && new Date(a.createdAt) >= cutoffDate) return true; // Keep recent ones
          return false;
        }));
        message.success(t.notifications?.deletedAlerts?.replace('{count}', String(result.data.deletedCount)) || `Deleted ${result.data.deletedCount} alerts`);
      } else {
        message.info(t.notifications?.noAlertsToDelete || 'No alerts to delete');
      }
    } catch (error) {
      console.error('Failed to delete alerts:', error);
      message.error(t.notifications?.deleteError || 'Failed to delete alerts');
    }
  };

  // Delete single alert
  const deleteSingleAlert = async (alertId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent triggering the list item click
    try {
      await monitoringApi.deleteAlerts({ alertIds: [alertId] });
      const deletedAlert = alerts.find((a) => a.id === alertId);
      setAlerts(alerts.filter((a) => a.id !== alertId));
      if (deletedAlert && !deletedAlert.isRead) {
        setUnreadCount(Math.max(0, unreadCount - 1));
      }
      message.success(t.notifications?.alertDeleted || 'Alert deleted');
    } catch (error) {
      console.error('Failed to delete alert:', error);
      message.error(t.notifications?.deleteError || 'Failed to delete alert');
    }
  };

  // Get current user from localStorage
  const getCurrentUser = () => {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        return JSON.parse(userStr);
      }
    } catch (e) {
      console.error('Failed to parse user data:', e);
    }
    return null;
  };

  const currentUser = getCurrentUser();
  const displayName = currentUser?.name || currentUser?.email?.split('@')[0] || t.common.user;

  // PR7: read JWT to detect platform-scope (Boxverse staff). Tenants admin
  // sidebar item is gated on this — only visible to platform JWT holders so
  // tenant users don't see a 403 link in their sidebar.
  const isPlatformScope = ((): boolean => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return false;
      const parts = token.split('.');
      if (parts.length !== 3) return false;
      const payload = JSON.parse(atob(parts[1]));
      return payload?.tenantScope === 'platform';
    } catch {
      return false;
    }
  })();

  // Menu items for sidebar (using i18n)
  const menuItems: MenuProps['items'] = [
    {
      key: '/dashboard',
      icon: <DashboardOutlined />,
      label: t.nav.dashboard,
      onClick: () => navigate('/dashboard'),
    },
    // InsightVex Chat — top-level for daily quick access (requires ai_chat permission)
    ...(canAccessFeature('ai_chat') ? [{
      key: '/dashboard/chat',
      icon: <MessageOutlined />,
      label: t.nav.insightvexChat,
      onClick: () => navigate('/dashboard/chat'),
    }] : []),
    // Agent Chat — agentic AI assistant
    {
      key: '/dashboard/agent-chat',
      icon: <RobotOutlined />,
      label: 'Agent Chat',
      onClick: () => navigate('/dashboard/agent-chat'),
    },
    // AI Tools — submenu for Query + Insights + Competitor Intelligence (web scrapers)
    {
      key: '/dashboard/ai-tools-menu',
      icon: <RobotOutlined />,
      label: t.nav.aiTools,
      children: [
        // InsightVex Query — requires docreview license + permission
        ...(canAccessFeature('docreview') ? [{
          key: '/dashboard/insightvex',
          icon: <ThunderboltOutlined />,
          label: t.nav.insightvexQuery,
          onClick: () => navigate('/dashboard/insightvex'),
        }] : []),
        {
          key: '/dashboard/insights',
          icon: <BulbOutlined />,
          label: t.nav.insights,
          onClick: () => navigate('/dashboard/insights'),
        },
        // Competitor Intelligence — flattened under AI Tools (was its own top-level
        // group). Each child keeps its existing feature gate so visibility per
        // tenant matches backend reachability.
        ...(canAccessFeature('competitor_intelligence.tracked_keywords') ? [{
          key: '/dashboard/competitor-intelligence/tracked-keywords',
          icon: <UnorderedListOutlined />,
          label: t.competitorIntelligence.menu.trackedKeywords,
          onClick: () => navigate('/dashboard/competitor-intelligence/tracked-keywords'),
        }] : []),
        ...(canAccessFeature('competitor_intelligence.competitor_courses') ? [{
          key: '/dashboard/competitor-intelligence/competitor-courses',
          icon: <BookOutlined />,
          label: t.competitorIntelligence.menu.competitorCourses,
          onClick: () => navigate('/dashboard/competitor-intelligence/competitor-courses'),
        }] : []),
        ...(canAccessFeature('competitor_intelligence.instructor_discovery') ? [{
          key: '/dashboard/competitor-intelligence/instructor-candidates',
          icon: <UserOutlined />,
          label: t.competitorIntelligence.menu.instructorCandidates,
          onClick: () => navigate('/dashboard/competitor-intelligence/instructor-candidates'),
        }] : []),
        ...(canAccessFeature('competitor_intelligence.tracked_keywords') ? [{
          key: '/dashboard/competitor-intelligence/configs',
          icon: <SettingOutlined />,
          label: t.competitorIntelligence.menu.configs,
          onClick: () => navigate('/dashboard/competitor-intelligence/configs'),
        }] : []),
        // Tutor (Education) Industry Pack — agent-callable tutor tools/skills.
        // Lives under AI Tools because tutor capabilities are surfaced to both
        // Agent Chat and ChannelVex agents as registered tools, NOT a
        // ChannelVex-only configuration surface. Requires BOTH the channelvex
        // license (runtime currently runs through ChannelVex) AND the `tutor`
        // industry-controlled flag (auto-granted only for `industry='education'`).
        // URL stays at /dashboard/channelvex/education-tutor — server endpoints
        // and external bookmarks reference that path.
        ...(canAccessFeature('channelvex') && canAccessFeature('tutor') ? [{
          key: '/dashboard/channelvex/education-tutor',
          icon: <BookOutlined />,
          label: (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              {t.nav.tutorEducation || t.channelVex?.tutor?.sidebar?.label || 'Tutor (Education)'}
              <Tag
                color="blue"
                style={{ marginInlineEnd: 0, pointerEvents: 'none' }}
              >
                {t.channelVex?.tutor?.sidebar?.industryControlled || 'Industry-controlled'}
              </Tag>
            </span>
          ),
          onClick: () => navigate('/dashboard/channelvex/education-tutor'),
        }] : []),
      ],
    },
    // ListenME — requires license + permission
    ...(canAccessFeature('listenme') ? [{
      key: '/dashboard/listenme',
      icon: <SoundOutlined />,
      label: t.nav.listenme,
      children: [
        {
          key: '/dashboard/listenme/tasks',
          icon: <UnorderedListOutlined />,
          label: t.nav.listenmeTasks,
          onClick: () => navigate('/dashboard/listenme/tasks'),
        },
        {
          key: '/dashboard/listenme/feedback',
          icon: <MessageOutlined />,
          label: t.nav.listenmeFeedback,
          onClick: () => navigate('/dashboard/listenme/feedback'),
        },
        ...(canAccessFeature('user_research') ? [{
          key: '/dashboard/user-research/sessions',
          icon: <ExperimentOutlined />,
          label: t.userResearch.menu.researchSessions,
          onClick: () => navigate('/dashboard/user-research/sessions'),
        }] : []),
        {
          key: '/dashboard/listenme/settings',
          icon: <SettingOutlined />,
          label: t.nav.listenmeSettings,
          onClick: () => navigate('/dashboard/listenme/settings'),
        },
      ],
    }] : []),
    // LTC (long-term care) industry pack — promoted to a first-class group
    // 2026-05-29 PM (Phase 4.9). Was previously squatting under the ListenME
    // group because LTC tenants share the `listenme` license bundle, which
    // hid the operational care surfaces (Residents, Incidents, High-Stress,
    // Interviews) inside "Interview management". Each page is still
    // server-gated via `requireTenantIndustry(['long_term_care'])` so non-LTC
    // tenants with `listenme` see the menu group but bounce on click. Future
    // cleanup: expose tenant industry to the client + use that as the gate
    // instead of `listenme`.
    ...(canAccessFeature('listenme') ? [{
      key: '/dashboard/ltc',
      icon: <MedicineBoxOutlined />,
      label: t.nav.ltc ?? 'Long-Term Care',
      children: [
        // Epic 2 Task 2.8 — resident roster (CRUD + soft-delete + status filter).
        {
          key: '/dashboard/ltc/residents',
          icon: <TeamOutlined />,
          label: t.nav.ltcResidents ?? 'Residents',
          onClick: () => navigate('/dashboard/ltc/residents'),
        },
        // Epic 3 Task 3.7-client — incident reports + acknowledge/close + escalation.
        {
          key: '/dashboard/ltc/incidents',
          icon: <AlertOutlined />,
          label: t.nav.ltcIncidents ?? 'Incidents',
          onClick: () => navigate('/dashboard/ltc/incidents'),
        },
        // Epic 4 Task 4.5-client — case-manager triage board for HighStressFlag rows
        // written by the agent-loop stress detector (no manual create).
        {
          key: '/dashboard/ltc/high-stress',
          icon: <WarningOutlined />,
          label: t.nav.ltcHighStress ?? 'High-Stress Flags',
          onClick: () => navigate('/dashboard/ltc/high-stress'),
        },
        // E5 Task 5.8 — Interview Knowledge review board.
        // ListenmeTask (taskType=7, status=2) → BusinessDocument(INTERVIEW_KNOWLEDGE)
        // entries with approve/reject + reviewedById audit.
        {
          key: '/dashboard/ltc/interviews',
          icon: <SoundOutlined />,
          label: t.nav.ltcInterviews ?? 'Interview Knowledge',
          onClick: () => navigate('/dashboard/ltc/interviews'),
        },
      ],
    }] : []),
    // ChannelVex — requires license + permission
    ...(canAccessFeature('channelvex') ? [{
      key: '/dashboard/customer360-menu',
      icon: <SolutionOutlined />,
      label: t.nav.channelvex,
      children: [
        {
          key: '/dashboard/channelvex',
          icon: <CustomerServiceOutlined />,
          label: t.channelVex?.settings || 'Settings',
          onClick: () => navigate('/dashboard/channelvex'),
        },
        // Tutor (Education) moved to AI Tools group — see definition there.
      ],
    }] : []),
    // (Removed) Competitor Intelligence and User Research standalone groups —
    // moved to AI Tools (4 web-scraper items) and ListenME (research sessions)
    // respectively, since their data sources align with those parents.
    // Documents & Knowledge — unified document management
    ...(canAccessFeature('knowledge_base') || canAccessFeature('docreview') ? [{
      key: '/dashboard/documents-knowledge-menu',
      icon: <BookOutlined />,
      label: t.nav.documentsKnowledge,
      children: [
        {
          key: '/dashboard/documents',
          icon: <BookOutlined />,
          label: t.nav.documentsKnowledge,
          onClick: () => navigate('/dashboard/documents'),
        },
        {
          key: '/dashboard/memory',
          icon: <DatabaseOutlined />,
          label: t.nav.memory,
          onClick: () => navigate('/dashboard/memory'),
        },
        // Wave 3C — platform operators only: reclassify unclassified memory facts
        // + stale-dated project facts review surface. PR9.4c — platform_admin recognised.
        ...(isPlatformOperatorFromStorage() ? [
          {
            key: '/dashboard/memory/unclassified',
            icon: <DatabaseOutlined />,
            label: t.nav.memoryUnclassified || 'Unclassified Memory',
            onClick: () => navigate('/dashboard/memory/unclassified'),
          },
          {
            key: '/dashboard/memory/stale-dated',
            icon: <DatabaseOutlined />,
            label: t.nav.memoryStaleDated || 'Stale Dated Facts',
            onClick: () => navigate('/dashboard/memory/stale-dated'),
          },
        ] : []),
        // KB Retrieval Observability (ENH-08 PR 16 + ENH-07 PR 25). Lives
        // under Documents & Knowledge because it measures retrieval quality
        // of doc_chunk_vectors — same surface this group manages. Visible
        // to platform admins (any host) and tenant_admins (own tenant);
        // server enforces the same scope via buildKbTenantWhere.
        ...(isPlatformOperatorFromStorage() || tenantRole === 'tenant_admin' ? [{
          key: '/dashboard/admin/kb-observability',
          icon: <LineChartOutlined />,
          label: t.nav.kbObservability || t.admin?.kbObservability?.title || 'KB Observability',
          onClick: () => navigate('/dashboard/admin/kb-observability'),
        }, {
          // KB Retrieval Pipeline Settings (per-tenant config — PR 17).
          // Same access gate as the observability page. Server enforces the
          // same scope on /api/v1/kb/retrieval-config.
          key: '/dashboard/admin/kb-retrieval-config',
          icon: <SettingOutlined />,
          label: t.nav.kbRetrievalConfig || t.admin?.kbRetrievalConfig?.title || 'KB Retrieval Settings',
          onClick: () => navigate('/dashboard/admin/kb-retrieval-config'),
        }, {
          // Phase 2 D4 — Tutor image library admin + prompt blacklist.
          // Same access gate as the other admin pages in this group;
          // server enforces tenant scoping on /api/v1/admin/tutor-images.
          key: '/dashboard/admin/tutor-images',
          icon: <PictureOutlined />,
          label: t.nav.tutorImages || t.admin?.tutorImages?.title || 'Tutor Images',
          onClick: () => navigate('/dashboard/admin/tutor-images'),
        }] : []),
      ],
    }] : []),
    // Automation
    {
      key: '/dashboard/automation-menu',
      icon: <ScheduleOutlined />,
      label: t.nav.automation,
      children: [
        {
          key: '/dashboard/workflows',
          icon: <RocketOutlined />,
          label: t.nav.workflows,
          onClick: () => navigate('/dashboard/workflows'),
        },
        {
          key: '/dashboard/agent-scheduled-tasks',
          icon: <ScheduleOutlined />,
          label: t?.agentScheduledTasks?.title || 'Agent Tasks',
          onClick: () => navigate('/dashboard/agent-scheduled-tasks'),
        },
        // Wave 3A Workstream D: tenant-admin OR platform-admin can monitor background
        // tasks for their tenant context. Server route /v1/agent/tasks scopes results
        // to req.tenantId via session.tenantId (see routes/agent-chat.ts).
        ...(((): boolean => {
          try {
            const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('user') : null;
            if (!raw) return false;
            return isTenantAdminOrPlatform(JSON.parse(raw), tenantRole, isApexHost);
          } catch {
            return false;
          }
        })() ? [{
          key: '/dashboard/background-tasks',
          icon: <ThunderboltOutlined />,
          label: (t as any)?.backgroundTasks?.title || 'Background Tasks',
          onClick: () => navigate('/dashboard/background-tasks'),
        }] : []),
        {
          key: '/dashboard/monitoring',
          icon: <AlertOutlined />,
          label: t.nav.aiMonitors,
          onClick: () => navigate('/dashboard/monitoring'),
        },
      ],
    },
    // Analytics & Logs
    {
      key: '/dashboard/analytics-menu',
      icon: <BarChartOutlined />,
      label: t.nav.analyticsAndLogs,
      children: [
        {
          key: '/dashboard/analytics-usage',
          icon: <BarChartOutlined />,
          label: t.analyticsUsage?.title || 'Analytics & Usage',
          onClick: () => navigate('/dashboard/analytics-usage'),
        },
        {
          key: '/dashboard/executions',
          icon: <ThunderboltOutlined />,
          label: t.nav.executionHistory,
          onClick: () => navigate('/dashboard/executions'),
        },
        {
          key: '/dashboard/query-cache',
          icon: <CloudOutlined />,
          label: t.nav.queryCache,
          onClick: () => navigate('/dashboard/query-cache'),
        },
        ...(canAccessFeature('eval_dashboard') ? [{
          key: '/dashboard/eval',
          icon: <ExperimentOutlined />,
          label: t.eval?.title || 'Agent Evaluation',
          onClick: () => navigate('/dashboard/eval'),
        }] : []),
        ...(canAccessFeature('metrics_dashboard') ? [{
          key: '/dashboard/metrics',
          icon: <DashboardOutlined />,
          label: t.performanceMetrics?.title || 'Performance Metrics',
          onClick: () => navigate('/dashboard/metrics'),
        }] : []),
        // Phase 3 — Intent pre-classifier observability. Lives in
        // Analytics & Logs (peer to Performance Metrics) since it shows
        // per-turn classifier distribution + unknown-bucket drill-down.
        // Same access gate as the other admin pages; server enforces the
        // scope on /api/v1/admin/intent-routing.
        ...(isPlatformOperatorFromStorage() || tenantRole === 'tenant_admin' ? [{
          key: '/dashboard/admin/intent-routing',
          icon: <LineChartOutlined />,
          label: t.nav.intentRouting || t.admin?.intentRouting?.title || 'Intent Routing',
          onClick: () => navigate('/dashboard/admin/intent-routing'),
        }] : []),
      ],
    },
    // Access & Audit
    {
      key: '/dashboard/access-menu',
      icon: <SafetyOutlined />,
      label: t.nav.accessAndAudit,
      children: [
        // /dashboard/users is the platform-level user management page — apex
        // host only. Tenant_admin members are managed via the ChannelVex
        // Settings → Members tab on the per-tenant detail page.
        ...(isApexHost ? [{
          key: '/dashboard/users',
          icon: <UserOutlined />,
          label: t.nav.userList,
          onClick: () => navigate('/dashboard/users'),
        }] : []),
        // PR7 Tasks 7.6-7.8 + PR8 Task 8.8: Tenants admin — platform JWT AND
        // apex host. Hostname gate keeps the item out of tenant subdomain
        // sidebars even for platform staff who happen to be visiting a tenant.
        ...(isPlatformScope && isApexHost ? [{
          key: '/dashboard/tenants',
          icon: <TeamOutlined />,
          label: t.tenants?.title || 'Tenants',
          onClick: () => navigate('/dashboard/tenants'),
        }] : []),
        // Phase 2 Lane D — Tenant Usage & Quota dashboard. Moved into
        // Access & Audit next to Tenants (was previously under Documents &
        // Knowledge). Same gate as the old location (platform_admin OR
        // tenant_admin); server enforces tenant scope on
        // /v1/admin/tenants/:id/{usage,quota}.
        ...(isPlatformOperatorFromStorage() || tenantRole === 'tenant_admin' ? [{
          key: '/dashboard/admin/tenant-usage',
          icon: <BarChartOutlined />,
          label: t.nav.tenantUsage || t.admin?.tenantUsage?.title || 'Tenant Usage',
          onClick: () => navigate('/dashboard/admin/tenant-usage'),
        }] : []),
        {
          key: '/dashboard/permissions',
          icon: <SafetyOutlined />,
          label: t.nav.permissions,
          onClick: () => navigate('/dashboard/permissions'),
        },
        // Privacy Audit — platform infra/compliance tool, apex-only by design.
        // Server rejects non-apex /api/privacy/audit-logs|stats requests; the
        // sidebar entry is hidden on tenant subdomains to match.
        ...(isApexHost && canAccessFeature('privacy_audit') ? [{
          key: '/dashboard/admin/privacy',
          icon: <EyeOutlined />,
          label: t.nav.privacyAudit,
          onClick: () => navigate('/dashboard/admin/privacy'),
        }] : []),
        {
          key: '/dashboard/action-audit',
          icon: <AuditOutlined />,
          label: t.nav.actionAudit,
          onClick: () => navigate('/dashboard/action-audit'),
        },
      ],
    },
    // System — infra/config only
    {
      key: '/dashboard/system-menu',
      icon: <SettingOutlined />,
      label: t.nav.system,
      children: [
        // DatabaseConnections are tenant-scoped post the DatabaseConnection
        // multi-tenant migration (2026-05-10, plan
        // docs/plans/2026-05-10-workflow-database-tenant-scoping.md). Show to
        // platform admins on apex AND to tenant_admins on their subdomain — both
        // can manage connections in their own scope. The page itself enforces the
        // same rule. The route layer (server/src/routes/database-connections.ts)
        // is gated by requireTenantAdminOrPlatform.
        ...(isPlatformOperatorFromStorage() || tenantRole === 'tenant_admin' ? [{
          key: '/dashboard/database',
          icon: <DatabaseOutlined />,
          label: t.nav.database,
          onClick: () => navigate('/dashboard/database'),
        }] : []),
        // LlmConfigs are tenant-scoped post the LlmConfig multi-tenant
        // migration (2026-04-29). Show to platform admins on apex AND to
        // tenant_admins on their subdomain — both can manage configs in
        // their own scope. The page itself enforces the same rule.
        ...(isPlatformOperatorFromStorage() || tenantRole === 'tenant_admin' ? [{
          key: '/dashboard/llm-configs',
          icon: <RobotOutlined />,
          label: t.nav.llmConfigs,
          onClick: () => navigate('/dashboard/llm-configs'),
        }] : []),
        {
          key: '/dashboard/agent-config',
          icon: <RobotOutlined />,
          label: t?.agentConfig?.title || 'Agent Config',
          onClick: () => navigate('/dashboard/agent-config'),
        },
        {
          key: '/dashboard/agent-skills',
          icon: <BulbOutlined />,
          label: t?.agentSkills?.title || 'Agent Skills',
          onClick: () => navigate('/dashboard/agent-skills'),
        },
        {
          key: '/dashboard/agent-hooks',
          icon: <ThunderboltOutlined />,
          label: 'Agent Hooks',
          onClick: () => navigate('/dashboard/agent-hooks'),
        },
        // Vector Index — platform infra tool, apex-only by design (mirrors
        // admin/tenants and license-admin gating). Server rejects non-apex
        // requests; this hides the sidebar entry to match.
        ...(isApexHost && canAccessFeature('vector_maintenance') ? [{
          key: '/dashboard/vector-maintenance',
          icon: <DatabaseOutlined />,
          label: t.nav.vectorIndex,
          onClick: () => navigate('/dashboard/vector-maintenance'),
        }] : []),
        {
          key: '/dashboard/webhooks',
          icon: <ApiOutlined />,
          label: t.nav.webhooks,
          onClick: () => navigate('/dashboard/webhooks'),
        },
        // License settings — platform operators only AND apex host only (PR8
        // Task 8.8: license is a platform-wide concept, not a per-tenant one).
        // PR9.4c — platform_admin recognised.
        ...(isApexHost && isPlatformOperatorFromStorage() ? [{
          key: '/dashboard/settings/license',
          icon: <SafetyCertificateOutlined />,
          label: t.nav.license,
          onClick: () => navigate('/dashboard/settings/license'),
        }] : []),
        // T1b — Platform admin cross-tenant License 管理（apex host + platform
        // admin only；UI 隱藏避免 tenant 看到 403 連結）
        ...(isApexHost && isPlatformOperatorFromStorage() ? [{
          key: '/dashboard/license-admin',
          icon: <SafetyCertificateOutlined />,
          label: t.licenseAdmin?.title || 'License Admin',
          onClick: () => navigate('/dashboard/license-admin'),
        }] : []),
        // Phase 3 Lane E — Agent Turns list (Spec §2.5 admin debt). Moved from
        // Documents & Knowledge to System group (post-deploy reorg — agent
        // turns is system-level observability, not a knowledge tool). Gate:
        // platform_admin OR tenant_admin; server scopes results via
        // /v1/admin/tenants/:id/agent-turns.
        ...(isPlatformOperatorFromStorage() || tenantRole === 'tenant_admin' ? [{
          key: '/dashboard/admin/agent-turns',
          icon: <HistoryOutlined />,
          label: t.nav.agentTurns || t.admin?.agentTurns?.title || 'Agent Turns',
          onClick: () => navigate('/dashboard/admin/agent-turns'),
        }] : []),
        // Phase 3 Lane E — System Resilience (platform_admin ONLY). Read-only
        // surface over Redis cb:* / dbpool:* state; server returns 403 for
        // tenant_admin so we hide the entry to match.
        ...(isPlatformOperatorFromStorage() ? [{
          key: '/dashboard/admin/system-resilience',
          icon: <SafetyOutlined />,
          label: t.nav.systemResilience || t.admin?.systemResilience?.title || 'System Resilience',
          onClick: () => navigate('/dashboard/admin/system-resilience'),
        }] : []),
      ],
    },
  ];

  // User dropdown menu
  const userMenuItems: MenuProps['items'] = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: t.common.profile,
      onClick: () => navigate('/dashboard/profile'),
    },
    {
      key: 'settings',
      icon: <SettingOutlined />,
      label: t.common.settings,
      onClick: () => navigate('/dashboard/settings'),
    },
    {
      type: 'divider',
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: t.common.logout,
      danger: true,
      onClick: () => {
        clearAuthSession();
        message.success(t.messages.logoutSuccess);
        navigate('/login');
      },
    },
  ];

  // Generate breadcrumb items based on current path
  const getBreadcrumbItems = () => {
    const pathSegments = pathname.split('/').filter(Boolean);
    const breadcrumbNameMap: Record<string, string> = {
      dashboard: t.nav.dashboard,
      chat: t.nav.chat || 'AI Chat',
      insights: t.nav.insights || 'Insights',
      workflows: t.nav.workflows,
      executions: t.nav.executions,
      analytics: t.nav.analytics || 'Analytics',
      'analytics-usage': t.analyticsUsage?.title || 'Analytics & Usage',
      users: t.nav.users,
      permissions: t.nav.permissions,
      database: t.nav.database,
      knowledge: t.nav.documentsKnowledge || 'Documents & Knowledge',
      customer360: t.nav.customer360,
      config: t.nav.customer360Config,
      profile: t.common.profile,
      create: t.common.create,
      execute: t.common.execute,
      admin: t.nav.admin || 'Admin',
      privacy: t.nav.privacyAudit || 'Privacy Audit',
      'chat-logs': t.nav.systemLogs || 'System Logs',
      'query-cache': t.nav.queryCache || 'Query Cache',
      'scheduled-tasks': t.nav.scheduledTasks || 'Scheduled Tasks',
      'agent-scheduled-tasks': t?.agentScheduledTasks?.title || 'Agent Tasks',
      monitoring: t.nav.aiMonitors || 'AI Monitors',
      webhooks: t.nav.webhooks || 'Webhooks',
      'llm-configs': t.nav.llmConfigs || 'LLM Configs',
      'embedding-configs': t.nav?.embeddingConfigs || 'Embedding Config',
      memory: t.nav.memory || 'Memory',
      unclassified: t.nav.memoryUnclassified || 'Unclassified Memory',
      'stale-dated': t.nav.memoryStaleDated || 'Stale Dated Facts',
      'documents': t.nav.documentsKnowledge || 'Documents & Knowledge',
      kyc: t.nav.kycCases || 'KYC Cases',
      'vector-maintenance': t.nav.vectorIndex || 'Vector Index',
      usage: t.usage?.title || 'Usage Dashboard',
      insightvex: t.nav.insightvexQuery || 'DocReview Query',
      settings: t.nav.system || 'System',
      license: t.nav.license,
      listenme: t.nav.listenme,
      tasks: t.nav.listenmeTasks,
      feedback: t.nav.listenmeFeedback,
      channelvex: t.channelVex?.title || 'ChannelVex',
      conversations: t.channelVex?.conversations || 'Conversations',
    };

    const items = [
      {
        title: (
          <a onClick={() => navigate('/dashboard')}>
            <HomeOutlined /> {t.common.home}
          </a>
        ),
      },
    ];

    pathSegments.forEach((segment, index) => {
      const path = `/${pathSegments.slice(0, index + 1).join('/')}`;
      const isLast = index === pathSegments.length - 1;
      const title = breadcrumbNameMap[segment] || segment;

      if (isLast) {
        items.push({ title: <span>{title}</span> });
      } else {
        items.push({
          title: <a onClick={() => navigate(path)}>{title}</a>,
        });
      }
    });

    return items;
  };

  // Get selected menu key based on current path
  // Note: More specific paths must be checked before less specific ones
  const getSelectedKey = () => {
    if (pathname.startsWith('/dashboard/agent-chat')) return '/dashboard/agent-chat';
    if (pathname.startsWith('/dashboard/chat-logs')) return '/dashboard/chat-logs';
    if (pathname.startsWith('/dashboard/chat')) return '/dashboard/chat';
    if (pathname.startsWith('/dashboard/insightvex')) return '/dashboard/insightvex';
    if (pathname.startsWith('/dashboard/insights')) return '/dashboard/insights';
    // Tutor (Education) — both /education-tutor and the legacy
    // /education-tutor/students (redirects to ?tab=students) highlight the
    // single tutor sidebar entry. More specific check goes first to win
    // over the generic /channelvex match below.
    if (pathname.startsWith('/dashboard/channelvex/education-tutor')) return '/dashboard/channelvex/education-tutor';
    if (pathname.startsWith('/dashboard/channelvex')) return '/dashboard/channelvex';
    if (pathname.startsWith('/dashboard/customer360/config')) return '/dashboard/customer360/config';
    if (pathname.startsWith('/dashboard/customer360')) return '/dashboard/customer360';
    if (pathname.startsWith('/dashboard/analytics-usage')) return '/dashboard/analytics-usage';
    if (pathname.startsWith('/dashboard/executions')) return '/dashboard/executions';
    if (pathname.startsWith('/dashboard/query-cache')) return '/dashboard/query-cache';
    if (pathname.startsWith('/dashboard/workflows')) return '/dashboard/workflows';
    if (pathname.startsWith('/dashboard/agent-scheduled-tasks')) return '/dashboard/agent-scheduled-tasks';
    if (pathname.startsWith('/dashboard/background-tasks')) return '/dashboard/background-tasks';
    if (pathname.startsWith('/dashboard/scheduled-tasks')) return '/dashboard/scheduled-tasks';
    if (pathname.startsWith('/dashboard/monitoring')) return '/dashboard/monitoring';
    if (pathname.startsWith('/dashboard/admin/privacy')) return '/dashboard/admin/privacy';
    if (pathname.startsWith('/dashboard/admin/kb-observability')) return '/dashboard/admin/kb-observability';
    if (pathname.startsWith('/dashboard/admin/intent-routing')) return '/dashboard/admin/intent-routing';
    if (pathname.startsWith('/dashboard/admin/kb-retrieval-config')) return '/dashboard/admin/kb-retrieval-config';
    if (pathname.startsWith('/dashboard/admin/tutor-images')) return '/dashboard/admin/tutor-images';
    if (pathname.startsWith('/dashboard/admin/tenant-usage')) return '/dashboard/admin/tenant-usage';
    if (pathname.startsWith('/dashboard/admin/agent-turns')) return '/dashboard/admin/agent-turns';
    if (pathname.startsWith('/dashboard/admin/system-resilience')) return '/dashboard/admin/system-resilience';
    if (pathname.startsWith('/dashboard/action-audit')) return '/dashboard/action-audit';
    if (pathname.startsWith('/dashboard/users')) return '/dashboard/users';
    if (pathname.startsWith('/dashboard/tenants')) return '/dashboard/tenants';
    if (pathname.startsWith('/dashboard/permissions')) return '/dashboard/permissions';
    if (pathname.startsWith('/dashboard/database')) return '/dashboard/database';
    if (pathname.startsWith('/dashboard/llm-configs')) return '/dashboard/llm-configs';
    if (pathname.startsWith('/dashboard/agent-config')) return '/dashboard/agent-config';
    if (pathname.startsWith('/dashboard/agent-skills')) return '/dashboard/agent-skills';
    if (pathname.startsWith('/dashboard/agent-hooks')) return '/dashboard/agent-hooks';
    if (pathname.startsWith('/dashboard/knowledge')) return '/dashboard/documents';
    if (pathname.startsWith('/dashboard/webhooks')) return '/dashboard/webhooks';
    if (pathname.startsWith('/dashboard/memory/unclassified')) return '/dashboard/memory/unclassified';
    if (pathname.startsWith('/dashboard/memory/stale-dated')) return '/dashboard/memory/stale-dated';
    if (pathname.startsWith('/dashboard/memory')) return '/dashboard/memory';
    if (pathname.startsWith('/dashboard/documents')) return '/dashboard/documents';
    if (pathname.startsWith('/dashboard/kyc')) return '/dashboard/kyc';
    if (pathname.startsWith('/dashboard/vector-maintenance')) return '/dashboard/vector-maintenance';
    if (pathname.startsWith('/dashboard/listenme/tasks')) return '/dashboard/listenme/tasks';
    if (pathname.startsWith('/dashboard/listenme/feedback')) return '/dashboard/listenme/feedback';
    if (pathname.startsWith('/dashboard/listenme/settings')) return '/dashboard/listenme/settings';
    if (pathname.startsWith('/dashboard/listenme')) return '/dashboard/listenme';
    if (pathname.startsWith('/dashboard/user-research/sessions')) return '/dashboard/user-research/sessions';
    if (pathname.startsWith('/dashboard/competitor-intelligence/tracked-keywords')) return '/dashboard/competitor-intelligence/tracked-keywords';
    if (pathname.startsWith('/dashboard/competitor-intelligence/competitor-courses')) return '/dashboard/competitor-intelligence/competitor-courses';
    if (pathname.startsWith('/dashboard/competitor-intelligence/instructor-candidates')) return '/dashboard/competitor-intelligence/instructor-candidates';
    if (pathname.startsWith('/dashboard/competitor-intelligence/configs')) return '/dashboard/competitor-intelligence/configs';
    if (pathname.startsWith('/dashboard/settings/license')) return '/dashboard/settings/license';
    if (pathname.startsWith('/dashboard/profile')) return '/dashboard/profile';
    return '/dashboard';
  };

  // Get open keys for submenus based on current path
  const getOpenKeys = (): string[] => {
    const openKeys: string[] = [];
    // AI Tools submenu (now also includes Competitor Intelligence web-scraper
    // items + Tutor (Education) since tutor tools are agent-callable).
    if (pathname.startsWith('/dashboard/insightvex') ||
        pathname.startsWith('/dashboard/insights') ||
        pathname.startsWith('/dashboard/competitor-intelligence') ||
        pathname.startsWith('/dashboard/channelvex/education-tutor')) {
      openKeys.push('/dashboard/ai-tools-menu');
    }
    // Documents & Knowledge submenu
    if (pathname.startsWith('/dashboard/documents') ||
        pathname.startsWith('/dashboard/knowledge') ||
        pathname.startsWith('/dashboard/memory') ||
        pathname.startsWith('/dashboard/kyc') ||
        pathname.startsWith('/dashboard/admin/kb-observability') ||
        pathname.startsWith('/dashboard/admin/kb-retrieval-config') ||
        pathname.startsWith('/dashboard/admin/tutor-images')) {
      openKeys.push('/dashboard/documents-knowledge-menu');
    }
    // ChannelVex submenu — tutor URLs live under /channelvex but the entry
    // is now grouped under AI Tools, so don't auto-expand ChannelVex for them.
    if (
      pathname.startsWith('/dashboard/customer360') ||
      (pathname.startsWith('/dashboard/channelvex') &&
        !pathname.startsWith('/dashboard/channelvex/education-tutor'))
    ) {
      openKeys.push('/dashboard/customer360-menu');
    }
    // Analytics & Logs submenu
    if (pathname.startsWith('/dashboard/analytics-usage') ||
        pathname.startsWith('/dashboard/executions') ||
        pathname.startsWith('/dashboard/chat-logs') ||
        pathname.startsWith('/dashboard/query-cache') ||
        pathname.startsWith('/dashboard/eval') ||
        pathname.startsWith('/dashboard/metrics') ||
        pathname.startsWith('/dashboard/admin/intent-routing')) {
      openKeys.push('/dashboard/analytics-menu');
    }
    // Automation submenu
    if (pathname.startsWith('/dashboard/workflows') ||
        pathname.startsWith('/dashboard/scheduled-tasks') ||
        pathname.startsWith('/dashboard/agent-scheduled-tasks') ||
        pathname.startsWith('/dashboard/monitoring')) {
      openKeys.push('/dashboard/automation-menu');
    }
    // ListenME submenu (now also includes Research Sessions, which lives under
    // /dashboard/user-research/sessions but reads from listenme_tasks)
    if (pathname.startsWith('/dashboard/listenme') ||
        pathname.startsWith('/dashboard/user-research')) {
      openKeys.push('/dashboard/listenme');
    }
    // Access & Audit submenu
    if (pathname.startsWith('/dashboard/users') ||
        pathname.startsWith('/dashboard/tenants') ||
        pathname.startsWith('/dashboard/admin/tenant-usage') ||
        pathname.startsWith('/dashboard/permissions') ||
        pathname.startsWith('/dashboard/admin/privacy') ||
        pathname.startsWith('/dashboard/action-audit')) {
      openKeys.push('/dashboard/access-menu');
    }
    // System submenu
    if (pathname.startsWith('/dashboard/database') ||
        pathname.startsWith('/dashboard/llm-configs') ||
        pathname.startsWith('/dashboard/agent-config') ||
        pathname.startsWith('/dashboard/agent-skills') ||
        pathname.startsWith('/dashboard/vector-maintenance') ||
        pathname.startsWith('/dashboard/webhooks') ||
        pathname.startsWith('/dashboard/settings/license') ||
        pathname.startsWith('/dashboard/license-admin') ||
        pathname.startsWith('/dashboard/admin/agent-turns') ||
        pathname.startsWith('/dashboard/admin/system-resilience')) {
      openKeys.push('/dashboard/system-menu');
    }
    return openKeys;
  };

  // Handle global search
  const handleSearch = (value: string) => {
    if (!value.trim()) {
      message.warning(t.messages.searchKeywordRequired);
      return;
    }
    message.info(`${t.messages.searchingFor}: ${value}`);
    // Implement actual search logic here
  };

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {/* Sidebar */}
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        style={{
          overflow: 'auto',
          height: '100vh',
          position: 'fixed',
          left: 0,
          top: 0,
          bottom: 0,
        }}
        theme={isDark ? 'dark' : 'light'}
      >
        {/* Logo */}
        <div
          style={{
            height: 64,
            margin: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: isDark ? '#fff' : '#000',
            fontSize: collapsed ? 16 : 20,
            fontWeight: 'bold',
            transition: 'all 0.2s',
            gap: collapsed ? 0 : 12,
            cursor: 'pointer',
          }}
          onClick={() => navigate('/dashboard')}
        >
          <img
            src="/icon-192x192.png"
            alt="InsightVex Logo"
            style={{
              width: collapsed ? 32 : 40,
              height: collapsed ? 32 : 40,
              transition: 'all 0.2s',
            }}
          />
          {!collapsed && <span>InsightVex</span>}
        </div>

        {/* Navigation Menu */}
        <Menu
          theme={isDark ? 'dark' : 'light'}
          mode="inline"
          selectedKeys={[getSelectedKey()]}
          defaultOpenKeys={getOpenKeys()}
          items={menuItems}
        />
      </Sider>

      {/* Main Layout */}
      <Layout style={{ marginLeft: collapsed ? 80 : 200, transition: 'all 0.2s' }}>
        {/* Header */}
        <Header
          style={{
            padding: '0 24px',
            background: isDark ? '#141414' : '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'sticky',
            top: 0,
            zIndex: 1,
            boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
            borderBottom: isDark ? '1px solid #303030' : '1px solid #f0f0f0',
          }}
        >
          {/* Left side - Collapse trigger & Search */}
          <div className="pro-header-left" style={{ flex: 1 }}>
            <div
              className="pro-header-item"
              onClick={() => setCollapsed(!collapsed)}
              style={{ background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)' }}
            >
              {React.createElement(collapsed ? MenuUnfoldOutlined : MenuFoldOutlined, {
                style: { fontSize: 18 },
              })}
            </div>

            {/* Global Search */}
            <Input.Search
              placeholder={t.common.search}
              allowClear
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              onSearch={handleSearch}
              style={{ width: 320, borderRadius: 8 }}
              prefix={<SearchOutlined style={{ color: 'rgba(0,0,0,0.25)' }} />}
            />
          </div>

          {/* Right side - Theme, Locale, Notifications, User menu */}
          <div className="pro-header-right">
            {/* Theme Toggle */}
            <Dropdown
              menu={{
                items: [
                  {
                    key: 'light',
                    label: t.theme.light,
                    icon: <BulbOutlined />,
                  },
                  {
                    key: 'dark',
                    label: t.theme.dark,
                    icon: <BulbOutlined />,
                  },
                  {
                    key: 'auto',
                    label: t.theme.auto,
                    icon: <SettingOutlined />,
                  },
                ],
                selectedKeys: [theme],
                onClick: ({ key }) => {
                  console.log('[Theme] Switching to:', key);
                  setTheme(key as 'light' | 'dark' | 'auto');
                  const themeMessages = {
                    light: t.messages.switchedToLight,
                    dark: t.messages.switchedToDark,
                    auto: t.messages.switchedToAuto,
                  };
                  message.success(themeMessages[key as keyof typeof themeMessages]);
                },
              }}
              placement="bottomRight"
              trigger={['click']}
            >
              <Tooltip title={t.theme[theme as 'light' | 'dark' | 'auto']}>
                <div className="pro-header-item">
                  <BulbOutlined style={{ fontSize: 18 }} />
                </div>
              </Tooltip>
            </Dropdown>

            {/* Language Selector */}
            <LanguageSelector
              showAllLocales={true}
              size="small"
              width={130}
              variant="borderless"
            />

            {/* Divider */}
            <div className="pro-header-divider" style={{ background: isDark ? '#303030' : '#f0f0f0' }} />

            {/* Notifications */}
            <NotificationBell />

            {/* User Menu */}
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
              <div className="pro-header-user">
                <Avatar icon={<UserOutlined />} size={32} style={{ backgroundColor: '#1890ff' }} />
                <span className="pro-header-user-name" style={{ color: isDark ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.85)' }}>
                  {displayName}
                </span>
              </div>
            </Dropdown>
          </div>
        </Header>

        {/* Breadcrumb */}
        <div
          style={{
            padding: '16px 24px',
            background: isDark ? '#141414' : '#fff',
            borderBottom: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
          }}
        >
          <Breadcrumb items={getBreadcrumbItems()} />
        </div>

        {/* Content */}
        <Content
          style={{
            margin: '24px',
            padding: 24,
            minHeight: 280,
            background: isDark ? '#141414' : '#fff',
            borderRadius: 8,
          }}
        >
          <Outlet />
        </Content>
      </Layout>

      {/* Monitoring Alerts Drawer */}
      <Drawer
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Space>
              <AlertOutlined style={{ color: '#ff4d4f' }} />
              <span>{t.notifications.monitoringAlerts || 'Monitoring Alerts'}</span>
              {unreadCount > 0 && (
                <Tag color="red">{unreadCount} {t.notifications.unread || 'unread'}</Tag>
              )}
            </Space>
            <Space size={4}>
              <Button type="link" size="small" onClick={fetchAlerts} loading={alertsLoading}>
                {t.common.refresh}
              </Button>
              {unreadCount > 0 && (
                <Button type="link" size="small" onClick={markAllAsRead}>
                  {t.notifications.markAllRead}
                </Button>
              )}
              {alerts.length > 0 && (
                <Dropdown
                  menu={{
                    items: [
                      {
                        key: 'deleteAllRead',
                        label: t.notifications?.deleteAllRead || 'Delete all read',
                        icon: <DeleteOutlined />,
                        onClick: () => deleteAllReadAlerts(),
                      },
                      {
                        key: 'deleteOlder7',
                        label: t.notifications?.deleteOlderThan?.replace('{days}', '7') || 'Delete read older than 7 days',
                        icon: <DeleteOutlined />,
                        onClick: () => deleteAllReadAlerts(7),
                      },
                      {
                        key: 'deleteOlder30',
                        label: t.notifications?.deleteOlderThan?.replace('{days}', '30') || 'Delete read older than 30 days',
                        icon: <DeleteOutlined />,
                        onClick: () => deleteAllReadAlerts(30),
                      },
                    ],
                  }}
                  trigger={['click']}
                >
                  <Button type="link" size="small" danger icon={<DeleteOutlined />}>
                    {t.common.delete}
                  </Button>
                </Dropdown>
              )}
            </Space>
          </div>
        }
        placement="right"
        open={notificationDrawer}
        onClose={() => setNotificationDrawer(false)}
        width={420}
      >
        {alertsLoading && alerts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin size="large" />
          </div>
        ) : alerts.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <Space direction="vertical" size={4}>
                <span>{t.notifications.noAlerts || 'No monitoring alerts'}</span>
                <span style={{ fontSize: 12, opacity: 0.6 }}>
                  {t.notifications.noAlertsHint || 'Critical and high severity anomalies will appear here'}
                </span>
              </Space>
            }
          />
        ) : (
          <List
            dataSource={alerts}
            renderItem={(alert) => {
              const config = severityConfig[alert.severity] || severityConfig.medium;
              return (
                <List.Item
                  onClick={() => handleAlertClick(alert)}
                  style={{
                    background: alert.isRead
                      ? 'transparent'
                      : isDark ? `${config.color}15` : `${config.color}08`,
                    padding: '12px',
                    marginBottom: '8px',
                    borderRadius: '8px',
                    borderLeft: `4px solid ${config.color}`,
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    opacity: alert.isRead ? 0.7 : 1,
                  }}
                  className="alert-list-item"
                >
                  <List.Item.Meta
                    avatar={
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: 8,
                          backgroundColor: `${config.color}20`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 20,
                        }}
                      >
                        {config.emoji}
                      </div>
                    }
                    title={
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <Tag color={config.color} style={{ margin: 0 }}>
                          {alert.severity.toUpperCase()}
                        </Tag>
                        <span style={{ fontWeight: 600, fontSize: 13 }}>{alert.metricName}</span>
                        {!alert.isRead && (
                          <Badge status="processing" />
                        )}
                      </div>
                    }
                    description={
                      <Space direction="vertical" size={4} style={{ width: '100%' }}>
                        <div style={{ fontSize: 12 }}>
                          <strong>{t.notifications.monitor || 'Monitor'}:</strong>{' '}
                          <span style={{ color: isDark ? '#1890ff' : '#1677ff' }}>{alert.monitorName}</span>
                        </div>
                        {alert.description && (
                          <div style={{
                            fontSize: 12,
                            color: isDark ? 'rgba(255,255,255,0.65)' : 'rgba(0,0,0,0.65)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            maxWidth: '280px',
                          }}>
                            {alert.description}
                          </div>
                        )}
                        {alert.currentValue !== undefined && (
                          <div style={{ fontSize: 12, color: config.color }}>
                            {t.monitoring?.currentLabel || 'Current'}: {alert.currentValue.toLocaleString()}
                            {alert.expectedValue !== undefined && (
                              <> | {t.monitoring?.expectedLabel || 'Expected'}: {alert.expectedValue.toLocaleString()}</>
                            )}
                          </div>
                        )}
                        <div style={{
                          fontSize: 11,
                          color: isDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.45)',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}>
                          <span>{dayjs(alert.createdAt).fromNow()}</span>
                          <Space size={8}>
                            <Tooltip title={t.notifications.viewDetails || 'View Details'}>
                              <span
                                style={{ cursor: 'pointer' }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAlertClick(alert);
                                }}
                              >
                                <EyeOutlined style={{ fontSize: 14 }} />
                              </span>
                            </Tooltip>
                            <Tooltip title={t.common.delete}>
                              <DeleteOutlined
                                style={{ fontSize: 14, color: '#ff4d4f', cursor: 'pointer' }}
                                onClick={(e) => deleteSingleAlert(alert.id, e)}
                              />
                            </Tooltip>
                          </Space>
                        </div>
                      </Space>
                    }
                  />
                </List.Item>
              );
            }}
          />
        )}
      </Drawer>

      <style>{`
        .alert-list-item:hover {
          transform: translateX(4px);
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }
      `}</style>
    </Layout>
  );
}
