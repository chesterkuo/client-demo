import { createBrowserRouter, Navigate } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { Spin } from 'antd';
import { FeatureGate } from '@/components/FeatureGate';

// 懶加載頁面組件
const LoginPage = lazy(() => import('./pages/auth/login/page'));
const SignupPage = lazy(() => import('./pages/auth/signup/page'));
const DashboardLayout = lazy(() => import('./pages/dashboard/layout'));
const DashboardPage = lazy(() => import('./pages/dashboard/page'));
const WorkflowsPage = lazy(() => import('./pages/dashboard/workflows/page'));
const WorkflowCreatePage = lazy(() => import('./pages/dashboard/workflows/create/page'));
const WorkflowDetailPage = lazy(() => import('./pages/dashboard/workflows/[id]/page'));
const WorkflowExecutePage = lazy(() => import('./pages/dashboard/workflows/[id]/execute/page'));
const ExecutionsPage = lazy(() => import('./pages/dashboard/executions/page'));
const ExecutionDetailPage = lazy(() => import('./pages/dashboard/executions/[id]/page'));
const AnalyticsUsagePage = lazy(() => import('./pages/dashboard/analytics-usage/page'));
const UsersPage = lazy(() => import('./pages/dashboard/users/page'));
const UserDetailPage = lazy(() => import('./pages/dashboard/users/[id]/page'));
const UserCreatePage = lazy(() => import('./pages/dashboard/users/create/page'));
// Platform-admin Tenants (PR7 Tasks 7.6/7.7/7.8)
const TenantsListPage = lazy(() => import('./pages/dashboard/tenants/page'));
const TenantsNewPage = lazy(() => import('./pages/dashboard/tenants/new/page'));
const TenantsDetailPage = lazy(() => import('./pages/dashboard/tenants/detail/page'));
const ProfilePage = lazy(() => import('./pages/dashboard/profile/page'));
const SettingsPage = lazy(() => import('./pages/dashboard/settings/page'));
const PermissionsPage = lazy(() => import('./pages/dashboard/permissions/page'));
const DatabasePage = lazy(() => import('./pages/dashboard/database/page'));
const LlmConfigsPage = lazy(() => import('./pages/dashboard/llm-configs/page'));
const EmbeddingConfigsPage = lazy(() => import('./pages/dashboard/embedding-configs/page'));
const ChatLogsPage = lazy(() => import('./pages/dashboard/chat-logs/page'));
const QueryCachePage = lazy(() => import('./pages/dashboard/query-cache/page'));
const ScheduledTasksPage = lazy(() => import('./pages/dashboard/scheduled-tasks/page'));
const MonitoringPage = lazy(() => import('./pages/dashboard/monitoring/page'));
const MonitoringDetailPage = lazy(() => import('./pages/dashboard/monitoring/[id]/page'));
const WebhooksPage = lazy(() => import('./pages/dashboard/webhooks/page'));
const KnowledgeDetailPage = lazy(() => import('./pages/dashboard/knowledge/[id]/page'));
const Customer360Page = lazy(() => import('./pages/dashboard/customer360/page'));
const Customer360ConfigPage = lazy(() => import('./pages/dashboard/customer360/config'));
const DebugPage = lazy(() => import('./pages/dashboard/debug/page'));
const ChatPage = lazy(() => import('./pages/dashboard/chat/page'));
const InsightsPage = lazy(() => import('./pages/dashboard/insights/page'));
const PreferencesPage = lazy(() => import('./pages/dashboard/settings/preferences/page'));
const LicenseSettingsPage = lazy(() => import('./pages/dashboard/settings/license/page'));
// T1b — Platform admin License 管理 UI（apex host + platform admin only）
const LicenseAdminPage = lazy(() => import('./pages/dashboard/license-admin/page'));
const PrivacyAuditPage = lazy(() => import('./pages/dashboard/admin/privacy/page'));
const KbObservabilityPage = lazy(() => import('./pages/dashboard/admin/kb-observability/page'));
const IntentRoutingAdminPage = lazy(() => import('./pages/dashboard/admin/intent-routing/page'));
const KbRetrievalConfigPage = lazy(() => import('./pages/dashboard/admin/kb-retrieval-config/page'));
const TutorImagesAdminPage = lazy(() => import('./pages/dashboard/admin/tutor-images/page'));
const TenantUsagePage = lazy(() => import('./pages/dashboard/admin/tenant-usage/page'));
// Phase 3 Lane E — Agent Turns + System Resilience admin pages.
const AgentTurnsListPage = lazy(() => import('./pages/dashboard/admin/agent-turns/page'));
const AgentTurnDetailPage = lazy(() => import('./pages/dashboard/admin/agent-turns/[id]/page'));
const SystemResiliencePage = lazy(() => import('./pages/dashboard/admin/system-resilience/page'));
const MemoryPage = lazy(() => import('./pages/dashboard/memory/page'));
const UnclassifiedMemoryPage = lazy(() => import('./pages/dashboard/memory/unclassified/page'));
const StaleDatedMemoryPage = lazy(() => import('./pages/dashboard/memory/stale-dated/page'));
const ActionAuditPage = lazy(() => import('./pages/dashboard/action-audit/page'));
const DocumentsPage = lazy(() => import('./pages/dashboard/documents/page'));
const KycPage = lazy(() => import('./pages/dashboard/kyc/page'));
const VectorMaintenancePage = lazy(() => import('./pages/dashboard/vector-maintenance/page'));
const InsightVexPage = lazy(() => import('./pages/dashboard/insightvex/page'));
const ListenmeSettingsPage = lazy(() => import('./pages/dashboard/listenme/settings/page'));
const ListenmeTasksPage = lazy(() => import('./pages/dashboard/listenme/tasks/page'));
const ListenmeFeedbackPage = lazy(() => import('./pages/dashboard/listenme/feedback/page'));
// LTC (Long-Term Care) Industry Pack — Epic 2 Task 2.8
const LtcResidentsPage = lazy(() => import('./pages/dashboard/ltc/residents/page'));
// LTC Epic 5 Tasks 5.7e + 5.7f — resident detail + family-binding admin
const LtcResidentDetailPage = lazy(() => import('./pages/dashboard/ltc/residents/detail/page'));
// LTC Epic 3 Task 3.7-client — incident reports admin
const LtcIncidentsPage = lazy(() => import('./pages/dashboard/ltc/incidents/page'));
// LTC Epic 4 Task 4.5-client — caregiver high-stress flag triage admin
const LtcHighStressPage = lazy(() => import('./pages/dashboard/ltc/high-stress/page'));
// LTC Epic 5 Task 5.8-client — interview knowledge review admin
const LtcInterviewsPage = lazy(() => import('./pages/dashboard/ltc/interviews/page'));
const MessagingPage = lazy(() => import('./pages/dashboard/messaging/page'));
const ChannelVexPage = lazy(() => import('./pages/dashboard/channelvex/page'));
const ChannelVexDetailPage = lazy(() => import('./pages/dashboard/channelvex/detail/page'));
const ChannelVexConversationPage = lazy(() => import('./pages/dashboard/channelvex/conversations/page'));
const VoiceConfigPage = lazy(() => import('./pages/dashboard/channelvex/voice'));
// Education Industry Pack — Tutor (Lane G G2 + G5).
// Single tabbed page hosts both Settings and Student Preferences via
// `?tab=settings|students`. Legacy /students path redirects to ?tab=students.
const TutorPage = lazy(
  () => import('./pages/dashboard/channelvex/education-tutor'),
);
const AgentChatPage = lazy(() => import('./pages/dashboard/agent-chat/page'));
const AgentConfigPage = lazy(() => import('./pages/dashboard/agent-config/page'));
const AgentSkillsPage = lazy(() => import('./pages/dashboard/agent-skills/page'));
const AgentHooksPage = lazy(() => import('./pages/dashboard/agent-hooks/page'));
const AgentScheduledTasksPage = lazy(() => import('./pages/dashboard/agent-scheduled-tasks/page'));
const BackgroundTasksPage = lazy(() => import('./pages/dashboard/background-tasks/page'));
const EvalPage = lazy(() => import('./pages/dashboard/eval/page'));
const MetricsPage = lazy(() => import('./pages/dashboard/metrics/page'));
const MetricsModuleDetail = lazy(() => import('./pages/dashboard/metrics/ModuleDetail'));
const MetricsReportsPage = lazy(() => import('./pages/dashboard/metrics/ReportsPage'));
const MetricsQuarterlyPage = lazy(() => import('./pages/dashboard/metrics/QuarterlyPage'));
const MetricsModulesPage = lazy(() => import('./pages/dashboard/metrics/ModulesPage'));
const MetricsAlertsPage = lazy(() => import('./pages/dashboard/metrics/AlertsPage'));
const IntroPage = lazy(() => import('./pages/intro/page'));

