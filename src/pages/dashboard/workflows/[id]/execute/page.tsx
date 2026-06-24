
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, Link, useSearchParams } from 'react-router-dom';
import {
  Card,
  Form,
  Input,
  Button,
  Space,
  Typography,
  Spin,
  Alert,
  Descriptions,
  Tag,
  message,
  Table,
  Empty,
  Modal,
  Select,
  Upload,
  Tabs,
  Steps,
  Progress,
  Collapse,
  List,
  TimePicker,
  Tooltip,
  Switch,
  Checkbox,
} from 'antd';
import {
  ArrowLeftOutlined,
  PlayCircleOutlined,
  CheckCircleOutlined,
  EyeOutlined,
  DatabaseOutlined,
  LoadingOutlined,
  CodeOutlined,
  ThunderboltOutlined,
  HistoryOutlined,
  ToolOutlined,
  InboxOutlined,
  FileTextOutlined,
  DeleteOutlined,
  ReloadOutlined,
  FilePdfOutlined,
  CloudUploadOutlined,
  SyncOutlined,
  RobotOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined,
  TableOutlined,
  ScheduleOutlined,
  AlertOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { formatDate, formatDateTime, type Locale } from '@/lib/i18n';
import { scheduledTasksApi, workflowApi } from '@/lib/api';
import { useSqlPagination } from '@/hooks/useSqlPagination';
import { HintList, HintEntry } from '@/components/HintList';
import { GuidelinesList, ParsedGuideline, parseGuidelinesFromResponse } from '@/components/GuidelinesList';
import CreateMonitorModal from '@/components/CreateMonitorModal';
import { getEmbedRetryDecision } from '@/lib/embed-retry';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import ReactECharts from 'echarts-for-react';
import dayjs from 'dayjs';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;


interface ExecutionResult {
  executionId: string;
  result: string;
  sql?: string;
  chatId: string;
  status: string;
  startedAt: string;
  completedAt: string;
  llmPreProcessing?: {
    enabled: boolean;
    originalQuestion: string;
    processedQuestion: string;
    wasModified: boolean;
    provider: string;
    model: string;
    processingTimeMs: number | null;
  } | null;
}

interface PdfFileInfo {
  id: string;
  workflowId: string;
  fileId: string;
  fileName: string;
  fileSize: number;
  uploadedBy: string;
  uploaderName: string;
  createdAt: string;
  updatedAt: string;
}
// Extract SQL statement from workflow result
function extractSqlStatement(result: string): string | null {
  // Pattern to match "SQL Statement:" followed by SQL code
  const patterns = [
    /SQL Statement:\s*```sql\s*([\s\S]*?)```/i,
    /SQL Statement:\s*```\s*([\s\S]*?)```/i,
    /SQL Statement:\s*(SELECT[\s\S]*?)(?:\n\n|$)/i,
    /```sql\s*(SELECT[\s\S]*?)```/i,
  ];

  for (const pattern of patterns) {
    const match = result.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }

  return null;
}

// Check if the result is a supported format (JSON, SQL, Markdown with content)
function isUnsupportedResult(result: string): boolean {
  if (!result) return true;

  const trimmed = result.trim();

  // Check for common unsupported patterns (loop back, internal messages, etc.)
  const unsupportedPatterns = [
    /^Loop back to/i,
    /^Redirecting to/i,
    /^Internal error/i,
    /^Error:/i,
    /^\[object Object\]$/,
  ];

  for (const pattern of unsupportedPatterns) {
    if (pattern.test(trimmed)) {
      return true;
    }
  }

  // If it's very short and doesn't look like meaningful content
  if (trimmed.length < 10 && !trimmed.includes('{') && !trimmed.includes('[')) {
    return true;
  }

  return false;
}

// Parse Guidelines response from engineer mode READ operation
interface GuidelineItem {
  guidelines: Array<{
    condition: string;
    action: string;
  }>;
  userQuestion: string;
  userAnswer: string;
}

function parseGuidelinesResponse(result: string): GuidelineItem[] | null {
  try {
    // Remove "Guidelines:" prefix if present
    let jsonStr = result.trim();
    if (jsonStr.toLowerCase().startsWith('guidelines:')) {
      jsonStr = jsonStr.substring(jsonStr.indexOf(':') + 1).trim();
    }

    // First, try to parse as a wrapper object with "data" field
    // Format: { "status": "success", "data": [...] }
    try {
      const wrapperObj = JSON.parse(jsonStr);
      if (wrapperObj && Array.isArray(wrapperObj.data)) {
        // Extract items from wrapper object, handling payload structure
        const items = wrapperObj.data.map((item: any) => {
          // If item has payload, extract from it
          if (item.payload) {
            return {
              // Use condition as primary question if available (it's unique per guideline)
              userQuestion: item.payload.condition || item.payload.userQuestion || '',
              userAnswer: item.payload.userAnswer || '',
              guidelines: item.payload.guidelines || (item.payload.condition && item.payload.action ? [{
                condition: item.payload.condition,
                action: item.payload.action
              }] : [])
            };
          }
          return item;
        });
        return items as GuidelineItem[];
      }
    } catch {
      // Not a wrapper object, continue with array extraction
    }

    // Find JSON array
    const arrayStart = jsonStr.indexOf('[');
    const arrayEnd = jsonStr.lastIndexOf(']');

    if (arrayStart === -1 || arrayEnd === -1) return null;

    jsonStr = jsonStr.substring(arrayStart, arrayEnd + 1);
    const parsed = JSON.parse(jsonStr);

    if (Array.isArray(parsed) && parsed.length > 0) {
      // Check if items have payload structure (new format)
      if (parsed[0].payload !== undefined) {
        const items = parsed.map((item: any) => ({
          // Use condition as primary question if available (it's unique per guideline)
          userQuestion: item.payload?.condition || item.payload?.userQuestion || '',
          userAnswer: item.payload?.userAnswer || '',
          guidelines: item.payload?.guidelines || (item.payload?.condition && item.payload?.action ? [{
            condition: item.payload.condition,
            action: item.payload.action
          }] : [])
        }));
        return items as GuidelineItem[];
      }
      // Check if it looks like guidelines data (old format)
      if (parsed[0].userQuestion !== undefined || parsed[0].guidelines !== undefined) {
        return parsed as GuidelineItem[];
      }
    }
  } catch (e) {
    console.error('Failed to parse guidelines:', e);
  }
  return null;
}

// Parse the complex result structure from Flowise
function parseFlowiseResult(result: string): { type: 'table' | 'text', data: any } | null {
  try {
    // Try to extract JSON array from the result string
    const arrayStart = result.indexOf('[');
    const arrayEnd = result.lastIndexOf(']');

    if (arrayStart === -1 || arrayEnd === -1) return null;

    const jsonStr = result.substring(arrayStart, arrayEnd + 1);
    const parsed = JSON.parse(jsonStr);

    if (Array.isArray(parsed) && parsed[0]?.type === 'text' && parsed[0]?.text) {
      // Handle both string and object formats
      let innerJson = parsed[0].text;
      if (typeof innerJson === 'string') {
        innerJson = JSON.parse(innerJson);
      }

      // Check if it has rows data (table format)
      if (innerJson?.success && innerJson?.data?.rows && Array.isArray(innerJson.data.rows)) {
        return { type: 'table', data: innerJson.data };
      }

      return { type: 'text', data: innerJson };
    }
  } catch (e) {
    console.error('Failed to parse result:', e);
  }
  return null;
}

// Check if data is suitable for chart visualization
function isChartableData(rows: any[]): { xField: string | null, numericFields: string[] } {
  if (!rows || rows.length < 2) return { xField: null, numericFields: [] };

  const firstRow = rows[0];
  const keys = Object.keys(firstRow);

  // Find potential x-axis field (date/string field)
  let xField: string | null = null;
  const numericFields: string[] = [];

  for (const key of keys) {
    const value = firstRow[key];
    const lowerKey = key.toLowerCase();

    // Check if it's a date field
    if (lowerKey.includes('date') || lowerKey.includes('time') || lowerKey.includes('day') || lowerKey.includes('month') || lowerKey.includes('year')) {
      xField = key;
    } else {
      // Check if it's a numeric field (could be string representation of number)
      const numValue = parseFloat(String(value));
      if (!isNaN(numValue)) {
        numericFields.push(key);
      }
    }
  }

  // If no date field found, use first string field as x-axis
  if (!xField) {
    for (const key of keys) {
      const value = firstRow[key];
      if (typeof value === 'string' && isNaN(parseFloat(value))) {
        xField = key;
        break;
      }
    }
  }

  return { xField, numericFields };
}

// Generate ECharts option for data visualization
function generateChartOption(rows: any[], xField: string, numericFields: string[], isDark: boolean, locale: Locale) {
  const textColor = isDark ? '#e8e8e8' : '#333';
  const axisLineColor = isDark ? '#555' : '#ccc';

  // Format x-axis labels (especially for dates)
  const xData = rows.map(row => {
    const value = row[xField];
    // Try to format date
    if (typeof value === 'string' && value.includes('T')) {
      try {
        return formatDate(value, locale, { month: 'short', day: 'numeric' });
      } catch {
        return value;
      }
    }
    return value;
  });

  // Colors for different series
  const colors = ['#1890ff', '#52c41a', '#faad14', '#ff4d4f', '#722ed1', '#13c2c2'];

  const series = numericFields.map((field, index) => ({
    name: field.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    type: 'line',
    data: rows.map(row => parseFloat(String(row[field])) || 0),
    smooth: true,
    itemStyle: { color: colors[index % colors.length] },
    areaStyle: numericFields.length === 1 ? { opacity: 0.3 } : undefined,
  }));

  return {
    tooltip: {
      trigger: 'axis',
    },
    legend: {
      data: numericFields.map(f => f.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())),
      bottom: 10,
      textStyle: { color: textColor },
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '15%',
      containLabel: true,
    },
    xAxis: {
      type: 'category',
      data: xData,
      axisLine: { lineStyle: { color: axisLineColor } },
      axisLabel: { color: textColor, rotate: rows.length > 7 ? 30 : 0 },
    },
    yAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: axisLineColor } },
      axisLabel: { color: textColor },
      splitLine: { lineStyle: { color: axisLineColor, opacity: 0.5 } },
    },
    series,
  };
}

