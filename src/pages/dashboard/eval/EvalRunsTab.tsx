import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Table,
  Button,
  Tag,
  Space,
  Modal,
  Form,
  Input,
  Select,
  InputNumber,
  Progress,
  Segmented,
  Collapse,
  App,
  Typography,
} from 'antd';
import type { TableProps } from 'antd';
import {
  PlusOutlined,
  PlayCircleOutlined,
  StopOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { evalApi, evalProblemSetApi, llmConfigApi, agentConfigApi } from '@/lib/api';

const { Text } = Typography;

interface LlmConfig {
  id: string;
  name: string;
  provider: string;
  model: string;
}

interface EvalRun {
  id: string;
  name: string;
  status: string;
  llmConfigSnapshot: any;
  passRate: number | null;
  passedCount: number;
  warnedCount: number;
  failedCount: number;
  totalCases: number;
  durationMs: number | null;
  createdAt: string;
}

interface RunResult {
  id: string;
  evalTestCase: { name: string; category: string; question: string };
  overallStatus: string;
  latencyMs: number | null;
  judgeScore: number | null;
  transcript: any;
}

const statusColors: Record<string, string> = {
  running: 'blue',
  completed: 'green',
  failed: 'red',
  cancelled: 'orange',
  pending: 'default',
};

export default function EvalRunsTab() {
  const [view, setView] = useState<'single' | 'problemSet'>('single');
  const { t } = useApp();
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [runs, setRuns] = useState<EvalRun[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [llmConfigs, setLlmConfigs] = useState<LlmConfig[]>([]);
  const [agentConfigs, setAgentConfigs] = useState<any[]>([]);
  const [expandedRun, setExpandedRun] = useState<string | null>(null);
  const [results, setResults] = useState<RunResult[]>([]);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [currentTranscript, setCurrentTranscript] = useState<any>(null);
  const [form] = Form.useForm();
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchRuns = useCallback(async () => {
    try {
      setLoading(true);
      const res = await evalApi.listRuns();
      setRuns(res.data.data || []);
    } catch {
      message.error(t.eval?.loadError || 'Failed to load eval runs');
    } finally {
      setLoading(false);
    }
  }, [message, t]);

  const fetchLlmConfigs = useCallback(async () => {
    try {
      const res = await llmConfigApi.getAll();
      setLlmConfigs(res.data.data || res.data || []);
    } catch {
      // ignore
    }
  }, []);

  const fetchAgentConfigs = useCallback(async () => {
    try {
      const res = await agentConfigApi.getAll();
      setAgentConfigs(res.data.data || []);
    } catch {
      message.error(t.eval?.loadError || 'Failed to load agent configs');
    }
  }, [message, t]);

  useEffect(() => {
    fetchRuns();
    fetchLlmConfigs();
    fetchAgentConfigs();
  }, [fetchRuns, fetchLlmConfigs, fetchAgentConfigs]);

  // Poll running runs
  useEffect(() => {
    const hasRunning = runs.some(r => r.status === 'running');
    if (hasRunning) {
      pollRef.current = setInterval(() => {
        fetchRuns();
      }, 5000);
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [runs, fetchRuns]);

  const handleCreate = async (values: any) => {
    try {
      setCreating(true);
      await evalApi.createRun({
        name: values.name,
        llmConfigId: values.llmConfigId,
        judgeLlmConfigId: values.judgeLlmConfigId,
        agentConfigId: values.agentConfigId,
        filterTags: values.filterTags,
        trialsPerCase: values.trialsPerCase || 1,
      });
      message.success(t.eval?.runStarted || 'Eval run started');
      setCreateOpen(false);
      form.resetFields();
      fetchRuns();
    } catch (err: any) {
      message.error(err?.response?.data?.error?.message || t.eval?.loadError || 'Failed to create run');
    } finally {
      setCreating(false);
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await evalApi.cancelRun(id);
      message.success(t.eval?.cancelled || 'Run cancelled');
      fetchRuns();
    } catch {
      message.error(t.eval?.cancelError || 'Failed to cancel');
    }
  };

  const handleExpand = async (runId: string) => {
    if (expandedRun === runId) {
      setExpandedRun(null);
      return;
    }
    setExpandedRun(runId);
    try {
      setResultsLoading(true);
      const res = await evalApi.getRunResults(runId);
      setResults(res.data.data || []);
    } catch {
      message.error('Failed to load results');
    } finally {
      setResultsLoading(false);
    }
  };

  const formatDuration = (ms: number | null) => {
    if (!ms) return '-';
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  const columns: TableProps<EvalRun>['columns'] = [
    {
      title: t.eval?.testCaseName || 'Name',
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
    },
    {
      title: t.eval?.runModel || 'Model',
      key: 'model',
      width: 160,
      render: (_, record) => record.llmConfigSnapshot?.model || '-',
    },
    {
      title: t.common?.status || 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (status: string) => {
        const label = t.eval?.[status as keyof typeof t.eval] || status;
        return <Tag color={statusColors[status] || 'default'}>{label as string}</Tag>;
      },
    },
    {
      title: t.eval?.passRate || 'Pass Rate',
      dataIndex: 'passRate',
      key: 'passRate',
      width: 140,
      render: (rate: number | null) =>
        rate != null ? <Progress percent={Math.round(rate * 100)} size="small" /> : '-',
    },
    {
      title: t.eval?.passed || 'P',
      dataIndex: 'passedCount',
      key: 'passed',
      width: 50,
      align: 'center',
      render: (v: number) => <Text type="success">{v}</Text>,
    },
    {
      title: t.eval?.warned || 'W',
      dataIndex: 'warnedCount',
      key: 'warned',
      width: 50,
      align: 'center',
      render: (v: number) => <Text type="warning">{v}</Text>,
    },
    {
      title: t.eval?.failed || 'F',
      dataIndex: 'failedCount',
      key: 'failed',
      width: 50,
      align: 'center',
      render: (v: number) => <Text type="danger">{v}</Text>,
    },
    {
      title: 'Duration',
      dataIndex: 'durationMs',
      key: 'duration',
      width: 90,
      render: formatDuration,
    },
    {
      title: t.common?.actions || 'Actions',
      key: 'actions',
      width: 100,
      align: 'center',
      render: (_, record) => (
        <div className="table-actions">
          <button className="table-action-btn" title="View results" onClick={() => handleExpand(record.id)}>
            <EyeOutlined />
          </button>
          {record.status === 'running' && (
            <button className="table-action-btn danger" title={t.common?.cancel || 'Cancel'} onClick={() => handleCancel(record.id)}>
              <StopOutlined />
            </button>
          )}
        </div>
      ),
    },
  ];

  const resultColumns: TableProps<RunResult>['columns'] = [
    {
      title: t.eval?.testCaseName || 'Test Case',
      dataIndex: ['evalTestCase', 'name'],
      key: 'name',
      ellipsis: true,
    },
    {
      title: t.common?.status || 'Status',
      dataIndex: 'overallStatus',
      key: 'status',
      width: 100,
      render: (status: string) => (
        <Tag color={status === 'pass' ? 'green' : status === 'warn' ? 'orange' : status === 'fail' ? 'red' : 'default'}>
          {status === 'pass' ? 'passed' : status === 'warn' ? 'warned' : status === 'fail' ? 'failed' : status}
        </Tag>
      ),
    },
    {
      title: 'Latency',
      dataIndex: 'latencyMs',
      key: 'latency',
      width: 90,
      render: formatDuration,
    },
    {
      title: 'Judge Score',
      dataIndex: 'judgeScore',
      key: 'judgeScore',
      width: 100,
      render: (v: number | null) => v != null ? v.toFixed(2) : '-',
    },
    {
      title: t.eval?.viewTranscript || 'Transcript',
      key: 'transcript',
      width: 100,
      render: (_, record) => (
        <Button
          size="small"
          type="link"
          onClick={() => { setCurrentTranscript(record.transcript); setTranscriptOpen(true); }}
          disabled={!record.transcript}
        >
          {t.eval?.viewTranscript || 'View'}
        </Button>
      ),
    },
  ];

  return (
    <>
      <Segmented
        options={[
          { label: t.eval?.problemSet?.singleRun || 'Single Run', value: 'single' },
          { label: t.eval?.problemSet?.runTabLabel || 'Problem Set Runs', value: 'problemSet' },
        ]}
        value={view}
        onChange={(v) => setView(v as 'single' | 'problemSet')}
        style={{ marginBottom: 16 }}
      />
      {view === 'single' ? (
        <>
          <div className="b2b-table-container">
            <div className="b2b-table-toolbar">
              <div className="b2b-table-toolbar-left" />
              <div className="b2b-table-toolbar-right">
                <Button type="primary" icon={<PlusOutlined />} onClick={() => { form.resetFields(); setCreateOpen(true); }}>
                  {t.eval?.newEvalRun || 'New Eval Run'}
                </Button>
              </div>
            </div>

            <Table
              className="b2b-table"
              columns={columns}
              dataSource={runs}
              rowKey="id"
              loading={loading}
              pagination={{ pageSize: 20 }}
              locale={{ emptyText: t.eval?.noData || 'No eval runs' }}
            />

            {/* Expanded results */}
            {expandedRun && (
              <div style={{ padding: '16px 0' }}>
                <Text strong style={{ marginBottom: 8, display: 'block' }}>
                  Results for: {runs.find(r => r.id === expandedRun)?.name}
                </Text>
                <Table
                  size="small"
                  columns={resultColumns}
                  dataSource={results}
                  rowKey="id"
                  loading={resultsLoading}
                  pagination={false}
                />
              </div>
            )}

            {/* Create Modal */}
            <Modal
              title={t.eval?.newEvalRun || 'New Eval Run'}
              open={createOpen}
              onCancel={() => setCreateOpen(false)}
              onOk={() => form.submit()}
              confirmLoading={creating}
              className="b2b-modal"
            >
              <Form form={form} layout="vertical" onFinish={handleCreate} initialValues={{ trialsPerCase: 1 }}>
                <Form.Item name="name" label={t.eval?.testCaseName || 'Name'} rules={[{ required: true }]}>
                  <Input placeholder="e.g. Nightly regression" />
                </Form.Item>
                <Form.Item name="llmConfigId" label={t.eval?.runModel || 'Model to Test'} rules={[{ required: true }]}>
                  <Select
                    placeholder={t.eval?.selectLlmConfig || 'Select LLM'}
                    options={llmConfigs.map(c => ({ label: `${c.name} (${c.model})`, value: c.id }))}
                  />
                </Form.Item>
                <Form.Item name="agentConfigId" label="Agent Config">
                  <Select
                    allowClear
                    placeholder="Select an Agent Config (optional)"
                    options={agentConfigs.map(c => ({ label: c.name, value: c.id }))}
                  />
                </Form.Item>
                <Form.Item name="judgeLlmConfigId" label={t.eval?.judgeModel || 'Judge Model'}>
                  <Select
                    allowClear
                    placeholder={t.eval?.selectLlmConfig || 'Select LLM'}
                    options={llmConfigs.map(c => ({ label: `${c.name} (${c.model})`, value: c.id }))}
                  />
                </Form.Item>
                <Form.Item name="filterTags" label={t.eval?.filterByTags || 'Filter by Tags'}>
                  <Select mode="tags" placeholder="Optional tag filter" />
                </Form.Item>
                <Form.Item name="trialsPerCase" label={t.eval?.trialsPerCase || 'Trials per Case'}>
                  <InputNumber min={1} max={10} style={{ width: '100%' }} />
                </Form.Item>
              </Form>
            </Modal>

            {/* Transcript Modal */}
            <Modal
              title={t.eval?.viewTranscript || 'Transcript'}
              open={transcriptOpen}
              onCancel={() => setTranscriptOpen(false)}
              footer={null}
              width={720}
              className="b2b-modal"
            >
              <pre style={{ maxHeight: 500, overflow: 'auto', fontSize: 12, background: 'var(--bg-secondary, #f5f5f5)', padding: 12, borderRadius: 6 }}>
                {currentTranscript ? JSON.stringify(currentTranscript, null, 2) : 'No transcript available'}
              </pre>
            </Modal>
          </div>
        </>
      ) : (
        <ProblemSetRunView llmConfigs={llmConfigs} agentConfigs={agentConfigs} />
      )}
    </>
  );
}

interface PSRun {
  id: string;
  name: string;
  status: string;
  llmConfigSnapshot: any;
  filterTags: string[] | null;
  trialsPerSet: number;
  totalSets: number;
  totalResults: number;
  passed: number;
  warned: number;
  failed: number;
  passRate: number | null;
  createdAt: string;
}

interface PSResult {
  id: string;
  problemSetId: string;
  trialNumber: number;
  status: string;
  passRate: number | null;
  passed: number;
  warned: number;
  failed: number;
  totalSteps: number;
  problemSet: { id: string; name: string };
  stepResults: Array<{
    id: string;
    stepOrder: number;
    stepName: string;
    overallStatus: string;
    checks: any[];
    agentResponse: string | null;
    latencyMs: number | null;
    judgeScore: number | null;
  }>;
}

const psStatusColors: Record<string, string> = {
  running: 'blue', completed: 'green', failed: 'red', cancelled: 'orange', pending: 'default',
};

function ProblemSetRunView({ llmConfigs, agentConfigs }: {
  llmConfigs: Array<{ id: string; name: string; provider: string; model: string }>;
  agentConfigs: Array<{ id: string; name: string }>;
}) {
  const { t } = useApp();
  const { message } = App.useApp();
  const ps = t.eval?.problemSet;
  const [loading, setLoading] = useState(true);
  const [runs, setRuns] = useState<PSRun[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [expandedRun, setExpandedRun] = useState<string | null>(null);
  const [runResults, setRunResults] = useState<PSResult[]>([]);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [currentTranscript, setCurrentTranscript] = useState<any[]>([]);
  const [matchCount, setMatchCount] = useState<number | null>(null);
  const [form] = Form.useForm();
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchRuns = useCallback(async () => {
    try {
      setLoading(true);
      const res = await evalProblemSetApi.listRuns();
      setRuns(res.data.data || []);
    } catch {
      message.error(ps?.loadError || 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [message, ps]);

  useEffect(() => { fetchRuns(); }, [fetchRuns]);

  useEffect(() => {
    const hasRunning = runs.some(r => r.status === 'running');
    if (hasRunning) {
      pollRef.current = setInterval(() => fetchRuns(), 5000);
    }
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [runs, fetchRuns]);

  const handleCreate = async (values: any) => {
    try {
      setCreating(true);
      await evalProblemSetApi.createRun({
        name: values.name,
        llmConfigId: values.llmConfigId,
        judgeLlmConfigId: values.judgeLlmConfigId,
        agentConfigId: values.agentConfigId,
        filterTags: values.filterTags,
        trialsPerSet: values.trialsPerSet || 1,
      });
      message.success(ps?.runStarted || 'Run started');
      setCreateOpen(false);
      form.resetFields();
      setMatchCount(null);
      fetchRuns();
    } catch (err: any) {
      message.error(err?.response?.data?.error?.message || ps?.loadError || 'Failed');
    } finally {
      setCreating(false);
    }
  };

  const handleExpand = async (runId: string) => {
    if (expandedRun === runId) { setExpandedRun(null); return; }
    setExpandedRun(runId);
    setResultsLoading(true);
    try {
      const res = await evalProblemSetApi.getRunResults(runId);
      setRunResults(res.data.data || []);
    } catch {
      message.error(ps?.loadError || 'Failed to load results');
    } finally {
      setResultsLoading(false);
    }
  };

  const handleViewTranscript = async (resultId: string) => {
    try {
      const res = await evalProblemSetApi.getResultTranscript(resultId);
      setCurrentTranscript(res.data.data?.transcript || []);
      setTranscriptOpen(true);
    } catch {
      message.error(ps?.loadError || 'Failed to load transcript');
    }
  };

  const handleFilterTagsChange = async (tags: string[]) => {
    if (!tags || tags.length === 0) { setMatchCount(null); return; }
    try {
      const res = await evalProblemSetApi.listProblemSets({ tags: tags.join(',') });
      setMatchCount((res.data.data || []).length);
    } catch {
      setMatchCount(null);
    }
  };

  const columns = [
    { title: t.common?.name || 'Name', dataIndex: 'name', key: 'name' },
    {
      title: ps?.totalSets || 'Sets',
      key: 'sets',
      render: (_: unknown, r: PSRun) => `${r.totalSets} × ${r.trialsPerSet}`,
    },
    {
      title: t.common?.status || 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => <Tag color={psStatusColors[s] || 'default'}>{s}</Tag>,
    },
    {
      title: t.eval?.passRate || 'Pass Rate',
      dataIndex: 'passRate',
      key: 'passRate',
      render: (v: number | null) => v != null ? `${(v * 100).toFixed(1)}%` : '—',
    },
    {
      title: t.common?.actions || 'Actions',
      key: 'actions',
      render: (_: unknown, record: PSRun) => (
        <Space>
          <Button size="small" onClick={() => handleExpand(record.id)}>
            {expandedRun === record.id ? '▲' : '▼'}
          </Button>
          {record.status === 'running' && (
            <Button size="small" danger onClick={async () => {
              try { await evalProblemSetApi.cancelRun(record.id); fetchRuns(); }
              catch { message.error(ps?.cancelError || 'Failed to cancel'); }
            }}>
              Stop
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const groupedResults = runResults.reduce<Record<string, PSResult[]>>((acc, r) => {
    const key = r.problemSet.name;
    if (!acc[key]) acc[key] = [];
    acc[key].push(r);
    return acc;
  }, {});

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
          {ps?.newRun || 'New Problem Set Run'}
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={runs}
        rowKey="id"
        loading={loading}
        pagination={{ hideOnSinglePage: true, pageSize: 20 }}
      />

      {expandedRun && (
        <div style={{ marginTop: 16, border: '1px solid #f0f0f0', borderRadius: 8, padding: 16 }}>
          {resultsLoading ? (
            <Progress percent={99} status="active" showInfo={false} />
          ) : (
            Object.entries(groupedResults).map(([psName, psResults]) => (
              <div key={psName} style={{ marginBottom: 16 }}>
                <Typography.Text strong style={{ fontSize: 14 }}>{psName}</Typography.Text>
                {psResults.map(result => (
                  <Collapse key={result.id} size="small" style={{ marginTop: 4 }}>
                    <Collapse.Panel
                      key="steps"
                      header={
                        <span>
                          {ps?.trial || 'Trial'} {result.trialNumber}
                          {' '}<Tag color={psStatusColors[result.status]}>{result.status}</Tag>
                          {result.passRate != null && ` — ${(result.passRate * 100).toFixed(1)}% pass`}
                        </span>
                      }
                    >
                      {result.stepResults.map(sr => (
                        <div key={sr.id} style={{ padding: '4px 0', borderBottom: '1px solid #fafafa' }}>
                          <span style={{ marginRight: 8 }}>Step {sr.stepOrder}: {sr.stepName}</span>
                          {(sr.checks || []).map((c: any, i: number) => (
                            <Tag key={i} color={c.status === 'pass' ? 'green' : c.status === 'warn' ? 'orange' : 'red'}>
                              {c.name}
                            </Tag>
                          ))}
                          {sr.latencyMs && <Typography.Text type="secondary" style={{ fontSize: 12, marginLeft: 8 }}>{sr.latencyMs}ms</Typography.Text>}
                        </div>
                      ))}
                      <Button size="small" style={{ marginTop: 8 }} onClick={() => handleViewTranscript(result.id)}>
                        {ps?.viewTranscript || 'View Transcript'}
                      </Button>
                    </Collapse.Panel>
                  </Collapse>
                ))}
              </div>
            ))
          )}
        </div>
      )}

      {/* New Run Modal */}
      <Modal
        open={createOpen}
        title={ps?.newRun || 'New Problem Set Run'}
        onCancel={() => { setCreateOpen(false); form.resetFields(); setMatchCount(null); }}
        onOk={() => form.submit()}
        confirmLoading={creating}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleCreate}>
          <Form.Item name="name" label={ps?.runName || 'Run Name'} rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="filterTags" label={ps?.filterByTags || 'Filter by Tags'}>
            <Select
              mode="tags"
              placeholder="Leave empty to select all"
              onChange={handleFilterTagsChange}
            />
          </Form.Item>
          {matchCount != null && (
            <Typography.Text type="secondary" style={{ display: 'block', marginTop: -8, marginBottom: 8 }}>
              {(ps?.matchingSets || 'Matching {{n}} problem sets').replace('{{n}}', String(matchCount))}
            </Typography.Text>
          )}
          <Form.Item name="llmConfigId" label={t.eval?.runModel || 'Model to Test'} rules={[{ required: true }]}>
            <Select placeholder={t.eval?.selectLlmConfig || 'Select LLM Configuration'}>
              {llmConfigs.map(c => (
                <Select.Option key={c.id} value={c.id}>{c.name} ({c.model})</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="judgeLlmConfigId" label={ps?.judgeModel || 'Judge Model'}>
            <Select allowClear placeholder="Optional">
              {llmConfigs.map(c => (
                <Select.Option key={c.id} value={c.id}>{c.name} ({c.model})</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="agentConfigId" label={ps?.agentConfig || 'Agent Config'}>
            <Select allowClear placeholder="Any agent config">
              {agentConfigs.map(c => (
                <Select.Option key={c.id} value={c.id}>{c.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="trialsPerSet" label={ps?.trialsPerSet || 'Trials per Set'} initialValue={1}>
            <InputNumber min={1} max={10} />
          </Form.Item>
        </Form>
      </Modal>

      {/* Transcript Modal */}
      <Modal
        open={transcriptOpen}
        title={ps?.transcript || 'Full Transcript'}
        onCancel={() => setTranscriptOpen(false)}
        footer={null}
        width={720}
      >
        <div style={{ maxHeight: '60vh', overflow: 'auto' }}>
          {currentTranscript.map((msg: any, i: number) => (
            <div key={i} style={{ marginBottom: 8, padding: 8, background: msg.role === 'user' ? '#f6f8fa' : '#fff', borderRadius: 4 }}>
              <Typography.Text type="secondary" style={{ fontSize: 11 }}>{msg.role.toUpperCase()}</Typography.Text>
              <div style={{ whiteSpace: 'pre-wrap', fontSize: 13 }}>{msg.content}</div>
            </div>
          ))}
        </div>
      </Modal>
    </>
  );
}