// Competitor Intelligence + User Research pages — gated by license sub-flags
// via <FeatureGate> below.
const InstructorCandidatesPage = lazy(() => import('./pages/dashboard/verticals/education/instructor-candidates'));
const CompetitorCoursesPage = lazy(() => import('./pages/dashboard/verticals/education/competitor-courses'));
const ResearchSessionsPage = lazy(() => import('./pages/dashboard/verticals/education/research-sessions'));
const TrackedKeywordsPage = lazy(() => import('./pages/dashboard/verticals/education/tracked-keywords'));
const CompetitorIntelligenceConfigsPage = lazy(
  () => import('./pages/dashboard/verticals/education/configs'),
);

// Workspace & Tenant Portal
const WorkspacePage = lazy(() => import('./pages/workspace/page'));
const TenantPortalLayout = lazy(() => import('./pages/tenant-portal/layout'));
const TenantDashboard = lazy(() => import('./pages/tenant-portal/dashboard/page'));
const TenantSettings = lazy(() => import('./pages/tenant-portal/settings/page'));
const TenantConversations = lazy(() => import('./pages/tenant-portal/conversations/page'));
const TenantConversationDetail = lazy(() => import('./pages/tenant-portal/conversations/[convId]/page'));
const TenantEndUsers = lazy(() => import('./pages/tenant-portal/end-users/page'));
const TenantEndUserDetail = lazy(() => import('./pages/tenant-portal/end-users/[userId]/page'));
const TenantMembers = lazy(() => import('./pages/tenant-portal/members/page'));
const TenantKnowledgeBase = lazy(() => import('./pages/tenant-portal/knowledge-base/page'));
const TenantStorageSources = lazy(() => import('./pages/tenant-portal/storage-sources/page'));
const TenantStorageSourceDetail = lazy(() => import('./pages/tenant-portal/storage-sources/[sourceId]/page'));
const TenantTemplates = lazy(() => import('./pages/tenant-portal/templates/page'));