export default function ExecuteWorkflowPage() {
  const navigate = useNavigate();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const workflowId = params.id as string;
  const executionMode = searchParams.get('mode') === 'engineer' ? 'engineer' : 'normal';
  const isEngineerMode = executionMode === 'engineer';
  const { locale, t, isDark } = useApp();

  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [fetchingInfo, setFetchingInfo] = useState(true);
  const [error, setError] = useState('');
  const [embedBuilding, setEmbedBuilding] = useState(false);
  const embedSseRef = useRef<EventSource | null>(null);
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [workflowName, setWorkflowName] = useState('');
  const [workflowInfo, setWorkflowInfo] = useState<any>(null);
  const [userQuestion, setUserQuestion] = useState<string>('');
  const [pdfFile, setPdfFile] = useState<any>(null);
  const [uploadMode, setUploadMode] = useState<'text' | 'pdf'>('text');

  // PDF file management states
  const [pdfFiles, setPdfFiles] = useState<PdfFileInfo[]>([]);
  const [pdfFilesLoading, setPdfFilesLoading] = useState(false);
  const [replaceTargetFile, setReplaceTargetFile] = useState<PdfFileInfo | null>(null);
  const [replaceModalVisible, setReplaceModalVisible] = useState(false);
  const [replacePdfFile, setReplacePdfFile] = useState<any>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [pdfJobStatus, setPdfJobStatus] = useState<string>(''); // Current async job status message

  // Cache-related states
  const [cacheModalVisible, setCacheModalVisible] = useState(false);
  const [cachedExecution, setCachedExecution] = useState<{
    id: string;
    question: string;
    sqlStatement: string;
    createdAt: string;
    executionMode: string;
    executedBy: string;
  } | null>(null);
  const [pendingQuestion, setPendingQuestion] = useState<string>('');
  const [checkingCache, setCheckingCache] = useState(false);
  const {
    sqlResult,
    sqlLoading,
    sqlError,
    detectedSql,
    sqlTotal,
    sqlPage,
    sqlPageSize,
    setDetectedSql,
    executeSql,
    fetchSqlPage,
    resetSqlState,
  } = useSqlPagination({
    networkErrorMessage: t.workflows.networkErrorRetry,
    requestErrorMessage: t.workflows.sqlExecutionFailed,
    onSuccess: () => {
      message.success(t.workflows.dataFetchedSuccess);
    },
  });

  // Assistant Mode states
  const [assistantModeProgress, setAssistantModeProgress] = useState<{
    status: 'idle' | 'decomposing' | 'executing' | 'aggregating' | 'done' | 'error';
    subTasks: Array<{
      id: string;
      description: string;
      query: string;
      status: 'pending' | 'running' | 'completed' | 'failed';
      sql?: string;
      rowCount?: number;
      data?: any[];  // Task result data for table display
      agenticTaskId?: string;  // Database ID for pagination
      totalRows?: number;  // Total rows available for pagination
      currentPage?: number;  // Current page for pagination
      error?: string;
    }>;
    currentTaskIndex: number;
    report?: string;
    chartData?: any;
    error?: string;
  }>({ status: 'idle', subTasks: [], currentTaskIndex: -1 });

  // Schedule modal state
  const [scheduleModalVisible, setScheduleModalVisible] = useState(false);
  const [scheduleTask, setScheduleTask] = useState<{
    query: string;
    sql: string;
    description: string;
  } | null>(null);
  const [scheduleSubmitting, setScheduleSubmitting] = useState(false);
  const [scheduleForm] = Form.useForm();

  // Monitoring modal state
  const [monitorModalVisible, setMonitorModalVisible] = useState(false);
  const [monitorData, setMonitorData] = useState<{
    originalQuestion: string;
    sqlQuery: string;
    workflowId?: string;
    databaseConnectionId?: string;
    conversationId?: string;
  } | null>(null);

  // Engineer mode enhanced states
  const [engineerHints, setEngineerHints] = useState<HintEntry[]>([]);
  const [fetchedGuidelines, setFetchedGuidelines] = useState<ParsedGuideline[]>([]);
  const [guidelinesLoading, setGuidelinesLoading] = useState(false);

  // Harness state
  const [harnessEnabled, setHarnessEnabled] = useState(false);
  const [harnessReport, setHarnessReport] = useState<any>(null);
  const [pendingGuideline, setPendingGuideline] = useState(false);
  const [harnessEditing, setHarnessEditing] = useState(false);
  const [editedCondition, setEditedCondition] = useState('');
  const [editedPattern, setEditedPattern] = useState('');
  const [editedExample, setEditedExample] = useState('');
  const [harnessRetryCount, setHarnessRetryCount] = useState(0);
  const [lastSubmittedQuestion, setLastSubmittedQuestion] = useState('');
  const [lastSubmittedAnswer, setLastSubmittedAnswer] = useState('');

  // Session memory state
  const [saveToMemory, setSaveToMemory] = useState(true);

  useEffect(() => {
    fetchWorkflowInfo();
  }, [workflowId]);

  useEffect(() => {
    return () => {
      embedSseRef.current?.close();
    };
  }, []);

  // Fetch PDF files when workflow accepts PDF uploads
  useEffect(() => {
    if (workflowInfo?.acceptsPdfUpload) {
      fetchPdfFiles();
    }
  }, [workflowInfo?.acceptsPdfUpload, workflowId]);


  // Fetch PDF files for this workflow
  const fetchPdfFiles = async () => {
    try {
      setPdfFilesLoading(true);
      const token = localStorage.getItem('token');
      if (!token) return;

      const response = await fetch(`/api/workflows/${workflowId}/pdf-files`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();
      if (data.success) {
        setPdfFiles(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch PDF files:', err);
    } finally {
      setPdfFilesLoading(false);
    }
  };

  // Poll for async PDF job completion
  const pollPdfJobStatus = async (jobId: string, token: string): Promise<any> => {
    const maxAttempts = 120; // 10 minutes max (5s interval)
    const pollInterval = 5000; // 5 seconds

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const statusResponse = await fetch(`/api/workflows/${workflowId}/pdf-jobs/${jobId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const statusData = await statusResponse.json();

      if (!statusData.success) {
        throw new Error(statusData.error?.message || 'Failed to get job status');
      }

      const job = statusData.data;

      if (job.status === 'completed') {
        return job;
      } else if (job.status === 'failed') {
        throw new Error(job.error || 'PDF processing failed');
      }

      // Update status message
      const elapsed = Math.round((Date.now() - new Date(job.createdAt).getTime()) / 1000);
      setPdfJobStatus(t.workflows.processingPdfElapsed.replace('{elapsed}', String(elapsed)));

      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, pollInterval));
    }

    throw new Error(t.workflows.pdfProcessTimeout);
  };

  // Delete a PDF file (action=delete - sends delete request to Flowise via async endpoint)
  const handleDeletePdfFile = async (fileId: string) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      setLoading(true);
      setPdfJobStatus(t.workflows.startingDelete);

      // Start async job
      const formData = new FormData();
      formData.append('action', 'delete');
      formData.append('existingFileId', fileId);

      const response = await fetch(`/api/workflows/${workflowId}/execute-pdf-async`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error?.message || 'Failed to start delete job');
      }

      const jobId = data.data.jobId;
      setPdfJobStatus(t.workflows.deletingPdfFromKnowledgeBase);

      // Poll for completion
      const jobResult = await pollPdfJobStatus(jobId, token);

      message.success(t.workflows.pdfDeletedSuccess);
      fetchPdfFiles();

      // Show result if available
      if (jobResult.result) {
        setResult({
          executionId: jobResult.result.executionId,
          result: jobResult.result.result,
          chatId: '',
          status: 'completed',
          startedAt: jobResult.createdAt,
          completedAt: jobResult.completedAt,
        });
      }
    } catch (err: any) {
      console.error('Delete PDF file error:', err);
      message.error(err.message || t.workflows.networkErrorRetry);
    } finally {
      setLoading(false);
      setPdfJobStatus('');
    }
  };

  // Handle replace PDF file upload (action=update) via async endpoint
  const handleReplacePdfUpload = async () => {
    if (!replacePdfFile || !replaceTargetFile) {
      message.error(t.workflows.pleaseSelectPdfFile);
      return;
    }

    setUploadingPdf(true);
    setError('');
    setPdfJobStatus(t.workflows.uploadingPdf);

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      const formData = new FormData();
      formData.append('pdf', replacePdfFile.originFileObj);
      formData.append('action', 'update');
      formData.append('existingFileId', replaceTargetFile.fileId);

      // Start async job
      const response = await fetch(`/api/workflows/${workflowId}/execute-pdf-async`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error?.message || 'Failed to start update job');
      }

      const jobId = data.data.jobId;
      setPdfJobStatus(t.workflows.processingPdfUpdate);

      // Poll for completion
      const jobResult = await pollPdfJobStatus(jobId, token);

      message.success(t.workflows.pdfUpdatedSuccess.replace('{fileId}', jobResult.result?.fileId || ''));
      setReplaceModalVisible(false);
      setReplacePdfFile(null);
      setReplaceTargetFile(null);
      fetchPdfFiles();

      // Set result to show response
      if (jobResult.result) {
        setResult({
          executionId: jobResult.result.executionId,
          result: jobResult.result.result,
          chatId: jobResult.result.chatId || '',
          status: 'completed',
          startedAt: jobResult.createdAt,
          completedAt: jobResult.completedAt,
        });
      }
    } catch (err: any) {
      console.error('Update PDF upload error:', err);
      setError(err.message || t.workflows.networkErrorRetry);
    } finally {
      setUploadingPdf(false);
      setPdfJobStatus('');
    }
  };

  // Format file size
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const fetchWorkflowInfo = async () => {
    try {
      setFetchingInfo(true);
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      const response = await fetch(`/api/workflows/${workflowId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (data.success) {
        setWorkflowName(data.data.name);
        setWorkflowInfo(data.data);
      } else {
        setError(data.error?.message || t.workflows.fetchWorkflowInfoFailed);
      }
    } catch (err) {
      console.error('Failed to fetch workflow info:', err);
      setError(t.workflows.networkErrorRetry);
    } finally {
      setFetchingInfo(false);
    }
  };

  // Auto-execute SQL when result contains SQL statement
  useEffect(() => {
    if (result?.result) {
      const sql = result.sql || extractSqlStatement(result.result);
      if (sql) {
        setDetectedSql(sql);
        executeSql({ sql, workflowId, page: 1, pageSize: 10 });
      }
    }
  }, [result, workflowId]);

  // Check if question has cached SQL
  const checkCache = async (question: string): Promise<boolean> => {
    try {
      setCheckingCache(true);
      const token = localStorage.getItem('token');
      if (!token) return false;

      const response = await fetch(`/api/workflows/${workflowId}/check-cache`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ question }),
      });

      const data = await response.json();

      if (data.success && data.data.hasCache) {
        setCachedExecution(data.data.cachedExecution);
        setPendingQuestion(question);
        setCacheModalVisible(true);
        return true;
      }

      return false;
    } catch (err) {
      console.error('Check cache error:', err);
      return false;
    } finally {
      setCheckingCache(false);
    }
  };

  // Execute with fresh Flowise call (no cache)
  const startEmbedStream = (question: string, embedRetryAttempt: number) => {
    embedSseRef.current?.close();
    const token = localStorage.getItem('token');
    const sse = new EventSource(`/api/workflows/${workflowId}/embed-stream?token=${token}`);
    embedSseRef.current = sse;

    const cleanup = () => {
      sse.close();
      embedSseRef.current = null;
      setEmbedBuilding(false);
    };

    sse.addEventListener('ready', () => {
      const decision = getEmbedRetryDecision(embedRetryAttempt);
      cleanup();
      if (!decision.shouldRetry) {
        setError(t.workflows.embedBuildingTimeout);
        return;
      }
      void executeWithFlowise(question, decision.nextAttempt);
    });
    sse.addEventListener('timeout', () => { cleanup(); setError(t.workflows.embedBuildingTimeout); });
    sse.onerror = () => {
      cleanup();
      setError(t.workflows.networkErrorRetry);
    };
  };

  const executeWithFlowise = async (question: string, embedRetryAttempt = 0) => {
    setError('');
    setResult(null);
    resetSqlState();
    setUserQuestion(question);
    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      const response = await fetch(`/api/workflows/${workflowId}/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ question, useCache: false, mode: executionMode }),
      });

      const data = await response.json();

      if (data.success) {
        if (data.data?.errorCode === 'EMBED_IN_PROGRESS') {
          setEmbedBuilding(true);
          startEmbedStream(question, embedRetryAttempt);
        } else {
          setResult(data.data);
          form.resetFields();
          message.success(t.workflows.workflowExecutedSuccess);
        }
      } else {
        setError(data.error?.message || t.workflows.executionFailed);
      }
    } catch (err) {
      console.error('Execute workflow error:', err);
      setError(t.workflows.networkErrorRetry);
    } finally {
      setLoading(false);
    }
  };

  // Execute with cached SQL
  const executeWithCache = async (question: string, cachedExecutionId: string) => {
    setError('');
    setResult(null);
    resetSqlState();
    setUserQuestion(question);
    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      const response = await fetch(`/api/workflows/${workflowId}/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ question, useCache: true, cachedExecutionId, mode: executionMode }),
      });

      const data = await response.json();

      if (data.success) {
        setResult(data.data);
        form.resetFields();
        message.success(t.workflows.executedWithCachedSql);
      } else {
        setError(data.error?.message || t.workflows.executionFailed);
      }
    } catch (err) {
      console.error('Execute workflow error:', err);
      setError(t.workflows.networkErrorRetry);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (values: { question: string }) => {
    // Check if Assistant Mode is enabled for this workflow
    if (workflowInfo?.assistantModeEnabled) {
      // Use Assistant Mode with SSE streaming
      await executeWithAssistantMode(values.question);
      return;
    }

    // First check if there's cached SQL for this question
    const hasCache = await checkCache(values.question);

    // If cache found, modal will be shown for user to choose
    // If no cache, execute directly with Flowise
    if (!hasCache) {
      await executeWithFlowise(values.question);
    }
  };

  // Fetch guidelines for DELETE/READ operations
  const fetchGuidelines = async () => {
    setGuidelinesLoading(true);
    setError('');
    setFetchedGuidelines([]);

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      const payload = {
        mode: 'engineer',
        operationType: 'READ',
      };

      // DEBUG: Log READ operation
      console.log('=== ENGINEER MODE DEBUG (READ) ===');
      console.log('[Frontend → Backend] Payload:', JSON.stringify(payload, null, 2));
      console.log('==================================');

      const response = await fetch(`/api/workflows/${workflowId}/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      // DEBUG: Log READ response
      console.log('=== BACKEND RESPONSE DEBUG (READ) ===');
      console.log('[Backend → Frontend] Success:', data.success);
      console.log('[Backend → Frontend] Raw result:', data.data?.result?.substring(0, 2000));
      console.log('=====================================');

      if (data.success && data.data?.result) {
        const parsed = parseGuidelinesFromResponse(data.data.result);
        console.log('[Frontend] Parsed guidelines:', parsed.length, 'items');
        setFetchedGuidelines(parsed);
        if (parsed.length === 0) {
          message.info(t.workflows.noGuidelinesFound);
        }
      } else {
        setError(data.error?.message || t.workflows.fetchGuidelinesFailed);
      }
    } catch (err) {
      console.error('Fetch guidelines error:', err);
      setError(t.workflows.networkErrorRetry);
    } finally {
      setGuidelinesLoading(false);
    }
  };

  // Handle delete guideline
  const handleDeleteGuideline = async (guidelineId: string) => {
    setLoading(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      const payload = {
        mode: 'engineer',
        operationType: 'DELETE',
        indexToBeDeleted: guidelineId,  // Now using guideline id directly
      };

      // DEBUG: Log DELETE operation
      console.log('=== ENGINEER MODE DEBUG (DELETE) ===');
      console.log('[Frontend → Backend] Guideline ID to delete:', guidelineId);
      console.log('[Frontend → Backend] Payload:', JSON.stringify(payload, null, 2));
      console.log('====================================');

      const response = await fetch(`/api/workflows/${workflowId}/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      // DEBUG: Log DELETE response
      console.log('=== BACKEND RESPONSE DEBUG (DELETE) ===');
      console.log('[Backend → Frontend] Success:', data.success);
      console.log('[Backend → Frontend] Data:', JSON.stringify(data.data, null, 2)?.substring(0, 1000));
      console.log('=======================================');

      if (data.success) {
        message.success(t.workflows.guidelineDeletedSuccess);
        // Refresh guidelines list
        await fetchGuidelines();
      } else {
        setError(data.error?.message || t.workflows.deleteFailedMsg);
      }
    } catch (err) {
      console.error('Delete guideline error:', err);
      setError(t.workflows.networkErrorRetry);
    } finally {
      setLoading(false);
    }
  };

  // Training mode form submission
  const handleEngineerSubmit = async (values: { operationType: string; question?: string; answer?: string; indexToBeDeleted?: string }) => {
    // For training mode, we send the fields separately and let server build the payload
    setError('');
    setResult(null);
    resetSqlState();
    setUserQuestion(values.question || values.indexToBeDeleted || `[${values.operationType}]`);
    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      // Build payload based on operation type
      const payload: any = {
        mode: 'engineer',
        operationType: values.operationType,
      };

      // READ doesn't need any fields - just fetch guidelines
      if (values.operationType === 'READ') {
        setLoading(false);
        await fetchGuidelines();
        return;
      }

      // DELETE needs indexToBeDeleted
      if (values.operationType === 'DELETE') {
        payload.indexToBeDeleted = values.indexToBeDeleted || '';
      }

      // CREATE: Assemble hints from HintList into answer
      if (values.operationType === 'CREATE') {
        payload.question = values.question || '';

        // Check if we have hints from the HintList component
        const hasDbConnection = workflowInfo?.databaseConnectionId;
        if (hasDbConnection && engineerHints.length > 0) {
          // Filter out empty hints and assemble numbered list
          const validHints = engineerHints.filter(h => h.hintText.trim());
          if (validHints.length > 0) {
            payload.answer = validHints
              .map((hint, index) => {
                // Auto-prepend selected columns if any
                let hintContent = '';
                if (hint.selectedColumns && hint.selectedColumns.length > 0) {
                  // Format: [Referenced columns: schema.table.column (TYPE), ...]
                  const columnRefs = hint.selectedColumns.map(col => {
                    const fullName = col.tableSchema
                      ? `${col.tableSchema}.${col.tableName}.${col.columnName}`
                      : `${col.tableName}.${col.columnName}`;
                    return `${fullName} (${col.dataType.toUpperCase()})`;
                  });
                  hintContent = `[Referenced columns: ${columnRefs.join(', ')}]\n`;
                }
                hintContent += hint.hintText.replace(/\r?\n/g, ' ').trim();
                return `${index + 1}.${hintContent}`;
              })
              .join('\n\n');
          } else {
            // Fallback to form answer field
            payload.answer = values.answer || '';
          }
        } else {
          // No database connection - use raw answer field
          payload.answer = values.answer || '';
        }

        if (!payload.answer) {
          setError(t.workflows.pleaseEnterAtLeastOneHint);
          setLoading(false);
          return;
        }

        // Store Q&A for harness retry/accept
        if (values.operationType === 'CREATE') {
          setLastSubmittedQuestion(payload.question || '');
          setLastSubmittedAnswer(payload.answer || '');
          if (harnessEnabled) {
            payload.harnessEnabled = true;
          }
        }
      }

      // DEBUG: Log what we're sending to backend
      console.log('=== ENGINEER MODE DEBUG ===');
      console.log('[Frontend → Backend] Operation:', values.operationType);
      console.log('[Frontend → Backend] Payload:', JSON.stringify(payload, null, 2));
      if (values.operationType === 'CREATE' && engineerHints.length > 0) {
        console.log('[Frontend → Backend] Raw hints:', engineerHints.map((h, i) => ({
          hint: i + 1,
          columns: h.selectedColumns.map(c => `${c.tableSchema ? c.tableSchema + '.' : ''}${c.tableName}.${c.columnName}`),
          text: h.hintText
        })));
      }
      console.log('===========================');

      const response = await fetch(`/api/workflows/${workflowId}/execute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      // DEBUG: Log response from backend
      console.log('=== BACKEND RESPONSE DEBUG ===');
      console.log('[Backend → Frontend] Success:', data.success);
      console.log('[Backend → Frontend] Data:', JSON.stringify(data.data, null, 2).substring(0, 2000));
      console.log('==============================');

      // Handle harness report response
      if (data.success && data.data?.harnessReport) {
        setHarnessReport(data.data.harnessReport);
        setPendingGuideline(data.data.pendingGuideline || false);
        setEditedCondition(data.data.harnessReport.guideline.condition);
        setEditedPattern(data.data.harnessReport.guideline.actionPattern);
        setEditedExample(data.data.harnessReport.guideline.actionExample);
        setLoading(false);
        return; // show report instead of normal success
      }

      if (data.success) {
        setResult(data.data);
        form.resetFields();
        setEngineerHints([]);
        message.success(t.workflows.trainingModeExecutedSuccess);
      } else {
        setError(data.error?.message || t.workflows.executionFailed);
      }
    } catch (err) {
      console.error('Execute engineer mode error:', err);
      setError(t.workflows.networkErrorRetry);
    } finally {
      setLoading(false);
    }
  };

  const handleHarnessAccept = async () => {
    if (!harnessReport) return;
    try {
      await workflowApi.acceptGuideline(workflowId, {
        condition: harnessReport.guideline.condition,
        action: harnessReport.guideline.action,
        actionPattern: harnessReport.guideline.actionPattern,
        actionExample: harnessReport.guideline.actionExample,
        userQuestion: lastSubmittedQuestion,
        userAnswer: lastSubmittedAnswer,
        edited: false,
      });
      message.success(t.workflows.harnessAccepted);
      setHarnessReport(null);
      setPendingGuideline(false);
    } catch (err: any) {
      message.error(err?.response?.data?.error?.message || err.message || 'Failed to store guideline');
    }
  };

  const handleHarnessRetry = () => {
    setHarnessRetryCount(prev => prev + 1);
    // Don't clear harnessReport here — let the new submission replace it on success
    // Re-submit using the stored Q&A values
    handleEngineerSubmit({
      operationType: 'CREATE',
      question: lastSubmittedQuestion,
      answer: lastSubmittedAnswer,
    });
  };

  const handleHarnessSaveEdited = async () => {
    try {
      const editedAction = `${editedCondition}. Pattern: ${editedPattern}. Example: ${editedExample}`;
      await workflowApi.acceptGuideline(workflowId, {
        condition: editedCondition,
        action: editedAction,
        actionPattern: editedPattern,
        actionExample: editedExample,
        userQuestion: lastSubmittedQuestion,
        userAnswer: lastSubmittedAnswer,
        edited: true,
      });
      message.success(t.workflows.harnessAccepted);
      setHarnessReport(null);
      setPendingGuideline(false);
      setHarnessEditing(false);
    } catch (err: any) {
      message.error(err?.response?.data?.error?.message || err.message || 'Failed to store guideline');
    }
  };

  // Handle PDF file upload and execution (action=new) via async endpoint
  const handlePdfUpload = async () => {
    if (!pdfFile) {
      message.error(t.workflows.pleaseSelectPdfFile);
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);
    setPdfJobStatus(t.workflows.uploadingPdf);

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      const formData = new FormData();
      formData.append('pdf', pdfFile.originFileObj);
      formData.append('action', 'new');

      // Start async job
      const response = await fetch(`/api/workflows/${workflowId}/execute-pdf-async`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error?.message || 'Failed to start upload job');
      }

      const jobId = data.data.jobId;
      const extractedLength = data.data.extractedTextLength;
      setPdfJobStatus(t.workflows.processingPdfChars.replace('{chars}', String(extractedLength)));

      // Poll for completion
      const jobResult = await pollPdfJobStatus(jobId, token);

      setResult({
        executionId: jobResult.result?.executionId,
        result: jobResult.result?.result,
        chatId: jobResult.result?.chatId || '',
        status: 'completed',
        startedAt: jobResult.createdAt,
        completedAt: jobResult.completedAt,
      });
      setPdfFile(null);
      // Refresh PDF files list
      fetchPdfFiles();
      message.success(
        t.workflows.pdfProcessedSuccess
          .replace('{chars}', String(jobResult.extractedTextLength))
          .replace('{fileId}', jobResult.result?.fileId || '')
      );
    } catch (err: any) {
      console.error('PDF upload error:', err);
      setError(err.message || t.workflows.networkErrorRetry);
    } finally {
      setLoading(false);
      setPdfJobStatus('');
    }
  };

  // Execute with Assistant Mode (SSE streaming)
  const executeWithAssistantMode = async (question: string) => {
    setError('');
    setResult(null);
    resetSqlState();
    setUserQuestion(question);
    setLoading(true);
    setAssistantModeProgress({
      status: 'decomposing',
      subTasks: [],
      currentTaskIndex: -1,
    });

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }

      const url = `/api/workflows/${workflowId}/execute-assistant-stream?question=${encodeURIComponent(question)}`;

      // EventSource doesn't support custom headers, so we use fetch with ReadableStream instead
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error('No response body');
      }

      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const eventData = JSON.parse(line.slice(6));
              handleAssistantModeEvent(eventData);
            } catch (e) {
              console.error('Failed to parse SSE event:', e);
            }
          }
        }
      }

      form.resetFields();
      message.success(t.workflows.assistantModeExecutionCompleted);
    } catch (err) {
      console.error('Assistant mode error:', err);
      setError(t.workflows.networkErrorRetry);
      setAssistantModeProgress(prev => ({ ...prev, status: 'error', error: String(err) }));
    } finally {
      setLoading(false);
    }
  };

  // Handle SSE events from Assistant Mode
  const handleAssistantModeEvent = (event: any) => {
    console.log('[Assistant Mode Event]', event.type, event);

    // Extract data from event - SSE events have structure { type, data, timestamp }
    const eventData = event.data || {};

    switch (event.type) {
      case 'execution_start':
      case 'execution_created':
        // Execution started
        break;

      case 'decomposition_start':
        setAssistantModeProgress(prev => ({
          ...prev,
          status: 'decomposing',
        }));
        break;

      case 'decomposition_complete':
        setAssistantModeProgress(prev => ({
          ...prev,
          status: 'executing',
          subTasks: (eventData.subTasks || []).map((t: any) => ({
            id: t.id,
            description: t.description,
            query: t.query,
            status: 'pending',
          })),
        }));
        break;

      case 'task_start':
        setAssistantModeProgress(prev => ({
          ...prev,
          currentTaskIndex: eventData.taskIndex,
          subTasks: prev.subTasks.map((t, i) =>
            i === eventData.taskIndex ? { ...t, status: 'running' } : t
          ),
        }));
        break;

      case 'task_sql':
        setAssistantModeProgress(prev => ({
          ...prev,
          subTasks: prev.subTasks.map((t, i) =>
            i === eventData.taskIndex ? { ...t, sql: eventData.sql } : t
          ),
        }));
        break;

      case 'task_complete':
        setAssistantModeProgress(prev => ({
          ...prev,
          subTasks: prev.subTasks.map((t, i) =>
            i === eventData.taskIndex
              ? {
                  ...t,
                  status: 'completed',
                  rowCount: eventData.rowCount,
                  data: eventData.data,
                  agenticTaskId: eventData.agenticTaskId,
                  totalRows: eventData.totalRows || eventData.rowCount,
                  currentPage: 1,
                }
              : t
          ),
        }));
        break;

      case 'task_error':
        setAssistantModeProgress(prev => ({
          ...prev,
          subTasks: prev.subTasks.map((t, i) =>
            i === eventData.taskIndex
              ? { ...t, status: 'failed', error: eventData.error }
              : t
          ),
        }));
        break;

      case 'aggregation_start':
        setAssistantModeProgress(prev => ({
          ...prev,
          status: 'aggregating',
        }));
        break;

      case 'aggregation_complete':
        // Note: aggregation_complete only sends summary and hasChartData, not the full report
        // The full report comes in the 'done' event
        setAssistantModeProgress(prev => ({
          ...prev,
          status: 'aggregating', // Keep as aggregating until we receive the 'done' event with report
        }));
        break;

      case 'done':
        setAssistantModeProgress(prev => ({
          ...prev,
          status: 'done',
          report: eventData.report || prev.report, // Update report from event data
          chartData: eventData.chartData || prev.chartData, // Capture chart data
        }));
        // Set result for display
        if (eventData.executionId) {
          setResult({
            executionId: eventData.executionId,
            result: eventData.report || 'Execution completed', // Use eventData.report directly
            chatId: '',
            status: 'completed',
            startedAt: new Date().toISOString(),
            completedAt: new Date().toISOString(),
          });
        }
        break;

      case 'error':
        setAssistantModeProgress(prev => ({
          ...prev,
          status: 'error',
          error: eventData.error || eventData.message || 'Unknown error',
        }));
        setError(eventData.error || eventData.message || 'Unknown error');
        break;
    }
  };

  // Handle cache modal choices
  const handleUseCachedSql = async () => {
    setCacheModalVisible(false);
    if (cachedExecution) {
      await executeWithCache(pendingQuestion, cachedExecution.id);
    }
    setCachedExecution(null);
    setPendingQuestion('');
  };

  const handleUseFreshQuery = async () => {
    setCacheModalVisible(false);
    await executeWithFlowise(pendingQuestion);
    setCachedExecution(null);
    setPendingQuestion('');
  };

  const handleCancelCacheModal = () => {
    setCacheModalVisible(false);
    setCachedExecution(null);
    setPendingQuestion('');
  };

  // Schedule handlers
  const handleOpenScheduleModal = (task: { query: string; sql: string; description: string }) => {
    setScheduleTask(task);
    scheduleForm.setFieldsValue({
      name: task.description,
      taskQuery: task.query,
      sql: task.sql,
      repeatType: 'daily',
      time: dayjs().hour(9).minute(0),
      isActive: true,
    });
    setScheduleModalVisible(true);
  };

  // Monitor handlers
  const handleOpenMonitorModal = (data: { originalQuestion: string; sqlQuery: string; conversationId?: string }) => {
    setMonitorData({
      originalQuestion: data.originalQuestion,
      sqlQuery: data.sqlQuery,
      workflowId: workflowId,
      databaseConnectionId: workflowInfo?.databaseConnectionId,
      conversationId: data.conversationId,
    });
    setMonitorModalVisible(true);
  };

  const handleScheduleSubmit = async (values: any) => {
    if (!scheduleTask) return;

    try {
      setScheduleSubmitting(true);
      const time = values.time as dayjs.Dayjs;

      await scheduledTasksApi.create({
        name: values.name,
        description: values.description,
        taskQuery: scheduleTask.query,
        sql: scheduleTask.sql,
        workflowId: workflowId,
        repeatType: values.repeatType,
        hour: time.hour(),
        minute: time.minute(),
        dayOfWeek: values.dayOfWeek,
        dayOfMonth: values.dayOfMonth,
        isActive: values.isActive !== false,
      });

      message.success(t.workflows.taskScheduledSuccess);
      setScheduleModalVisible(false);
      setScheduleTask(null);
      scheduleForm.resetFields();
    } catch (err: any) {
      console.error('Failed to create scheduled task:', err);
      message.error(err.response?.data?.error || t.workflows.failedToCreateScheduledTask);
    } finally {
      setScheduleSubmitting(false);
    }
  };

  if (fetchingInfo) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" tip={t.common.loading}>
          <div style={{ padding: 50 }} />
        </Spin>
      </div>
    );
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>

      {/* Back Button */}
      <Link to="/dashboard/workflows">
        <Button icon={<ArrowLeftOutlined />}>
          {t.workflows.backToWorkflows}
        </Button>
      </Link>

      {/* Embed Building Banner */}
      {embedBuilding && (
        <Alert
          type="info"
          showIcon
          icon={<LoadingOutlined spin />}
          message={t.workflows.embedBuildingTitle}
          description={t.workflows.embedBuildingDesc}
        />
      )}

      {/* Page Header */}
      <div>
        <Space align="center" size="middle">
          <Title level={2} style={{ margin: 0 }}>
            {isEngineerMode
              ? t.workflows.trainingModeTitle
              : t.workflows.executeWorkflow}
            {workflowName && ` - ${workflowName}`}
          </Title>
          {isEngineerMode && (
            <Tag icon={<ToolOutlined />} color="purple" style={{ fontSize: 14, padding: '4px 12px' }}>
              {t.workflows.trainingModeTitle}
            </Tag>
          )}
        </Space>
        <div style={{ marginTop: 8 }}>
          <Text type="secondary">
            {isEngineerMode
              ? t.workflows.trainingModeSubtitle
              : t.workflows.executeWorkflowSubtitle}
          </Text>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert
          message={t.common.error}
          description={error}
          type="error"
          showIcon
          closable
          onClose={() => setError('')}
        />
      )}

      {/* Execute Form */}
      <Card
        title={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{t.workflows.inputLabel}</span>
            {!isEngineerMode && (
              <Space size="small">
                <Tooltip title="When enabled, conversation context will be saved to memory for future reference">
                  <Space size={4}>
                    <DatabaseOutlined style={{ color: saveToMemory ? '#1890ff' : undefined }} />
                    <Text type="secondary" style={{ fontSize: 13 }}>Save to Memory</Text>
                    <Switch
                      checked={saveToMemory}
                      onChange={setSaveToMemory}
                      size="small"
                    />
                  </Space>
                </Tooltip>
              </Space>
            )}
          </div>
        }
        style={isEngineerMode ? { borderColor: '#722ed1' } : undefined}
      >
        {isEngineerMode ? (
          /* Engineer Mode Form */
          <Form
            form={form}
            layout="vertical"
            onFinish={handleEngineerSubmit}
            autoComplete="off"
            initialValues={{ operationType: 'CREATE' }}
          >
            <Form.Item
              label={t.workflows.operationType}
              name="operationType"
              rules={[
                {
                  required: true,
                  message: t.workflows.pleaseSelectOperationType
                },
              ]}
            >
              <Select
                size="large"
                disabled={loading}
                options={[
                  { value: 'CREATE', label: t.workflows.createAddKnowledge },
                  { value: 'DELETE', label: t.workflows.deleteRemoveKnowledge },
                  { value: 'READ', label: t.workflows.readViewKnowledge },
                ]}
              />
            </Form.Item>

            {/* Question field - shown for CREATE only */}
            <Form.Item
              noStyle
              shouldUpdate={(prevValues, currentValues) => prevValues.operationType !== currentValues.operationType}
            >
              {({ getFieldValue }) => {
                const opType = getFieldValue('operationType');
                // Show question field only for CREATE
                if (opType !== 'CREATE') return null;
                return (
                  <Form.Item
                    label={t.workflows.questionLabel}
                    name="question"
                    rules={[
                      {
                        required: true,
                        message: t.workflows.pleaseEnterQuestion
                      },
                    ]}
                  >
                    <TextArea
                      rows={3}
                      placeholder={t.workflows.questionPlaceholder}
                      disabled={loading}
                    />
                  </Form.Item>
                );
              }}
            </Form.Item>

            {/* Delete operation - show guidelines list with delete buttons */}
            <Form.Item
              noStyle
              shouldUpdate={(prevValues, currentValues) => prevValues.operationType !== currentValues.operationType}
            >
              {({ getFieldValue }) => {
                const opType = getFieldValue('operationType');
                // Show guidelines list for DELETE
                if (opType !== 'DELETE') return null;
                return (
                  <div style={{ marginBottom: 24 }}>
                    {fetchedGuidelines.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: 24 }}>
                        <Button
                          type="primary"
                          icon={<ReloadOutlined />}
                          onClick={fetchGuidelines}
                          loading={guidelinesLoading}
                        >
                          {t.workflows.fetchGuidelines}
                        </Button>
                        <Typography.Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
                          {t.workflows.clickToLoadGuidelinesForDeletion}
                        </Typography.Text>
                      </div>
                    ) : (
                      <GuidelinesList
                        guidelines={fetchedGuidelines}
                        databaseConnectionId={workflowInfo?.databaseConnectionId}
                        onDelete={handleDeleteGuideline}
                        onRefresh={fetchGuidelines}
                        loading={guidelinesLoading || loading}
                        showDeleteButton={true}
                      />
                    )}
                  </div>
                );
              }}
            </Form.Item>

            {/* Answer field - shown for CREATE only */}
            <Form.Item
              noStyle
              shouldUpdate={(prevValues, currentValues) => prevValues.operationType !== currentValues.operationType}
            >
              {({ getFieldValue }) => {
                const opType = getFieldValue('operationType');
                // Show answer field only for CREATE
                if (opType !== 'CREATE') return null;

                // If workflow has database connection, show HintList
                if (workflowInfo?.databaseConnectionId) {
                  return (
                    <HintList
                      databaseConnectionId={workflowInfo.databaseConnectionId}
                      onHintsChange={setEngineerHints}
                      disabled={loading}
                    />
                  );
                }

                // Fallback to raw TextArea when no database connection
                return (
                  <Form.Item
                    label={t.workflows.answerSqlHintLabel}
                    name="answer"
                    rules={[
                      {
                        required: true,
                        message: t.workflows.pleaseEnterAnswerOrSqlHint
                      },
                    ]}
                  >
                    <TextArea
                      rows={5}
                      placeholder={t.workflows.answerSqlHintPlaceholder}
                      disabled={loading}
                    />
                  </Form.Item>
                );
              }}
            </Form.Item>

            {/* Read operation - show guidelines list (read-only) */}
            <Form.Item
              noStyle
              shouldUpdate={(prevValues, currentValues) => prevValues.operationType !== currentValues.operationType}
            >
              {({ getFieldValue }) => {
                if (getFieldValue('operationType') !== 'READ') return null;
                return (
                  <div style={{ marginBottom: 24 }}>
                    {fetchedGuidelines.length === 0 ? (
                      <div style={{ textAlign: 'center', padding: 24 }}>
                        <Button
                          type="primary"
                          icon={<EyeOutlined />}
                          onClick={fetchGuidelines}
                          loading={guidelinesLoading}
                        >
                          {t.workflows.viewAllGuidelines}
                        </Button>
                        <Typography.Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
                          {t.workflows.clickToRetrieveAllKnowledgeEntries}
                        </Typography.Text>
                      </div>
                    ) : (
                      <GuidelinesList
                        guidelines={fetchedGuidelines}
                        databaseConnectionId={workflowInfo?.databaseConnectionId}
                        onRefresh={fetchGuidelines}
                        loading={guidelinesLoading}
                        showDeleteButton={false}
                      />
                    )}
                  </div>
                );
              }}
            </Form.Item>

            {/* Submit button - only show for CREATE operation */}
            <Form.Item
              noStyle
              shouldUpdate={(prevValues, currentValues) => prevValues.operationType !== currentValues.operationType}
            >
              {({ getFieldValue }) => {
                const opType = getFieldValue('operationType');
                // Only show submit button for CREATE operation
                if (opType !== 'CREATE') return null;
                return (
                  <>
                    {/* Harness toggle */}
                    <div style={{ marginBottom: 16 }}>
                      <Checkbox
                        checked={harnessEnabled}
                        onChange={(e) => setHarnessEnabled(e.target.checked)}
                      >
                        <span style={{ fontWeight: 500 }}>{t.workflows.harnessToggleLabel}</span>
                      </Checkbox>
                      <div style={{ color: '#888', fontSize: 12, marginLeft: 24 }}>
                        {t.workflows.harnessToggleDescription}
                      </div>
                    </div>
                    <Form.Item>
                      <Button
                        type="primary"
                        htmlType="submit"
                        icon={<ToolOutlined />}
                        loading={loading}
                        size="large"
                        block
                        style={{ backgroundColor: '#722ed1', borderColor: '#722ed1' }}
                      >
                        {loading
                          ? t.workflows.executingEllipsis
                          : t.workflows.createKnowledgeEntry}
                      </Button>
                    </Form.Item>
                  </>
                );
              }}
            </Form.Item>
          </Form>
        ) : (
          /* Normal Mode Form */
          workflowInfo?.acceptsPdfUpload ? (
            /* Show tabs for text input or PDF upload */
            <Tabs
              activeKey={uploadMode}
              onChange={(key) => setUploadMode(key as 'text' | 'pdf')}
              items={[
                {
                  key: 'text',
                  label: (
                    <span>
                      <FileTextOutlined /> {t.workflows.textInput}
                    </span>
                  ),
                  children: (
                    <Form
                      form={form}
                      layout="vertical"
                      onFinish={handleSubmit}
                      autoComplete="off"
                    >
                      <Form.Item
                        label={t.workflows.questionOrCommand}
                        name="question"
                        rules={[
                          {
                            required: true,
                            message: t.workflows.pleaseEnterQuestionOrCommand
                          },
                        ]}
                      >
                        <TextArea
                          rows={4}
                          placeholder={t.workflows.questionOrCommandPlaceholder}
                          disabled={loading}
                        />
                      </Form.Item>

                      <Form.Item>
                        <Button
                          type="primary"
                          htmlType="submit"
                          icon={<PlayCircleOutlined />}
                          loading={loading || checkingCache}
                          size="large"
                          block
                        >
                          {checkingCache
                            ? t.workflows.checkingCacheEllipsis
                            : t.workflows.executeWorkflowButton}
                        </Button>
                      </Form.Item>
                    </Form>
                  ),
                },
                {
                  key: 'pdf',
                  label: (
                    <span>
                      <InboxOutlined /> {t.workflows.pdfUpload}
                    </span>
                  ),
                  children: (
                    <Space direction="vertical" size="large" style={{ width: '100%' }}>
                      <Alert
                        message={t.workflows.pdfFileUpload}
                        description={t.workflows.pdfFileUploadDescription}
                        type="info"
                        showIcon
                      />
                      <Upload.Dragger
                        accept=".pdf"
                        maxCount={1}
                        beforeUpload={(file) => {
                          const isPDF = file.type === 'application/pdf';
                          if (!isPDF) {
                            message.error(t.workflows.onlyPdfFilesAllowed);
                          }
                          const isLt20M = file.size / 1024 / 1024 < 20;
                          if (!isLt20M) {
                            message.error(t.workflows.pdfMustBeSmallerThan20MB);
                          }
                          return false; // Prevent auto upload
                        }}
                        fileList={pdfFile ? [pdfFile] : []}
                        onChange={({ fileList }) => {
                          setPdfFile(fileList.length > 0 ? fileList[0] : null);
                        }}
                        disabled={loading}
                      >
                        <p className="ant-upload-drag-icon">
                          <InboxOutlined style={{ fontSize: 48, color: '#1890ff' }} />
                        </p>
                        <p className="ant-upload-text">
                          {t.workflows.clickOrDragPdfToUpload}
                        </p>
                        <p className="ant-upload-hint">
                          {t.workflows.singlePdfUploadLimit}
                        </p>
                      </Upload.Dragger>
                      <Button
                        type="primary"
                        icon={<PlayCircleOutlined />}
                        loading={loading}
                        size="large"
                        block
                        onClick={handlePdfUpload}
                        disabled={!pdfFile}
                      >
                        {loading
                          ? (pdfJobStatus || t.workflows.processingPdfEllipsis)
                          : t.workflows.uploadNewPdf}
                      </Button>
                    </Space>
                  ),
                },
                {
                  key: 'files',
                  label: (
                    <span>
                      <FilePdfOutlined /> {t.workflows.pdfFilesList}
                      {pdfFiles.length > 0 && (
                        <Tag color="blue" style={{ marginLeft: 8 }}>{pdfFiles.length}</Tag>
                      )}
                    </span>
                  ),
                  children: (
                    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text type="secondary">
                          {t.workflows.managePdfFilesDescription}
                        </Text>
                        <Button
                          icon={<ReloadOutlined spin={pdfFilesLoading} />}
                          onClick={fetchPdfFiles}
                          disabled={pdfFilesLoading}
                        >
                          {t.common.refresh}
                        </Button>
                      </div>

                      {pdfFilesLoading ? (
                        <div style={{ textAlign: 'center', padding: '40px 0' }}>
                          <Spin tip={t.workflows.loadingPdfFilesEllipsis}>
                            <div style={{ padding: 50 }} />
                          </Spin>
                        </div>
                      ) : pdfFiles.length === 0 ? (
                        <Empty
                          image={Empty.PRESENTED_IMAGE_SIMPLE}
                          description={t.workflows.noPdfFilesUploadedYet}
                        >
                          <Button
                            type="primary"
                            icon={<CloudUploadOutlined />}
                            onClick={() => setUploadMode('pdf')}
                          >
                            {t.workflows.uploadFirstPdf}
                          </Button>
                        </Empty>
                      ) : (
                        <Table
                          dataSource={pdfFiles}
                          rowKey="id"
                          size="small"
                          pagination={pdfFiles.length > 10 ? { pageSize: 10 } : false}
                          columns={[
                            {
                              title: t.workflows.fileName,
                              dataIndex: 'fileName',
                              key: 'fileName',
                              render: (text: string) => (
                                <Space>
                                  <FilePdfOutlined style={{ color: '#ff4d4f' }} />
                                  <Text strong>{text}</Text>
                                </Space>
                              ),
                            },
                            {
                              title: t.workflows.fileId,
                              dataIndex: 'fileId',
                              key: 'fileId',
                              width: 300,
                              render: (text: string) => (
                                <Text code copyable={{ text }} style={{ fontSize: 11 }}>
                                  {text}
                                </Text>
                              ),
                            },
                            {
                              title: t.workflows.sizeLabel,
                              dataIndex: 'fileSize',
                              key: 'fileSize',
                              width: 100,
                              render: (size: number) => formatFileSize(size),
                            },
                            {
                              title: t.workflows.uploadedBy,
                              dataIndex: 'uploaderName',
                              key: 'uploaderName',
                              width: 120,
                            },
                            {
                              title: t.workflows.updatedAt,
                              dataIndex: 'updatedAt',
                              key: 'updatedAt',
                              width: 160,
                              render: (date: string) => formatDateTime(date, locale),
                            },
                            {
                              title: t.common.actions,
                              key: 'actions',
                              width: 150,
                              render: (_: any, record: PdfFileInfo) => (
                                <Space size="small">
                                  <Button
                                    type="primary"
                                    size="small"
                                    icon={<SyncOutlined />}
                                    onClick={() => {
                                      setReplaceTargetFile(record);
                                      setReplaceModalVisible(true);
                                    }}
                                  >
                                    {t.workflows.replaceButton}
                                  </Button>
                                  <Button
                                    danger
                                    size="small"
                                    icon={<DeleteOutlined />}
                                    onClick={() => {
                                      Modal.confirm({
                                        title: t.workflows.deletePdfFile,
                                        content: t.workflows.deletePdfConfirm.replace('{fileName}', record.fileName),
                                        okText: t.common.delete,
                                        okType: 'danger',
                                        cancelText: t.common.cancel,
                                        onOk: () => handleDeletePdfFile(record.fileId),
                                      });
                                    }}
                                  >
                                    {t.common.delete}
                                  </Button>
                                </Space>
                              ),
                            },
                          ]}
                        />
                      )}
                    </Space>
                  ),
                },
              ]}
            />
          ) : (
            /* Standard text input form when PDF upload is not enabled */
            <Form
              form={form}
              layout="vertical"
              onFinish={handleSubmit}
              autoComplete="off"
            >
              <Form.Item
                label={t.workflows.questionOrCommand}
                name="question"
                rules={[
                  {
                    required: true,
                    message: t.workflows.pleaseEnterQuestionOrCommand
                  },
                ]}
              >
                <TextArea
                  rows={4}
                  placeholder={t.workflows.questionOrCommandPlaceholder}
                  disabled={loading}
                />
              </Form.Item>

              <Form.Item>
                <Button
                  type="primary"
                  htmlType="submit"
                  icon={<PlayCircleOutlined />}
                  loading={loading || checkingCache}
                  size="large"
                  block
                >
                  {checkingCache
                    ? t.workflows.checkingCacheEllipsis
                    : t.workflows.executeWorkflowButton}
                </Button>
              </Form.Item>
            </Form>
          )
        )}
      </Card>

      {/* Assistant Mode Progress Display */}
      {workflowInfo?.assistantModeEnabled && assistantModeProgress.status !== 'idle' && (
        <Card
          title={
            <Space>
              <RobotOutlined style={{ color: '#722ed1' }} />
              <span>{t.workflows.assistantModeExecution}</span>
              {assistantModeProgress.status === 'done' && (
                <Tag color="success">{t.workflows.completedStatus}</Tag>
              )}
              {assistantModeProgress.status === 'error' && (
                <Tag color="error">{t.common.error}</Tag>
              )}
              {['decomposing', 'executing', 'aggregating'].includes(assistantModeProgress.status) && (
                <Tag color="processing" icon={<LoadingOutlined spin />}>
                  {assistantModeProgress.status === 'decomposing' && t.workflows.decomposing}
                  {assistantModeProgress.status === 'executing' && t.workflows.executingTasks}
                  {assistantModeProgress.status === 'aggregating' && t.workflows.generatingReport}
                </Tag>
              )}
            </Space>
          }
          style={{ borderColor: '#722ed1' }}
        >
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            {/* Progress Steps */}
            <Steps
              current={
                assistantModeProgress.status === 'decomposing' ? 0 :
                assistantModeProgress.status === 'executing' ? 1 :
                assistantModeProgress.status === 'aggregating' ? 2 :
                assistantModeProgress.status === 'done' ? 3 : 0
              }
              status={assistantModeProgress.status === 'error' ? 'error' : 'process'}
              items={[
                {
                  title: t.workflows.decomposeStep,
                  description: t.workflows.breakingDownQuery,
                  icon: assistantModeProgress.status === 'decomposing' ? <LoadingOutlined /> : undefined,
                },
                {
                  title: t.workflows.executeTasksStep,
                  description: assistantModeProgress.subTasks.length > 0
                    ? `${assistantModeProgress.subTasks.filter(task => task.status === 'completed').length}/${assistantModeProgress.subTasks.length}`
                    : t.workflows.runSubQueries,
                  icon: assistantModeProgress.status === 'executing' ? <LoadingOutlined /> : undefined,
                },
                {
                  title: t.workflows.aggregateStep,
                  description: t.workflows.generateReportDesc,
                  icon: assistantModeProgress.status === 'aggregating' ? <LoadingOutlined /> : undefined,
                },
                {
                  title: t.workflows.doneStep,
                  description: t.workflows.viewResultsDesc,
                },
              ]}
            />

            {/* Sub-tasks List */}
            {assistantModeProgress.subTasks.length > 0 && (
              <div>
                <Text strong style={{ marginBottom: 12, display: 'block' }}>
                  {t.workflows.subTasksList} ({assistantModeProgress.subTasks.length})
                </Text>
                <List
                  size="small"
                  bordered
                  dataSource={assistantModeProgress.subTasks}
                  renderItem={(task, index) => (
                    <List.Item
                      style={{
                        backgroundColor: task.status === 'running'
                          ? (isDark ? 'rgba(114, 46, 209, 0.1)' : '#f9f0ff')
                          : undefined,
                      }}
                    >
                      <List.Item.Meta
                        avatar={
                          task.status === 'pending' ? (
                            <ClockCircleOutlined style={{ fontSize: 18, color: '#8c8c8c' }} />
                          ) : task.status === 'running' ? (
                            <LoadingOutlined style={{ fontSize: 18, color: '#722ed1' }} spin />
                          ) : task.status === 'completed' ? (
                            <CheckCircleOutlined style={{ fontSize: 18, color: '#52c41a' }} />
                          ) : (
                            <CloseCircleOutlined style={{ fontSize: 18, color: '#ff4d4f' }} />
                          )
                        }
                        title={
                          <Space>
                            <Text strong>#{index + 1}</Text>
                            <Text>{task.description}</Text>
                            {task.rowCount !== undefined && (
                              <Tag color="blue">{task.rowCount} {t.workflows.rowsLabel}</Tag>
                            )}
                            {/* Add to Schedule button - only show when SQL is available */}
                            {task.status === 'completed' && task.sql && (
                              <Tooltip title={t.workflows.addToSchedule}>
                                <Button
                                  type="text"
                                  size="small"
                                  icon={<ScheduleOutlined />}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenScheduleModal({
                                      query: task.query,
                                      sql: task.sql!,
                                      description: task.description,
                                    });
                                  }}
                                  style={{ color: '#722ed1' }}
                                />
                              </Tooltip>
                            )}
                            {/* Set as Monitor button - only show when SQL is available */}
                            {task.status === 'completed' && task.sql && (
                              <Tooltip title={t.workflows.setAsMonitor}>
                                <Button
                                  type="text"
                                  size="small"
                                  icon={<AlertOutlined />}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenMonitorModal({
                                      originalQuestion: task.query,
                                      sqlQuery: task.sql!,
                                    });
                                  }}
                                  style={{ color: '#1890ff' }}
                                />
                              </Tooltip>
                            )}
                          </Space>
                        }
                        description={
                          <Space direction="vertical" size="small" style={{ width: '100%' }}>
                            <Text type="secondary" style={{ fontSize: 12 }}>{task.query}</Text>
                            {/* SQL and Data Collapse */}
                            {(task.sql || task.data) && (
                              <Collapse
                                size="small"
                                items={[
                                  // SQL Panel
                                  ...(task.sql ? [{
                                    key: 'sql',
                                    label: <Space><CodeOutlined /> SQL</Space>,
                                    children: (
                                      <pre style={{
                                        margin: 0,
                                        padding: 8,
                                        backgroundColor: isDark ? 'rgba(0,0,0,0.2)' : '#f5f5f5',
                                        borderRadius: 4,
                                        fontSize: 11,
                                        overflow: 'auto',
                                      }}>
                                        {task.sql}
                                      </pre>
                                    ),
                                  }] : []),
                                  // Data Table Panel with Server-Side Pagination
                                  ...(task.data && task.data.length > 0 ? [{
                                    key: 'data',
                                    label: <Space><TableOutlined /> {t.workflows.viewData} ({task.data.length}{task.totalRows && task.totalRows > task.data.length ? `/${task.totalRows}` : ''} {t.workflows.rowsLabel})</Space>,
                                    children: (() => {
                                      // Dynamically generate table columns from data keys
                                      const dataKeys = task.data && task.data.length > 0 ? Object.keys(task.data[0]) : [];
                                      const columns = dataKeys.map(key => ({
                                        title: key,
                                        dataIndex: key,
                                        key: key,
                                        ellipsis: true,
                                        width: Math.max(100, Math.min(200, key.length * 10)),
                                        render: (value: any) => {
                                          if (value === null || value === undefined) return <Text type="secondary">-</Text>;
                                          if (typeof value === 'number') {
                                            // Format numbers with commas
                                            return <Text>{value.toLocaleString()}</Text>;
                                          }
                                          return <Text>{String(value)}</Text>;
                                        },
                                      }));

                                      // Handler for fetching paginated data
                                      const handlePageChange = async (page: number, pageSize: number) => {
                                        if (!task.agenticTaskId) return;
                                        try {
                                          const response = await workflowApi.getAgenticTaskData(task.agenticTaskId, page, pageSize);
                                          if (response.data?.success && response.data?.data?.data) {
                                            setAssistantModeProgress(prev => ({
                                              ...prev,
                                              subTasks: prev.subTasks.map(t =>
                                                t.id === task.id
                                                  ? { ...t, data: response.data.data.data, currentPage: page }
                                                  : t
                                              ),
                                            }));
                                          }
                                        } catch (err) {
                                          console.error('Failed to fetch page data:', err);
                                          message.error(t.workflows.failedToLoadData);
                                        }
                                      };

                                      const totalRows = task.totalRows || task.rowCount || task.data.length;
                                      const hasMoreData = totalRows > 100;

                                      return (
                                        <div style={{ maxHeight: 500, overflow: 'auto' }}>
                                          <Table
                                            dataSource={task.data?.map((row: any, idx: number) => ({ ...row, _key: `${task.currentPage || 1}-${idx}` }))}
                                            columns={columns}
                                            rowKey="_key"
                                            size="small"
                                            pagination={hasMoreData ? {
                                              current: task.currentPage || 1,
                                              pageSize: 100,
                                              total: totalRows,
                                              size: 'small',
                                              showSizeChanger: false,
                                              showTotal: (total, range) => t.workflows.rowRangeOf
                                                .replace('{start}', String(range[0]))
                                                .replace('{end}', String(range[1]))
                                                .replace('{total}', String(total)),
                                              onChange: handlePageChange,
                                            } : (task.data.length > 20 ? { pageSize: 20, size: 'small' } : false)}
                                            scroll={{ x: 'max-content' }}
                                            bordered
                                            style={{ fontSize: 12 }}
                                          />
                                        </div>
                                      );
                                    })(),
                                  }] : []),
                                ]}
                              />
                            )}
                            {task.error && (
                              <Alert
                                type="error"
                                message={task.error}
                                style={{ marginTop: 8 }}
                                showIcon
                              />
                            )}
                          </Space>
                        }
                      />
                    </List.Item>
                  )}
                />
              </div>
            )}

            {/* Error Display */}
            {assistantModeProgress.status === 'error' && assistantModeProgress.error && (
              <Alert
                type="error"
                message={t.workflows.executionError}
                description={assistantModeProgress.error}
                showIcon
              />
            )}

            {/* Chart Visualization */}
            {assistantModeProgress.status === 'done' && assistantModeProgress.chartData && (
              <div style={{ marginBottom: 16 }}>
                <Text strong style={{ marginBottom: 12, display: 'block' }}>
                  {t.workflows.dataVisualization}
                </Text>
                <div
                  style={{
                    padding: 16,
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#fafafa',
                    borderRadius: 8,
                    border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.12)' : '#d9d9d9'}`,
                  }}
                >
                  {(() => {
                    const chart = assistantModeProgress.chartData;
                    const textColor = isDark ? '#e8e8e8' : '#333';
                    const axisLineColor = isDark ? '#555' : '#ccc';
                    const colors = ['#1890ff', '#52c41a', '#faad14', '#ff4d4f', '#722ed1', '#13c2c2'];

                    if (chart.type === 'pie') {
                      return (
                        <ReactECharts
                          option={{
                            title: { text: chart.title, textStyle: { color: textColor } },
                            tooltip: { trigger: 'item' },
                            series: [{
                              type: 'pie',
                              radius: '60%',
                              data: chart.data?.map((d: any, i: number) => ({
                                name: d[chart.xAxis] || d.name,
                                value: d[chart.series?.[0]?.field] || d.value,
                                itemStyle: { color: colors[i % colors.length] }
                              })) || []
                            }]
                          }}
                          style={{ height: 350 }}
                        />
                      );
                    }

                    // Line or Bar chart
                    const xData = chart.data?.map((d: any) => d[chart.xAxis]) || [];
                    const series = (chart.series || []).map((s: any, idx: number) => ({
                      name: s.name,
                      type: chart.type || 'line',
                      data: chart.data?.map((d: any) => parseFloat(d[s.field]) || 0) || [],
                      smooth: chart.type === 'line',
                      itemStyle: { color: colors[idx % colors.length] },
                      areaStyle: chart.type === 'line' && chart.series?.length === 1 ? { opacity: 0.3 } : undefined,
                    }));

                    return (
                      <ReactECharts
                        option={{
                          title: { text: chart.title, textStyle: { color: textColor } },
                          tooltip: { trigger: 'axis' },
                          legend: {
                            data: chart.series?.map((s: any) => s.name) || [],
                            bottom: 10,
                            textStyle: { color: textColor },
                          },
                          grid: { left: '3%', right: '4%', bottom: '15%', containLabel: true },
                          xAxis: {
                            type: 'category',
                            data: xData,
                            axisLine: { lineStyle: { color: axisLineColor } },
                            axisLabel: { color: textColor, rotate: xData.length > 7 ? 30 : 0 },
                          },
                          yAxis: {
                            type: 'value',
                            axisLine: { lineStyle: { color: axisLineColor } },
                            axisLabel: { color: textColor },
                            splitLine: { lineStyle: { color: axisLineColor, opacity: 0.5 } },
                          },
                          series,
                        }}
                        style={{ height: 350 }}
                      />
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Final Report */}
            {assistantModeProgress.status === 'done' && assistantModeProgress.report && (
              <div>
                <Text strong style={{ marginBottom: 12, display: 'block' }}>
                  {t.workflows.analysisReport}
                </Text>
                <div
                  style={{
                    padding: 16,
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#fafafa',
                    borderRadius: 8,
                    border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.12)' : '#d9d9d9'}`,
                    maxHeight: '600px',
                    overflowY: 'auto',
                  }}
                  className="markdown-content"
                >
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {assistantModeProgress.report}
                  </ReactMarkdown>
                </div>
              </div>
            )}

            {/* Execution Details for Assistant Mode */}
            {assistantModeProgress.status === 'done' && result && (
              <div style={{ marginTop: 16 }}>
                <Descriptions column={2} bordered size="small">
                  <Descriptions.Item label={t.workflows.executionIdLabel}>
                    <Text code copyable={{ text: result.executionId }}>
                      {result.executionId}
                    </Text>
                  </Descriptions.Item>
                  <Descriptions.Item label={t.workflows.statusLabel}>
                    <Tag color="success" icon={<CheckCircleOutlined />}>
                      {result.status}
                    </Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label={t.workflows.completedAt} span={2}>
                    {formatDateTime(result.completedAt, locale)}
                  </Descriptions.Item>
                </Descriptions>
                <div style={{ marginTop: 12, textAlign: 'right' }}>
                  <Link to={`/dashboard/executions/${result.executionId}`}>
                    <Button type="primary" icon={<EyeOutlined />}>
                      {t.workflows.viewFullDetails}
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </Space>
        </Card>
      )}

      {/* Result Display - Skip for Assistant Mode as the report is already shown above */}
      {result && !(workflowInfo?.assistantModeEnabled && assistantModeProgress.status === 'done') && (
        <Card
          title={
            <Space>
              <CheckCircleOutlined style={{ color: '#52c41a' }} />
              <span>{t.workflows.executionSuccessful}</span>
            </Space>
          }
          extra={
            <Link to={`/dashboard/executions/${result.executionId}`}>
              <Button type="link" icon={<EyeOutlined />}>
                {t.workflows.viewDetails}
              </Button>
            </Link>
          }
        >
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            {/* LLM Pre-Processing Info */}
            {result.llmPreProcessing?.enabled && (
              <Alert
                message={
                  <Space>
                    <ThunderboltOutlined />
                    <span>{t.workflows.llmPreProcessingApplied}</span>
                    <Tag color="purple" style={{ marginLeft: 8 }}>
                      {result.llmPreProcessing.provider}/{result.llmPreProcessing.model}
                    </Tag>
                    {result.llmPreProcessing.processingTimeMs && (
                      <Tag color="blue">
                        {result.llmPreProcessing.processingTimeMs}ms
                      </Tag>
                    )}
                  </Space>
                }
                description={
                  result.llmPreProcessing.wasModified ? (
                    <div style={{ marginTop: 8 }}>
                      <div style={{ marginBottom: 8 }}>
                        <Text type="secondary">{t.workflows.originalLabel}</Text>
                        <div
                          style={{
                            marginTop: 4,
                            padding: '8px 12px',
                            backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#fff7e6',
                            borderRadius: '6px',
                            border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.12)' : '#ffd591'}`,
                          }}
                        >
                          <Text style={{ textDecoration: 'line-through', opacity: 0.7 }}>
                            {result.llmPreProcessing.originalQuestion}
                          </Text>
                        </div>
                      </div>
                      <div>
                        <Text type="secondary">{t.workflows.processedLabel}</Text>
                        <div
                          style={{
                            marginTop: 4,
                            padding: '8px 12px',
                            backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#f6ffed',
                            borderRadius: '6px',
                            border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.12)' : '#b7eb8f'}`,
                          }}
                        >
                          <Text strong>{result.llmPreProcessing.processedQuestion}</Text>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <Text type="secondary">
                      {t.workflows.questionProcessedNoModifications}
                    </Text>
                  )
                }
                type="info"
                showIcon={false}
                style={{
                  backgroundColor: isDark ? 'rgba(114, 46, 209, 0.1)' : '#f9f0ff',
                  border: `1px solid ${isDark ? 'rgba(114, 46, 209, 0.3)' : '#d3adf7'}`,
                }}
              />
            )}

            {/* User Input Question */}
            {userQuestion && !result.llmPreProcessing?.enabled && (
              <div>
                <Text strong>{t.workflows.yourQuestion}</Text>
                <div
                  style={{
                    marginTop: 8,
                    padding: '12px 16px',
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#f0f5ff',
                    borderRadius: '8px',
                    border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.12)' : '#adc6ff'}`,
                  }}
                >
                  <Text>{userQuestion}</Text>
                </div>
              </div>
            )}

            {/* Result Content */}
            <div>
              <Text strong>{t.workflows.resultLabel}</Text>
              {(() => {
                // For engineer mode, try to parse and display Guidelines
                if (isEngineerMode) {
                  const guidelines = parseGuidelinesResponse(result.result);

                  if (guidelines && guidelines.length > 0) {
                    // Display formatted guidelines list
                    return (
                      <div style={{ marginTop: 8 }}>
                        <Alert
                          message={t.workflows.foundGuidelinesCount.replace('{count}', String(guidelines.length))}
                          type="success"
                          showIcon
                          style={{ marginBottom: 16 }}
                        />
                        {guidelines.map((item, index) => (
                          <Card
                            key={index}
                            size="small"
                            title={
                              <Space>
                                <Tag color="purple">{t.workflows.guidelineNumber.replace('{number}', String(index + 1))}</Tag>
                              </Space>
                            }
                            style={{ marginBottom: 12 }}
                          >
                            <Descriptions column={1} size="small" bordered>
                              <Descriptions.Item label={t.workflows.userQuestionLabel}>
                                <Text>{item.userQuestion}</Text>
                              </Descriptions.Item>
                              {item.guidelines && item.guidelines.length > 0 && (
                                <Descriptions.Item label={t.workflows.conditionLabel}>
                                  <Text type="secondary" style={{ whiteSpace: 'pre-wrap' }}>
                                    {item.guidelines[0].condition}
                                  </Text>
                                </Descriptions.Item>
                              )}
                              {item.guidelines && item.guidelines.length > 0 && (
                                <Descriptions.Item label={t.workflows.actionSqlHintLabel}>
                                  <pre style={{
                                    margin: 0,
                                    padding: 8,
                                    backgroundColor: isDark ? '#1f1f1f' : '#f5f5f5',
                                    borderRadius: 4,
                                    fontSize: 12,
                                    whiteSpace: 'pre-wrap',
                                    wordBreak: 'break-all',
                                    maxHeight: 200,
                                    overflow: 'auto',
                                  }}>
                                    {item.guidelines[0].action}
                                  </pre>
                                </Descriptions.Item>
                              )}
                              <Descriptions.Item label={t.workflows.userAnswerLabel}>
                                <Text style={{ whiteSpace: 'pre-wrap' }}>{item.userAnswer}</Text>
                              </Descriptions.Item>
                            </Descriptions>
                          </Card>
                        ))}
                        <Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
                          {t.workflows.useGuidelineNumberToDelete}
                        </Text>
                      </div>
                    );
                  }

                  // For engineer mode with empty/minimal response, show success
                  if (isUnsupportedResult(result.result)) {
                    return (
                      <div style={{ marginTop: 8 }}>
                        <Alert
                          message={t.workflows.operationCompleted}
                          description={t.workflows.trainingModeOperationSuccess}
                          type="success"
                          showIcon
                        />
                      </div>
                    );
                  }
                }

                // Check if the result is unsupported (for normal mode)
                if (isUnsupportedResult(result.result)) {
                  return (
                    <div style={{ marginTop: 8 }}>
                      <Alert
                        message={t.workflows.unsupportedQuery}
                        description={
                          <>
                            <Text>
                              {t.workflows.unsupportedQueryDescription}
                            </Text>
                            <div style={{ marginTop: 8 }}>
                              <Text type="secondary" code>{result.result}</Text>
                            </div>
                          </>
                        }
                        type="warning"
                        showIcon
                      />
                    </div>
                  );
                }

                const parsedResult = parseFlowiseResult(result.result);
                console.log('Parsed result:', parsedResult);

                // Check if it's a table result with count: 0 (no data)
                if (parsedResult?.type === 'table' && parsedResult.data?.count === 0) {
                  return (
                    <div style={{ marginTop: 8 }}>
                      <Empty
                        image={Empty.PRESENTED_IMAGE_SIMPLE}
                        description={t.common.noData}
                      />
                    </div>
                  );
                }

                if (parsedResult?.type === 'table' && parsedResult.data?.rows?.length > 0) {
                  // Render as table
                  const { rows, count } = parsedResult.data;
                  const columns = Object.keys(rows[0]).map(key => ({
                    title: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
                    dataIndex: key,
                    key: key,
                  }));

                  // Check if data is suitable for chart visualization
                  const { xField, numericFields } = isChartableData(rows);
                  const showChart = xField && numericFields.length > 0;

                  return (
                    <div style={{ marginTop: 8 }}>
                      {/* Chart visualization for multi-row data */}
                      {showChart && (
                        <div style={{ marginBottom: 24 }}>
                          <Text strong style={{ display: 'block', marginBottom: 12 }}>
                            {t.workflows.dataVisualization}
                          </Text>
                          <ReactECharts
                            option={generateChartOption(rows, xField, numericFields, isDark, locale)}
                            style={{ height: 300 }}
                          />
                        </div>
                      )}
                      <Table
                        dataSource={rows}
                        columns={columns}
                        pagination={false}
                        rowKey={(record, index) => index?.toString() || '0'}
                        size="small"
                        bordered
                      />
                      {count !== undefined && (
                        <Text type="secondary" style={{ marginTop: 8, display: 'block' }}>
                          {t.workflows.totalRowsCount.replace('{count}', String(count))}
                        </Text>
                      )}
                    </div>
                  );
                } else {
                  // Fallback to markdown rendering
                  return (
                    <div
                      style={{
                        marginTop: 8,
                        padding: '16px',
                        backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#f6ffed',
                        borderRadius: '8px',
                        border: `1px solid ${isDark ? 'rgba(255, 255, 255, 0.12)' : '#b7eb8f'}`,
                        color: isDark ? 'rgba(255, 255, 255, 0.85)' : 'rgba(0, 0, 0, 0.88)'
                      }}
                      className="markdown-content"
                    >
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {result.result}
                      </ReactMarkdown>
                    </div>
                  );
                }
              })()}
            </div>

            {/* Execution Details */}
            <Descriptions column={2} bordered size="small">
              <Descriptions.Item label={t.workflows.executionIdLabel}>
                <Text code copyable={{ text: result.executionId }}>
                  {result.executionId}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label={t.workflows.chatIdLabel}>
                <Text code copyable={{ text: result.chatId }}>
                  {result.chatId}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label={t.workflows.statusLabel}>
                <Tag color="success" icon={<CheckCircleOutlined />}>
                  {result.status}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t.workflows.completedAt}>
                {formatDateTime(result.completedAt, locale)}
              </Descriptions.Item>
            </Descriptions>
          </Space>
        </Card>
      )}

      {/* Harness Report */}
      {harnessReport && (
        <Card title={t.workflows.harnessReportTitle} style={{ marginTop: 16 }}>
          <div style={{ marginBottom: 16 }}>
            {harnessReport.checks.map((check: any, i: number) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ marginRight: 8, fontSize: 16 }}>
                  {check.status === 'pass' ? '✅' : check.status === 'warn' ? '⚠️' : '❌'}
                </span>
                <span style={{ fontWeight: 500, marginRight: 12, minWidth: 160 }}>
                  {check.name.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())}
                </span>
                <span style={{ color: check.status === 'fail' ? '#ff4d4f' : check.status === 'warn' ? '#faad14' : '#52c41a' }}>
                  {check.message}
                </span>
              </div>
            ))}
          </div>

          <div style={{ background: '#f5f5f5', padding: 12, borderRadius: 6, marginBottom: 16 }}>
            <div style={{ marginBottom: 8 }}>
              <strong>{t.workflows.harnessConditionLabel}:</strong>
              {harnessEditing ? (
                <Input.TextArea value={editedCondition} onChange={(e) => setEditedCondition(e.target.value)} rows={2} style={{ marginTop: 4 }} />
              ) : (
                <div style={{ marginTop: 4 }}>{harnessReport.guideline.condition}</div>
              )}
            </div>
            <div style={{ marginBottom: 8 }}>
              <strong>{t.workflows.harnessSqlPatternLabel}:</strong>
              {harnessEditing ? (
                <Input.TextArea value={editedPattern} onChange={(e) => setEditedPattern(e.target.value)} rows={3} style={{ marginTop: 4, fontFamily: 'monospace' }} />
              ) : (
                <pre style={{ marginTop: 4, whiteSpace: 'pre-wrap', fontSize: 12 }}>{harnessReport.guideline.actionPattern}</pre>
              )}
            </div>
            <div>
              <strong>{t.workflows.harnessSqlExampleLabel}:</strong>
              {harnessEditing ? (
                <Input.TextArea value={editedExample} onChange={(e) => setEditedExample(e.target.value)} rows={3} style={{ marginTop: 4, fontFamily: 'monospace' }} />
              ) : (
                <pre style={{ marginTop: 4, whiteSpace: 'pre-wrap', fontSize: 12 }}>{harnessReport.guideline.actionExample}</pre>
              )}
            </div>
          </div>

          <Space>
            {!harnessEditing ? (
              <>
                <Button type="primary" onClick={handleHarnessAccept}>
                  {t.workflows.harnessAcceptStore}
                </Button>
                {harnessRetryCount < 2 && (
                  <Button onClick={handleHarnessRetry}>
                    {t.workflows.harnessRetry}
                  </Button>
                )}
                <Button onClick={() => setHarnessEditing(true)}>
                  {t.workflows.harnessEdit}
                </Button>
              </>
            ) : (
              <>
                <Button type="primary" onClick={handleHarnessSaveEdited}>
                  {t.workflows.harnessSaveEdited}
                </Button>
                <Button onClick={() => setHarnessEditing(false)}>
                  {t.common.cancel}
                </Button>
              </>
            )}
          </Space>
        </Card>
      )}

      {/* SQL Auto-Execution Result */}
      {(detectedSql || sqlLoading || sqlResult || sqlError) && (
        <Card
          title={
            <Space>
              <DatabaseOutlined style={{ color: '#1890ff' }} />
              <span>{t.workflows.databaseQueryResult}</span>
            </Space>
          }
        >
          <Space direction="vertical" size="middle" style={{ width: '100%' }}>
            {/* SQL Loading - Show prominently when fetching data */}
            {sqlLoading && (
              <Alert
                message={t.workflows.fetchingDataFromDatabase}
                description={t.workflows.pleaseWaitRetrievingData}
                type="info"
                showIcon
                icon={<LoadingOutlined spin />}
              />
            )}

            {/* Detected SQL - Show in collapsible or smaller section */}
            {detectedSql && !sqlLoading && (
              <details style={{ cursor: 'pointer' }}>
                <summary style={{ marginBottom: 8, color: isDark ? '#8c8c8c' : '#595959' }}>
                  <CodeOutlined /> {t.workflows.viewSqlQuery}
                </summary>
                <pre
                  style={{
                    marginTop: 8,
                    padding: 12,
                    backgroundColor: isDark ? '#1f1f1f' : '#f5f5f5',
                    borderRadius: 6,
                    overflow: 'auto',
                    fontSize: 12,
                    maxHeight: 150,
                  }}
                >
                  {detectedSql}
                </pre>
              </details>
            )}

            {/* SQL Error */}
            {sqlError && (
              <Alert
                message={t.workflows.sqlExecutionError}
                description={sqlError}
                type="error"
                showIcon
              />
            )}

            {/* SQL Result Data */}
            {sqlResult && sqlResult.rows && (
              <div>
                {sqlResult.rows.length === 0 ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={t.common.noData}
                  />
                ) : (
                  <>
                    {/* Chart visualization for SQL result */}
                    {(() => {
                      const { xField, numericFields } = isChartableData(sqlResult.rows);
                      if (xField && numericFields.length > 0) {
                        return (
                          <div style={{ marginBottom: 24 }}>
                            <Text strong style={{ display: 'block', marginBottom: 12 }}>
                              {t.workflows.dataVisualization}
                            </Text>
                            <ReactECharts
                              option={generateChartOption(sqlResult.rows, xField, numericFields, isDark, locale)}
                              style={{ height: 300 }}
                            />
                          </div>
                        );
                      }
                      return null;
                    })()}

                    {/* Table */}
                    <Table
                      dataSource={sqlResult.rows}
                      columns={Object.keys(sqlResult.rows[0]).map(key => ({
                        title: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
                        dataIndex: key,
                        key: key,
                      }))}
                      pagination={{
                        current: sqlPage,
                        pageSize: sqlPageSize,
                        total: sqlTotal || sqlResult.rows.length,
                        onChange: (page, size) => fetchSqlPage(page, size),
                        showSizeChanger: true,
                        pageSizeOptions: ['10', '20', '50', '100', '200'],
                        showTotal: (total, range) => t.workflows.itemRangeOf
                          .replace('{start}', String(range[0]))
                          .replace('{end}', String(range[1]))
                          .replace('{total}', String(total)),
                      }}
                      rowKey={(record, index) => index?.toString() || '0'}
                      size="small"
                      bordered
                      scroll={{ x: 'max-content' }}
                    />
                  </>
                )}
              </div>
            )}
          </Space>
        </Card>
      )}

      {/* Cache Selection Modal */}
      <Modal
        title={
          <Space>
            <HistoryOutlined style={{ color: '#1890ff' }} />
            <span>{t.workflows.cachedQueryFound}</span>
          </Space>
        }
        open={cacheModalVisible}
        onCancel={handleCancelCacheModal}
        footer={null}
        width={600}
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Alert
            message={t.workflows.questionAskedBefore}
            description={t.workflows.cachedSqlDescription}
            type="info"
            showIcon
          />

          {cachedExecution && (
            <Card size="small" style={{ backgroundColor: isDark ? '#1f1f1f' : '#fafafa' }}>
              <Descriptions column={1} size="small">
                <Descriptions.Item label={t.workflows.previousQueryTime}>
                  {formatDateTime(cachedExecution.createdAt, locale)}
                </Descriptions.Item>
                <Descriptions.Item label={t.workflows.executedByLabel}>
                  {cachedExecution.executedBy}
                </Descriptions.Item>
                <Descriptions.Item label={t.workflows.cachedSqlLabel}>
                  <pre
                    style={{
                      margin: 0,
                      padding: 8,
                      backgroundColor: isDark ? '#141414' : '#f5f5f5',
                      borderRadius: 4,
                      fontSize: 12,
                      maxHeight: 150,
                      overflow: 'auto',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-all',
                    }}
                  >
                    {cachedExecution.sqlStatement}
                  </pre>
                </Descriptions.Item>
              </Descriptions>
            </Card>
          )}

          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 8 }}>
            <Button onClick={handleCancelCacheModal}>
              {t.common.cancel}
            </Button>
            <Button
              type="primary"
              icon={<ThunderboltOutlined />}
              onClick={handleUseCachedSql}
              style={{ backgroundColor: '#52c41a', borderColor: '#52c41a' }}
            >
              {t.workflows.useCachedSqlFaster}
            </Button>
            <Button
              type="primary"
              icon={<PlayCircleOutlined />}
              onClick={handleUseFreshQuery}
            >
              {t.workflows.sendToAiFresh}
            </Button>
          </div>
        </Space>
      </Modal>

      {/* Replace PDF Modal */}
      <Modal
        title={
          <Space>
            <SyncOutlined style={{ color: '#1890ff' }} />
            <span>{t.workflows.replacePdfFile}</span>
          </Space>
        }
        open={replaceModalVisible}
        onCancel={() => {
          setReplaceModalVisible(false);
          setReplacePdfFile(null);
          setReplaceTargetFile(null);
        }}
        footer={null}
        width={600}
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          {replaceTargetFile && (
            <Alert
              message={t.workflows.replacingFile}
              description={
                <div>
                  <Text strong>{t.workflows.currentFileLabel}</Text>
                  <Text>{replaceTargetFile.fileName}</Text>
                  <br />
                  <Text strong>{t.workflows.fileIdLabel}</Text>
                  <Text code>{replaceTargetFile.fileId}</Text>
                  <br />
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {t.workflows.fileIdRemainsSameAfterReplacement}
                  </Text>
                </div>
              }
              type="info"
              showIcon
            />
          )}

          <Upload.Dragger
            accept=".pdf"
            maxCount={1}
            beforeUpload={(file) => {
              const isPDF = file.type === 'application/pdf';
              if (!isPDF) {
                message.error(t.workflows.onlyPdfFilesAllowed);
              }
              const isLt20M = file.size / 1024 / 1024 < 20;
              if (!isLt20M) {
                message.error(t.workflows.pdfMustBeSmallerThan20MB);
              }
              return false;
            }}
            fileList={replacePdfFile ? [replacePdfFile] : []}
            onChange={({ fileList }) => {
              setReplacePdfFile(fileList.length > 0 ? fileList[0] : null);
            }}
            disabled={uploadingPdf}
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined style={{ fontSize: 48, color: '#1890ff' }} />
            </p>
            <p className="ant-upload-text">
              {t.workflows.clickOrDragNewPdfToReplace}
            </p>
            <p className="ant-upload-hint">
              {t.workflows.newPdfWillReplaceKeepingFileId}
            </p>
          </Upload.Dragger>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 8 }}>
            <Button
              onClick={() => {
                setReplaceModalVisible(false);
                setReplacePdfFile(null);
                setReplaceTargetFile(null);
              }}
              disabled={uploadingPdf}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="primary"
              icon={<SyncOutlined spin={uploadingPdf} />}
              onClick={handleReplacePdfUpload}
              disabled={!replacePdfFile}
              loading={uploadingPdf}
            >
              {uploadingPdf
                ? (pdfJobStatus || t.workflows.replacingEllipsis)
                : t.workflows.replacePdfButton}
            </Button>
          </div>
        </Space>
      </Modal>

      {/* Schedule Task Modal */}
      <Modal
        title={
          <Space>
            <ScheduleOutlined style={{ color: '#722ed1' }} />
            <span>{t.workflows.addToScheduleTitle}</span>
          </Space>
        }
        open={scheduleModalVisible}
        onCancel={() => {
          setScheduleModalVisible(false);
          setScheduleTask(null);
          scheduleForm.resetFields();
        }}
        footer={null}
        width={600}
      >
        <Form
          form={scheduleForm}
          layout="vertical"
          onFinish={handleScheduleSubmit}
          initialValues={{
            repeatType: 'daily',
            time: dayjs().hour(9).minute(0),
            isActive: true,
          }}
        >
          <Form.Item
            name="name"
            label={t.workflows.taskNameLabel}
            rules={[{ required: true, message: t.workflows.pleaseEnterTaskName }]}
          >
            <Input placeholder={t.workflows.enterTaskName} />
          </Form.Item>

          <Form.Item
            name="description"
            label={t.workflows.descriptionLabel}
          >
            <Input.TextArea
              rows={2}
              placeholder={t.workflows.optionalDescription}
            />
          </Form.Item>

          {scheduleTask && (
            <Card size="small" style={{ marginBottom: 16, backgroundColor: isDark ? '#1f1f1f' : '#fafafa' }}>
              <Descriptions column={1} size="small">
                <Descriptions.Item label={t.workflows.taskQueryLabel}>
                  <Text>{scheduleTask.query}</Text>
                </Descriptions.Item>
                <Descriptions.Item label="SQL">
                  <pre style={{
                    margin: 0,
                    padding: 8,
                    backgroundColor: isDark ? '#141414' : '#f5f5f5',
                    borderRadius: 4,
                    fontSize: 11,
                    maxHeight: 100,
                    overflow: 'auto',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-all',
                  }}>
                    {scheduleTask.sql}
                  </pre>
                </Descriptions.Item>
              </Descriptions>
            </Card>
          )}

          <Form.Item
            name="repeatType"
            label={t.workflows.repeatLabel}
            rules={[{ required: true }]}
          >
            <Select>
              <Select.Option value="once">{t.workflows.onceOption}</Select.Option>
              <Select.Option value="daily">{t.workflows.dailyOption}</Select.Option>
              <Select.Option value="weekly">{t.workflows.weeklyOption}</Select.Option>
              <Select.Option value="monthly">{t.workflows.monthlyOption}</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="time"
            label={t.workflows.executionTimeLabel}
            rules={[{ required: true, message: t.workflows.pleaseSelectTime }]}
          >
            <TimePicker format="HH:mm" style={{ width: '100%' }} />
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.repeatType !== currentValues.repeatType}
          >
            {({ getFieldValue }) =>
              getFieldValue('repeatType') === 'weekly' ? (
                <Form.Item
                  name="dayOfWeek"
                  label={t.workflows.dayOfWeekLabel}
                  rules={[{ required: true, message: t.workflows.pleaseSelectDay }]}
                >
                  <Select>
                    <Select.Option value={0}>{t.workflows.sunday}</Select.Option>
                    <Select.Option value={1}>{t.workflows.monday}</Select.Option>
                    <Select.Option value={2}>{t.workflows.tuesday}</Select.Option>
                    <Select.Option value={3}>{t.workflows.wednesday}</Select.Option>
                    <Select.Option value={4}>{t.workflows.thursday}</Select.Option>
                    <Select.Option value={5}>{t.workflows.friday}</Select.Option>
                    <Select.Option value={6}>{t.workflows.saturday}</Select.Option>
                  </Select>
                </Form.Item>
              ) : null
            }
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.repeatType !== currentValues.repeatType}
          >
            {({ getFieldValue }) =>
              getFieldValue('repeatType') === 'monthly' ? (
                <Form.Item
                  name="dayOfMonth"
                  label={t.workflows.dayOfMonthLabel}
                  rules={[{ required: true, message: t.workflows.pleaseSelectDate }]}
                >
                  <Select>
                    {Array.from({ length: 31 }, (_, i) => (
                      <Select.Option key={i + 1} value={i + 1}>
                        {i + 1}
                      </Select.Option>
                    ))}
                  </Select>
                </Form.Item>
              ) : null
            }
          </Form.Item>

          <Form.Item
            name="isActive"
            label={t.workflows.enableScheduleLabel}
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 16 }}>
            <Button
              onClick={() => {
                setScheduleModalVisible(false);
                setScheduleTask(null);
                scheduleForm.resetFields();
              }}
              disabled={scheduleSubmitting}
            >
              {t.common.cancel}
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={scheduleSubmitting}
              icon={<ScheduleOutlined />}
              style={{ backgroundColor: '#722ed1', borderColor: '#722ed1' }}
            >
              {t.workflows.createScheduleButton}
            </Button>
          </div>
        </Form>
      </Modal>

      {/* Create Monitor Modal */}
      {monitorData && (
        <CreateMonitorModal
          visible={monitorModalVisible}
          onClose={() => {
            setMonitorModalVisible(false);
            setMonitorData(null);
          }}
          onSuccess={() => {
            setMonitorModalVisible(false);
            setMonitorData(null);
          }}
          initialData={monitorData}
        />
      )}
    </Space>
  );
}
