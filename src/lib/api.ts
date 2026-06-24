import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 120000, // 2 min — must stay under Cloudflare's 100s proxy timeout with headroom
});

// Request interceptor — attaches the JWT bearer token + (for tenant-portal
// routes) the workspace tenant id derived from the current hostname.
//
// History: PR8 (multi-tenant cutover) removed the `X-Workspace-Tenant-Id`
// header because the server began resolving tenant from the `Host` header.
// That's correct for routes under `/api/v1/*` which run through the global
// `resolveTenantFromHost` middleware, but `/api/v1/tenant-portal/*` still
// gates on `requireTenantAccess` (`server/src/lib/channelvex/tenant-portal-middleware.ts`)
// which only reads from the explicit header. Without it, every tenant-portal
// page 400s as soon as it tries to fetch data.
//
// Restore the header for tenant-portal routes only, deriving the tenantId
// from the current hostname (same source the server uses for cross-checking,
// so they can't drift). The host's first label IS the tenant subdomain (e.g.
// `hahow.insightvex-demo.boxverse.ai` → `hahow`).
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (config.url?.includes('/tenant-portal/')) {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      const firstLabel = host.split('.')[0];
      if (firstLabel && firstLabel !== 'localhost' && firstLabel !== '127') {
        config.headers['X-Workspace-Tenant-Id'] = firstLabel;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// 添加響應攔截器
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    // 處理 401 未授權錯誤
    if (error.response?.status === 401) {
      // Don't redirect on public pages (chat, login, signup, intro) or
      // pages with their own 401-handling UI (handoff shows a retry card).
      const publicPaths = ['/chat/', '/login', '/signup', '/intro', '/auth/handoff'];
      const isPublicPage = publicPaths.some(p => window.location.pathname.startsWith(p));
      if (!isPublicPage) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;

// API 方法封裝

// 認證相關
export const authApi = {
  signin: (email: string, password: string) =>
    api.post('/auth/signin', { email, password }),

  signup: (email: string, password: string, name: string) =>
    api.post('/auth/signup', { email, password, name }),

  getMe: () => api.get('/auth/me'),

  // PR8 Task 8.4 — find-workspace by email (anonymous, enumeration-resistant)
  findWorkspace: (email: string) =>
    api.post('/auth/find-workspace', { email }),

  // PR8 Task 8.5 — accept invitation (anonymous, token-based)
  acceptInvitation: (token: string, password: string, name?: string) =>
    api.post('/auth/invitations/accept', {
      token,
      password,
      ...(name ? { name } : {}),
    }),

  // PR10 — cross-subdomain workspace handoff.
  // `requestWorkspaceHandoff` is called from the apex `/workspace` page (Task 5);
  // `exchangeHandoff` is called from the `/auth/handoff` landing page (Task 4)
  // after the browser navigates to `<sub>.<apex>/auth/handoff#token=...`.
  requestWorkspaceHandoff: (targetSubdomain: string) =>
    api.post('/v1/auth/workspace-handoff', { targetSubdomain }),
  exchangeHandoff: (token: string) =>
    api.post('/auth/handoff/exchange', { token }),
};

export const meApi = {
  getProfile: () => api.get('/v1/me'),
  getTenants: () => api.get('/v1/me/tenants'),
};

// Workflow type
export interface Workflow {
  id: string;
  name: string;
  description?: string;
  flowiseId: string;
  type?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  privacyMode?: string;
  dataSensitivity?: string;
  databaseConnectionId?: string;
  hasDatabaseConnection?: boolean;
  /** Admin-editable Markdown rules injected into the agent system prompt as a cacheable <system-reminder>. */
  rulesMarkdown?: string | null;
}

// 工作流相關
export const workflowApi = {
  getAll: () => api.get('/workflows'),

  getById: (id: string) => api.get(`/workflows/${id}`),

  // Execute workflow with optional mode: 'normal' (default) or 'engineer'
  execute: (id: string, question: string, mode: 'normal' | 'engineer' = 'normal') =>
    api.post(`/workflows/${id}/execute`, { question, mode }),

  getPermissions: (id: string) => api.get(`/workflows/${id}/permissions`),

  updatePermissions: (id: string, permissions: any) =>
    api.put(`/workflows/${id}/permissions`, permissions),

  // Update workflow including engineer mode settings and LLM config
  update: (id: string, data: {
    name?: string;
    description?: string;
    category?: string;
    department?: string;
    isActive?: boolean;
    engineerModeFlowId?: string | null;
    engineerModeEnabled?: boolean;
    llmConfigId?: string | null;
    llmPreProcessEnabled?: boolean;
    llmPreProcessPrompt?: string | null;
    // Workflow Rules (admin-editable Markdown, injected as cacheable system-reminder)
    rulesMarkdown?: string | null;
    // Native Pipeline Engine
    runtimeMode?: string;
    nativePipeline?: string | null;
    nativeLlmConfig?: Record<string, string> | null;
  }) => api.put(`/workflows/${id}`, data),

  // Get paginated data for an agentic task
  getAgenticTaskData: (taskId: string, page: number = 1, pageSize: number = 100) =>
    api.get(`/workflows/agentic-task/${taskId}/data`, { params: { page, pageSize } }),

  acceptGuideline: (workflowId: string, data: {
    condition: string;
    action: string;
    actionPattern: string;
    actionExample: string;
    userQuestion: string;
    userAnswer: string;
    edited: boolean;
  }) => api.post(`/workflows/${workflowId}/accept-guideline`, data),
};

// 執行記錄相關
export const executionApi = {
  getAll: (params?: { page?: number; pageSize?: number; workflowId?: string; status?: string }) =>
    api.get('/executions', { params }),

  getById: (id: string) => api.get(`/executions/${id}`),
};

export interface SqlExecutionResult {
  rows: any[];
  count: number;
  total?: number;
  page?: number;
  pageSize?: number;
  fields?: string[];
  success?: boolean;
  data?: {
    rows: any[];
    count: number;
    total?: number;
    page?: number;
    pageSize?: number;
  };
}

export interface ExecutePaginatedSqlRequest {
  sql: string;
  connectionId?: string;
  workflowId?: string;
  page?: number;
  pageSize?: number;
}

export const sqlApi = {
  executePaginated: (data: ExecutePaginatedSqlRequest) =>
    api.post('/database-connections/execute-sql', data),
};

// 用戶相關
export const userApi = {
  getAll: () => api.get('/users'),

  getById: (id: string) => api.get(`/users/${id}`),

  create: (data: any) => api.post('/users', data),

  update: (id: string, data: any) => api.put(`/users/${id}`, data),

  delete: (id: string) => api.delete(`/users/${id}`),

  getRoles: (id: string) => api.get(`/users/${id}/roles`),

  updateRoles: (id: string, roleIds: string[]) =>
    api.put(`/users/${id}/roles`, { roleIds }),
};

// 分析數據相關
export const analyticsApi = {
  getDashboard: () => api.get('/analytics/dashboard'),
};

// 個人資料相關
export const profileApi = {
  get: () => api.get('/profile'),

  update: (data: any) => api.put('/profile', data),

  updateLocale: (locale: string) => api.patch('/profile/locale', { locale }),
};

// LLM 配置相關
// `provider` is a free-form string at the API layer — it can be any of the
// chat-LLM providers (`openai`, `anthropic`, `gemini`, `xai`, `ollama`) OR
// any voice provider (`deepgram`, `elevenlabs`, `qwen`, `edge`,
// `custom`/`ollama` via the openai-shape custom backends). The capability
// it's used for is determined by the form's `?capability=stt|tts|chat`
// query param, which filters the provider dropdown via
// `getProviders(kind)`. Bug #8 fix (2026-04-30).
export type LlmConfigKind = 'chat' | 'stt' | 'tts';
export interface LlmConfigData {
  id?: string;
  name: string;
  provider: string;
  apiKey?: string;
  baseUrl?: string;
  model: string;
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
  isGlobal?: boolean;
  isDefault?: boolean;
  // Vertex AI
  vertexaiEnabled?: boolean;
  vertexaiProject?: string;
  vertexaiLocation?: string;
  vertexaiCredentials?: string;
  // Embedding
  embeddingModel?: string;
  embeddingDimensions?: number;
  // Sigtron sidecar integration §2.8 — provider-specific extra body
  // (e.g. `chat_template_kwargs.enable_thinking=false` for vLLM/Sigtron)
  extraBody?: Record<string, unknown> | null;
}

export interface LlmProvider {
  provider: string;
  name: string;
  requiresApiKey: boolean;
  requiresBaseUrl: boolean;
  defaultBaseUrl?: string;
  defaultModels: string[];
  /** Bug #8 (2026-04-30): which capabilities this provider supports. */
  kinds: LlmConfigKind[];
}

export const llmConfigApi = {
  // Get all LLM configurations
  getAll: () => api.get('/llm-configs'),

  // Get supported providers — optional kind filter for STT/TTS forms.
  getProviders: (kind?: LlmConfigKind) =>
    api.get<LlmProvider[]>('/llm-configs/providers', { params: kind ? { kind } : undefined }),

  // Get global/default configurations
  getGlobal: () => api.get('/llm-configs/global'),

  // Get a specific configuration
  getById: (id: string) => api.get(`/llm-configs/${id}`),

  // Create a new configuration
  create: (data: LlmConfigData) => api.post('/llm-configs', data),

  // Update a configuration
  update: (id: string, data: Partial<LlmConfigData>) => api.put(`/llm-configs/${id}`, data),

  // Delete a configuration
  delete: (id: string) => api.delete(`/llm-configs/${id}`),

  // Test a saved configuration
  test: (id: string) => api.post(`/llm-configs/${id}/test`),

  // Test configuration without saving
  testNew: (data: Partial<LlmConfigData>) => api.post('/llm-configs/test', data),

  // List available models for a configuration
  getModels: (id: string) => api.get<string[]>(`/llm-configs/${id}/models`),
};

// Embedding Config API
export interface EmbeddingConfigData {
  id?: string;
  name: string;
  provider: 'gemini' | 'openai' | 'ollama' | 'custom';
  apiKey?: string;
  baseUrl?: string;
  model: string;
  dimensions?: number;
  vertexaiEnabled?: boolean;
  vertexaiProject?: string;
  vertexaiLocation?: string;
  vertexaiCredentials?: string;
  isDefault?: boolean;
}

export interface EmbeddingModelOption {
  model: string;
  dimensions: number;
  description: string;
}

export interface EmbeddingProvider {
  provider: string;
  name: string;
  requiresApiKey: boolean;
  requiresBaseUrl: boolean;
  defaultBaseUrl?: string;
  defaultModels: EmbeddingModelOption[];
  defaultDimensions: number;
}

export const embeddingConfigApi = {
  getAll: () => api.get('/embedding-configs'),
  getProviders: () => api.get<EmbeddingProvider[]>('/embedding-configs/providers'),
  getById: (id: string) => api.get(`/embedding-configs/${id}`),
  create: (data: EmbeddingConfigData) => api.post('/embedding-configs', data),
  update: (id: string, data: Partial<EmbeddingConfigData>) => api.put(`/embedding-configs/${id}`, data),
  delete: (id: string) => api.delete(`/embedding-configs/${id}`),
  test: (id: string) => api.post(`/embedding-configs/${id}/test`),
  testNew: (data: Partial<EmbeddingConfigData>) => api.post('/embedding-configs/test', data),
};

// Database Connections API
export interface DatabaseConnectionData {
  id: string;
  name: string;
  type: string;
  host: string;
  port: number;
  database: string;
  username: string;
  isDefault: boolean;
  isActive: boolean;
  isPlatformManaged?: boolean;
  allowedTenants?: Array<{ id: string }>;
  createdAt: string;
  updatedAt: string;
}

export const databaseConnectionsApi = {
  getAll: () => api.get<{ success: boolean; data: DatabaseConnectionData[] }>('/database-connections'),
  getAttachable: (tenantId: string) =>
    api.get<{ success: boolean; data: DatabaseConnectionData[] }>('/database-connections', {
      params: { attachable: true, tenantId },
    }),
  getById: (id: string) => api.get<{ success: boolean; data: DatabaseConnectionData }>(`/database-connections/${id}`),
};

// Schema Introspection Types
export interface TableInfo {
  tableSchema: string;
  tableName: string;
  fullName: string;
}

export interface ColumnInfo {
  columnName: string;
  dataType: string;
  maxLength: number | null;
  numericPrecision: number | null;
  numericScale: number | null;
  isNullable: boolean;
  defaultValue: string | null;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  ordinalPosition: number;
  columnComment?: string;
}

export interface SelectedColumn {
  tableName: string;
  tableSchema?: string;
  columnName: string;
  dataType: string;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  isNullable: boolean;
}

export const schemaApi = {
  // Get all tables for a database connection
  getTables: (connectionId: string) =>
    api.get<{ success: boolean; data: TableInfo[] }>(`/database-connections/${connectionId}/tables`),

  // Get columns for a specific table
  getColumns: (connectionId: string, tableName: string, schema?: string) =>
    api.get<{ success: boolean; data: ColumnInfo[] }>(
      `/database-connections/${connectionId}/tables/${encodeURIComponent(tableName)}/columns`,
      { params: schema ? { schema } : {} }
    ),
};

// Chat Logs API
export interface ChatLog {
  id: string;
  executionId: string;
  role: 'user' | 'assistant' | 'system' | 'llm_preprocess';
  content: string;
  provider?: string;
  model?: string;
  // P1 Lane D (2026-05-19): legacy `tokenCount` replaced by the four
  // cost-observability columns. All four are nullable — rows logged before
  // Lane D shipped will have NULL values.
  promptTokens?: number;
  completionTokens?: number;
  cachedTokens?: number;
  costUsd?: number;
  latencyMs?: number;
  createdAt: string;
}

export interface ChatLogsResponse {
  data: ChatLog[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface ChatLogStats {
  totalLogs: number;
  logsByRole: Record<string, number>;
  logsByProvider: Record<string, number>;
  averageLatencyMs: number;
  totalTokens: number;
}

export const chatLogsApi = {
  // Get all chat logs with pagination and filtering
  getAll: (params?: {
    page?: number;
    pageSize?: number;
    workflowId?: string;
    executionId?: string;
    role?: string;
    startDate?: string;
    endDate?: string;
  }) => api.get<ChatLogsResponse>('/chat-logs', { params }),

  // Get all chat logs for a specific execution
  getByExecution: (executionId: string) =>
    api.get(`/chat-logs/execution/${executionId}`),

  // Get chat history for a workflow (grouped by execution)
  getByWorkflow: (workflowId: string, params?: { page?: number; pageSize?: number }) =>
    api.get(`/chat-logs/workflow/${workflowId}`, { params }),

  // Get chat log statistics
  getStats: (params?: { workflowId?: string; startDate?: string; endDate?: string }) =>
    api.get<ChatLogStats>('/chat-logs/stats', { params }),

  // Get a specific chat log entry
  getById: (id: string) => api.get<ChatLog>(`/chat-logs/${id}`),
};

// Query Cache Types
export interface QueryCache {
  id: string;
  workflowId: string;
  workflowName?: string;
  taskQuery: string;
  taskQueryHash: string;
  sql: string;
  sourceExecutionId: string;
  sourceTaskId: string;
  hitCount: number;
  lastHitAt: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QueryCacheStats {
  totalCaches: number;
  totalHits: number;
  topCaches: Array<{
    id: string;
    taskQuery: string;
    hitCount: number;
    workflowId: string;
  }>;
}

export interface QueryCacheResponse {
  data: QueryCache[];
  total: number;
  limit: number;
  offset: number;
}

export const queryCacheApi = {
  // Get all cache entries with pagination
  getAll: (params?: { workflowId?: string; limit?: number; offset?: number }) =>
    api.get<QueryCacheResponse>('/assistant-query-cache', { params }),

  // Get cache statistics
  getStats: (params?: { workflowId?: string }) =>
    api.get<QueryCacheStats>('/assistant-query-cache/stats', { params }),

  // Get a specific cache entry
  getById: (id: string) => api.get<QueryCache>(`/assistant-query-cache/${id}`),

  // Delete (deactivate) a cache entry
  delete: (id: string) => api.delete(`/assistant-query-cache/${id}`),

  // Clear all cache for a workflow
  clearWorkflowCache: (workflowId: string) =>
    api.delete(`/assistant-query-cache/workflow/${workflowId}`),

  // Clear all cache entries
  clearAll: () => api.delete('/assistant-query-cache/all'),

  // Toggle cache entry active status
  toggle: (id: string) => api.put(`/assistant-query-cache/${id}/toggle`),
};

// Scheduled Tasks Types
export interface ScheduledTask {
  id: string;
  name: string;
  description?: string;
  taskQuery: string;
  sql: string;
  workflowId: string;
  workflow?: { id: string; name: string };
  cronExpression: string;
  timezone: string;
  repeatType: 'once' | 'daily' | 'weekly' | 'monthly' | 'custom';
  repeatConfig?: string;
  isActive: boolean;
  nextRunAt: string | null;
  lastRunAt: string | null;
  lastRunStatus: string | null;
  lastRunError: string | null;
  lastRunResult: string | null;
  runCount: number;
  // Email notification settings
  emailEnabled: boolean;
  emailRecipients: string | null;
  emailOnSuccess: boolean;
  emailOnFailure: boolean;
  createdById: string;
  createdBy?: { id: string; name: string; email: string };
  createdAt: string;
  updatedAt: string;
  _count?: { executions: number };
}

export interface ScheduledTaskExecution {
  id: string;
  scheduledTaskId: string;
  status: 'pending' | 'running' | 'success' | 'failed';
  result?: string;
  rowCount?: number;
  error?: string;
  executionTime?: number;
  startedAt: string;
  completedAt?: string;
}

export interface CreateScheduledTaskData {
  name: string;
  description?: string;
  taskQuery: string;
  sql: string;
  workflowId: string;
  repeatType?: 'once' | 'daily' | 'weekly' | 'monthly';
  hour?: number;
  minute?: number;
  timezone?: string;
  dayOfWeek?: number;
  dayOfMonth?: number;
  isActive?: boolean;
  // Email notification settings
  emailEnabled?: boolean;
  emailRecipients?: string[];
  emailOnSuccess?: boolean;
  emailOnFailure?: boolean;
}

export const scheduledTasksApi = {
  // Get all scheduled tasks
  getAll: (params?: { workflowId?: string; isActive?: boolean }) =>
    api.get<{ data: ScheduledTask[] }>('/scheduled-tasks', { params }),

  // Get a specific scheduled task
  getById: (id: string) => api.get<ScheduledTask>('/scheduled-tasks/' + id),

  // Create a new scheduled task
  create: (data: CreateScheduledTaskData) =>
    api.post<ScheduledTask>('/scheduled-tasks', data),

  // Update a scheduled task
  update: (id: string, data: Partial<CreateScheduledTaskData>) =>
    api.put<ScheduledTask>('/scheduled-tasks/' + id, data),

  // Toggle scheduled task active status
  toggle: (id: string) => api.put<ScheduledTask>('/scheduled-tasks/' + id + '/toggle'),

  // Delete a scheduled task
  delete: (id: string) => api.delete('/scheduled-tasks/' + id),

  // Manually run a scheduled task
  run: (id: string) => api.post('/scheduled-tasks/' + id + '/run'),

  // Get execution history for a scheduled task
  getExecutions: (id: string, params?: { limit?: number; offset?: number }) =>
    api.get<{ data: ScheduledTaskExecution[]; total: number }>('/scheduled-tasks/' + id + '/executions', { params }),
};

// AI Monitoring Types
export interface AiMonitoringConfig {
  id: string;
  userId: string;
  name: string;
  originalQuestion: string;
  sourceConversationId?: string;
  sqlQuery: string;
  timeRangeType: string;
  dynamicTimeWindow?: string; // Dynamic time window setting
  scheduleType: string; // hourly | daily | weekly
  scheduleConfig: string; // JSON
  aiFeatures: string; // JSON
  notificationChannels: string; // JSON
  notificationRecipients: string; // JSON
  alertSeverityThreshold: string;
  workflowId?: string;
  databaseConnectionId?: string;
  llmConfigId?: string;
  useDefaultLlm: boolean;
  useKnowledgeRca?: boolean; // Knowledge-enhanced RCA
  status: string; // active | paused | disabled
  lastExecutedAt?: string;
  createdAt: string;
  updatedAt: string;
  // Relations
  workflow?: { id: string; name: string };
  databaseConnection?: { id: string; name: string };
  llmConfig?: { id: string; name: string };
  _count?: { executions: number; anomalies: number };
}

export interface MonitoringExecution {
  id: string;
  configId: string;
  executedAt: string;
  status: string; // running | success | failed
  executionTimeMs?: number;
  rowCount?: number;
  executedSql?: string;       // The actual SQL executed (with time window transformation)
  queryData?: any[];          // Sample query data (first 100 rows)
  resultSummary?: string;
  aiAnalysis?: string;
  errorMessage?: string;
  createdAt: string;
}

export interface AnomalyDetail {
  id: string;
  executionId: string;
  configId: string;
  metricName: string;
  currentValue?: number;
  expectedValue?: number;  // Deprecated: midpoint
  expectedRange?: [number, number];  // [min, max] range
  anomalyScore?: number;
  severity: string; // low | medium | high | critical
  anomalyType?: string;
  description?: string;
  diagnosisResult?: string;
  createdAt: string;
  execution?: {
    id: string;
    executedAt: string;
    aiAnalysis?: any;
  };
}

export interface CreateMonitorPayload {
  conversationId?: string;
  originalQuestion: string;
  sqlQuery: string;
  name: string;
  workflowId?: string;
  databaseConnectionId?: string;
  schedule: {
    type: 'hourly' | 'daily' | 'weekly';
    hour?: number;
    minute?: number;
    dayOfWeek?: number;
  };
  aiFeatures: {
    anomalyDetection: boolean;
    trendPrediction: boolean;
    rootCauseAnalysis: boolean;
    actionRecommendation: boolean;
  };
  notifications: {
    channels: string[];
    recipients: {
      emails: string[];
      slackChannels: string[];
    };
    severityThreshold: 'low' | 'medium' | 'high' | 'critical';
  };
  llmConfigId?: string;
  useDefaultLlm?: boolean;
  dynamicTimeWindow?: DynamicTimeWindow; // Dynamic time window for SQL transformation
  useKnowledgeRca?: boolean;
}

// Generate SQL from Question Response
export interface GenerateSqlResponse {
  success: boolean;
  data: {
    sqlQuery: string;
    originalQuestion: string;
    timeRangeInfo: TimeRangeInfo;
    workflowId: string;
    workflowName: string;
  };
}

// Create Monitor with Question Payload
export interface CreateMonitorWithQuestionPayload {
  mode: 'question' | 'sql';
  // For question mode
  workflowId?: string;
  question?: string;
  // For SQL mode (or to override generated SQL)
  sqlQuery?: string;
  // Common fields
  name: string;
  databaseConnectionId?: string;
  schedule: {
    type: 'hourly' | 'daily' | 'weekly';
    hour?: number;
    minute?: number;
    dayOfWeek?: number;
  };
  aiFeatures: {
    anomalyDetection: boolean;
    trendPrediction: boolean;
    rootCauseAnalysis: boolean;
    actionRecommendation: boolean;
  };
  notifications: {
    channels: string[];
    recipients: {
      emails: string[];
      slackChannels: string[];
    };
    severityThreshold: 'low' | 'medium' | 'high' | 'critical';
  };
  llmConfigId?: string;
  useDefaultLlm?: boolean;
  dynamicTimeWindow?: DynamicTimeWindow;
  useKnowledgeRca?: boolean;
}

export interface MonitoringListResponse {
  data: {
    monitors: Array<AiMonitoringConfig & {
      executionCount: number;
      anomalyCount: number;
      lastAnomalySeverity?: string;
    }>;
    total: number;
  };
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface MonitoringDetailResponse {
  data: {
    config: AiMonitoringConfig;
    recentExecutions: MonitoringExecution[];
    executionsPagination?: PaginationInfo;
    executionsStats?: {
      total: number;
      byStatus: Record<string, number>;
    };
    recentAnomalies: AnomalyDetail[];
    anomaliesPagination?: PaginationInfo;
    anomaliesStats?: {
      total: number;
      bySeverity: Record<string, number>;
    };
  };
}

// Time Range Detection Types
export type TimeRangeType = 'relative' | 'absolute' | 'mixed' | 'unknown';

export interface TimeRangeInfo {
  type: TimeRangeType;
  hasRelativePatterns: boolean;
  hasAbsolutePatterns: boolean;
  detectedPatterns: string[];
  warning?: string;
  warningDetails?: string[];
}

// Dynamic Time Window Types (includes both regex-based and AI-based options)
export type DynamicTimeWindow =
  | 'none'
  | 'today'
  | 'yesterday'
  | 'last_3_days'
  | 'last_7_days'
  | 'last_week'
  | 'this_week'
  | 'last_30_days'
  | 'last_month'
  | 'current_month'
  // AI-assisted transformation options
  | 'ai_last_7_days'
  | 'ai_last_14_days'
  | 'ai_last_30_days'
  | 'ai_last_3_months'
  | 'ai_last_6_months'
  | 'ai_last_12_months'
  | 'ai_current_month'
  | 'ai_last_month'
  | 'ai_current_quarter'
  | 'ai_last_quarter'
  | 'ai_ytd';

// AI Time Window Type (subset that requires AI transformation)
export type AiTimeWindow =
  | 'ai_last_7_days'
  | 'ai_last_14_days'
  | 'ai_last_30_days'
  | 'ai_last_3_months'
  | 'ai_last_6_months'
  | 'ai_last_12_months'
  | 'ai_current_month'
  | 'ai_last_month'
  | 'ai_current_quarter'
  | 'ai_last_quarter'
  | 'ai_ytd';

export interface TimeWindowConfig {
  label: { en: string; zh: string };
  description: { en: string; zh: string };
  recommended: ('hourly' | 'daily' | 'weekly')[];
  isAi?: boolean; // Flag to indicate this is an AI-based option
}

export type TimeWindowOptions = Record<DynamicTimeWindow, TimeWindowConfig>;

// Helper function to check if a time window is AI-based
export function isAiTimeWindow(timeWindow: string): timeWindow is AiTimeWindow {
  return timeWindow.startsWith('ai_');
}

export interface TransformedSqlPreview {
  originalPatterns: string[];
  transformedSql: string;
  hasChanges: boolean;
}

export interface AnalyzeSqlResponse {
  success: boolean;
  data: {
    timeRangeInfo: TimeRangeInfo;
    timeWindowOptions?: TimeWindowOptions;
    transformedSqlPreview?: TransformedSqlPreview;
  };
}

export interface PreviewSqlResponse {
  success: boolean;
  data: TransformedSqlPreview;
}

// AI SQL Preview Response
export interface AiPreviewSqlResponse {
  success: boolean;
  data: {
    originalSql: string;
    transformedSql: string;
    hasChanges: boolean;
    usedFallback: boolean;
    error?: string;
    timeWindow: AiTimeWindow;
    timeWindowLabel?: { en: string; zh: string };
  };
}

// Time Window Options Response
export interface TimeWindowOptionsResponse {
  success: boolean;
  data: {
    options: TimeWindowOptions;
    regularOptions: TimeWindowOptions;
    aiOptions: Record<AiTimeWindow, TimeWindowConfig>;
  };
}

export interface CreateMonitorResponse {
  success: boolean;
  data: {
    configId: string;
    message: string;
    nextExecutionAt: string;
    timeRangeInfo: {
      type: TimeRangeType;
      warning?: string;
      warningDetails?: string[];
    };
  };
}

export const monitoringApi = {
  // Analyze SQL for time range patterns (preview before creating monitor)
  analyzeSql: (sqlQuery: string, timeWindow?: DynamicTimeWindow) =>
    api.post<AnalyzeSqlResponse>('/monitoring/analyze-sql', { sqlQuery, timeWindow }),

  // Preview SQL transformation with a specific time window (regex-based)
  previewSql: (sqlQuery: string, timeWindow: DynamicTimeWindow) =>
    api.post<PreviewSqlResponse>('/monitoring/preview-sql', { sqlQuery, timeWindow }),

  // Preview AI-assisted SQL transformation
  previewSqlAi: (
    sqlQuery: string,
    timeWindow: AiTimeWindow,
    originalQuestion?: string,
    dbType?: 'mysql' | 'mssql' | 'postgresql'
  ) =>
    api.post<AiPreviewSqlResponse>('/monitoring/preview-sql-ai', {
      sqlQuery,
      timeWindow,
      originalQuestion,
      dbType,
    }),

  // Get all available time window options (both regex and AI-based)
  getTimeWindowOptions: () =>
    api.get<TimeWindowOptionsResponse>('/monitoring/time-window-options'),

  // Create monitor from query/execution
  createFromQuery: (data: CreateMonitorPayload) =>
    api.post<CreateMonitorResponse>('/monitoring/create-from-query', data),

  // List all monitors for current user
  list: () =>
    api.get<MonitoringListResponse>('/monitoring/list'),

  // Get monitor details by ID
  getById: (id: string) =>
    api.get<MonitoringDetailResponse>('/monitoring/' + id),

  // Get execution history for a monitor
  getExecutions: (id: string, params?: { limit?: number; offset?: number }) =>
    api.get<{ data: MonitoringExecution[]; total: number }>('/monitoring/' + id + '/executions', { params }),

  // Update monitor configuration
  update: (id: string, data: Partial<CreateMonitorPayload>) =>
    api.put('/monitoring/' + id, data),

  // Delete a monitor
  delete: (id: string) =>
    api.delete('/monitoring/' + id),

  // Toggle monitor status (pause/resume)
  toggle: (id: string) =>
    api.post('/monitoring/' + id + '/toggle'),

  // Manually trigger a monitor execution
  // sendNotification: 'auto' (only on anomaly), 'always' (always send), 'never' (never send)
  // locale: optional - if not provided, uses user's profile locale from database
  runNow: (id: string, sendNotification: 'auto' | 'always' | 'never' = 'always', locale?: string) => {
    const params = new URLSearchParams({ sendNotification });
    if (locale) params.append('locale', locale);
    // Use longer timeout for run-now since AI analysis can take 30-60+ seconds
    return api.post('/monitoring/' + id + '/run-now?' + params.toString(), {}, { timeout: 120000 });
  },

  // Get scheduler status
  getSchedulerStatus: () =>
    api.get<{ running: boolean; checkInterval: number }>('/monitoring/scheduler/status'),

  // Force scheduler check (admin/debug)
  forceCheck: () =>
    api.post('/monitoring/scheduler/force-check'),

  // Get monitoring alerts (for notification panel)
  getAlerts: (params?: { limit?: number; unreadOnly?: boolean }) =>
    api.get<MonitoringAlertsResponse>('/monitoring/alerts', { params }),

  // Mark alerts as read
  markAlertsRead: (alertIds?: string[], markAll?: boolean) =>
    api.post('/monitoring/alerts/mark-read', { alertIds, markAll }),

  // Delete alerts
  // deleteAllRead: delete all read alerts, optionally older than X days
  // alertIds: delete specific alerts by ID
  deleteAlerts: (params: { alertIds?: string[]; deleteAllRead?: boolean; olderThanDays?: number }) =>
    api.delete<{ success: boolean; deletedCount: number }>('/monitoring/alerts/delete', { data: params }),

  // Generate SQL from question using workflow (preview mode)
  generateSql: (workflowId: string, question: string) =>
    api.post<GenerateSqlResponse>('/monitoring/generate-sql', { workflowId, question }),

  // Create monitor with question (workflow generates SQL) or manual SQL
  createWithQuestion: (data: CreateMonitorWithQuestionPayload) =>
    api.post<CreateMonitorResponse>('/monitoring/create-with-question', data),

  // Get current user's monitoring permissions
  getMyPermissions: () =>
    api.get<{ data: MonitoringPermissions }>('/monitoring/my-permissions'),

  // Template APIs
  // Get all available monitoring templates
  getTemplates: (category?: 'custom' | 'channelvex') => {
    const params = category ? { category } : {};
    return api.get<MonitoringTemplatesResponse>('/monitoring/templates', { params });
  },

  // Get a specific template by ID
  getTemplateById: (templateId: string) =>
    api.get<MonitoringTemplateResponse>('/monitoring/templates/' + templateId),

  // Create a monitor from a template
  createFromTemplate: (data: CreateFromTemplatePayload) =>
    api.post<CreateMonitorResponse>('/monitoring/create-from-template', data),
};

// Monitoring Permissions Types
export interface MonitoringPermissions {
  canCreate: boolean;
  canViewAll: boolean;
  canEditAll: boolean;
  canExecute: boolean;
  canDelete: boolean;
}

export interface MonitoringPermissionUser {
  id: string;
  email: string;
  name: string | null;
  roles: Array<{ id: string; name: string; displayName: string }>;
  permissions: MonitoringPermissions;
  hasCustomPermissions: boolean;
  isSupervisorOrAdmin: boolean;
}

// Feature Permission Types
export interface FeatureDefinition {
  id: string;
  name: string;
  description: string;
  /** Phase 7: when true, this feature's permissions are auto-resolved from
   *  Tenant.industry; per-user feature_permissions rows are ignored and the
   *  permission UI must show the toggles as disabled. */
  industryControlled?: boolean;
  /** Industries the feature is available in (only meaningful when industryControlled). */
  industries?: string[];
}

export interface FeaturePermission {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canManage: boolean;
  canExecute: boolean;
}

export interface FeaturePermissionUser {
  id: string;
  email: string;
  name: string | null;
  roles: Array<{ id: string; name: string; displayName: string }>;
  featurePermissions: Record<string, FeaturePermission>;
  isSupervisorOrAdmin: boolean;
}

export interface FeatureAccessCheck {
  hasAccess: boolean;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canManage: boolean;
  canExecute: boolean;
  source: 'role' | 'permission' | 'none';
}

// Permissions API for monitoring and features
export const permissionsApi = {
  // Get all users with their monitoring permissions
  getMonitoringPermissions: () =>
    api.get<{ data: MonitoringPermissionUser[] }>('/permissions/monitoring'),

  // Update a user's monitoring permissions
  updateMonitoringPermission: (userId: string, permissions: Partial<MonitoringPermissions>) =>
    api.put(`/permissions/monitoring/${userId}`, permissions),

  // Reset user's monitoring permissions to role-based defaults
  resetMonitoringPermission: (userId: string) =>
    api.delete(`/permissions/monitoring/${userId}`),

  // Feature Permissions
  // Get list of available features
  getAvailableFeatures: () =>
    api.get<{ data: FeatureDefinition[] }>('/permissions/features'),

  // Get all users with their feature permissions
  getFeaturePermissions: (feature?: string) =>
    api.get<{ data: FeaturePermissionUser[] }>('/permissions/features/users', {
      params: feature ? { feature } : undefined,
    }),

  // Check if current user has access to a feature
  checkFeatureAccess: (feature: string) =>
    api.get<{ data: FeatureAccessCheck }>(`/permissions/features/check/${feature}`),

  // Grant/update feature permission for a user
  updateFeaturePermission: (userId: string, feature: string, permissions: Partial<FeaturePermission>) =>
    api.put(`/permissions/features/${userId}/${feature}`, permissions),

  // Revoke feature permission from a user
  revokeFeaturePermission: (userId: string, feature: string) =>
    api.delete(`/permissions/features/${userId}/${feature}`),

  // Get current user's resolved permissions for all features
  getMyPermissions: () =>
    api.get<{ data: Record<string, FeaturePermission> }>('/permissions/features/me'),

  // Bulk update multiple features for one user
  bulkUpdateFeaturePermissions: (userId: string, permissions: Record<string, Partial<FeaturePermission>>) =>
    api.put(`/permissions/features/${userId}/bulk`, { permissions }),
};

// Monitoring Alert Types
export interface MonitoringAlert {
  id: string;
  monitorId: string;
  monitorName: string;
  executionId: string;
  metricName: string;
  severity: string;
  currentValue?: number;
  expectedValue?: number;
  description?: string;
  createdAt: string;
  readAt?: string;
  isRead: boolean;
}

export interface MonitoringAlertsResponse {
  data: {
    alerts: MonitoringAlert[];
    unreadCount: number;
  };
}

// Monitoring Template Types
export type TemplateCategory = 'custom' | 'channelvex';
export type MonitoringTemplateType =
  | 'custom'
  | 'channelvex_sentiment'
  | 'channelvex_vip_priority'
  | 'channelvex_volume_spike';

export interface TemplateParameter {
  name: string;
  label: { en: string; zh: string };
  type: 'string' | 'number' | 'select' | 'boolean';
  required: boolean;
  default?: string | number | boolean;
  options?: Array<{ value: string; label: { en: string; zh: string } }>;
  description?: { en: string; zh: string };
  min?: number;
  max?: number;
}

export interface MonitoringTemplate {
  id: MonitoringTemplateType;
  name: { en: string; zh: string };
  description: { en: string; zh: string };
  category: TemplateCategory;
  parameters: TemplateParameter[];
  requiresLlm: boolean;
  defaultAiFeatures?: {
    anomalyDetection?: boolean;
    trendPrediction?: boolean;
    rootCauseAnalysis?: boolean;
    actionRecommendation?: boolean;
  };
}

export interface MonitoringTemplatesResponse {
  data: {
    templates: MonitoringTemplate[];
    total: number;
  };
}

export interface MonitoringTemplateResponse {
  data: MonitoringTemplate;
}

export interface CreateFromTemplatePayload {
  templateId: MonitoringTemplateType;
  name: string;
  parameters?: Record<string, string | number | boolean>;
  databaseConnectionId?: string;
  schedule: {
    type: 'hourly' | 'daily' | 'weekly';
    hour?: number;
    minute?: number;
    dayOfWeek?: number;
  };
  aiFeatures?: {
    anomalyDetection?: boolean;
    trendPrediction?: boolean;
    rootCauseAnalysis?: boolean;
    actionRecommendation?: boolean;
  };
  notifications?: {
    channels: string[];
    recipients: {
      emails: string[];
      slackChannels: string[];
    };
    severityThreshold: 'low' | 'medium' | 'high' | 'critical';
  };
  llmConfigId?: string;
  useDefaultLlm?: boolean;
  useKnowledgeRca?: boolean;
}

// Knowledge Base Types
export type DocType = 'POLICY' | 'SOP' | 'INCIDENT_REPORT' | 'MANUAL' | 'FAQ';
export type ProcessingStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface KnowledgeDocument {
  id: string;
  title: string;
  docType: DocType;
  departments: string[];
  regions: string[];
  productLines: string[];
  relatedMetrics: string[];
  author?: string;
  approver?: string;
  authorityLevel: number;
  processingStatus: ProcessingStatus;
  vectorizedAt?: string;
  chunkCount: number;
  effectiveDate?: string;
  expiryDate?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: string; name?: string; email: string };
}

export interface DocumentChunk {
  id: string;
  chunkIndex: number;
  content: string;
  tokenCount: number;
}

export interface KnowledgeDocumentDetail extends KnowledgeDocument {
  chunks: DocumentChunk[];
  filePath?: string;
  summary?: string;
  summaryStatus?: string;
  keyConcepts?: string;
  keyFindings?: string;
  summaryLlmConfigId?: string;
  summaryGeneratedAt?: string;
}

export interface Citation {
  docId: string;
  docTitle: string;
  chunkIndex: number;
  pageNumber?: number;
  excerpt: string;
}

export interface SynthesisResult {
  answer: string;
  citations: Citation[];
  confidence: number;
  sourceDocIds: string[];
  tokenUsage: { input: number; output: number };
  model: string;
}

export interface KnowledgeBaseSettings {
  id: string;
  synthesizerLlmConfigId: string | null;
  summaryLlmConfigId: string | null;
  autoSummaryEnabled: boolean;
  autoSummaryBatchSize: number;
  autoSummaryIntervalSecs: number;
  articleFilingMode: 'auto' | 'manual' | 'disabled';
  autoFileConfidenceThreshold: number;
  updatedAt: string;
  // Joined LLM config info
  synthesizerLlmConfig?: { id: string; name: string; provider: string; model: string } | null;
  summaryLlmConfig?: { id: string; name: string; provider: string; model: string } | null;
}

export interface KnowledgeStats {
  documentCount: number;
  chunkCount: number;
  vectorCount: number;
  byDocType: Record<DocType, number>;
}

export interface KnowledgeSearchResult {
  id: string;
  score: number;
  payload: {
    docId: string;
    chunkId: string;
    chunkIndex: number;
    docType: DocType;
    title: string;
    content: string;
    departments?: string[];
    regions?: string[];
    productLines?: string[];
    relatedMetrics?: string[];
    authorityLevel: number;
    createdAt: string;
  };
}

export interface DocTypeOption {
  value: DocType;
  label: string;
  labelZh: string;
}

export interface KnowledgeDocumentsResponse {
  documents: KnowledgeDocument[];
  total: number;
  page: number;
  limit: number;
}

export interface KnowledgeSearchFilter {
  docTypes?: DocType[];
  departments?: string[];
  regions?: string[];
  productLines?: string[];
  relatedMetrics?: string[];
  minAuthorityLevel?: number;
  excludeExpired?: boolean;
}

export const knowledgeApi = {
  // Document CRUD
  getDocuments: (params?: {
    status?: ProcessingStatus;
    docType?: DocType;
    page?: number;
    limit?: number;
  }) => api.get<KnowledgeDocumentsResponse>('/knowledge/documents', { params }),

  getDocumentById: (id: string) =>
    api.get<KnowledgeDocumentDetail>(`/knowledge/documents/${id}`),

  deleteDocument: (id: string) =>
    api.delete(`/knowledge/documents/${id}`),

  updateDocument: (id: string, data: Partial<{
    title: string;
    docType: DocType;
    departments: string[];
    regions: string[];
    productLines: string[];
    relatedMetrics: string[];
    effectiveDate: string | null;
    expiryDate: string | null;
    author: string;
    approver: string;
    authorityLevel: number;
    summary: string;
  }>) => api.patch(`/knowledge/documents/${id}`, data),

  reprocessDocument: (id: string) =>
    api.post(`/knowledge/documents/${id}/reprocess`),

  // Replace document file (keeps metadata)
  replaceDocument: (id: string, formData: FormData) =>
    api.post(`/knowledge/documents/${id}/replace`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000, // 2 minutes for large files
    }),

  // File Upload - uses multipart/form-data
  uploadDocument: (formData: FormData) =>
    api.post('/knowledge/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000, // 2 minutes for large files
    }),

  // Import from URL (Google Docs)
  importFromUrl: (data: {
    url: string;
    title?: string;
    docType: string;
    departments?: string[];
    regions?: string[];
    productLines?: string[];
    relatedMetrics?: string[];
    effectiveDate?: string;
    expiryDate?: string;
    author?: string;
    approver?: string;
    authorityLevel?: number;
  }) =>
    api.post<{
      success: boolean;
      docId: string;
      title: string;
      chunkCount: number;
      totalTokens: number;
      sourceUrl: string;
    }>('/knowledge/documents/import-url', data, {
      timeout: 120000, // 2 minutes for fetching and processing
    }),

  // Search & Stats
  search: (query: string, filter?: KnowledgeSearchFilter, limit?: number) =>
    api.post<{ results: KnowledgeSearchResult[] }>('/knowledge/search', { query, filter, limit }),

  getStats: () =>
    api.get<KnowledgeStats>('/knowledge/stats'),

  getHealth: () =>
    api.get<{ status: string; qdrant: boolean; timestamp: string }>('/knowledge/health'),

  getDocTypes: () =>
    api.get<DocTypeOption[]>('/knowledge/doc-types'),

  // KB Settings
  getSettings: () =>
    api.get<{ success: boolean; data: KnowledgeBaseSettings }>('/knowledge/settings'),
  updateSettings: (data: Partial<KnowledgeBaseSettings>) =>
    api.put<{ success: boolean; data: KnowledgeBaseSettings }>('/knowledge/settings', data),

  // Summary
  generateSummary: (docId: string) =>
    api.post(`/knowledge/documents/${docId}/generate-summary`),

  // Synthesis
  synthesize: (data: { question: string; mode?: string; topN?: number; filter?: any }) =>
    api.post('/knowledge/synthesize', data),
};

// ============================================================
// Customer 360 Types
// ============================================================

export interface FieldMapping {
  column: string;
  label: string;
  type?: 'string' | 'number' | 'date' | 'currency' | 'tag';
}

export interface Customer360Config {
  id: string;
  name: string;
  description?: string;

  chatConnectionId: string;
  chatCustomerIdField: string;
  chatConnection?: { id: string; name: string; type: string };

  customerEnabled: boolean;
  customerConnectionId?: string;
  customerTable?: string;
  customerIdColumn?: string;
  customerFields?: string; // JSON string of FieldMapping[]
  customerConnection?: { id: string; name: string; type: string };

  ordersEnabled: boolean;
  ordersConnectionId?: string;
  ordersTable?: string;
  ordersCustomerIdColumn?: string;
  ordersFields?: string; // JSON string of FieldMapping[]
  ordersConnection?: { id: string; name: string; type: string };

  llmConfigId?: string;
  useDefaultLlm: boolean;
  useKnowledgeRca: boolean;

  isDefault: boolean;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export interface Customer360ConfigInput {
  name: string;
  description?: string;

  chatConnectionId: string;
  chatCustomerIdField?: string;

  customerEnabled?: boolean;
  customerConnectionId?: string;
  customerTable?: string;
  customerIdColumn?: string;
  customerFields?: FieldMapping[];

  ordersEnabled?: boolean;
  ordersConnectionId?: string;
  ordersTable?: string;
  ordersCustomerIdColumn?: string;
  ordersFields?: FieldMapping[];

  llmConfigId?: string;
  useDefaultLlm?: boolean;
  useKnowledgeRca?: boolean;
  isDefault?: boolean;
}

export interface CustomerMessage {
  platform: string;
  oderId: string;
  threadId: string | null;
  content: string;
  sender: string;
  sentiment?: {
    score: number;
    category: 'positive' | 'neutral' | 'negative';
  };
  worksheetMonth?: string;
}

export interface CustomerInfo {
  id: string;
  fields: Record<string, unknown>;
}

export interface CustomerOrder {
  fields: Record<string, unknown>;
}

export interface CustomerAnalysis {
  summary: string;
  sentimentOverview: {
    averageScore: number;
    positiveCount: number;
    negativeCount: number;
    neutralCount: number;
    trend: 'improving' | 'stable' | 'declining';
  };
  riskAssessment: {
    churnRisk: 'low' | 'medium' | 'high';
    riskFactors: string[];
  };
  rootCauses?: {
    issue: string;
    probability: number;
    evidence: string[];
  }[];
  recommendedActions: {
    priority: 'high' | 'medium' | 'low';
    action: string;
    rationale: string;
  }[];
  relatedDocuments?: {
    docId: string;
    title: string;
    relevance: number;
    docType: string;
  }[];
}

export interface Customer360ViewData {
  customerId: string;
  configName: string;
  customerInfo: CustomerInfo | null;
  chatHistory: CustomerMessage[];
  orders: CustomerOrder[];
  analysis: CustomerAnalysis | null;
  metadata: {
    generatedAt: string;
    dataSources: string[];
    generationTimeMs: number;
    fieldsConfig: {
      customerFields?: FieldMapping[];
      ordersFields?: FieldMapping[];
    };
  };
}

export interface Customer360Options {
  includeChats?: boolean;
  includeCustomerInfo?: boolean;
  includeOrders?: boolean;
  includeAnalysis?: boolean;
  chatLimit?: number;
  orderLimit?: number;
  locale?: string;
}

export interface CustomerListItem {
  customerId: string;
  messageCount: number;
  firstSeen: string;
  lastSeen: string;
  platforms: string[];
}

export interface CustomerListResponse {
  customers: CustomerListItem[];
  meta: {
    totalCustomers: number;
    worksheetsQueried: string[];
    queryTimeMs: number;
  };
}

export const customer360Api = {
  // Configuration CRUD
  getConfigs: () =>
    api.get<{ data: { configs: Customer360Config[] } }>('/customer360/configs'),

  getConfigById: (id: string) =>
    api.get<{ data: { config: Customer360Config } }>('/customer360/configs/' + id),

  createConfig: (data: Customer360ConfigInput) =>
    api.post<{ data: { config: Customer360Config } }>('/customer360/configs', data),

  updateConfig: (id: string, data: Partial<Customer360ConfigInput>) =>
    api.put<{ data: { config: Customer360Config } }>('/customer360/configs/' + id, data),

  deleteConfig: (id: string) =>
    api.delete('/customer360/configs/' + id),

  // Get available customers from config's chat source
  getCustomers: (configId: string, params?: { limit?: number; search?: string }) =>
    api.get<{ data: CustomerListResponse }>('/customer360/configs/' + configId + '/customers', { params }),

  // Customer 360 View Generation
  getView: (customerId: string, params?: {
    configId?: string;
    includeChats?: boolean;
    includeCustomerInfo?: boolean;
    includeOrders?: boolean;
    includeAnalysis?: boolean;
    chatLimit?: number;
    orderLimit?: number;
    locale?: string;
  }) => api.get<{ data: Customer360ViewData }>('/customer360/view/' + customerId, { params }),

  generateView: (customerId: string, configId: string, options?: Customer360Options) =>
    api.post<{ data: Customer360ViewData }>('/customer360/view/' + customerId, { configId, options }, { timeout: 120000 }),
};

// ============================================
// WEBHOOK TYPES
// ============================================

export interface WebhookConfig {
  id: string;
  name: string;
  description?: string;
  url: string;
  method: string;
  headers?: string;
  payloadTemplate?: string;
  retryCount: number;
  retryDelayMs: number;
  timeoutMs: number;
  triggerOnSeverity?: string;
  monitoringConfigId?: string;
  isActive: boolean;
  createdAt: string;
  createdById: string;
  updatedAt: string;
  monitoringConfig?: { id: string; name: string };
  deliveryLogsCount?: number;
}

export interface WebhookDeliveryLog {
  id: string;
  webhookId: string;
  executionId?: string;
  requestUrl: string;
  requestMethod: string;
  requestHeaders?: string;
  requestPayload?: string;
  responseStatus?: number;
  responseBody?: string;
  status: string;
  attempt: number;
  errorMessage?: string;
  sentAt: string;
  completedAt?: string;
  durationMs?: number;
}

export interface WebhookVariable {
  name: string;
  description: string;
}

export interface CreateWebhookPayload {
  name: string;
  description?: string;
  url: string;
  method?: string;
  headers?: string;
  payloadTemplate?: string;
  retryCount?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
  triggerOnSeverity?: string;
  monitoringConfigId?: string;
  isActive?: boolean;
}

export interface WebhookTestResult {
  success: boolean;
  statusCode?: number;
  response?: string;
  error?: string;
}

export type IncomingWebhookAuthType = 'api_key' | 'hmac' | 'ip_allowlist' | 'api_key_hmac' | 'none_dev_only';
export type IncomingWebhookOrderingMode = 'none' | 'webhook' | 'entity';

export interface IncomingWebhookTable {
  eventType: string;
  tableName: string;
}

export interface IncomingWebhookDatabaseGrant {
  id: string;
  name?: string | null;
}

export interface IncomingWebhookGrantImpactWorkflow {
  id: string;
  name: string;
  isActive?: boolean;
}

export interface IncomingWebhookGrantImpact {
  affectedCount: number;
  workflows: IncomingWebhookGrantImpactWorkflow[];
}

export interface IncomingWebhookConfig {
  id: string;
  name: string;
  description?: string | null;
  incomingPath: string;
  schemaName: string;
  databaseConnectionId?: string | null;
  grantedTenantIds?: string[];
  grantedTenants?: Array<{ id: string; name?: string | null }>;
  isEnabled: boolean;
  authType: IncomingWebhookAuthType;
  hasApiKey: boolean;
  hasHmacSecret: boolean;
  apiKey?: string;
  hmacSecret?: string;
  hmacHeaderName?: string | null;
  hmacTimestampHeader?: string | null;
  hmacToleranceSec?: number;
  ipAllowlist?: string[] | null;
  eventSchema?: unknown;
  tables: IncomingWebhookTable[];
  maxBodyBytes?: number;
  rateLimitPerMinute?: number;
  queueMaxDepth?: number;
  syncIntervalMinutes?: number;
  syncBatchSize?: number;
  orderingMode?: IncomingWebhookOrderingMode;
  orderingKey?: string | null;
  orderingShardCount?: number;
  provisioningStatus?: string;
  syncStatus?: IncomingWebhookSyncStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface IncomingWebhookDeliveryLog {
  id: string;
  configId: string;
  tenantId?: string;
  eventId?: string | null;
  eventType?: string | null;
  status: string;
  httpStatus?: number | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  requestIp?: string | null;
  requestId?: string | null;
  targetSchema?: string | null;
  targetDatabase?: string | null;
  targetTable?: string | null;
  durationMs?: number | null;
  receivedAt: string;
  writtenAt?: string | null;
}

export interface IncomingWebhookSyncStatus {
  queueDepth: number;
  lastSyncAt?: string | null;
  nextSyncEstimate?: string | null;
  syncIntervalMinutes: number;
}

export interface CreateIncomingWebhookPayload {
  name?: string;
  description?: string | null;
  incomingPath: string;
  authType: IncomingWebhookAuthType;
  apiKey?: string;
  hmacSecret?: string;
  ipAllowlist?: string[];
  eventSchema?: unknown;
  isEnabled?: boolean;
  maxBodyBytes?: number;
  rateLimitPerMinute?: number;
  queueMaxDepth?: number;
  syncIntervalMinutes?: number;
  syncBatchSize?: number;
  orderingMode?: IncomingWebhookOrderingMode;
  orderingKey?: string | null;
  orderingShardCount?: number;
}

export interface UpdateIncomingWebhookPayload {
  authType?: IncomingWebhookAuthType;
  apiKey?: string;
  hmacSecret?: string;
  hmacHeaderName?: string;
  hmacTimestampHeader?: string;
  hmacToleranceSec?: number;
  ipAllowlist?: string[] | null;
  eventSchema?: unknown;
  isEnabled?: boolean;
  syncIntervalMinutes?: number;
  syncBatchSize?: number;
  orderingMode?: IncomingWebhookOrderingMode;
  orderingKey?: string | null;
  orderingShardCount?: number;
}

// ============================================
// WEBHOOK API
// ============================================

export const webhookApi = {
  getAll: (monitoringConfigId?: string) => {
    const params = monitoringConfigId ? `?monitoringConfigId=${monitoringConfigId}` : '';
    return api.get<{ success: boolean; data: { webhooks: WebhookConfig[]; total: number } }>(`/webhooks${params}`);
  },

  getById: (id: string) =>
    api.get<{ success: boolean; data: WebhookConfig }>(`/webhooks/${id}`),

  create: (data: CreateWebhookPayload) =>
    api.post<{ success: boolean; data: WebhookConfig }>('/webhooks', data),

  update: (id: string, data: Partial<CreateWebhookPayload>) =>
    api.put<{ success: boolean; data: WebhookConfig }>(`/webhooks/${id}`, data),

  delete: (id: string) =>
    api.delete<{ success: boolean; message: string }>(`/webhooks/${id}`),

  test: (id: string, testVariables?: Record<string, any>) =>
    api.post<{ success: boolean; data: WebhookTestResult }>(`/webhooks/${id}/test`, { testVariables }),

  testConfig: (config: {
    url: string;
    method?: string;
    headers?: string;
    payloadTemplate?: string;
    timeoutMs?: number;
    testVariables?: Record<string, any>;
  }) => api.post<{ success: boolean; data: WebhookTestResult }>('/webhooks/test', config),

  getLogs: (id: string, params?: { limit?: number; offset?: number }) => {
    const query = params
      ? `?limit=${params.limit || 50}&offset=${params.offset || 0}`
      : '';
    return api.get<{
      success: boolean;
      data: {
        logs: WebhookDeliveryLog[];
        total: number;
        limit: number;
        offset: number;
      };
    }>(`/webhooks/${id}/logs${query}`);
  },

  getVariables: () =>
    api.get<{ success: boolean; data: { variables: WebhookVariable[] } }>('/webhooks/variables'),
};

export const incomingWebhookApi = {
  getAll: () =>
    api.get<{ success: boolean; data: IncomingWebhookConfig[] }>('/incoming-webhooks'),

  create: (data: CreateIncomingWebhookPayload) =>
    api.post<{ success: boolean; data: IncomingWebhookConfig }>('/incoming-webhooks', data),

  update: (id: string, data: UpdateIncomingWebhookPayload) =>
    api.put<{ success: boolean; data: IncomingWebhookConfig }>(`/incoming-webhooks/${id}`, data),

  rotateSecret: (id: string, data: { apiKey?: string; hmacSecret?: string }) =>
    api.post<{ success: boolean; data: IncomingWebhookConfig }>(`/incoming-webhooks/${id}/rotate-secret`, data),

  test: (id: string) =>
    api.post<{ success: boolean; data: { dryRun: boolean; acceptedEventTypes: string[] } }>(`/incoming-webhooks/${id}/test`),

  getLogs: (id: string, limit = 50) =>
    api.get<{ success: boolean; data: IncomingWebhookDeliveryLog[] }>(`/incoming-webhooks/${id}/logs?limit=${limit}`),

  getDefaultSchema: () =>
    api.get<{ success: boolean; data: any }>('/incoming-webhooks/default-schema'),

  listGrants: (id: string) =>
    api.get<{ success: boolean; data: IncomingWebhookDatabaseGrant[] }>(`/incoming-webhooks/${id}/database-connection/grants`),

  addGrant: (id: string, tenantId: string) =>
    api.post<{ success: boolean; data: IncomingWebhookDatabaseGrant[] }>(`/incoming-webhooks/${id}/database-connection/grants`, { tenantId }),

  getGrantImpact: (id: string, tenantId: string) =>
    api.get<{ success: boolean; data: IncomingWebhookGrantImpact }>(`/incoming-webhooks/${id}/database-connection/grants/${tenantId}/impact`),

  removeGrant: (id: string, tenantId: string) =>
    api.delete<{ success: boolean; data: IncomingWebhookDatabaseGrant[] }>(`/incoming-webhooks/${id}/database-connection/grants/${tenantId}`),
};

// ============================================
// CHAT SESSION TYPES
// ============================================

export type PrivacyMode = 'zero_data' | 'summary_only' | 'full_ai';
export type DataSensitivity = 'public' | 'internal' | 'confidential' | 'secret';

/** Knowledge document reference in AI response */
export interface KnowledgeDocument {
  docId: string;
  title: string;
  docType: 'SOP' | 'INCIDENT_REPORT' | 'POLICY' | 'MANUAL' | 'FAQ';
  relevanceScore: number;
  excerpt: string;
}

/** Knowledge retrieval result */
export interface KnowledgeResponse {
  retrieved: boolean;
  intentType: 'root_cause' | 'recommendation' | 'procedure' | 'policy' | 'history' | null;
  status: 'success' | 'empty' | 'unavailable' | 'skipped';
  documents: KnowledgeDocument[];
}

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  metadata?: {
    workflowId?: string;
    queryType?: string;
    privacyMode?: PrivacyMode;
    processingTime?: number;
    chartData?: any;
    sqlQuery?: string;
    executionId?: string;
    /** Knowledge base retrieval result */
    knowledge?: KnowledgeResponse;
  };
}

export interface ChatSession {
  id: string;
  userId: string;
  workflowId?: string;
  title: string;
  conversationHistory: ChatMessage[];
  context: Record<string, unknown>;
  createdAt: string;
  lastActiveAt: string;
  workflow?: {
    id: string;
    name: string;
    privacyMode?: PrivacyMode;
  };
}

export interface ChatSessionsResponse {
  data: ChatSession[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface SSEChatEvent {
  type: 'start' | 'follow_up_detected' | 'question_enriched' | 'workflow_selected' |
        'privacy_validated' | 'executing' | 'chunk' | 'result' | 'error' | 'complete' |
        'step' | 'content' | 'metadata' | 'suggestions';
  data?: any;
  timestamp?: string;
  // Additional fields for streaming
  step?: string;
  content?: string;
  workflowId?: string;
  privacyMode?: string;
  suggestions?: string[];
  error?: string;
}

// ============================================
// CHAT API
// ============================================

export const chatApi = {
  // Create a new chat session
  createSession: (workflowId?: string, title?: string) =>
    api.post<{ success: boolean; data: ChatSession }>('/chat/sessions', { workflowId, title }),

  // Get user's chat sessions with pagination
  getSessions: (page: number = 1, pageSize: number = 20) =>
    api.get<{ success: boolean; data: { sessions: ChatSession[]; total: number; page: number; pageSize: number; totalPages: number } }>(
      '/chat/sessions',
      { params: { page, pageSize } }
    ),

  // Get a specific session with full conversation history
  getSession: (sessionId: string) =>
    api.get<{ success: boolean; data: ChatSession }>(`/chat/sessions/${sessionId}`),

  // Update session (title, workflowId)
  updateSession: (sessionId: string, data: { title?: string; workflowId?: string }) =>
    api.put<{ success: boolean; data: ChatSession }>(`/chat/sessions/${sessionId}`, data),

  // Delete a session
  deleteSession: (sessionId: string) =>
    api.delete<{ success: boolean; message: string }>(`/chat/sessions/${sessionId}`),

  // Send a message and get SSE stream
  // Returns EventSource URL for SSE streaming
  sendMessage: (sessionId: string, question: string): string => {
    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
    return `${baseUrl}/chat/sessions/${sessionId}/messages?question=${encodeURIComponent(question)}`;
  },

  // Send message via POST (non-streaming)
  sendMessagePost: (sessionId: string, question: string) =>
    api.post<{ success: boolean; data: { response: string; workflowId?: string; privacyMode?: PrivacyMode } }>(
      `/chat/sessions/${sessionId}/messages`,
      { role: 'user', content: question }
    ),

  // Get messages for a session
  getMessages: (sessionId: string) =>
    api.get<{ success: boolean; data: ChatMessage[] }>(`/chat/sessions/${sessionId}/messages`),

  // Detect follow-up question
  detectFollowUp: (sessionId: string, question: string) =>
    api.post<{
      success: boolean;
      data: {
        isFollowUp: boolean;
        followUpType: string;
        confidence: number;
        referencedQuery?: {
          question: string;
          timestamp: string;
        };
        reasoning?: string;
        detectedKeywords: string[];
      };
    }>('/chat/detect-follow-up', { sessionId, question }),

  // Select workflow for a question
  selectWorkflow: (question: string, limit?: number) =>
    api.post<{
      success: boolean;
      data: {
        selected: {
          id: string;
          name: string;
          description?: string | null;
          confidence: number;
          reasoning?: string;
        } | null;
        candidates: Array<{
          id: string;
          name: string;
          description?: string | null;
          score: number;
          confidence: number;
          reasoning?: string;
        }>;
        needsUserSelection: boolean;
        isHighConfidence: boolean;
      };
    }>('/chat/select-workflow', { question, limit }),

  // Get workflow candidates for a question
  getWorkflowCandidates: (question: string, limit?: number) =>
    api.get<{
      success: boolean;
      data: {
        candidates: Array<{
          id: string;
          name: string;
          description?: string | null;
          category?: string | null;
          department?: string | null;
          score: number;
          confidence: number;
          reasoning?: string;
        }>;
        autoSelected: {
          id: string;
          name: string;
          confidence: number;
        } | null;
        needsUserSelection: boolean;
      };
    }>('/chat/workflows/candidates', { params: { question, limit } }),

  // Enrich a follow-up question with context
  enrichQuestion: (sessionId: string, question: string) =>
    api.post<{
      success: boolean;
      data: {
        isFollowUp: boolean;
        followUpType: string;
        confidence: number;
        originalQuestion: string;
        enrichedQuestion: string;
        wasEnriched: boolean;
        requiresConfirmation: boolean;
        referencedQuery?: {
          question: string;
          topics?: string[];
        };
        contextUsed?: {
          topic?: string;
          timeRange?: { start?: string; end?: string } | null;
          dimensions?: string[];
          referencedQuery?: string;
        };
        detectedKeywords: string[];
        reasoning?: string;
      };
    }>('/chat/enrich-question', { sessionId, question }),
};

// ============================================
// USER INTELLIGENCE API
// ============================================

export interface ColleagueActivity {
  userId: string;
  userName: string;
  userEmail?: string;
  workflowId: string;
  workflowName: string;
  queryType: string;
  queryCount: number;
  lastActiveAt: string;
  isOnline?: boolean;
}

export interface TrendingQuery {
  queryType: string;
  count: number;
  trend: 'up' | 'down' | 'stable';
  trendPercent?: number;
}

export interface WatchListItem {
  id: string;
  name: string;
  metric: string;
  category: string;
  query?: string;
  alertEnabled: boolean;
  alertThreshold?: number;
  alertType?: 'above' | 'below' | 'change';
  lastValue?: number;
  trend?: 'up' | 'down' | 'stable';
  trendPercent?: number;
  updatedAt?: string;
}

// ============================================
// PRIVACY TYPES
// ============================================

export interface PrivacyAuditLog {
  id: string;
  userId: string;
  workflowId: string;
  sessionId?: string;
  privacyMode: PrivacyMode;
  actionType: string;
  dataAccessed?: string;
  aiProvider?: string;
  requestSize?: number;
  responseSize?: number;
  latencyMs?: number;
  success: boolean;
  reason?: string;
  errorMessage?: string;
  metadata?: Record<string, any>;
  timestamp: string;
  createdAt: string;
  // Enriched fields from backend
  userName?: string;
  workflowName?: string;
  user?: {
    id: string;
    name?: string;
    email: string;
  };
  workflow?: {
    id: string;
    name: string;
  };
}

export interface PrivacyStats {
  totalRequests: number;
  totalAccesses: number;
  successfulAccesses: number;
  deniedAccesses: number;
  totalLogs: number;
  byMode: {
    zero_data: number;
    summary_only: number;
    full_ai: number;
  };
  modeDistribution: {
    zero_data: number;
    summary_only: number;
    full_ai: number;
  };
  byActionType: Record<string, number>;
  successRate: number;
  avgLatencyMs: number;
  dateRange: {
    from: string;
    to: string;
  };
}

export interface WorkflowPrivacySummary {
  workflow: {
    id: string;
    name: string;
    privacyMode: PrivacyMode;
    dataSensitivity: DataSensitivity;
    logAiAccess: boolean;
    showPrivacyWarning: boolean;
  };
  effectiveMode: PrivacyMode;
  allowedModes: PrivacyMode[];
  auditSummary: {
    totalRequests: number;
    totalAccesses: number;
    recentAccesses: number;
    deniedAccesses: number;
    successRate: number;
    avgLatencyMs: number;
  };
}

export interface PrivacyModeDescription {
  mode: PrivacyMode;
  name: { en: string; zh: string };
  description: { en: string; zh: string };
}

export interface PrivacyModesResponse {
  modes: Record<PrivacyMode, { name: { en: string; zh: string }; description: { en: string; zh: string } }>;
  sensitivities: Record<DataSensitivity, { name: { en: string; zh: string }; description: { en: string; zh: string } }>;
  matrix: Record<DataSensitivity, { allowedModes: PrivacyMode[]; defaultMode: PrivacyMode }>;
}

// ============================================
// PRIVACY API
// ============================================

export const privacyApi = {
  // Validate action against privacy mode
  validateAccess: (workflowId: string, requestType: string) =>
    api.post<{ success: boolean; data: { allowed: boolean; mode: PrivacyMode; reason: string; warnings?: string[] } }>(
      '/privacy/validate-access',
      { workflowId, requestType }
    ),

  // Get audit logs with pagination and filters (admin only)
  getAuditLogs: (params?: {
    page?: number;
    pageSize?: number;
    userId?: string;
    workflowId?: string;
    sessionId?: string;
    privacyMode?: PrivacyMode;
    actionType?: string;
    success?: boolean;
    dateFrom?: string;
    dateTo?: string;
  }) =>
    api.get<{
      success: boolean;
      data: {
        logs: PrivacyAuditLog[];
        total: number;
        page: number;
        pageSize: number;
        totalPages: number;
      };
    }>('/privacy/audit-logs', { params }),

  // Get single audit log detail
  getAuditLogById: (id: string) =>
    api.get<{ success: boolean; data: PrivacyAuditLog }>(`/privacy/audit-logs/${id}`),

  // Get privacy statistics (admin only)
  getStats: (params?: { dateFrom?: string; dateTo?: string }) =>
    api.get<{ success: boolean; data: PrivacyStats }>('/privacy/stats', { params }),

  // Get privacy summary for a specific workflow
  getWorkflowSummary: (workflowId: string) =>
    api.get<{ success: boolean; data: WorkflowPrivacySummary }>(`/privacy/workflow/${workflowId}/summary`),

  // Get available privacy modes and their descriptions
  getModes: () =>
    api.get<{ success: boolean; data: PrivacyModesResponse }>('/privacy/modes'),
};

// ============ Insights Types ============

export type SeverityLevel = 'low' | 'medium' | 'high' | 'critical';
export type InsightType = 'anomaly' | 'trend' | 'threshold' | 'recommendation' | 'scheduled';
export type InsightStatus = 'active' | 'investigating' | 'dismissed' | 'resolved' | 'archived';
export type NotificationType = 'insight_critical' | 'insight_high' | 'insight_medium' | 'insight_low' | 'insight_batch' | 'system';

export interface MetricInfo {
  name: string;
  currentValue: number;
  expectedValue?: number;
  deviation?: number;
  unit?: string;
  trend?: 'up' | 'down' | 'stable';
}

export interface SuggestedAction {
  id: string;
  type: 'question' | 'action' | 'link';
  label: string;
  description?: string;
  question?: string;
  action?: string;
  url?: string;
}

export interface InsightSource {
  type: 'ai_monitoring' | 'scheduled_task' | 'manual' | 'system';
  id?: string;
  name?: string;
}

export interface RootCauseAnalysis {
  rootCauses?: string[];
  recommendedActions?: string[];
  knowledgeUsed: boolean;
  retrievedDocCount?: number;
  documentLinks?: {
    id: string;
    title: string;
    relevanceScore?: number;
  }[];
  rawDiagnosis?: Record<string, any>;
}

export interface ActiveInsight {
  id: string;
  type: InsightType;
  severity: SeverityLevel;
  status: InsightStatus;
  title: string;
  description: string;
  summary?: string;
  metric?: MetricInfo;
  rca?: RootCauseAnalysis;
  source: InsightSource;
  workflowId?: string;
  workflowName?: string;
  suggestedActions: SuggestedAction[];
  detectedAt: string;
  createdAt: string;
  updatedAt?: string;
  dismissedAt?: string;
  resolvedAt?: string;
  metadata?: Record<string, any>;
}

export interface InsightSummary {
  total: number;
  bySeverity: Record<SeverityLevel, number>;
  byType: Record<InsightType, number>;
  byStatus: Record<InsightStatus, number>;
}

export interface TodayInsightsSummary {
  total: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  newToday: number;
  topInsights: ActiveInsight[];
}

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  content: string;
  insightId?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
  metadata?: Record<string, any>;
}

export interface InsightFilters {
  severity?: string;
  type?: string;
  workflowId?: string;
  status?: string;
  hours?: number;
  limit?: number;
  offset?: number;
}

// ============ Insights API ============

export const insightsApi = {
  // Get active insights (aggregated and ranked)
  getActive: (limit?: number) =>
    api.get<{ success: boolean; data: ActiveInsight[] }>('/insights/active', {
      params: { limit },
    }),

  // Get recent anomalies with filters
  getAnomalies: (filters?: InsightFilters) =>
    api.get<{ success: boolean; data: ActiveInsight[] }>('/insights/anomalies', {
      params: filters,
    }),

  // Get insight summary statistics
  getSummary: () =>
    api.get<{ success: boolean; data: InsightSummary }>('/insights/summary'),

  // Get today's insights summary
  getToday: () =>
    api.get<{ success: boolean; data: TodayInsightsSummary }>('/insights/today'),

  // Get urgent (critical + high) insights
  getUrgent: (limit?: number) =>
    api.get<{ success: boolean; data: ActiveInsight[] }>('/insights/urgent', {
      params: { limit },
    }),

  // Get insights for a specific workflow
  getByWorkflow: (workflowId: string, limit?: number) =>
    api.get<{ success: boolean; data: ActiveInsight[] }>(`/insights/workflow/${workflowId}`, {
      params: { limit },
    }),

  // Start investigation - two-step flow: fetch data via Flowise, then analyze with LLM
  // Longer timeout (2 min) since this involves Flowise data fetch + LLM analysis
  investigate: (
    insightId: string,
    params?: {
      question?: string;
      workflowId?: string;
      insightTitle?: string;
      insightDescription?: string;
      insightSeverity?: string;
      metricName?: string;
      currentValue?: string | number;
      expectedValue?: string | number;
      changePercent?: number;
    }
  ) =>
    api.post<{
      success: boolean;
      data: {
        sessionId: string;
        workflowId?: string;
        dataRetrievalQuestion?: string;
        retrievedData?: string;
        aiResponse?: string;
        message: string;
      };
    }>(`/insights/${insightId}/investigate`, params, { timeout: 120000 }),

  // Dismiss an insight
  dismiss: (insightId: string, reason?: string) =>
    api.post<{ success: boolean; data: { dismissed: boolean } }>(
      `/insights/${insightId}/dismiss`,
      { reason }
    ),

  // Set reminder for an insight
  remind: (insightId: string, remindAt: string) =>
    api.post<{ success: boolean; data: { remindAt: string } }>(
      `/insights/${insightId}/remind`,
      { remindAt }
    ),
};

// ============ Notifications API ============

export const notificationsApi = {
  // Get all notifications with filters
  getAll: (params?: {
    isRead?: boolean;
    type?: string;
    limit?: number;
    offset?: number;
  }) =>
    api.get<{ success: boolean; data: Notification[] }>('/insights/notifications', {
      params,
    }),

  // Get unread notifications
  getUnread: (limit?: number) =>
    api.get<{ success: boolean; data: Notification[] }>('/insights/notifications/unread', {
      params: { limit },
    }),

  // Get unread notification count
  getUnreadCount: () =>
    api.get<{ success: boolean; data: { count: number } }>('/insights/notifications/count'),

  // Mark notification as read
  markRead: (notificationId: string) =>
    api.put<{ success: boolean; data: Notification }>(`/insights/notifications/${notificationId}/read`),

  // Mark all notifications as read
  markAllRead: () =>
    api.put<{ success: boolean; data: { count: number } }>('/insights/notifications/read-all'),

  // Delete a notification
  delete: (notificationId: string) =>
    api.delete<{ success: boolean }>(`/insights/notifications/${notificationId}`),
};

// ============ User Intelligence Types ============

export type QueryType =
  | 'revenue'
  | 'retention'
  | 'conversion'
  | 'dau'
  | 'mau'
  | 'cost'
  | 'ltv'
  | 'churn'
  | 'acquisition'
  | 'engagement'
  | 'performance'
  | 'comparison'
  | 'trend'
  | 'anomaly'
  | 'forecast'
  | 'other';

export type TimeRangeOption =
  | 'last_24h'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_month'
  | 'this_quarter'
  | 'this_year';

export type ChartTypeOption = 'line' | 'bar' | 'pie' | 'area' | 'scatter' | 'table';

export interface ChartPreferences {
  preferredChartType: ChartTypeOption;
  colorTheme: 'default' | 'colorblind' | 'dark' | 'light';
  showDataLabels: boolean;
  showLegend: boolean;
}

export interface NotificationPreferences {
  anomalyAlerts: boolean;
  anomalyMinSeverity: 'low' | 'medium' | 'high' | 'critical';
  scheduledDigest: boolean;
  digestFrequency: 'daily' | 'weekly' | 'never';
  metricChangeAlerts: boolean;
  metricChangeThreshold: number;
}

export interface UserPreferences {
  userId: string;
  favoriteMetrics: string[];
  defaultTimeRange: TimeRangeOption;
  defaultGroupBy: string[];
  chartPreferences: ChartPreferences;
  notificationSettings: NotificationPreferences;
}

export interface QueryTypeFrequency {
  queryType: QueryType;
  count: number;
  percentage: number;
}

export interface WorkflowFrequency {
  workflowId: string;
  workflowName: string;
  count: number;
  percentage: number;
}

export interface QueryHistoryEntry {
  id: string;
  workflowId: string;
  workflowName?: string;
  question: string;
  queryType: QueryType;
  timestamp: string;
}

export interface TemporalPattern {
  dayOfWeek?: number;
  hourOfDay?: number;
  queryType: QueryType;
  workflowId?: string;
  confidence: number;
  description: string;
}

export interface SequentialPattern {
  sequence: QueryType[];
  frequency: number;
  confidence: number;
  description: string;
}

export interface UserPatterns {
  temporalPatterns: TemporalPattern[];
  sequentialPatterns: SequentialPattern[];
  workflowPatterns: { workflowId: string; workflowName: string; frequency: number }[];
}

export interface PatternSummary {
  userId: string;
  generatedAt: string;
  topMetrics: string[];
  peakActivityHours: number[];
  preferredWorkflows: string[];
  commonSequences: string[][];
  insights: string[];
}

export interface UserBehavior {
  userId: string;
  totalQueries: number;
  uniqueWorkflows: number;
  topQueryTypes: QueryTypeFrequency[];
  topWorkflows: WorkflowFrequency[];
  queryHistory: QueryHistoryEntry[];
  temporalPatterns: TemporalPattern[];
  sequentialPatterns: SequentialPattern[];
}

export type RecommendationType =
  | 'metric_check'
  | 'anomaly_investigation'
  | 'temporal_suggestion'
  | 'sequential_suggestion'
  | 'trending_query'
  | 'workflow_suggestion';

export interface Recommendation {
  id: string;
  type: RecommendationType;
  title: string;
  description: string;
  suggestedQuery: string;
  workflowId?: string;
  workflowName?: string;
  confidence: number;
  priority: number;
  reason: string;
  metadata?: Record<string, unknown>;
}

export interface QuickAction {
  id: string;
  label: string;
  query: string;
  workflowId?: string;
  icon?: string;
  category: 'frequent' | 'recommended' | 'temporal' | 'trending';
}

export interface UpdatePreferencesRequest {
  favoriteMetrics?: string[];
  defaultTimeRange?: TimeRangeOption;
  defaultGroupBy?: string[];
  chartPreferences?: Partial<ChartPreferences>;
  notificationSettings?: Partial<NotificationPreferences>;
}

// ============ User Intelligence API ============

export const userIntelligenceApi = {
  // ---- Preferences ----

  // Get user preferences
  getPreferences: () =>
    api.get<{ success: boolean; data: UserPreferences }>('/user/preferences'),

  // Update user preferences
  updatePreferences: (updates: UpdatePreferencesRequest) =>
    api.put<{ success: boolean; data: UserPreferences }>('/user/preferences', updates),

  // Auto-infer preferences from behavior
  inferPreferences: () =>
    api.post<{ success: boolean; data: Partial<UserPreferences> }>('/user/preferences/infer'),

  // ---- Patterns ----

  // Get user's detected patterns
  getPatterns: () =>
    api.get<{ success: boolean; data: UserPatterns }>('/user/patterns'),

  // Get pattern summary with insights
  getPatternSummary: () =>
    api.get<{ success: boolean; data: PatternSummary }>('/user/patterns/summary'),

  // ---- Behavior ----

  // Get user's behavior summary
  getBehavior: () =>
    api.get<{ success: boolean; data: UserBehavior }>('/user/behavior'),

  // Get top query types
  getTopQueries: (limit?: number) =>
    api.get<{ success: boolean; data: QueryTypeFrequency[] }>('/user/behavior/top-queries', {
      params: { limit },
    }),

  // Get top workflows
  getTopWorkflows: (limit?: number) =>
    api.get<{ success: boolean; data: WorkflowFrequency[] }>('/user/behavior/top-workflows', {
      params: { limit },
    }),

  // Get query history
  getQueryHistory: (days?: number) =>
    api.get<{ success: boolean; data: QueryHistoryEntry[] }>('/user/behavior/history', {
      params: { days },
    }),

  // Track a query
  trackQuery: (workflowId: string, question: string, queryType?: QueryType) =>
    api.post<{ success: boolean; data: { id: string } }>('/user/behavior/track', {
      workflowId,
      question,
      queryType,
    }),

  // ---- Recommendations ----

  // Get personalized recommendations
  getRecommendations: (limit?: number) =>
    api.get<{ success: boolean; data: Recommendation[] }>('/user/recommendations', {
      params: { limit },
    }),

  // Get quick actions
  getQuickActions: (limit?: number) =>
    api.get<{ success: boolean; data: QuickAction[] }>('/user/quick-actions', {
      params: { limit },
    }),

  // Get sequential recommendations based on current query
  getSequentialRecommendations: (currentQuery?: string) =>
    api.get<{ success: boolean; data: Recommendation[] }>('/user/recommendations/sequential', {
      params: { currentQuery },
    }),

  // Provide feedback on a recommendation
  submitFeedback: (recommendationId: string, helpful: boolean, comment?: string) =>
    api.post<{ success: boolean; data: { message: string } }>(
      `/user/recommendations/${recommendationId}/feedback`,
      { helpful, comment }
    ),

  // ---- Colleagues Activity ----

  // Get colleagues activity for the same workflow
  getColleaguesActivity: (workflowId?: string, limit?: number) =>
    api.get<{
      success: boolean;
      data: {
        colleagues: ColleagueActivity[];
        trending: TrendingQuery[];
      };
    }>('/user/colleagues-activity', { params: { workflowId, limit } }),

  // ---- Watch List ----

  // Get user's custom watch list
  getWatchList: () =>
    api.get<{ success: boolean; data: WatchListItem[] }>('/user/watch-list'),

  // Add item to watch list
  addWatchListItem: (item: Omit<WatchListItem, 'id' | 'alertEnabled' | 'lastValue' | 'trend' | 'trendPercent' | 'updatedAt'>) =>
    api.post<{ success: boolean; data: WatchListItem }>('/user/watch-list', item),

  // Update watch list item
  updateWatchListItem: (id: string, updates: Partial<WatchListItem>) =>
    api.put<{ success: boolean; data: WatchListItem }>(`/user/watch-list/${id}`, updates),

  // Delete watch list item
  deleteWatchListItem: (id: string) =>
    api.delete<{ success: boolean; message: string }>(`/user/watch-list/${id}`),
};

// ============================================
// MEMORY API (SimpleMem)
// ============================================

export const memoryApi = {
  // User memories
  getUserMemories: (params?: { page?: number; limit?: number; sortBy?: string; sortOrder?: string }) =>
    api.get('/memory/user', { params }),

  // Workflow memories
  getWorkflowMemories: (workflowId: string, params?: { page?: number; limit?: number }) =>
    api.get(`/memory/workflow/${workflowId}`, { params }),

  // Delete memory
  deleteFact: (factId: string) =>
    api.delete(`/memory/facts/${factId}`),

  // Toggle exclude
  toggleExclude: (factId: string) =>
    api.patch(`/memory/facts/${factId}/exclude`),

  // Stats
  getStats: () =>
    api.get('/memory/stats'),

  // Config (admin)
  getConfig: () =>
    api.get('/memory/config'),

  updateConfig: (data: {
    llmConfigId?: string;
    embeddingModel?: string;
    maxMemoriesPerUser?: number;
    maxMemoriesPerWorkflow?: number;
    pruneThresholdDays?: number;
    minAccessCount?: number;
    isActive?: boolean;
  }) =>
    api.put('/memory/config', data),

  // Prune (admin)
  triggerPrune: () =>
    api.post('/memory/prune'),

  // Wave 3C — unclassified facts listing + reclassify.
  listUnclassified: () =>
    api.get('/memory/facts/unclassified'),

  reclassifyFact: (factId: string, factType: string) =>
    api.patch(`/memory/facts/${factId}/factType`, { factType }),

  // Stale dated project facts — admin review surface.
  listStaleDated: () =>
    api.get('/memory/facts/stale-dated'),

  archiveFact: (factId: string) =>
    api.post(`/memory/facts/${factId}/archive`),
};

// ============================================================
// Actionable AI
// ============================================================

export interface ActionProposalResponse {
  id: string;
  sessionId: string;
  userId: string;
  actionType: 'sql_write' | 'knowledge_update';
  title: string;
  description: string;
  reasoning: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: string;
  version: number;
  expiresAt: string | null;
  executedAt: string | null;
  dryRunChecksum: string | null;
  dryRunExpiresAt: string | null;
  dryRunResult: string | null;
  workflowId: string | null;
  createdAt: string;
  updatedAt: string;
  sqlAction?: SqlActionResponse | null;
  knowledgeAction?: KnowledgeActionResponse | null;
}

export interface SqlActionResponse {
  id: string;
  actionId: string;
  sql: string;
  originalSql: string;
  targetTable: string;
  whereClause: string | null;
  estimatedRows: number | null;
  actualRows: number | null;
  connectionId: string;
  beforeSnapshot: string | null;
  afterSnapshot: string | null;
}

export interface KnowledgeActionResponse {
  id: string;
  actionId: string;
  operationType: string;
  documentId: string | null;
  documentTitle: string | null;
  content: string | null;
}

export interface DryRunResultResponse {
  success: boolean;
  affectedRows: number;
  beforeSnapshot: Record<string, any>[];
  afterSnapshot: Record<string, any>[];
  checksum: string;
  expiresAt: string;
  error?: string;
}

export interface ActionAuditLogResponse {
  id: string;
  actionId: string;
  event: string;
  actorId: string;
  details: string | null;
  createdAt: string;
}

export const actionApi = {
  getAll: (params?: { page?: number; limit?: number; status?: string }) =>
    api.get('/actions', { params }),

  getById: (id: string) =>
    api.get(`/actions/${id}`),

  dryRun: (id: string, data?: { sql?: string }) =>
    api.post(`/actions/${id}/dry-run`, data || {}),

  execute: (id: string, data?: { version?: number; sql?: string }) =>
    api.post(`/actions/${id}/execute`, data || {}),

  approve: (id: string) =>
    api.post(`/actions/${id}/approve`),

  reject: (id: string, reason?: string) =>
    api.post(`/actions/${id}/reject`, { reason }),

  cancel: (id: string) =>
    api.delete(`/actions/${id}`),

  getAudit: (id: string) =>
    api.get(`/actions/${id}/audit`),
};

// ============================================
// DOCUMENT INTELLIGENCE API
// ============================================

export type IntelDocType = 'contract' | 'policy' | 'manual' | 'report' | 'kyc';
export type IntelProcessingStatus = 'processing' | 'completed' | 'failed';

export interface IntelDocument {
  id: string;
  title: string;
  fileName: string;
  docType: IntelDocType;
  status: IntelProcessingStatus;
  totalPages: number;
  totalChunks: number;
  departments: string[];
  regions: string[];
  fileSize: number;
  createdAt: string;
  updatedAt: string;
}

export interface IntelSearchResult {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  pageNumber: number;
  section?: string;
  content: string;
  score: number;
}

export interface IntelQueryResult {
  answer: string;
  citations: Array<{
    documentId: string;
    documentTitle: string;
    pageNumber: number;
    section?: string;
    content: string;
    score: number;
  }>;
  chunks: IntelSearchResult[];
}

export interface IntelVectorStats {
  totalDocuments: number;
  totalChunks: number;
  totalPages: number;
  byDocType: Record<string, number>;
  byStatus: Record<string, number>;
}

export const documentIntelApi = {
  // Upload a document
  upload: (formData: FormData) =>
    api.post('/v1/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    }),

  // Get processing status for a document
  getStatus: (id: string) =>
    api.get<{ success: boolean; data: { status: IntelProcessingStatus; progress?: number } }>(
      `/v1/documents/${id}/status`
    ),

  // List all documents with pagination and filters
  getAll: (params?: { page?: number; limit?: number; docType?: string; search?: string }) =>
    api.get<{ success: boolean; data: { documents: IntelDocument[]; total: number; page: number; limit: number } }>(
      '/v1/documents',
      { params }
    ),

  // Get single document detail
  getById: (id: string) =>
    api.get<{ success: boolean; data: IntelDocument }>(`/v1/documents/${id}`),

  // Delete a document
  delete: (id: string) =>
    api.delete<{ success: boolean }>(`/v1/documents/${id}`),

  // Vector similarity search
  vectorSearch: (data: { question: string; topN?: number; filter?: any; scoreThreshold?: number }) =>
    api.post<{ success: boolean; data: { results: IntelSearchResult[]; total: number } }>(
      '/v1/documents/vector/search',
      data
    ),

  // Get vector store statistics
  vectorStats: () =>
    api.get<{ success: boolean; data: IntelVectorStats }>('/v1/documents/vector/stats'),

  // Get vector index status for a document
  vectorIndex: (docId: string) =>
    api.get<{ success: boolean; data: { indexed: boolean; chunkCount: number } }>(
      `/v1/documents/vector/index/${docId}`
    ),

  // Import from Google Docs/Sheets URL
  importFromUrl: (data: { url: string; title?: string; docType?: string; departments?: string[] }) =>
    api.post('/v1/documents/import-url', data),

  // Hybrid query (pgvector + PageIndex + LLM answer)
  query: (data: { question: string; topN?: number; usePageIndex?: boolean }) =>
    api.post<{ success: boolean; data: IntelQueryResult }>(
      '/v1/documents/query',
      data,
      { timeout: 60000 }
    ),

  // Query within a specific document
  queryDoc: (id: string, data: { question: string; topN?: number; usePageIndex?: boolean }) =>
    api.post<{ success: boolean; data: IntelQueryResult }>(
      `/v1/documents/${id}/query`,
      data,
      { timeout: 60000 }
    ),
};

// ---------------------------------------------------------------------------
// KYC Case Management
// ---------------------------------------------------------------------------

export interface KycCaseListItem {
  id: string;
  caseName: string;
  entityName: string;
  entityType: string;
  status: string;
  riskLevel: string | null;
  assignedTo: { id: string; name: string; email: string } | null;
  createdBy: { id: string; name: string; email: string } | null;
  documentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface KycCaseDetail extends KycCaseListItem {
  reportUrl: string | null;
  completeness: any | null;
  uboChain: any | null;
  sanctions: any | null;
  documents: Array<{
    id: string;
    docRole: string;
    document: {
      id: string;
      title: string;
      docType: string;
      filePath: string;
      processingStatus: string;
      chunkCount: number | null;
      vectorizedAt: string | null;
      createdAt: string;
    };
    createdAt: string;
  }>;
}

export const kycApi = {
  // List cases with filters
  list: (params?: { status?: string; entityName?: string; page?: number; limit?: number }) =>
    api.get<{ success: boolean; cases: KycCaseListItem[]; total: number; page: number; limit: number }>(
      '/v1/kyc/cases',
      { params }
    ),

  // Get single case detail
  getById: (id: string) =>
    api.get<{ success: boolean; case: KycCaseDetail }>(`/v1/kyc/cases/${id}`),

  // Create new case with file uploads
  create: (data: FormData) =>
    api.post<{ success: boolean; caseId: string; status: string; documentIds: string[]; statusUrl: string }>(
      '/v1/kyc/cases',
      data,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    ),

  // Update case
  update: (id: string, data: { status?: string; assignedToId?: string; riskLevel?: string }) =>
    api.patch<{ success: boolean; case: KycCaseListItem }>(`/v1/kyc/cases/${id}`, data),

  // Delete case
  delete: (id: string) =>
    api.delete<{ success: boolean }>(`/v1/kyc/cases/${id}`),

  // Run completeness check
  runCompleteness: (id: string) =>
    api.post<{ success: boolean; completeness: any }>(`/v1/kyc/cases/${id}/completeness`),

  // Get/trigger UBO analysis
  getUbo: (id: string) =>
    api.get<{ success: boolean; cached: boolean; ubo: any }>(`/v1/kyc/cases/${id}/ubo`),

  // Sanctions check
  checkSanctions: (entities: Array<{ name: string; type: string }>) =>
    api.post<{ success: boolean; results: any[] }>('/v1/kyc/cases/sanctions/check', { entities }),

  // Import sanctions list
  importSanctions: (data: { listSource: string; entries: any[] }) =>
    api.post<{ success: boolean }>('/v1/kyc/cases/sanctions/import', data),
};

// ---------------------------------------------------------------------------
// Vector Index Maintenance (F-VEC-04)
// ---------------------------------------------------------------------------

export const vectorMaintenanceApi = {
  // Get overall vector index health
  getHealth: () =>
    api.get<{ success: boolean; data: any }>('/v1/vector/health'),

  // Get per-document embedding status
  getDocuments: (params?: { page?: number; limit?: number; status?: string; search?: string }) =>
    api.get<{ success: boolean; data: { documents: any[]; total: number; page: number; limit: number } }>(
      '/v1/vector/documents',
      { params }
    ),

  // Trigger re-indexing for a single document
  rebuild: (docId: string) =>
    api.post<{ success: boolean; message: string; docId: string; status: string }>(
      `/v1/vector/rebuild/${docId}`
    ),

  // Trigger re-indexing for all failed documents
  rebuildAllFailed: () =>
    api.post<{ success: boolean; message: string; count: number }>(
      '/v1/vector/rebuild-all'
    ),
};

// ---------------------------------------------------------------------------
// Usage Monitoring Dashboard (F-ADMIN-04)
// ---------------------------------------------------------------------------

export const usageDashboardApi = {
  getSummary: () =>
    api.get<{ success: boolean; data: any }>('/v1/usage/summary'),

  getTrends: (period: string) =>
    api.get<{ success: boolean; data: { period: string; trends: any[] } }>(
      '/v1/usage/trends',
      { params: { period } }
    ),

  getVectorHealth: () =>
    api.get<{ success: boolean; data: any }>('/v1/usage/vector-health'),

  getModuleUsage: (period: string) =>
    api.get<{ success: boolean; data: { period: string; modules: any[]; total: number } }>(
      '/v1/usage/module-usage',
      { params: { period } }
    ),
};

// ---------------------------------------------------------------------------
// InsightVex Enterprise Query (F-IV-05)
// ---------------------------------------------------------------------------

export const insightvexApi = {
  query: (data: { question: string; sessionId?: string; forceIntent?: string }) =>
    api.post('/v1/insightvex/query', data),

  hybrid: (data: { question: string; sessionId?: string }) =>
    api.post('/v1/insightvex/hybrid', data),

  getSession: (id: string) => api.get(`/v1/insightvex/session/${id}`),

  listSessions: () => api.get('/v1/insightvex/sessions'),

  deleteSession: (id: string) => api.delete(`/v1/insightvex/session/${id}`),
};

// ---------------------------------------------------------------------------
// License Management
// ---------------------------------------------------------------------------

export const licenseApi = {
  activate: (licenseKey: string) => api.post('/v1/license/activate', { licenseKey }),
  getStatus: () => api.get('/v1/license/status'),
  deactivate: () => api.delete('/v1/license/deactivate'),
  refresh: () => api.post('/v1/license/refresh'),
  // T1b — Platform admin cross-tenant License 管理
  adminListAll: () => api.get('/v1/license/admin/all'),
  adminUpsert: (body: {
    tenantId: string;
    licenseKey: string;
    features?: Record<string, boolean>;
    plan?: string;
    expiresAt?: string | null;
  }) => api.post('/v1/license/admin/upsert', body),
};

// ---------------------------------------------------------------------------
// ListenME Integration
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// LTC Residents API (Epic 2 Task 2.7 — Resident CRUD)
// ---------------------------------------------------------------------------
// REST endpoints mounted at `/api/v1/ltc/residents` (server/src/app.ts).
// Tenant scoping happens server-side via `withTenantContext` + the
// `requireTenantIndustry(['long_term_care'])` gate inside the router. The
// client never needs to pass a tenant id; the auth header + host derive it.
//
// `Resident` shape (mirrors the Prisma model — keep in sync with
// schema.prisma `model Resident`):

export type LtcResidentStatus = 'active' | 'discharged';

/** LTC E5 Phase 4.2: roles surfaced on ResidentBinding. Matches the stringly
 *  typed `role` column in the Prisma schema. */
export type LtcResidentBindingRole =
  | 'family_primary'
  | 'family_backup'
  | 'caregiver'
  | 'case_manager'
  | 'nurse'
  | 'supervisor';

export interface LtcResidentBinding {
  id: string;
  tenantId: string;
  residentId: string;
  endUserId: string;
  role: LtcResidentBindingRole;
  priority: number;
  createdAt: string;
  updatedAt: string;
}

export interface LtcResident {
  id: string;
  tenantId: string;
  alias: string;
  externalId: string | null;
  condition: string | null;
  bedNumber: string | null;
  status: LtcResidentStatus;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
  /** LTC E5 Phase 4.2: present on the single-resident GET; the list GET
   *  may omit it for payload size. UIs should treat missing as `[]` and
   *  not assume bindings exist. */
  bindings?: LtcResidentBinding[];
}

export interface LtcResidentCreatePayload {
  alias: string;
  externalId?: string;
  condition?: string;
  bedNumber?: string;
}

export interface LtcResidentUpdatePayload {
  alias?: string;
  externalId?: string;
  condition?: string;
  bedNumber?: string;
  status?: LtcResidentStatus;
}

export const residentsApi = {
  list: (params?: { status?: LtcResidentStatus }) =>
    api.get('/v1/ltc/residents', { params }),
  get: (id: string) => api.get(`/v1/ltc/residents/${id}`),
  create: (data: LtcResidentCreatePayload) =>
    api.post('/v1/ltc/residents', data),
  update: (id: string, data: LtcResidentUpdatePayload) =>
    api.patch(`/v1/ltc/residents/${id}`, data),
  remove: (id: string) => api.delete(`/v1/ltc/residents/${id}`),
};

// ---------------------------------------------------------------------------
// LTC Family Binding API (Epic 5 Tasks 5.7d/5.7e — family LINE QR codes)
// ---------------------------------------------------------------------------
// REST endpoint mounted at `/api/v1/ltc/residents/:residentId/family-binding-codes`
// (server/src/routes/ltc-family-binding.ts). Role gate is tenant_admin OR
// supervisor OR case_manager; industry gate is `long_term_care`.
//
// The mint response returns a `qrPngUrl` that is *path-only* (e.g.
// `/uploads/ltc-binding/<code>.png`). The detail page composes it with the
// API origin (VITE_API_URL stripped of `/api`) to form a fully-qualified URL
// for the <img src> attribute.

export type LtcFamilyBindingRole = 'family_primary' | 'family_backup';
export type LtcFamilyBindingChannel = 'line';

export interface MintFamilyBindingPayload {
  role: LtcFamilyBindingRole;
  targetChannel: LtcFamilyBindingChannel;
}

export interface MintedFamilyBindingCode {
  code: string;
  deepLink: string;
  qrPngUrl: string;
  expiresAt: string; // ISO 8601
}

export const familyBindingApi = {
  mint: (residentId: string, payload: MintFamilyBindingPayload) =>
    api.post<{ success: boolean; data: MintedFamilyBindingCode }>(
      `/v1/ltc/residents/${residentId}/family-binding-codes`,
      payload,
    ),
};

// ---------------------------------------------------------------------------
// LTC Incidents API (Epic 3 Task 3.7-server — Incident reports)
// ---------------------------------------------------------------------------
// REST endpoints mounted at `/api/v1/ltc/incidents` (server/src/app.ts).
// Tenant scoping happens server-side via `withTenantContext` + the
// `requireTenantIndustry(['long_term_care'])` gate inside the router.
//
// `IncidentReport` shape mirrors the Prisma model `IncidentReport`. Statuses
// are derived from acknowledgedAt / closedAt / escalationLevel on the client
// (see `derivedIncidentStatus` in the page module).

export type LtcIncidentType = 'fall' | 'choking' | 'medication' | 'elopement' | 'other';
export type LtcIncidentSeverity = 'low' | 'medium' | 'high' | 'critical';
export type LtcIncidentStatusFilter = 'unacked' | 'escalating' | 'acknowledged' | 'closed';

export interface LtcIncident {
  id: string;
  tenantId: string;
  residentId: string;
  type: LtcIncidentType;
  severity: LtcIncidentSeverity;
  occurredAt: string;
  reportedAt: string;
  reporterEndUserId: string;
  voiceNoteUrl: string | null;
  description: string;
  acknowledgedAt: string | null;
  acknowledgedByEndUserId: string | null;
  escalationLevel: number;
  escalatedAt: string | null;
  followUpNotes: string | null;
  draftReportDocId: string | null;
  closedAt: string | null;
  promotedFromAlertId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LtcIncidentCreatePayload {
  residentId: string;
  type: LtcIncidentType;
  severity: LtcIncidentSeverity;
  occurredAt: string;
  description: string;
  voiceNoteUrl?: string;
  reporterEndUserId: string;
}

export interface LtcIncidentClosePayload {
  followUpNotes?: string;
}

export const incidentsApi = {
  list: (params?: { status?: LtcIncidentStatusFilter }) =>
    api.get('/v1/ltc/incidents', { params }),
  get: (id: string) => api.get(`/v1/ltc/incidents/${id}`),
  create: (data: LtcIncidentCreatePayload) =>
    api.post('/v1/ltc/incidents', data),
  acknowledge: (id: string) => api.post(`/v1/ltc/incidents/${id}/acknowledge`),
  close: (id: string, data: LtcIncidentClosePayload = {}) =>
    api.post(`/v1/ltc/incidents/${id}/close`, data),
};

// ---------------------------------------------------------------------------
// LTC High-Stress Flags API (Epic 4 Task 4.5-server — caregiver stress triage)
// ---------------------------------------------------------------------------
// REST endpoints mounted at `/api/v1/ltc/high-stress-flags`. Tenant scoping
// happens server-side via `withTenantContext` + `requireTenantIndustry`.
//
// NO create endpoint — flags are written exclusively by the agent-loop stress
// detector (Task 4.4). Manual creation would bypass the scoring provenance
// that case-managers need for false-positive calibration.

export type LtcReviewStatus =
  | 'pending'
  | 'confirmed'
  | 'false_positive'
  | 'resolved';

export type LtcTriggerKind =
  | 'time_window'
  | 'keyword'
  | 'consecutive'
  | 'bpsd';

export interface LtcTriggerReason {
  kind: LtcTriggerKind;
  detail: string;
  weight: number;
}

export interface LtcHighStressFlag {
  id: string;
  tenantId: string;
  residentId: string;
  familyEndUserId: string;
  sourceConversationId: string;
  sourceMessageId: string;
  riskScore: number;
  triggerReasons: LtcTriggerReason[];
  flaggedAt: string;
  reviewStatus: LtcReviewStatus;
  reviewedByUserId: string | null;
  reviewNotes: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LtcReviewPayload {
  status: LtcReviewStatus;
  reviewNotes?: string;
}

export const highStressFlagsApi = {
  list: (params?: { status?: LtcReviewStatus; limit?: number }) =>
    api.get('/v1/ltc/high-stress-flags', { params }),
  get: (id: string) => api.get(`/v1/ltc/high-stress-flags/${id}`),
  review: (id: string, payload: LtcReviewPayload) =>
    api.patch(`/v1/ltc/high-stress-flags/${id}/review`, payload),
};

// ---------------------------------------------------------------------------
// LTC Interview Knowledge review helpers (Epic 5 Task 5.8-client)
// ---------------------------------------------------------------------------
// The interview review page reuses three existing surfaces:
//   - `listenmeApi.getTasks({ status: 2 })` for completed interviews,
//   - `documentIntelApi.getAll({ docType: 'INTERVIEW_KNOWLEDGE' })` for
//     extracted entries and `documentIntelApi.getById(:id)` for the
//     reviewStatus that the listing strips,
//   - this thin PATCH wrapper for approve/reject.
//
// NOTE: the server-side PATCH `/api/v1/documents/:id` route is the spec's
// expected contract (`docs/plans/2026-05-27-ltc-bpsd-pim-listenme-binding.md`
// §Task 5.8 step 5.8.2) but is NOT yet present in
// `server/src/routes/documents.ts`. Until Sub-B lands it, calls will 404
// and surface via the page's error toast. The call is kept here so the
// client side ships per spec.

export type LtcInterviewReviewStatus = 'pending_review' | 'published' | 'rejected';

export const ltcInterviewsApi = {
  updateReviewStatus: (id: string, reviewStatus: LtcInterviewReviewStatus) =>
    api.patch(`/v1/documents/${id}`, { reviewStatus }),
};

export const listenmeApi = {
  // Config
  getConfig: () => api.get('/v1/listenme/config'),
  updateConfig: (data: any) => api.put('/v1/listenme/config', data),
  testConnection: () => api.post('/v1/listenme/config/test'),
  // Tasks (proxied via MCP)
  getTasks: (params?: any) => api.get('/v1/listenme/tasks', { params }),
  createTask: (data: any) => api.post('/v1/listenme/tasks', data),
  getTask: (id: string) => api.get(`/v1/listenme/tasks/${id}`),
  updateTask: (id: string, data: any) => api.put(`/v1/listenme/tasks/${id}`, data),
  deleteTask: (id: string) => api.delete(`/v1/listenme/tasks/${id}`),
  // Feedback
  getFeedback: (params?: any) => api.get('/v1/listenme/feedback', { params }),
  getFeedbackDetail: (id: string) => api.get(`/v1/listenme/feedback/${id}`),
  getTopics: () => api.get('/v1/listenme/topics'),
  getInsights: (params?: any) => api.get('/v1/listenme/insights', { params }),
  generateInsights: (taskId?: string) => api.post('/v1/listenme/insights/generate', { taskId }),
  sync: () => api.post('/v1/listenme/sync'),
};

// ---------------------------------------------------------------------------
// ChannelVex API
// ---------------------------------------------------------------------------

export const channelVexApi = {
  // Tenants
  getTenants: (params?: { showAll?: boolean }) => api.get('/v1/channelvex/tenants', { params }),
  createTenant: (data: any) => api.post('/v1/channelvex/tenants', data),
  getTenant: (id: string) => api.get(`/v1/channelvex/tenants/${id}`),
  updateTenant: (id: string, data: any) => api.put(`/v1/channelvex/tenants/${id}`, data),
  deleteTenant: (id: string) => api.delete(`/v1/channelvex/tenants/${id}`),

  // Channels
  getChannels: (tenantId: string) => api.get(`/v1/channelvex/tenants/${tenantId}/channels`),
  createChannel: (tenantId: string, data: any) => api.post(`/v1/channelvex/tenants/${tenantId}/channels`, data),
  updateChannel: (tenantId: string, channelId: string, data: any) => api.put(`/v1/channelvex/tenants/${tenantId}/channels/${channelId}`, data),
  deleteChannel: (tenantId: string, channelId: string) => api.delete(`/v1/channelvex/tenants/${tenantId}/channels/${channelId}`),

  // Templates
  getTemplates: (tenantId: string) => api.get(`/v1/channelvex/tenants/${tenantId}/templates`),
  updateTemplates: (tenantId: string, templates: any[]) => api.put(`/v1/channelvex/tenants/${tenantId}/templates`, { templates }),

  // Conversations
  getConversations: (tenantId: string, params?: any) => api.get(`/v1/channelvex/tenants/${tenantId}/conversations`, { params }),
  getConversation: (conversationId: string) => api.get(`/v1/channelvex/conversations/${conversationId}`),

  // Analytics
  getAnalytics: (tenantId: string) => api.get(`/v1/channelvex/tenants/${tenantId}/analytics`),

  // Members
  getMembers: (tenantId: string) => api.get(`/v1/channelvex/tenants/${tenantId}/members`),
  addMember: (tenantId: string, data: { email: string; role?: string }) => api.post(`/v1/channelvex/tenants/${tenantId}/members`, data),
  updateMemberRole: (tenantId: string, memberId: string, data: { role: string }) => api.put(`/v1/channelvex/tenants/${tenantId}/members/${memberId}`, data),
  removeMember: (tenantId: string, memberId: string) => api.delete(`/v1/channelvex/tenants/${tenantId}/members/${memberId}`),

  // Tenant documents (KB)
  getTenantDocuments: (tenantId: string) =>
    api.get('/v1/documents', { params: { channelVexTenantId: tenantId } }),
  uploadTenantDocument: (tenantId: string, formData: FormData) => {
    formData.append('channelVexTenantId', tenantId);
    return api.post('/v1/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  deleteTenantDocument: (docId: string) =>
    api.delete(`/v1/documents/${docId}`),

  // HR Recruitment
  getHrCandidates: (tenantId: string, params?: { state?: string; jobTag?: string; page?: number; limit?: number }) =>
    api.get(`/v1/channelvex/tenants/${tenantId}/hr/candidates`, { params }),
  getHrCandidate: (tenantId: string, candidateId: string) =>
    api.get(`/v1/channelvex/tenants/${tenantId}/hr/candidates/${candidateId}`),
  updateHrUsers: (tenantId: string, hrUsers: Array<{ channelType: string; channelUserId: string }>) =>
    api.put(`/v1/channelvex/tenants/${tenantId}/hr-users`, { hrUsers }),

  // ── Voice admin (Plans A+B — auth-gated) ─────────────────────────────
  voiceGetConfig: (tenantId: string) =>
    api.get(`/v1/channelvex/tenants/${tenantId}/voice/config`),
  voicePutConfig: (tenantId: string, data: any) =>
    api.put(`/v1/channelvex/tenants/${tenantId}/voice/config`, data),
  voiceGetUsage: (tenantId: string, params?: { from?: string; to?: string }) =>
    api.get(`/v1/channelvex/tenants/${tenantId}/voice/usage`, { params }),
  voiceGetSession: (sessionId: string, params: { tenantId: string; conversationId: string }) =>
    api.get(`/v1/channelvex/voice/sessions/${sessionId}`, { params }),
  voiceGetTranscripts: (params?: { limit?: number; channelType?: string }) =>
    api.get(`/v1/channelvex/voice/transcripts`, { params }),
  voiceStartAdmin: (data: { tenantId: string; conversationId: string; endUserId: string }) =>
    api.post(`/v1/channelvex/voice/start`, data),
  voiceEndAdmin: (data: { tenantId: string; conversationId: string; sessionId: string }) =>
    api.post(`/v1/channelvex/voice/end`, data),
};

// ---------------------------------------------------------------------------
// Tutor API (Education Industry Pack — Lane G G3)
//
// Endpoints (per plan §2.4.3):
//   GET  /api/v1/channelvex/tenants/:id/tutor-settings        (admin)
//   PUT  /api/v1/channelvex/tenants/:id/tutor-settings        (admin + industry='education')
//   GET  /api/v1/tutor/students/:endUserId/preferences        (admin)
//   PUT  /api/v1/tutor/students/:endUserId/preferences        (admin)
//   POST /api/v1/tutor/lecture-ingest                          (platform_admin)
// Plus a tenant-scoped list endpoint used by StudentPreferencesList (G5):
//   GET  /api/v1/channelvex/tenants/:id/tutor/student-preferences
// ---------------------------------------------------------------------------

export interface TutorPostclassPushSchedule {
  enabled: boolean;
  intervals: string[];   // e.g. ['1h', '24h', '7d']
  timeWindow: string;    // 'HH:MM-HH:MM'
  maxPerDay: number;
}

export interface TutorTenantSettings {
  tutorPostclassPushSchedule: TutorPostclassPushSchedule;
  tutorMasteryCrossClassVisible: boolean;
}

export interface TutorStudentPreferences {
  endUserId: string;
  tenantId: string;
  selfPracticeOptIn: boolean;
  selfPracticeLastActiveAt: string | null;
  postClassPushOptOut: boolean;
  quietHoursStart: string | null; // 'HH:MM'
  quietHoursEnd: string | null;
  notificationChannelsJson: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TutorStudentPreferencesListItem extends TutorStudentPreferences {
  endUserDisplayName?: string | null;
}

export interface TutorLectureIngestRequest {
  classId: string;
  className?: string;
  teacherName?: string;
  teacherUserId?: string;
  language?: string;
  /** Lecture media file: mp4 / mov / m4a / mp3 / wav / webm */
  media?: File;
  /** Slide / handout file: pptx / pdf / docx / md */
  slide?: File;
}

export interface TutorIngestStage {
  id: string;
  name: string;
  status: string;
  startedAt: string | null;
  finishedAt: string | null;
  errorMessage: string | null;
}

export interface TutorIngestJob {
  id: string;
  tenantId: string;
  classId: string | null;
  lectureId: string;
  uploaderUserId: string;
  status: string; // 'pending' | 'running' | 'succeeded' | 'failed' | 'cancelled'
  metadataJson: { className?: string; teacherName?: string; language?: string } | null;
  retryCount: number;
  errorMessage: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  stages: TutorIngestStage[];
}

export const tutorApi = {
  // Tenant-level tutor settings
  getTenantSettings: (tenantId: string) =>
    api.get<{ success: boolean; data: TutorTenantSettings }>(
      `/v1/channelvex/tenants/${tenantId}/tutor-settings`,
    ),
  putTenantSettings: (tenantId: string, body: Partial<TutorTenantSettings>) =>
    api.put<{ success: boolean; data: TutorTenantSettings }>(
      `/v1/channelvex/tenants/${tenantId}/tutor-settings`,
      body,
    ),

  // Per-student preferences (read-only Phase 1 admin UI)
  listStudentPreferences: (
    tenantId: string,
    params?: { page?: number; pageSize?: number },
  ) =>
    api.get<{
      success: boolean;
      data: { items: TutorStudentPreferencesListItem[]; total: number };
    }>(`/v1/channelvex/tenants/${tenantId}/tutor/student-preferences`, { params }),
  getStudentPreferences: (endUserId: string) =>
    api.get<{ success: boolean; data: TutorStudentPreferences }>(
      `/v1/tutor/students/${endUserId}/preferences`,
    ),
  putStudentPreferences: (
    endUserId: string,
    body: Partial<TutorStudentPreferences>,
  ) =>
    api.put<{ success: boolean; data: TutorStudentPreferences }>(
      `/v1/tutor/students/${endUserId}/preferences`,
      body,
    ),

  // Lecture ingest — multipart upload (media + slide). Server stores files
  // under uploads/tutor-ingest/<tenantId>/_staging/<uuid>/, creates an
  // IngestJob row, and the leader-only orchestrator picks it up.
  triggerLectureIngest: (body: TutorLectureIngestRequest) => {
    const fd = new FormData();
    fd.append('classId', body.classId);
    if (body.className !== undefined) fd.append('className', body.className);
    if (body.teacherName !== undefined) fd.append('teacherName', body.teacherName);
    if (body.teacherUserId !== undefined) fd.append('teacherUserId', body.teacherUserId);
    if (body.language !== undefined) fd.append('language', body.language);
    if (body.media) fd.append('media', body.media);
    if (body.slide) fd.append('slide', body.slide);
    return api.post<{
      success: boolean;
      data: { jobId: string; lectureId: string; status: string; inputCount: number };
    }>(`/v1/tutor/lecture-ingest`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // List recent ingest jobs for the active tenant (or another tenant if
  // platform admin passes ?tenantId=…). Includes per-stage status.
  listLectureIngestJobs: (
    params?: { tenantId?: string; page?: number; pageSize?: number },
  ) =>
    api.get<{
      success: boolean;
      data: { items: TutorIngestJob[]; total: number };
    }>(`/v1/tutor/lecture-ingest/jobs`, { params }),

  /**
   * Phase 1 image-gen — last-24h count + total storage bytes for this tenant.
   * platform_admin or tenant_admin only, industry must be 'education'.
   */
  getImageGenStats: (tenantId: string) =>
    api.get<{
      success: boolean;
      data: { last24h: number; totalBytes: number };
    }>(`/v1/channelvex/tenants/${tenantId}/tutor/image-gen/stats`),
};

export const messagingApi = {
  getLinks: () => api.get('/v1/messaging/links'),
  deleteLink: (id: string) => api.delete(`/v1/messaging/links/${id}`),
  getStatus: () => api.get('/v1/messaging/status'),
  disconnect: () => api.post('/v1/messaging/disconnect'),
  getChannelHealth: () => api.get('/v1/messaging/channels/health'),
  getChatHistory: (userId: string, page = 1, pageSize = 50) =>
    api.get(`/v1/messaging/chat-history/${userId}?page=${page}&pageSize=${pageSize}`),
};

// ---------------------------------------------------------------------------
// Workspace API
// ---------------------------------------------------------------------------

export const workspaceApi = {
  getWorkspaces: () => api.get('/profile/workspaces'),
};

// ---------------------------------------------------------------------------
// Tenant Portal API — tenant scope is resolved server-side from the request
// Host header (PR5 `tenantContext` middleware). Calls below MUST be made on
// a tenant subdomain URL; the apex host has no tenant scope and these
// endpoints will reject with 4xx.
// ---------------------------------------------------------------------------

export const tenantPortalApi = {
  getProfile: () => api.get('/v1/tenant-portal/profile'),
  getConfig: () => api.get('/v1/tenant-portal/config'),
  getSettings: () => api.get('/v1/tenant-portal/settings'),
  updateSettings: (data: any) => api.put('/v1/tenant-portal/settings', data),
  getChannels: () => api.get('/v1/tenant-portal/channels'),
  createChannel: (data: any) => api.post('/v1/tenant-portal/channels', data),
  updateChannel: (chId: string, data: any) => api.put(`/v1/tenant-portal/channels/${chId}`, data),
  deleteChannel: (chId: string) => api.delete(`/v1/tenant-portal/channels/${chId}`),
  getTemplates: () => api.get('/v1/tenant-portal/templates'),
  updateTemplates: (templates: any[]) => api.put('/v1/tenant-portal/templates', { templates }),
  getAiSettings: () => api.get('/v1/tenant-portal/ai-settings'),
  updateAiSettings: (data: any) => api.put('/v1/tenant-portal/ai-settings', data),
  getHandoffRules: () => api.get('/v1/tenant-portal/handoff-rules'),
  updateHandoffRules: (data: any) => api.put('/v1/tenant-portal/handoff-rules', data),
  getConversations: (params?: any) => api.get('/v1/tenant-portal/conversations', { params }),
  getConversation: (convId: string) => api.get(`/v1/tenant-portal/conversations/${convId}`),
  deleteConversation: (convId: string) => api.delete(`/v1/tenant-portal/conversations/${convId}`),
  getEndUsers: (params?: any) => api.get('/v1/tenant-portal/end-users', { params }),
  getEndUser: (userId: string) => api.get(`/v1/tenant-portal/end-users/${userId}`),
  updateEndUser: (userId: string, data: any) => api.put(`/v1/tenant-portal/end-users/${userId}`, data),
  updateAccessRules: (userId: string, rules: any[]) => api.put(`/v1/tenant-portal/end-users/${userId}/access-rules`, { rules }),
  mergeEndUsers: (primaryUserId: string, mergeUserId: string) => api.post('/v1/tenant-portal/end-users/merge', { primaryUserId, mergeUserId }),
  bindChannelIdentity: (userId: string, data: { channelType: string; channelUserId: string }) => api.post(`/v1/tenant-portal/end-users/${userId}/bind`, data),
  deleteEndUser: (userId: string) => api.delete(`/v1/tenant-portal/end-users/${userId}`),
  getStorageSources: () => api.get('/v1/tenant-portal/storage-sources'),
  updateStorageSource: (id: string, data: any) => api.put(`/v1/tenant-portal/storage-sources/${id}`, data),
  deleteStorageSource: (id: string) => api.delete(`/v1/tenant-portal/storage-sources/${id}`),
  testStorageSource: (id: string) => api.post(`/v1/tenant-portal/storage-sources/${id}/test`),
  getStorageFolders: (id: string) => api.get(`/v1/tenant-portal/storage-sources/${id}/folders`),
  syncStorageSource: (id: string) => api.post(`/v1/tenant-portal/storage-sources/${id}/sync`),
  scanStorageSource: (id: string) => api.post(`/v1/tenant-portal/storage-sources/${id}/scan`),
  processStorageSource: (id: string) => api.post(`/v1/tenant-portal/storage-sources/${id}/process`),
  getStorageDocuments: (id: string) => api.get(`/v1/tenant-portal/storage-sources/${id}/documents`),
  deleteStorageDocument: (sourceId: string, docId: string) => api.delete(`/v1/tenant-portal/storage-sources/${sourceId}/documents/${docId}`),
  clearStorageDocuments: (sourceId: string) => api.delete(`/v1/tenant-portal/storage-sources/${sourceId}/documents`),
  getGoogleOAuthUrl: () => api.get('/v1/tenant-portal/storage-sources/oauth/google/authorize'),
  getOneDriveOAuthUrl: () => api.get('/v1/tenant-portal/storage-sources/oauth/onedrive/authorize'),
  // Folder mappings
  getFolderMappings: (sourceId: string) => api.get(`/v1/tenant-portal/storage-sources/${sourceId}/mappings`),
  createFolderMapping: (sourceId: string, data: any) => api.post(`/v1/tenant-portal/storage-sources/${sourceId}/mappings`, data),
  updateFolderMapping: (sourceId: string, mapId: string, data: any) => api.put(`/v1/tenant-portal/storage-sources/${sourceId}/mappings/${mapId}`, data),
  deleteFolderMapping: (sourceId: string, mapId: string) => api.delete(`/v1/tenant-portal/storage-sources/${sourceId}/mappings/${mapId}`),
  // Members
  getMembers: () => api.get('/v1/tenant-portal/members'),
  addMember: (data: { email: string; role?: string }) => api.post('/v1/tenant-portal/members', data),
  updateMemberRole: (memberId: string, data: { role: string }) => api.put(`/v1/tenant-portal/members/${memberId}`, data),
  removeMember: (memberId: string) => api.delete(`/v1/tenant-portal/members/${memberId}`),
  getDocuments: () => api.get('/v1/tenant-portal/documents'),
  uploadDocument: (formData: FormData) => api.post('/v1/tenant-portal/documents/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  deleteDocument: (docId: string) => api.delete(`/v1/tenant-portal/documents/${docId}`),
  // Phase 2 — verified contacts + merge history (Tasks 30-32)
  getVerifiedContacts: (userId: string) => api.get(`/v1/tenant-portal/end-users/${userId}/verified-contacts`),
  deleteVerifiedContact: (contactId: string) => api.delete(`/v1/tenant-portal/verified-contacts/${contactId}`),
  getMergeHistory: (userId: string) => api.get(`/v1/tenant-portal/end-users/${userId}/merge-history`),
};

// ============================================
// AGENT CHAT API
// ============================================

export const agentConfigApi = {
  getAll: () => api.get('/v1/agent/configs'),
  getById: (id: string) => api.get(`/v1/agent/configs/${id}`),
  create: (data: any) => api.post('/v1/agent/configs', data),
  update: (id: string, data: any) => api.put(`/v1/agent/configs/${id}`, data),
  delete: (id: string) => api.delete(`/v1/agent/configs/${id}`),
  getAvailable: () => api.get('/v1/agent/configs/available'),
};

export const agentChannelApi = {
  getBindings: () => api.get('/v1/agent/channel/bindings'),
  createBinding: (data: any) => api.post('/v1/agent/channel/bindings', data),
  updateBinding: (id: string, data: any) => api.put(`/v1/agent/channel/bindings/${id}`, data),
  deleteBinding: (id: string) => api.delete(`/v1/agent/channel/bindings/${id}`),
  testBinding: (id: string) => api.post(`/v1/agent/channel/bindings/${id}/test`),
};

export const agentCommunicationApi = {
  getRules: () => api.get('/v1/agent/communication'),
  getMatrix: () => api.get('/v1/agent/communication/matrix'),
  createRule: (fromAgentId: string, toAgentId: string) =>
    api.post('/v1/agent/communication', { fromAgentId, toAgentId }),
  createBatch: (pairs: Array<{ fromAgentId: string; toAgentId: string }>) =>
    api.post('/v1/agent/communication/batch', { pairs }),
  createBidirectional: (agentIds: string[]) =>
    api.post('/v1/agent/communication/batch-bidirectional', { agentIds }),
  toggleRule: (id: string) => api.put(`/v1/agent/communication/toggle/${id}`),
  deleteRule: (id: string) => api.delete(`/v1/agent/communication/${id}`),
};

export const agentSkillsApi = {
  getAll: () => api.get('/v1/agent/skills'),
  getById: (id: string) => api.get(`/v1/agent/skills/${id}`),
  create: (data: any) => api.post('/v1/agent/skills', data),
  update: (id: string, data: any) => api.put(`/v1/agent/skills/${id}`, data),
  delete: (id: string) => api.delete(`/v1/agent/skills/${id}`),
  assign: (skillId: string, agentConfigId: string) => api.post(`/v1/agent/skills/${skillId}/assign`, { agentConfigId }),
  unassign: (skillId: string, agentConfigId: string) => api.delete(`/v1/agent/skills/${skillId}/assign/${agentConfigId}`),
  toggleAssignment: (skillId: string, agentConfigId: string) => api.put(`/v1/agent/skills/${skillId}/assign/${agentConfigId}/toggle`),
  /** T14: tenant_admin flips skill `enabled` without full CRUD; platform admin only for create/update/delete. */
  toggleEnabled: (skillId: string, enabled: boolean) =>
    api.patch(`/v1/agent/skills/${skillId}/toggle`, { enabled }),
  /** G9: patch per-assignment flags (isActive, preload). Send only the fields you want to change. */
  patchAssignment: (
    skillId: string,
    agentConfigId: string,
    patch: { isActive?: boolean; preload?: boolean },
  ) => api.patch(`/v1/agent/skills/${skillId}/assign/${agentConfigId}`, patch),
  importFromUrl: (url: string) => api.post('/v1/agent/skills/import', { url }),
  browseRepo: (repo: string) => api.post('/v1/agent/skills/browse', { repo }),
  approveScripts: (id: string) => api.put(`/v1/agent/skills/${id}/approve-scripts`),
  updateFromSource: (id: string) => api.post(`/v1/agent/skills/${id}/update-from-source`),
};

export const agentChatApi = {
  createSession: (title?: string, agentConfigId?: string) =>
    api.post('/v1/agent/sessions', { title, agentConfigId }),
  listSessions: () =>
    api.get('/v1/agent/sessions'),
  getSession: (sessionId: string) =>
    api.get(`/v1/agent/sessions/${sessionId}`),
  deleteSession: (sessionId: string) =>
    api.delete(`/v1/agent/sessions/${sessionId}`),
  getSuggestions: () =>
    api.get('/v1/agent/suggestions'),
  getMessageStreamUrl: (sessionId: string) => {
    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
    return `${baseUrl}/v1/agent/sessions/${sessionId}/messages`;
  },
  getAcceptPlanStreamUrl: (sessionId: string) => {
    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
    return `${baseUrl}/v1/agent/sessions/${sessionId}/accept-plan`;
  },
  confirmTool: (sessionId: string, toolCallId: string, decision: 'approved' | 'rejected') =>
    api.post(`/v1/agent/sessions/${sessionId}/confirm-tool`, { toolCallId, decision }),
};

// Wave 3A Workstream D: background task badge + admin tasks page.
// Backed by /api/v1/agent/tasks/*.
export const backgroundTaskApi = {
  list: (params?: { status?: string; limit?: number }) =>
    api.get('/v1/agent/tasks', { params }),
  getStatus: (id: string) =>
    api.get(`/v1/agent/tasks/${id}/status`),
  getResult: (id: string) =>
    api.get(`/v1/agent/tasks/${id}/result`),
  cancel: (id: string) =>
    api.post(`/v1/agent/tasks/${id}/cancel`),
};

export const agentScheduledTasksApi = {
  getAll: (params?: { includeInactive?: boolean }) =>
    api.get('/v1/agent/scheduled-tasks', { params }),
  create: (data: any) =>
    api.post('/v1/agent/scheduled-tasks', data),
  getById: (id: string) =>
    api.get(`/v1/agent/scheduled-tasks/${id}`),
  update: (id: string, data: any) =>
    api.put(`/v1/agent/scheduled-tasks/${id}`, data),
  toggle: (id: string) =>
    api.put(`/v1/agent/scheduled-tasks/${id}/toggle`),
  run: (id: string) =>
    api.post(`/v1/agent/scheduled-tasks/${id}/run`),
  delete: (id: string) =>
    api.delete(`/v1/agent/scheduled-tasks/${id}`),
};

export const evalApi = {
  // Test Cases
  listTestCases: (params?: { category?: string; tags?: string; search?: string }) =>
    api.get('/v1/eval/test-cases', { params }),
  getTestCase: (id: string) => api.get(`/v1/eval/test-cases/${id}`),
  createTestCase: (data: any) => api.post('/v1/eval/test-cases', data),
  updateTestCase: (id: string, data: any) => api.put(`/v1/eval/test-cases/${id}`, data),
  deleteTestCase: (id: string) => api.delete(`/v1/eval/test-cases/${id}`),
  importFromSession: (sessionId: string) => api.post('/v1/eval/test-cases/import', { sessionId }),

  // Runs
  listRuns: () => api.get('/v1/eval/runs'),
  getRun: (id: string) => api.get(`/v1/eval/runs/${id}`),
  getRunResults: (id: string) => api.get(`/v1/eval/runs/${id}/results`),
  createRun: (data: { name: string; llmConfigId: string; judgeLlmConfigId?: string; agentConfigId?: string; filterTags?: string[]; trialsPerCase?: number }) =>
    api.post('/v1/eval/runs', data),
  cancelRun: (id: string) => api.post(`/v1/eval/runs/${id}/cancel`),

  // Compare
  compareRuns: (runA: string, runB: string) => api.get('/v1/eval/compare', { params: { runA, runB } }),

  // Monitor
  getSnapshots: (days?: number) => api.get('/v1/eval/monitor/snapshots', { params: { days } }),
  getLatestSnapshot: () => api.get('/v1/eval/monitor/latest'),
  promoteSession: (sessionId: string) => api.post(`/v1/eval/monitor/promote/${sessionId}`),
};

export const evalProblemSetApi = {
  // Problem Sets
  listProblemSets: (params?: { tags?: string; search?: string }) =>
    api.get('/v1/eval/problem-sets', { params }),
  getProblemSet: (id: string) => api.get(`/v1/eval/problem-sets/${id}`),
  createProblemSet: (data: {
    name: string;
    description?: string;
    agentConfigId?: string;
    tags?: string[];
    steps: Array<{
      order: number;
      name: string;
      question: string;
      expectedToolCalls?: Array<{ tool: string; workflowId?: string }>;
      expectedSqlPatterns?: string[];
      expectedAnswerCriteria?: string;
    }>;
  }) => api.post('/v1/eval/problem-sets', data),
  updateProblemSet: (id: string, data: {
    name?: string;
    description?: string;
    agentConfigId?: string;
    tags?: string[];
    steps?: Array<{
      order: number;
      name: string;
      question: string;
      expectedToolCalls?: Array<{ tool: string; workflowId?: string }>;
      expectedSqlPatterns?: string[];
      expectedAnswerCriteria?: string;
    }>;
  }) => api.put(`/v1/eval/problem-sets/${id}`, data),
  deleteProblemSet: (id: string) => api.delete(`/v1/eval/problem-sets/${id}`),

  // Runs
  listRuns: () => api.get('/v1/eval/problem-set-runs'),
  getRun: (id: string) => api.get(`/v1/eval/problem-set-runs/${id}`),
  getRunResults: (id: string) => api.get(`/v1/eval/problem-set-runs/${id}/results`),
  createRun: (data: {
    name: string;
    llmConfigId: string;
    judgeLlmConfigId?: string;
    agentConfigId?: string;
    filterTags?: string[];
    trialsPerSet?: number;
  }) => api.post('/v1/eval/problem-set-runs', data),
  cancelRun: (id: string) => api.post(`/v1/eval/problem-set-runs/${id}/cancel`),

  // Result metadata + stepResults (excludes transcript)
  getResult: (resultId: string) => api.get(`/v1/eval/problem-set-results/${resultId}`),
  // Transcript only (user-triggered)
  getResultTranscript: (resultId: string) => api.get(`/v1/eval/problem-set-results/${resultId}/transcript`),
  // Compare two problem set runs
  compareRuns: (runA: string, runB: string) =>
    api.get('/v1/eval/problem-set-runs/compare', { params: { runA, runB } }),
};

export const metricsApi = {
  getSummary: (period?: string) =>
    api.get('/v1/metrics/summary', { params: { period } }),
  getModuleDetail: (name: string, params?: { from?: string; to?: string; granularity?: string }) =>
    api.get(`/v1/metrics/module/${encodeURIComponent(name)}`, { params }),
  getOwnerMetrics: (owner: string, params?: { from?: string; to?: string }) =>
    api.get(`/v1/metrics/owner/${owner}`, { params }),
  getReports: (params?: { limit?: number; offset?: number }) =>
    api.get('/v1/metrics/reports', { params }),
  getReport: (id: string) =>
    api.get(`/v1/metrics/reports/${id}`),
  getAlerts: (params?: { status?: string; module?: string }) =>
    api.get('/v1/metrics/alerts', { params }),
  acknowledgeAlert: (id: string) =>
    api.put(`/v1/metrics/alerts/${id}/acknowledge`),
  getFeedback: (params?: { module?: string; feedback?: string }) =>
    api.get('/v1/metrics/feedback', { params }),
  submitFeedback: (data: { module: string; requestId: string; feedback: string; comment?: string; meta?: Record<string, unknown> }) =>
    api.post('/v1/metrics/feedback', data),
  getModules: () =>
    api.get('/v1/metrics/modules'),
  createModule: (data: { module: string; product: string; owner: string; targets?: Record<string, number>; notifyConfig?: Record<string, unknown> }) =>
    api.post('/v1/metrics/modules', data),
  updateModule: (name: string, data: { owner?: string; targets?: Record<string, number>; notifyConfig?: Record<string, unknown> }) =>
    api.put(`/v1/metrics/modules/${encodeURIComponent(name)}`, data),
  deleteModule: (name: string) =>
    api.delete(`/v1/metrics/modules/${encodeURIComponent(name)}`),
  exportQuarterly: (params?: { from?: string; to?: string }) =>
    api.get('/v1/metrics/export/quarterly', { params, responseType: 'blob' }),
  getConfig: () =>
    api.get('/v1/metrics/config'),
  // PR9 §C2: operator-only security event rollup (admin-gated server-side).
  getSecurityEvents: (windowMin?: number) =>
    api.get('/v1/metrics/security-events', { params: { windowMin } }),
};

export const agentHookApi = {
  getAll: () => api.get('/v1/agent-hooks').then((r) => r.data.data),
  create: (data: any) => api.post('/v1/agent-hooks', data).then((r) => r.data.data),
  update: (id: string, data: any) => api.patch(`/v1/agent-hooks/${id}`, data).then((r) => r.data.data),
  delete: (id: string) => api.delete(`/v1/agent-hooks/${id}`).then((r) => r.data.data),
};

// Admin Tenants — platform-admin tenant CRUD (PR7 Tasks 7.2-7.4)
//
// All endpoints require a platform JWT (Boxverse staff). The server enforces
// this via `isPlatformClaims` + apex-host guard; the client just calls.
export const adminTenantsApi = {
  list: () => api.get('/v1/admin/tenants'),
  get: (id: string) => api.get(`/v1/admin/tenants/${id}`),
  create: (body: {
    name: string;
    subdomain: string;
    firstAdminEmail: string;
    description?: string;
    withChannelVex?: boolean;
    channelVexConfig?: {
      llmConfigId?: string;
      databaseConnectionId?: string;
      defaultLocale?: string;
      [key: string]: unknown;
    };
    industry?: string;
  }) => api.post('/v1/admin/tenants', body),
  patch: (
    id: string,
    body: { name?: string; description?: string | null; isActive?: boolean },
  ) => api.patch(`/v1/admin/tenants/${id}`, body),
  delete: (id: string) => api.delete(`/v1/admin/tenants/${id}`),
  // Memberships (the list of memberships is included in the tenant detail
  // response, so there is no separate "list members" endpoint).
  addMember: (id: string, body: { userEmail: string; role: string }) =>
    api.post(`/v1/admin/tenants/${id}/memberships`, body),
  changeMemberRole: (id: string, userId: string, role: string) =>
    api.patch(`/v1/admin/tenants/${id}/memberships/${userId}`, { role }),
  removeMember: (id: string, userId: string) =>
    api.delete(`/v1/admin/tenants/${id}/memberships/${userId}`),
  // Audit logs
  auditLogs: (id: string, params?: { limit?: number; offset?: number }) =>
    api.get(`/v1/admin/tenants/${id}/audit-logs`, { params }),
  // Industry tools (Tenant Industry Pack — Phase 5)
  getIndustryTools: (tenantId: string) =>
    api.get(`/v1/admin/tenants/${tenantId}/industry-tools`),
  setIndustryTools: (tenantId: string, data: {
    industry: string;
    toolAdditions: string[];
    toolRemovals: string[];
  }) =>
    api.put(`/v1/admin/tenants/${tenantId}/industry-tools`, data),
};

// Competitor Intelligence — tenant feature module (T5)
export const competitorIntelligenceApi = {
  listInstructorCandidates: () =>
    api.get('/v1/competitor-intelligence/instructor-candidates'),
  listCompetitorCourses: () =>
    api.get('/v1/competitor-intelligence/competitor-courses'),
  listTrackedKeywords: () =>
    api.get('/v1/competitor-intelligence/tracked-keywords'),
  createTrackedKeyword: (data: {
    keyword: string;
    platforms: string[];
    category?: string;
    isActive?: boolean;
  }) => api.post('/v1/competitor-intelligence/tracked-keywords', data),
  deleteTrackedKeyword: (id: string) =>
    api.delete(`/v1/competitor-intelligence/tracked-keywords/${id}`),

  // Per-tenant platform config admin (T9). PM uses these to enable/disable
  // and configure individual scrapers (yotta / udemy / coursera / ...).
  // POST upserts by (tenantId, platform); list returns rows ordered by platform.
  listConfigs: () => api.get('/v1/competitor-intelligence/configs'),
  upsertConfig: (data: {
    platform: string;
    enabled: boolean;
    config: Record<string, unknown>;
  }) => api.post('/v1/competitor-intelligence/configs', data),
  deleteConfig: (id: string) =>
    api.delete(`/v1/competitor-intelligence/configs/${id}`),
};

// User Research — tenant feature module (T5)
export const userResearchApi = {
  listResearchSessions: () => api.get('/v1/user-research/research-sessions'),
};

// ============================================================================
// KB retrieval observability dashboard (ENH-08 PR 16)
// ============================================================================
// Three admin GET endpoints rendered by the KB Observability dashboard
// (client/src/pages/dashboard/admin/kb-observability/). All return the
// standard { success, data, metadata } envelope; the page reads `.data.data`.
export type KbObservabilitySummary = {
  total: number;
  zeroRate: number;
  fallbackRate: number;
  p95TotalMs: number;
  windowFrom: string;
  windowTo: string;
};

export type KbObservabilityTimeseriesPoint = { date: string; value: number };

export type KbObservabilityTopZeroItem = { hash: string; count: number };

/**
 * Dual-embed monitor response — hit@5 rates for with-rewriter vs
 * without-rewriter retrieval events over the trailing 30 days
 * (ENH-07 PR25 Task 25.3). Empty buckets resolve to 0 server-side.
 *
 * `withRewriterCount` / `withoutRewriterCount` are the per-cohort event
 * counts (added post-launch, optional for back-compat). The widget uses
 * them to gate the dual-embed alert on a minimum sample threshold so a
 * 0-event cohort can't trigger a misleading "100% drop" warning.
 */
export type KbObservabilityDualEmbedMonitor = {
  withRewriterHitRate: number;
  withoutRewriterHitRate: number;
  sampleSize: number;
  withRewriterCount?: number;
  withoutRewriterCount?: number;
};

export type KbObservabilityTimeseriesMetric =
  | 'totalQueries'
  | 'zeroResultCount'
  | 'fallbackCount'
  | 'rerankCount'
  | 'avgTotalMs'
  | 'p95TotalMs';

export const kbObservabilityApi = {
  summary: (params: { tenantId?: string; from?: string; to?: string } = {}) =>
    api.get<{ success: boolean; data: KbObservabilitySummary }>(
      '/v1/kb/observability/summary',
      { params },
    ),
  timeseries: (params: {
    metric: KbObservabilityTimeseriesMetric;
    tenantId?: string;
    from?: string;
    granularity?: 'day';
  }) =>
    api.get<{
      success: boolean;
      data: { metric: string; series: KbObservabilityTimeseriesPoint[] };
    }>('/v1/kb/observability/timeseries', { params }),
  topZeroQueries: (params: { tenantId?: string; from?: string } = {}) =>
    api.get<{ success: boolean; data: { items: KbObservabilityTopZeroItem[] } }>(
      '/v1/kb/observability/top-zero-queries',
      { params },
    ),
  dualEmbedMonitor: (params: { tenantId?: string } = {}) =>
    api.get<{ success: boolean; data: KbObservabilityDualEmbedMonitor }>(
      '/v1/kb/observability/dual-embed-monitor',
      { params },
    ),
};

/**
 * Intent pre-classifier observability admin API.
 * Calls server router at /api/v1/admin/intent-routing.
 */
export const intentRoutingApi = {
  distribution: (params: { from: string; to?: string; tenantId?: string }) =>
    api.get<{ success: boolean; data: { totals: {
      byRoute: Record<string, number>;
      byConfidence: Record<string, number>;
      byLayer1Flag: Record<string, number>;
      total: number;
    } } }>('/v1/admin/intent-routing/distribution', { params }),
  unknownQueries: (params: { from: string; to?: string; tenantId?: string; limit?: number }) =>
    api.get<{ success: boolean; data: { rows: Array<{
      id: string; tenantId: string; queryPreview: string;
      createdAt: string; layer1Flag: string;
    }> } }>('/v1/admin/intent-routing/unknown-queries', { params }),
  thresholds: () =>
    api.get<{ success: boolean; data: {
      high: number; medium: number;
      stickyTtlDays: number; metricsRetentionDays: number;
      notice: string;
    } }>('/v1/admin/intent-routing/thresholds'),
};

/**
 * Per-tenant KB retrieval pipeline config (ENH-02 PR1.2 / PR 17).
 * Mirrors the writable surface of `KbRetrievalConfig` rows. Every field is
 * optional on PUT so the form can submit partial updates.
 */
export type KbRetrievalConfig = {
  tenantId: string;
  strategy: 'vector' | 'hybrid';
  vectorWeight: number;
  keywordWeight: number;
  rrfK: number;
  gateMethod: 'fixed' | 'score-drop' | 'percentile' | 'none';
  gateParam: number;
  // ENH-06 reranker
  rerankEnabled: boolean;
  rerankKind: 'llm' | 'cross_encoder';
  rerankCandidate: number;
  rerankTop: number;
  rerankLlmConfigId: string | null;
  rerankChunkTruncate: number;
  // ENH-07 rewriter + HyDE
  rewriterEnabled: boolean;
  rewriterLlmConfigId: string | null;
  rewriterContextTurns: number;
  hydeEnabled: boolean;
  hydeLlmConfigId: string | null;
  hydeMaxTokens: number;
  updatedAt: string;
};

export type KbRetrievalConfigPatch = Partial<Omit<KbRetrievalConfig, 'tenantId' | 'updatedAt'>>;

export const kbRetrievalConfigApi = {
  get: (tenantId: string) =>
    api.get<{ success: boolean; data: KbRetrievalConfig | null }>(
      `/v1/kb/retrieval-config/${encodeURIComponent(tenantId)}`,
    ),
  put: (tenantId: string, body: KbRetrievalConfigPatch) =>
    api.put<{ success: boolean; data: KbRetrievalConfig }>(
      `/v1/kb/retrieval-config/${encodeURIComponent(tenantId)}`,
      body,
    ),
};

/**
 * Public-anonymous WebChat voice routes (Plan B Task 24).
 *
 * Used by client/src/pages/chat/page.tsx — the widget at /chat/:tenantSlug.
 * No auth required (or optional Bearer accessToken from channel config).
 * Uses fetch directly (NOT the auth-injecting axios `api` instance) so we
 * don't accidentally send a stale admin JWT.
 */
export const channelVexWebchatVoiceApi = {
  start: async (
    tenantSlug: string,
    body: { sessionId: string; displayName?: string },
    accessToken?: string,
  ) => {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    const r = await fetch(`/api/v1/channelvex/webhook/webchat/${tenantSlug}/voice/start`, {
      method: 'POST', headers, body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error(`voice/start failed: ${r.status} ${await r.text()}`);
    return r.json() as Promise<{
      success: true;
      data: {
        sessionId: string; livekitRoom: string; livekitJwt: string; livekitUrl: string;
        sessionToken: string; nonce: string; conversationId: string; endUserId: string;
      };
    }>;
  },

  end: async (
    tenantSlug: string,
    body: {
      sessionId: string;
      voiceSessionId: string;
      endReason?: 'user_ended' | 'idle_timeout' | 'max_duration' | 'abandoned' | 'error';
    },
    accessToken?: string,
  ) => {
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    const r = await fetch(`/api/v1/channelvex/webhook/webchat/${tenantSlug}/voice/end`, {
      method: 'POST', headers, body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error(`voice/end failed: ${r.status} ${await r.text()}`);
    return r.json();
  },
};

// Phase 2 D4 — Tutor image admin (Item #6 PR-B). Mounted server-side at
// /api/v1/admin/tutor-images; the api axios instance prefixes with /api
// so endpoints are written as `/v1/admin/tutor-images/...`.
export interface TutorImageAdminRow {
  id: string;
  tenantId: string;
  promptHash: string;
  scenePrompt: string;
  conceptId: string | null;
  classId: string | null;
  imageUrl: string;
  bytes: number;
  modelId: string;
  triggeredBy: string;
  endUserId: string | null;
  hits: number;
  lastUsedAt: string;
  createdAt: string;
  deletedAt: string | null;
  width: number | null;
  height: number | null;
  format: string | null;
}

export interface TutorImageBlacklistRow {
  id: string;
  tenantId: string | null;
  pattern: string;
  matchType: 'substring' | 'regex';
  reason: string | null;
  createdBy: string;
  createdAt: string;
}

export interface TutorImageListResponse {
  items: TutorImageAdminRow[];
  nextCursor: string | null;
}

// Phase 2 D5 — cleanup preview shape (matches CleanupPreviewResult on the server).
export interface TutorImageCleanupPreviewTenant {
  tenantId: string;
  totalBytes: number;
  thresholdBytes: number;
  overByBytes: number;
  candidates: { count: number; sampleIds: string[]; totalCandidateBytes: number };
  hardDeletePending: { count: number; totalBytes: number };
}
export interface TutorImageCleanupPreview {
  ranAt: string;
  graceDays: number;
  lruDays: number;
  thresholdBytes: number;
  tenants: TutorImageCleanupPreviewTenant[];
}

// Phase 2 D6 — admin-triggered cleanup execution result.
export interface TutorImageCleanupExecuteResult {
  ranAt: string;
  softDelete: { tenantsScanned: number; candidatesFound: number; softDeleted: number };
  hardDelete: { rowsAttempted: number; rowsDeleted: number; rowsFailed: number; bytesFreed: number };
}

export const tutorImageAdminApi = {
  list: (params: {
    tenantId?: string;
    cursor?: string;
    take?: number;
    triggeredBy?: string;
    conceptId?: string;
    includeDeleted?: boolean;
  } = {}) => api.get<{ success: true; data: TutorImageListResponse }>('/v1/admin/tutor-images', { params }),

  softDelete: (id: string) =>
    api.delete<{ success: true; data: { ok: true } }>(`/v1/admin/tutor-images/${id}`),

  restore: (id: string) =>
    api.post<{ success: true; data: { ok: true } }>(`/v1/admin/tutor-images/${id}/restore`),

  listBlacklist: (params: { tenantId?: string } = {}) =>
    api.get<{ success: true; data: { items: TutorImageBlacklistRow[] } }>(
      '/v1/admin/tutor-images/blacklist',
      { params },
    ),

  addBlacklist: (body: {
    pattern: string;
    matchType: 'substring' | 'regex';
    reason?: string;
    tenantId?: string | null;
  }) =>
    api.post<{ success: true; data: TutorImageBlacklistRow }>(
      '/v1/admin/tutor-images/blacklist',
      body,
    ),

  deleteBlacklist: (id: string) =>
    api.delete<{ success: true; data: { ok: true } }>(
      `/v1/admin/tutor-images/blacklist/${id}`,
    ),

  cleanupPreview: (body: { tenantId?: string } = {}) =>
    api.post<{ success: true; data: TutorImageCleanupPreview }>(
      '/v1/admin/tutor-images/cleanup/preview',
      body,
    ),

  cleanupExecute: (body: { tenantId?: string }) =>
    api.post<{ success: true; data: TutorImageCleanupExecuteResult }>(
      '/v1/admin/tutor-images/cleanup/execute',
      { ...body, confirm: true },
    ),
};

// ---------------------------------------------------------------------------
// Phase 2 Lane D — Tenant Usage / Quota / Overage / Agent Turns admin API.
//
// Server endpoints (mounted at /api/v1/admin/tenants in app.ts):
//   GET    /:tenantId/quota
//   POST   /:tenantId/quota
//   PATCH  /:tenantId/quota
//   DELETE /:tenantId/quota   (platform_admin only — DELETE removes the row
//                              entirely, i.e. resets the tenant to unlimited)
//   GET    /:tenantId/usage
//   GET    /:tenantId/overage
//   GET    /:tenantId/agent-turns
// And, at /api/v1/admin (NOT /tenants):
//   GET    /agent-turns/:id   (detail; tenant gate is on the row)
//
// Numeric semantics (mirror server/src/routes/admin-tenant-quota.ts):
//   - BigInt token limits serialise as STRING ('123456789') to survive >2^53.
//   - Prisma.Decimal USD limits + costUsd serialise as STRING.
//   - null on a limit field = "no limit on this axis"; tenant_admin uses this
//     to remove a soft ceiling.
//   - hardCapAction enum: 'log_only' | 'throttle' | 'block'.
//   - softCapPercent: integer 1..99 inclusive.
// ---------------------------------------------------------------------------

export type TenantQuotaHardCapAction = 'log_only' | 'throttle' | 'block';

export interface TenantQuota {
  id: string;
  tenantId: string;
  /** BigInt-safe — string ('0'..'9999...') or null when no limit. */
  monthlyTokenLimit: string | null;
  /** Decimal USD — string ('0.000000') or null. */
  monthlyUsdLimit: string | null;
  weeklyTokenLimit: string | null;
  weeklyUsdLimit: string | null;
  dailyTokenLimit: string | null;
  dailyUsdLimit: string | null;
  /** tokens-per-minute throttle. number (fits in int32) or null. */
  tpmLimit: number | null;
  /** requests-per-minute throttle. */
  rpmLimit: number | null;
  /** 1..99 inclusive; default 80 server-side. */
  softCapPercent: number;
  hardCapAction: TenantQuotaHardCapAction;
  /** JSON array of email strings; null = use PLATFORM_ADMIN_EMAILS env. */
  alertEmails: string[] | null;
  updatedAt: string;
}

/** PATCH/POST input — every field optional; null = "remove the limit". */
export interface TenantQuotaInput {
  monthlyTokenLimit?: string | number | null;
  monthlyUsdLimit?: string | number | null;
  weeklyTokenLimit?: string | number | null;
  weeklyUsdLimit?: string | number | null;
  dailyTokenLimit?: string | number | null;
  dailyUsdLimit?: string | number | null;
  tpmLimit?: number | null;
  rpmLimit?: number | null;
  softCapPercent?: number;
  hardCapAction?: TenantQuotaHardCapAction;
  alertEmails?: string[];
}

/** One row of TenantUsageWindow (server `shapeWindow`). */
export interface TenantUsageWindow {
  id: string;
  tenantId: string;
  /** 'day' | 'week' | 'month' — open string for forward compat. */
  windowType: string;
  windowStart: string; // ISO
  promptTokens: string; // BigInt-safe
  completionTokens: string;
  cachedTokens: string;
  costUsd: string; // Decimal-safe
  requestCount: number;
  softCapAlertedAt: string | null;
  hardCapAlertedAt: string | null;
}

export interface UsageTopModel {
  model: string;
  costUsd: string;
  requestCount: number;
}

export interface UsageTopUser {
  userId: string | null;
  costUsd: string;
  requestCount: number;
}

export interface UsageTopTool {
  toolName: string;
  callCount: number;
  errorCount: number;
  p95LatencyMs: number | null;
}

export interface UsageResponse {
  windowFrom: string;
  windowTo: string;
  windows: TenantUsageWindow[];
  topModels: UsageTopModel[];
  topUsers: UsageTopUser[];
  topTools: UsageTopTool[];
  currentQuota: TenantQuota | null;
  utilization: {
    /** null when no quota set on this axis OR no snapshot yet. */
    monthlyPct: number | null;
    weeklyPct: number | null;
    dailyPct: number | null;
  };
}

export interface OverageResponse {
  tenantId: string;
  windowFrom: string;
  windowTo: string;
  overageTokens: string; // BigInt-safe, '0' when empty
  overageCost: string; // Decimal-safe
  callCount: number;
}

/** Status enum mirrors server (admin-agent-turns.ts) — open string for fwd-compat. */
export type AgentTurnStatus =
  | 'running'
  | 'ok'
  | 'max_iterations'
  | 'error'
  | 'quota_exceeded'
  | 'turn_timeout'
  | 'stuck';

export type AgentTurnRuntime = 'insightvex' | 'channelvex' | 'tutor' | 'async-ask';

export interface AgentTurnSummary {
  id: string;
  tenantId: string;
  userId: string | null;
  runtime: string;
  sessionId: string;
  agentConfigId: string | null;
  parentRunId: string | null;
  iterations: number;
  llmCallCount: number;
  toolCallCount: number;
  promptTokensSum: number;
  completionTokensSum: number;
  cachedTokensSum: number;
  costUsdSum: string; // Decimal-safe
  latencyMs: number | null;
  status: string;
  errorCode: string | null;
  startedAt: string;
  endedAt: string | null;
}

export interface AgentTurnLlmCall {
  id: string;
  tenantId: string;
  model: string;
  provider: string;
  promptTokens: number;
  completionTokens: number;
  cachedTokens: number;
  totalTokens: number;
  costUsd: string;
  latencyMs: number;
  status: string;
  errorCode: string | null;
  overQuota: boolean;
  stopReason: string | null;
  createdAt: string;
}

export interface AgentTurnToolCall {
  id: string;
  agentTurnId: string;
  tenantId: string;
  iteration: number;
  toolName: string;
  toolCallId: string;
  status: string;
  errorMessage: string | null;
  latencyMs: number;
  createdAt: string;
}

export interface AgentTurnDetail extends AgentTurnSummary {
  llmCalls: AgentTurnLlmCall[];
  toolCalls: AgentTurnToolCall[];
}

export interface AgentTurnListResponse {
  items: AgentTurnSummary[];
  total: number;
  page: number;
  limit: number;
}

export const tenantUsageApi = {
  // ─ Quota CRUD ────────────────────────────────────────────────────────
  getQuota: (tenantId: string) =>
    api.get<{ success: true; data: { quota: TenantQuota } }>(
      `/v1/admin/tenants/${encodeURIComponent(tenantId)}/quota`,
    ),

  upsertQuota: (tenantId: string, body: TenantQuotaInput) =>
    api.post<{ success: true; data: { quota: TenantQuota } }>(
      `/v1/admin/tenants/${encodeURIComponent(tenantId)}/quota`,
      body,
    ),

  patchQuota: (tenantId: string, body: TenantQuotaInput) =>
    api.patch<{ success: true; data: { quota: TenantQuota } }>(
      `/v1/admin/tenants/${encodeURIComponent(tenantId)}/quota`,
      body,
    ),

  /** platform_admin only — server returns 403 for tenant_admin. */
  deleteQuota: (tenantId: string) =>
    api.delete<void>(`/v1/admin/tenants/${encodeURIComponent(tenantId)}/quota`),

  // ─ Usage / Overage / Agent Turns ─────────────────────────────────────
  getUsage: (
    tenantId: string,
    params: { window?: 'day' | 'week' | 'month'; from: string; to?: string },
  ) =>
    api.get<{ success: true; data: UsageResponse }>(
      `/v1/admin/tenants/${encodeURIComponent(tenantId)}/usage`,
      { params },
    ),

  getOverage: (tenantId: string, params: { from: string; to: string }) =>
    api.get<{ success: true; data: OverageResponse }>(
      `/v1/admin/tenants/${encodeURIComponent(tenantId)}/overage`,
      { params },
    ),

  listAgentTurns: (
    tenantId: string,
    params: {
      from?: string;
      to?: string;
      status?: AgentTurnStatus;
      userId?: string;
      runtime?: AgentTurnRuntime;
      page?: number;
      limit?: number;
    } = {},
  ) =>
    api.get<{ success: true; data: AgentTurnListResponse }>(
      `/v1/admin/tenants/${encodeURIComponent(tenantId)}/agent-turns`,
      { params },
    ),

  getAgentTurnDetail: (turnId: string) =>
    api.get<{ success: true; data: AgentTurnDetail }>(
      `/v1/admin/agent-turns/${encodeURIComponent(turnId)}`,
    ),
};

// ─────────────────────────────────────────────────────────────────────────
// Phase 3 Lane E — Agent Turns admin module (alias + thin wrapper around
// tenantUsageApi.listAgentTurns / getAgentTurnDetail). Lives separately
// from tenantUsageApi because the Agent Turns dashboard is a sibling page
// with its own lifecycle and we want a stable import surface that doesn't
// pull in Quota types.
// ─────────────────────────────────────────────────────────────────────────

export const agentTurnsApi = {
  list: (
    tenantId: string,
    params: {
      from?: string;
      to?: string;
      status?: AgentTurnStatus;
      userId?: string;
      runtime?: AgentTurnRuntime;
      page?: number;
      limit?: number;
    } = {},
  ) => tenantUsageApi.listAgentTurns(tenantId, params),

  detail: (turnId: string) => tenantUsageApi.getAgentTurnDetail(turnId),
};

// ─────────────────────────────────────────────────────────────────────────
// Phase 3 Lane E — System Resilience admin module. Read-only visibility
// over the kill-switch envs + Redis-backed breaker / dbpool state.
// platform_admin only (server returns 403 for tenant_admin).
// ─────────────────────────────────────────────────────────────────────────

export type ResilienceMode = 'off' | 'shadow' | 'enforce';

export interface ResilienceKillSwitchState {
  /** TENANT_QUOTA_ENFORCEMENT — 'off' | 'shadow' | 'enforce'. */
  quotaEnforcement: string;
  /** RESILIENCE_REAPER_ENABLED. */
  reaper: string;
  /** RESILIENCE_BREAKER_ENABLED. */
  breaker: string;
  /** DBPOOL_INFLIGHT_ALERT_THRESHOLD (int). */
  dbpoolThreshold: number;
  /** ISO timestamp — server process boot time (proxies "last env reload"). */
  serverStartedAt: string;
}

export interface ResilienceBreakerGlobalRow {
  provider: string;
  model: string;
  state: string; // 'open' | 'half_open' | 'closed' (closed = absent → mostly not in list)
  fails: number;
  /** seconds remaining; -1 = no TTL, -2 = key missing. */
  ttlRemaining: number;
}

export interface ResilienceBreakerTenantRow {
  tenantId: string;
  provider: string;
  state: string;
  fails: number;
  ttlRemaining: number;
}

export interface ResilienceBreakerState {
  global: ResilienceBreakerGlobalRow[];
  tenant: ResilienceBreakerTenantRow[];
  /** false → Redis unreachable, UI should show a warning banner. */
  redisAvailable: boolean;
}

export interface ResilienceDbPoolRow {
  tenantId: string;
  connectionId: string;
  /** inflight request count snapshot from `dbpool:inflight:<t>:<c>.requested`. */
  requested: number;
  /** true when reaper-side dedupe key `dbpool:alert:lastsent:<connectionId>` is present. */
  alertPending: boolean;
}

export interface ResilienceDbPoolState {
  rows: ResilienceDbPoolRow[];
  threshold: number;
  redisAvailable: boolean;
}

export const resilienceApi = {
  getKillSwitchState: () =>
    api.get<{ success: true; data: ResilienceKillSwitchState }>(
      '/v1/admin/resilience/kill-switch',
    ),

  getBreakerStates: () =>
    api.get<{ success: true; data: ResilienceBreakerState }>('/v1/admin/resilience/breakers'),

  getDbpoolInflight: () =>
    api.get<{ success: true; data: ResilienceDbPoolState }>('/v1/admin/resilience/dbpool'),
};

/**
 * Pure helper: compute a utilization color band from a percent value.
 * Exported so the page test can exercise it without rendering.
 *
 *   null      → 'unknown'  (no quota or no snapshot)
 *   < 50      → 'normal'   (green)
 *   50..< 80  → 'watch'    (lime)
 *   80..< 100 → 'soft'     (orange — soft-cap band)
 *   >= 100    → 'hard'     (red — over hard cap)
 */
export function utilizationBand(
  pct: number | null,
): 'unknown' | 'normal' | 'watch' | 'soft' | 'hard' {
  if (pct === null || Number.isNaN(pct)) return 'unknown';
  if (pct >= 100) return 'hard';
  if (pct >= 80) return 'soft';
  if (pct >= 50) return 'watch';
  return 'normal';
}