// Public WebChat — v1 + v2 selectable via VITE_WEBCHAT_DESIGN_VERSION
// (default 'v2'; set to 'v1' to roll back to the Figma-pre-redesign UI).
const WebChatPage = lazy(() =>
  import.meta.env.VITE_WEBCHAT_DESIGN_VERSION === 'v1'
    ? import('./pages/chat/page')
    : import('./pages/chat/v2/page')
);

// PR8 Batch 2 — anonymous auth-flow pages
const FindWorkspacePage = lazy(() => import('./pages/find-workspace/page'));
const InviteAcceptPage = lazy(() => import('./pages/invite/accept/page'));

// PR10 Task 4 — cross-subdomain handoff landing page
const HandoffPage = lazy(() => import('./pages/auth/handoff/page'));

// Loading 組件
const PageLoader = () => (
  <div style={{
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: '100vh'
  }}>
    <Spin size="large" />
  </div>
);

// 包裝組件以支持 Suspense
const withSuspense = (Component: React.LazyExoticComponent<any>) => {
  return (
    <Suspense fallback={<PageLoader />}>
      <Component />
    </Suspense>
  );
};

// 檢查 token 是否有效（基本檢查）
const isTokenValid = (token: string | null): boolean => {
  if (!token) return false;

  try {
    // 檢查 token 格式（JWT 格式：xxx.yyy.zzz）
    const parts = token.split('.');
    if (parts.length !== 3) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      return false;
    }

    // 解碼 payload 檢查過期時間
    const payload = JSON.parse(atob(parts[1]));
    const currentTime = Math.floor(Date.now() / 1000);

    if (payload.exp && payload.exp < currentTime) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      return false;
    }

    return true;
  } catch {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    return false;
  }
};

// 路由保護組件
const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const token = localStorage.getItem('token');
  const isValid = isTokenValid(token);

  if (!isValid) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

// 公開路由（已登入用戶會被重定向）
const PublicRoute = ({ children }: { children: React.ReactNode }) => {
  const token = localStorage.getItem('token');
  const isValid = isTokenValid(token);

  if (isValid) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};

