import { useEffect, useState, useCallback } from 'react';
import {
  Table,
  Button,
  Tag,
  Space,
  Modal,
  Form,
  Input,
  Select,
  Segmented,
  App,
  Tooltip,
  Typography,
} from 'antd';
import type { TableProps } from 'antd';
import {
  PlusOutlined,
  ImportOutlined,
  EditOutlined,
  DeleteOutlined,
  FileTextOutlined,
  TagsOutlined,
  CheckCircleOutlined,
  ExperimentOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { evalApi, evalProblemSetApi, agentConfigApi } from '@/lib/api';

const { TextArea } = Input;
const { Text } = Typography;

interface TestCase {
  id: string;
  name: string;
  category: string;
  question: string;
  agentConfigId?: string | null;
  expectedToolCalls: any;
  expectedSqlPatterns: any;
  expectedAnswerCriteria: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

const CATEGORIES = ['tool_selection', 'sql_quality', 'response_quality', 'e2e'];

const categoryColors: Record<string, string> = {
  tool_selection: 'blue',
  sql_quality: 'green',
  response_quality: 'purple',
  e2e: 'orange',
};

export default function TestCasesTab() {
  const [view, setView] = useState<'single' | 'problemSet'>('single');
  const { t } = useApp();
  const { message, modal } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editingCase, setEditingCase] = useState<TestCase | null>(null);
  const [saving, setSaving] = useState(false);
  const [importLoading, setImportLoading] = useState(false);
  const [importPreview, setImportPreview] = useState<any>(null);
  const [agentConfigs, setAgentConfigs] = useState<any[]>([]);
  const [form] = Form.useForm();
  const [importForm] = Form.useForm();

  const fetchAgentConfigs = useCallback(async () => {
    try {
      const res = await agentConfigApi.getAll();
      setAgentConfigs(res.data.data || []);
    } catch {
      message.error(t.eval?.loadError || 'Failed to load agent configs');
    }
  }, [message, t]);

  const fetchTestCases = useCallback(async () => {
    try {
      setLoading(true);
      const res = await evalApi.listTestCases();
      setTestCases(res.data.data || []);
    } catch {
      message.error(t.eval?.loadError || 'Failed to load test cases');
    } finally {
      setLoading(false);
    }
  }, [message, t]);

  useEffect(() => {
    fetchTestCases();
    fetchAgentConfigs();
  }, [fetchTestCases, fetchAgentConfigs]);

  const handleCreate = async (values: any) => {
    try {
      setSaving(true);
      const payload = {
        ...values,
        expectedToolCalls: values.expectedToolCalls ? JSON.parse(values.expectedToolCalls) : undefined,
        expectedSqlPatterns: values.expectedSqlPatterns ? JSON.parse(values.expectedSqlPatterns) : undefined,
      };
      if (editingCase) {
        await evalApi.updateTestCase(editingCase.id, payload);
        message.success('Test case updated');
      } else {
        await evalApi.createTestCase(payload);
        message.success('Test case created');
      }
      setCreateOpen(false);
      setEditingCase(null);
      form.resetFields();
      fetchTestCases();
    } catch (err: any) {
      message.error(err?.response?.data?.error || 'Failed to save test case');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    modal.confirm({
      title: t.eval?.confirmDelete || 'Confirm delete?',
      okText: t.common?.delete || 'Delete',
      okType: 'danger',
      cancelText: t.common?.cancel || 'Cancel',
      onOk: async () => {
        try {
          await evalApi.deleteTestCase(id);
          message.success('Test case deleted');
          fetchTestCases();
        } catch {
          message.error('Failed to delete');
        }
      },
    });
  };

  const handleEdit = (record: TestCase) => {
    setEditingCase(record);
    form.setFieldsValue({
      name: record.name,
      category: record.category,
      question: record.question,
      agentConfigId: record.agentConfigId,
      expectedToolCalls: record.expectedToolCalls ? JSON.stringify(record.expectedToolCalls, null, 2) : '',
      expectedSqlPatterns: record.expectedSqlPatterns ? JSON.stringify(record.expectedSqlPatterns, null, 2) : '',
      expectedAnswerCriteria: record.expectedAnswerCriteria || '',
      tags: record.tags || [],
    });
    setCreateOpen(true);
  };

  const handleImportPreview = async () => {
    try {
      setImportLoading(true);
      const sessionId = importForm.getFieldValue('sessionId');
      if (!sessionId) return;
      const res = await evalApi.importFromSession(sessionId);
      setImportPreview(res.data.data);
      message.success('Session imported as test case');
      setImportOpen(false);
      importForm.resetFields();
      // Note: importPreview is cleared on modal onCancel — do NOT clear here
      // so the preview data is available if the modal is re-opened
      fetchTestCases();
    } catch (err: any) {
      message.error(err?.response?.data?.error || 'Failed to import session');
    } finally {
      setImportLoading(false);
    }
  };

  // Stats
  const categoryCounts = CATEGORIES.reduce((acc, cat) => {
    acc[cat] = testCases.filter(tc => tc.category === cat).length;
    return acc;
  }, {} as Record<string, number>);

  const columns: TableProps<TestCase>['columns'] = [
    {
      title: t.eval?.testCaseName || 'Name',
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
      width: 200,
    },
    {
      title: t.eval?.category || 'Category',
      dataIndex: 'category',
      key: 'category',
      width: 140,
      render: (cat: string) => (
        <Tag color={categoryColors[cat] || 'default'}>{cat}</Tag>
      ),
    },
    {
      title: t.eval?.tags || 'Tags',
      dataIndex: 'tags',
      key: 'tags',
      width: 180,
      render: (tags: string[]) => (
        <Space wrap size={2}>
          {(tags || []).map(tag => <Tag key={tag}>{tag}</Tag>)}
        </Space>
      ),
    },
    {
      title: t.eval?.question || 'Question',
      dataIndex: 'question',
      key: 'question',
      ellipsis: true,
      render: (q: string) => (
        <Tooltip title={q}>
          <Text style={{ maxWidth: 300 }} ellipsis>{q}</Text>
        </Tooltip>
      ),
    },
    {
      title: t.common?.actions || 'Actions',
      key: 'actions',
      width: 100,
      align: 'center',
      render: (_, record) => (
        <div className="table-actions">
          <button className="table-action-btn" title={t.common?.edit || 'Edit'} onClick={() => handleEdit(record)}>
            <EditOutlined />
          </button>
          <button className="table-action-btn danger" title={t.common?.delete || 'Delete'} onClick={() => handleDelete(record.id)}>
            <DeleteOutlined />
          </button>
        </div>
      ),
    },
  ];

  return (
    <>
      <Segmented
        options={[
          { label: t.eval?.problemSet?.singleQuestion || 'Single Question', value: 'single' },
          { label: t.eval?.problemSet?.tabLabel || 'Problem Sets', value: 'problemSet' },
        ]}
        value={view}
        onChange={(v) => setView(v as 'single' | 'problemSet')}
        style={{ marginBottom: 16 }}
      />
      {view === 'single' ? (
        <>
          <div className="b2b-table-container">
            {/* Stats Bar */}
            <div className="b2b-table-stats">
              <div className="b2b-table-stat-item">
                <div className="b2b-table-stat-icon blue"><FileTextOutlined /></div>
                <div className="b2b-table-stat-content">
                  <div className="b2b-table-stat-value">{testCases.length}</div>
                  <div className="b2b-table-stat-label">Total</div>
                </div>
              </div>
              {CATEGORIES.map(cat => (
                <div className="b2b-table-stat-item" key={cat}>
                  <div className={`b2b-table-stat-icon ${categoryColors[cat] === 'green' ? 'green' : categoryColors[cat] === 'orange' ? 'orange' : categoryColors[cat] === 'purple' ? 'red' : 'blue'}`}>
                    {cat === 'tool_selection' ? <TagsOutlined /> : cat === 'sql_quality' ? <CheckCircleOutlined /> : cat === 'e2e' ? <ExperimentOutlined /> : <FileTextOutlined />}
                  </div>
                  <div className="b2b-table-stat-content">
                    <div className="b2b-table-stat-value">{categoryCounts[cat]}</div>
                    <div className="b2b-table-stat-label">{cat}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Toolbar */}
            <div className="b2b-table-toolbar">
              <div className="b2b-table-toolbar-left" />
              <div className="b2b-table-toolbar-right">
                <Space>
                  <Button icon={<ImportOutlined />} onClick={() => setImportOpen(true)}>
                    {t.eval?.importFromSession || 'Import from Session'}
                  </Button>
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditingCase(null); form.resetFields(); setCreateOpen(true); }}>
                    {t.eval?.createTestCase || 'Create Test Case'}
                  </Button>
                </Space>
              </div>
            </div>

            <Table
              className="b2b-table"
              columns={columns}
              dataSource={testCases}
              rowKey="id"
              loading={loading}
              pagination={{ pageSize: 20 }}
              locale={{ emptyText: t.eval?.noData || 'No test cases' }}
            />

            {/* Create/Edit Modal */}
            <Modal
              title={editingCase ? (t.common?.edit || 'Edit') : (t.eval?.createTestCase || 'Create Test Case')}
              open={createOpen}
              onCancel={() => { setCreateOpen(false); setEditingCase(null); form.resetFields(); }}
              onOk={() => form.submit()}
              confirmLoading={saving}
              width={640}
              className="b2b-modal"
            >
              <Form form={form} layout="vertical" onFinish={handleCreate}>
                <Form.Item name="name" label={t.eval?.testCaseName || 'Name'} rules={[{ required: true }]}>
                  <Input />
                </Form.Item>
                <Form.Item name="category" label={t.eval?.category || 'Category'} rules={[{ required: true }]}>
                  <Select options={CATEGORIES.map(c => ({ label: c, value: c }))} />
                </Form.Item>
                <Form.Item name="agentConfigId" label="Agent Config">
                  <Select
                    allowClear
                    placeholder="Select an Agent Config (optional)"
                    options={agentConfigs.map(c => ({ label: c.name, value: c.id }))}
                  />
                </Form.Item>
                <Form.Item name="question" label={t.eval?.question || 'Question'} rules={[{ required: true }]}>
                  <TextArea rows={3} />
                </Form.Item>
                <Form.Item name="expectedToolCalls" label={t.eval?.expectedToolCalls || 'Expected Tool Calls (JSON)'}>
                  <TextArea rows={3} placeholder='[{"tool": "query_database", "args": {...}}]' />
                </Form.Item>
                <Form.Item name="expectedSqlPatterns" label={t.eval?.expectedSqlPatterns || 'Expected SQL Patterns (JSON array)'}>
                  <TextArea rows={2} placeholder='["SELECT.*FROM users", "WHERE status = "]' />
                </Form.Item>
                <Form.Item name="expectedAnswerCriteria" label={t.eval?.expectedAnswerCriteria || 'Expected Answer Criteria'}>
                  <TextArea rows={2} />
                </Form.Item>
                <Form.Item name="tags" label={t.eval?.tags || 'Tags'}>
                  <Select mode="tags" placeholder="Add tags..." />
                </Form.Item>
              </Form>
            </Modal>

            {/* Import Modal */}
            <Modal
              title={t.eval?.importFromSession || 'Import from Session'}
              open={importOpen}
              onCancel={() => { setImportOpen(false); importForm.resetFields(); setImportPreview(null); }}
              onOk={handleImportPreview}
              confirmLoading={importLoading}
              className="b2b-modal"
            >
              <Form form={importForm} layout="vertical">
                <Form.Item name="sessionId" label="Session ID" rules={[{ required: true }]}>
                  <Input placeholder="Enter execution/session ID" />
                </Form.Item>
              </Form>
              {importPreview && (
                <div style={{ marginTop: 16, padding: 12, background: 'var(--bg-secondary, #f5f5f5)', borderRadius: 6 }}>
                  <Text strong>Preview:</Text>
                  <pre style={{ fontSize: 12, maxHeight: 200, overflow: 'auto' }}>
                    {JSON.stringify(importPreview, null, 2)}
                  </pre>
                </div>
              )}
            </Modal>
          </div>
        </>
      ) : (
        <ProblemSetView agentConfigs={agentConfigs} />
      )}
    </>
  );
}

interface ProblemSetStep {
  order: number;
  name: string;
  question: string;
  expectedToolCalls?: string;
  expectedSqlPatterns?: string;
  expectedAnswerCriteria?: string;
}

interface ProblemSet {
  id: string;
  name: string;
  description: string | null;
  agentConfigId: string | null;
  tags: string[];
  steps: ProblemSetStep[];
  createdAt: string;
  updatedAt: string;
}

function ProblemSetView({ agentConfigs }: { agentConfigs: any[] }) {
  const { t } = useApp();
  const { message, modal } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [sets, setSets] = useState<ProblemSet[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingSet, setEditingSet] = useState<ProblemSet | null>(null);
  const [saving, setSaving] = useState(false);
  const [stepCount, setStepCount] = useState(1);
  const [form] = Form.useForm();

  const ps = t.eval?.problemSet;

  const fetchSets = useCallback(async () => {
    try {
      setLoading(true);
      const res = await evalProblemSetApi.listProblemSets();
      setSets(res.data.data || []);
    } catch {
      message.error(ps?.loadError || 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [message, ps]);

  useEffect(() => { fetchSets(); }, [fetchSets]);

  const handleSave = async (values: any) => {
    try {
      setSaving(true);
      const steps = Array.from({ length: stepCount }, (_, i) => ({
        order: i + 1,
        name: values[`step_${i}_name`] || `Step ${i + 1}`,
        question: values[`step_${i}_question`] || '',
        expectedToolCalls: values[`step_${i}_expectedToolCalls`]
          ? JSON.parse(values[`step_${i}_expectedToolCalls`])
          : undefined,
        expectedSqlPatterns: values[`step_${i}_expectedSqlPatterns`]
          ? JSON.parse(values[`step_${i}_expectedSqlPatterns`])
          : undefined,
        expectedAnswerCriteria: values[`step_${i}_expectedAnswerCriteria`] || undefined,
      }));
      const payload = { name: values.name, description: values.description, agentConfigId: values.agentConfigId, tags: values.tags || [], steps };
      if (editingSet) {
        await evalProblemSetApi.updateProblemSet(editingSet.id, payload);
        message.success(ps?.saveSuccess || 'Saved');
      } else {
        await evalProblemSetApi.createProblemSet(payload);
        message.success(ps?.saveSuccess || 'Saved');
      }
      setCreateOpen(false);
      setEditingSet(null);
      form.resetFields();
      setStepCount(1);
      fetchSets();
    } catch (err: any) {
      message.error(err?.response?.data?.error || ps?.loadError || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (record: ProblemSet) => {
    setEditingSet(record);
    setStepCount(record.steps.length);
    const stepFields: Record<string, string> = {};
    record.steps.forEach((s, i) => {
      stepFields[`step_${i}_name`] = s.name;
      stepFields[`step_${i}_question`] = s.question;
      stepFields[`step_${i}_expectedToolCalls`] = s.expectedToolCalls ? JSON.stringify(s.expectedToolCalls, null, 2) : '';
      stepFields[`step_${i}_expectedSqlPatterns`] = s.expectedSqlPatterns ? JSON.stringify(s.expectedSqlPatterns, null, 2) : '';
      stepFields[`step_${i}_expectedAnswerCriteria`] = s.expectedAnswerCriteria || '';
    });
    form.setFieldsValue({ name: record.name, description: record.description, agentConfigId: record.agentConfigId, tags: record.tags, ...stepFields });
    setCreateOpen(true);
  };

  const handleDelete = (id: string) => {
    modal.confirm({
      title: ps?.confirmDelete || 'Delete this problem set?',
      okText: t.common?.delete || 'Delete',
      okType: 'danger',
      cancelText: t.common?.cancel || 'Cancel',
      onOk: async () => {
        try {
          await evalProblemSetApi.deleteProblemSet(id);
          message.success(ps?.deleteSuccess || 'Deleted');
          fetchSets();
        } catch {
          message.error(ps?.loadError || 'Failed to delete');
        }
      },
    });
  };

  const columns = [
    { title: ps?.name || 'Name', dataIndex: 'name', key: 'name' },
    {
      title: ps?.tags || 'Tags',
      dataIndex: 'tags',
      key: 'tags',
      render: (tags: string[]) => (tags || []).map(tag => <Tag key={tag}>{tag}</Tag>),
    },
    {
      title: ps?.stepCount || 'Steps',
      key: 'stepCount',
      render: (_: unknown, r: ProblemSet) => (r.steps || []).length,
    },
    {
      title: t.common?.actions || 'Actions',
      key: 'actions',
      render: (_: unknown, record: ProblemSet) => (
        <Space>
          <Button size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)} />
          <Button size="small" danger icon={<DeleteOutlined />} onClick={() => handleDelete(record.id)} />
        </Space>
      ),
    },
  ];

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditingSet(null); setStepCount(1); form.resetFields(); setCreateOpen(true); }}>
          {ps?.create || 'Create Problem Set'}
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={sets}
        rowKey="id"
        loading={loading}
        pagination={{ hideOnSinglePage: true, pageSize: 20 }}
      />

      <Modal
        open={createOpen}
        title={editingSet ? (ps?.edit || 'Edit Problem Set') : (ps?.create || 'Create Problem Set')}
        onCancel={() => { setCreateOpen(false); setEditingSet(null); form.resetFields(); setStepCount(1); }}
        onOk={() => form.submit()}
        confirmLoading={saving}
        width={720}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <Form.Item name="name" label={ps?.name || 'Name'} rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="description" label={ps?.description || 'Description'}>
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item name="agentConfigId" label={ps?.agentConfig || 'Agent Config'}>
            <Select allowClear placeholder="Any agent config">
              {agentConfigs.map(c => <Select.Option key={c.id} value={c.id}>{c.name}</Select.Option>)}
            </Select>
          </Form.Item>
          <Form.Item name="tags" label={ps?.tags || 'Tags'}>
            <Select mode="tags" placeholder="memory, context, sql ..." />
          </Form.Item>

          <Typography.Text strong>{ps?.steps || 'Steps'}</Typography.Text>
          {Array.from({ length: stepCount }, (_, i) => (
            <div key={i} style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: 12, marginTop: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <Typography.Text type="secondary">Step {i + 1}</Typography.Text>
                {stepCount > 1 && (
                  <Button size="small" danger onClick={() => setStepCount(c => c - 1)}>
                    {ps?.removeStep || 'Remove'}
                  </Button>
                )}
              </div>
              <Form.Item name={`step_${i}_name`} label={ps?.stepName || 'Step Name'} rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name={`step_${i}_question`} label={ps?.question || 'Question'} rules={[{ required: true }]}>
                <Input.TextArea rows={3} />
              </Form.Item>
              <Form.Item name={`step_${i}_expectedToolCalls`} label={ps?.expectedToolCalls || 'Expected Tool Calls (JSON)'}>
                <Input.TextArea rows={2} placeholder='[{"tool": "execute_workflow"}]' />
              </Form.Item>
              <Form.Item name={`step_${i}_expectedSqlPatterns`} label={ps?.expectedSqlPatterns || 'Expected SQL Patterns (JSON array)'}>
                <Input.TextArea rows={2} placeholder='["SELECT.*customer"]' />
              </Form.Item>
              <Form.Item name={`step_${i}_expectedAnswerCriteria`} label={ps?.expectedAnswerCriteria || 'Expected Answer Criteria'}>
                <Input.TextArea rows={2} />
              </Form.Item>
            </div>
          ))}
          <Button type="dashed" block style={{ marginTop: 8 }} onClick={() => setStepCount(c => c + 1)}>
            + {ps?.addStep || 'Add Step'}
          </Button>
        </Form>
      </Modal>
    </>
  );
}