// Root redirect - decides where to send users based on auth and intro status
const RootRedirect = () => {
  const token = localStorage.getItem('token');
  const isValid = isTokenValid(token);
  const hasSeenIntro = localStorage.getItem('hasSeenIntro') === 'true';

  if (isValid) {
    // User is logged in, go to workspace selector
    return <Navigate to="/workspace" replace />;
  }

  if (hasSeenIntro) {
    // User has seen intro, go to login
    return <Navigate to="/login" replace />;
  }

  // New visitor, show intro video
  return <Navigate to="/intro" replace />;
};

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootRedirect />,
  },
  {
    path: '/intro',
    element: withSuspense(IntroPage),
  },
  {
    path: '/login',
    element: <PublicRoute>{withSuspense(LoginPage)}</PublicRoute>,
  },
  {
    path: '/signup',
    element: <PublicRoute>{withSuspense(SignupPage)}</PublicRoute>,
  },
  {
    path: '/chat/:tenantSlug',
    element: withSuspense(WebChatPage),
  },
  // PR8 Batch 2 — anonymous auth flows. Not wrapped in PublicRoute because
  // an already-authed user may legitimately click an invite for a different
  // tenant, or look up workspaces for another email.
  {
    path: '/find-workspace',
    element: withSuspense(FindWorkspacePage),
  },
  {
    path: '/invite/accept',
    element: withSuspense(InviteAcceptPage),
  },
  // PR10 Task 4 — cross-subdomain handoff landing page. Not wrapped in
  // PublicRoute for the same reason as /find-workspace and /invite/accept:
  // an already-authed user from the apex IS the typical caller — they need
  // the exchange to run BEFORE any redirect to /dashboard.
  {
    path: '/auth/handoff',
    element: withSuspense(HandoffPage),
  },
  {
    path: '/workspace',
    element: <ProtectedRoute>{withSuspense(WorkspacePage)}</ProtectedRoute>,
  },
  {
    path: '/tenant-portal',
    element: <ProtectedRoute>{withSuspense(TenantPortalLayout)}</ProtectedRoute>,
    children: [
      { index: true, element: withSuspense(TenantDashboard) },
      { path: 'settings', element: withSuspense(TenantSettings) },
      { path: 'conversations', element: withSuspense(TenantConversations) },
      { path: 'conversations/:convId', element: withSuspense(TenantConversationDetail) },
      { path: 'end-users', element: withSuspense(TenantEndUsers) },
      { path: 'end-users/:userId', element: withSuspense(TenantEndUserDetail) },
      { path: 'members', element: withSuspense(TenantMembers) },
      { path: 'knowledge-base', element: withSuspense(TenantKnowledgeBase) },
      { path: 'storage-sources', element: withSuspense(TenantStorageSources) },
      { path: 'storage-sources/:sourceId', element: withSuspense(TenantStorageSourceDetail) },
      { path: 'templates', element: withSuspense(TenantTemplates) },
    ],
  },
  {
    path: '/dashboard',
    element: <ProtectedRoute>{withSuspense(DashboardLayout)}</ProtectedRoute>,
    children: [
      {
        index: true,
        element: withSuspense(DashboardPage),
      },
      {
        path: 'workflows',
        element: withSuspense(WorkflowsPage),
      },
      {
        path: 'workflows/create',
        element: withSuspense(WorkflowCreatePage),
      },
      {
        path: 'workflows/:id',
        element: withSuspense(WorkflowDetailPage),
      },
      {
        path: 'workflows/:id/execute',
        element: withSuspense(WorkflowExecutePage),
      },
      {
        path: 'executions',
        element: withSuspense(ExecutionsPage),
      },
      {
        path: 'executions/:id',
        element: withSuspense(ExecutionDetailPage),
      },
      {
        path: 'analytics-usage',
        element: withSuspense(AnalyticsUsagePage),
      },
      {
        path: 'users',
        element: withSuspense(UsersPage),
      },
      {
        path: 'users/create',
        element: withSuspense(UserCreatePage),
      },
      {
        path: 'users/:id',
        element: withSuspense(UserDetailPage),
      },
      // Platform-admin Tenants (PR7) — visibility gated in sidebar by JWT tenantScope.
      {
        path: 'tenants',
        element: withSuspense(TenantsListPage),
      },
      {
        path: 'tenants/new',
        element: withSuspense(TenantsNewPage),
      },
      {
        path: 'tenants/:id',
        element: withSuspense(TenantsDetailPage),
      },
      {
        path: 'profile',
        element: withSuspense(ProfilePage),
      },
      {
        path: 'settings',
        element: withSuspense(SettingsPage),
      },
      {
        path: 'settings/preferences',
        element: withSuspense(PreferencesPage),
      },
      {
        path: 'settings/license',
        element: withSuspense(LicenseSettingsPage),
      },
      // T1b — Platform admin cross-tenant License 管理（apex host + platform
      // admin only；page guards itself when accessed from a tenant subdomain）
      {
        path: 'license-admin',
        element: withSuspense(LicenseAdminPage),
      },
      {
        path: 'permissions',
        element: withSuspense(PermissionsPage),
      },
      {
        path: 'database',
        element: withSuspense(DatabasePage),
      },
      {
        path: 'llm-configs',
        element: withSuspense(LlmConfigsPage),
      },
      {
        path: 'embedding-configs',
        element: withSuspense(EmbeddingConfigsPage),
      },
      {
        path: 'chat-logs',
        element: withSuspense(ChatLogsPage),
      },
      {
        path: 'query-cache',
        element: withSuspense(QueryCachePage),
      },
      {
        path: 'scheduled-tasks',
        element: withSuspense(ScheduledTasksPage),
      },
      {
        path: 'monitoring',
        element: withSuspense(MonitoringPage),
      },
      {
        path: 'monitoring/:id',
        element: withSuspense(MonitoringDetailPage),
      },
      {
        path: 'webhooks',
        element: withSuspense(WebhooksPage),
      },
      {
        path: 'knowledge',
        element: <Navigate to="/dashboard/documents?tab=knowledge" replace />,
      },
      {
        path: 'knowledge/:id',
        element: withSuspense(KnowledgeDetailPage),
      },
      {
        path: 'customer360',
        element: withSuspense(Customer360Page),
      },
      {
        path: 'customer360/config',
        element: withSuspense(Customer360ConfigPage),
      },
      {
        path: 'debug',
        element: withSuspense(DebugPage),
      },
      {
        path: 'chat',
        element: withSuspense(ChatPage),
      },
      {
        path: 'insights',
        element: withSuspense(InsightsPage),
      },
      {
        path: 'admin/privacy',
        element: withSuspense(PrivacyAuditPage),
      },
      {
        path: 'admin/kb-observability',
        element: withSuspense(KbObservabilityPage),
      },
      {
        path: 'admin/intent-routing',
        element: withSuspense(IntentRoutingAdminPage),
      },
      {
        path: 'admin/kb-retrieval-config',
        element: withSuspense(KbRetrievalConfigPage),
      },
      {
        // Phase 2 D4 — Tutor image admin (Item #6 PR-B).
        path: 'admin/tutor-images',
        element: withSuspense(TutorImagesAdminPage),
      },
      {
        // Phase 2 Lane D — Tenant Usage & Quota dashboard.
        path: 'admin/tenant-usage',
        element: withSuspense(TenantUsagePage),
      },
      {
        // Phase 3 Lane E — Agent Turns list (Spec §2.5 admin debt).
        path: 'admin/agent-turns',
        element: withSuspense(AgentTurnsListPage),
      },
      {
        // Phase 3 Lane E — Agent Turn detail (LlmCallLog + ToolCallLog).
        path: 'admin/agent-turns/:id',
        element: withSuspense(AgentTurnDetailPage),
      },
      {
        // Phase 3 Lane E — System Resilience (platform_admin only;
        // page-level role check + server-side 403 for tenant_admin).
        path: 'admin/system-resilience',
        element: withSuspense(SystemResiliencePage),
      },
      {
        path: 'memory',
        element: withSuspense(MemoryPage),
      },
      {
        path: 'memory/unclassified',
        element: withSuspense(UnclassifiedMemoryPage),
      },
      {
        path: 'memory/stale-dated',
        element: withSuspense(StaleDatedMemoryPage),
      },
      {
        path: 'action-audit',
        element: withSuspense(ActionAuditPage),
      },
      {
        path: 'documents',
        element: withSuspense(DocumentsPage),
      },
      {
        path: 'kyc',
        element: withSuspense(KycPage),
      },
      {
        path: 'vector-maintenance',
        element: withSuspense(VectorMaintenancePage),
      },
      {
        path: 'insightvex',
        element: withSuspense(InsightVexPage),
      },
      {
        path: 'listenme/settings',
        element: withSuspense(ListenmeSettingsPage),
      },
      {
        path: 'listenme/tasks',
        element: withSuspense(ListenmeTasksPage),
      },
      {
        path: 'listenme/feedback',
        element: withSuspense(ListenmeFeedbackPage),
      },
      // LTC (Long-Term Care) Industry Pack — Epic 2 Task 2.8.
      // Server-side gate: requireTenantIndustry(['long_term_care']) +
      // requireTenantAdminOrPlatform. The route is mounted for all dashboard
      // users; non-LTC tenants will see a 403 if they navigate manually.
      {
        path: 'ltc/residents',
        element: withSuspense(LtcResidentsPage),
      },
      // LTC Epic 5 Tasks 5.7e + 5.7f — single-resident detail page that hosts
      // the family-binding QR mint surface. Sub-route under `ltc/residents`
      // to avoid colliding with the list page's flat path.
      {
        path: 'ltc/residents/detail/:id',
        element: withSuspense(LtcResidentDetailPage),
      },
      {
        path: 'ltc/incidents',
        element: withSuspense(LtcIncidentsPage),
      },
      {
        path: 'ltc/high-stress',
        element: withSuspense(LtcHighStressPage),
      },
      {
        path: 'ltc/interviews',
        element: withSuspense(LtcInterviewsPage),
      },
      {
        path: 'channelvex',
        element: withSuspense(ChannelVexPage),
      },
      {
        path: 'channelvex/:id',
        element: withSuspense(ChannelVexDetailPage),
      },
      {
        path: 'channelvex/:id/conversations/:convId',
        element: withSuspense(ChannelVexConversationPage),
      },
      {
        path: 'channelvex/:tenantId/voice',
        element: withSuspense(VoiceConfigPage),
      },
      // Education Industry Pack — Tutor (Lane G G2). Admin-facing tenant
      // settings + read-only student preferences list. Industry gating is
      // enforced server-side by `requireTenantIndustry(['education'])` on the
      // PUT endpoint; the page renders for any channelvex-licensed tenant
      // and surfaces a banner when industry !== 'education'.
      {
        // Tabbed page hosts both Settings and Student Preferences. URL state
        // via ?tab=settings|students; default settings.
        path: 'channelvex/education-tutor',
        element: withSuspense(TutorPage),
      },
      {
        // Legacy deep-link → redirect to ?tab=students so external
        // bookmarks still land on the right tab.
        path: 'channelvex/education-tutor/students',
        element: <Navigate to="/dashboard/channelvex/education-tutor?tab=students" replace />,
      },
      {
        path: 'messaging',
        element: withSuspense(MessagingPage),
      },
      {
        path: 'agent-chat',
        element: withSuspense(AgentChatPage),
      },
      {
        path: 'agent-config',
        element: withSuspense(AgentConfigPage),
      },
      {
        path: 'agent-skills',
        element: withSuspense(AgentSkillsPage),
      },
      {
        path: 'agent-hooks',
        element: withSuspense(AgentHooksPage),
      },
      {
        path: 'agent-scheduled-tasks',
        element: withSuspense(AgentScheduledTasksPage),
      },
      {
        path: 'background-tasks',
        element: withSuspense(BackgroundTasksPage),
      },
      {
        path: 'eval',
        element: withSuspense(EvalPage),
      },
      { path: 'metrics', element: withSuspense(MetricsPage) },
      { path: 'metrics/module/:name', element: withSuspense(MetricsModuleDetail) },
      { path: 'metrics/reports', element: withSuspense(MetricsReportsPage) },
      { path: 'metrics/quarterly', element: withSuspense(MetricsQuarterlyPage) },
      { path: 'metrics/modules', element: withSuspense(MetricsModulesPage) },
      { path: 'metrics/alerts', element: withSuspense(MetricsAlertsPage) },
      // Competitor Intelligence (license sub-flags) + User Research
      {
        path: 'competitor-intelligence/tracked-keywords',
        element: (
          <FeatureGate feature="competitor_intelligence.tracked_keywords">
            {withSuspense(TrackedKeywordsPage)}
          </FeatureGate>
        ),
      },
      {
        path: 'competitor-intelligence/competitor-courses',
        element: (
          <FeatureGate feature="competitor_intelligence.competitor_courses">
            {withSuspense(CompetitorCoursesPage)}
          </FeatureGate>
        ),
      },
      {
        path: 'competitor-intelligence/instructor-candidates',
        element: (
          <FeatureGate feature="competitor_intelligence.instructor_discovery">
            {withSuspense(InstructorCandidatesPage)}
          </FeatureGate>
        ),
      },
      {
        path: 'competitor-intelligence/configs',
        element: (
          <FeatureGate feature="competitor_intelligence.tracked_keywords">
            {withSuspense(CompetitorIntelligenceConfigsPage)}
          </FeatureGate>
        ),
      },
      {
        path: 'user-research/sessions',
        element: (
          <FeatureGate feature="user_research">
            {withSuspense(ResearchSessionsPage)}
          </FeatureGate>
        ),
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/dashboard" replace />,
  },
]);

export default router;
