import { useEffect, useState, useCallback } from 'react';
import {
  App,
  Table,
  Tag,
  Switch,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Space,
  Typography,
  Tooltip,
  Empty,
  Spin,
} from 'antd';
import {
  ScheduleOutlined,
  EditOutlined,
  DeleteOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  RobotOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { agentScheduledTasksApi, agentConfigApi } from '../../../lib/api';

const { Title, Text } = Typography;
const { TextArea } = Input;

interface AgentScheduledTask {
  id: string;
  description: string | null;
  question: string;
  cronExpression: string | null;
  timezone: string;
  isActive: boolean;
  type: string;
  lastRunAt: string | null;
  lastRunStatus: string | null;
  lastRunError: string | null;
  nextRunAt: string | null;
  runCount: number;
  agentConfig?: { id: string; name: string } | null;
  agentConfigId: string;
  createdAt: string;
  updatedAt: string;
}

function cronToHuman(cron: string | null, ac: any): string {
  if (!cron) return '\u2014';
  const parts = cron.split(' ');
  if (parts.length !== 5) return cron;
  const [min, hour, , , dow] = parts;
  if (cron === '* * * * *') return ac?.everyMinutes?.replace('{n}', '1') || 'Every minute';
  if (min.startsWith('*/')) return ac?.everyMinutes?.replace('{n}', min.slice(2)) || `Every ${min.slice(2)} min`;
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  if (dow !== '*') return `${days[parseInt(dow)] || dow} ${hour}:${min.padStart(2,'0')}`;
  return ac?.daily?.replace('{time}', `${hour}:${min.padStart(2, '0')}`) || `Daily at ${hour}:${min.padStart(2,'0')}`;
}

function timeAgo(dateStr: string | null): string {
  if (!dateStr) return '\u2014';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function AgentScheduledTasksPage() {
  const { t, isDark } = useApp();
  const { message, modal } = App.useApp();
  const ac = t?.agentScheduledTasks;

  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState<AgentScheduledTask[]>([]);
  const [showInactive, setShowInactive] = useState(false);

  // Edit modal state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<AgentScheduledTask | null>(null);
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  // Create modal state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createForm] = Form.useForm();
  const [creating, setCreating] = useState(false);
  const [agentConfigs, setAgentConfigs] = useState<any[]>([]);
  const [selectedType, setSelectedType] = useState<'recurring' | 'one_time'>('recurring');

  const fetchTasks = useCallback(async () => {
    try {
      setLoading(true);
      const res = await agentScheduledTasksApi.getAll({ includeInactive: showInactive });
      setTasks(res.data?.data || res.data || []);
    } catch (err) {
      console.error('Failed to fetch agent scheduled tasks:', err);
    } finally {
      setLoading(false);
    }
  }, [showInactive]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  // Load agent configs for create modal
  useEffect(() => {
    agentConfigApi.getAvailable().then(res => {
      setAgentConfigs(res.data?.data || res.data || []);
    }).catch(() => {});
  }, []);

  // Create task
  const handleCreate = async () => {
    try {
      const values = await createForm.validateFields();
      setCreating(true);
      await agentScheduledTasksApi.create(values);
      setCreateModalOpen(false);
      createForm.resetFields();
      fetchTasks();
      message.success(ac?.runQueued || 'Task created');
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(ac?.saveError || 'Failed to create task');
    } finally {
      setCreating(false);
    }
  };

  // Stats
  const totalCount = tasks.length;
  const activeCount = tasks.filter(t => t.isActive).length;
  const recurringCount = tasks.filter(t => t.type === 'recurring').length;
  const oneTimeCount = tasks.filter(t => t.type === 'one_time').length;

  // Toggle status
  const handleToggle = async (task: AgentScheduledTask) => {
    try {
      await agentScheduledTasksApi.toggle(task.id);
      fetchTasks();
    } catch {
      message.error(ac?.saveError || 'Failed to save task');
    }
  };

  // Run now
  const handleRunNow = async (task: AgentScheduledTask) => {
    try {
      await agentScheduledTasksApi.run(task.id);
      message.success(ac?.runQueued || 'Task queued for immediate execution');
      fetchTasks();
    } catch {
      message.error(ac?.saveError || 'Failed to run task');
    }
  };

  // Edit
  const handleEdit = (task: AgentScheduledTask) => {
    setEditingTask(task);
    form.setFieldsValue({
      description: task.description || '',
      question: task.question,
      cronExpression: task.cronExpression || '',
      timezone: task.timezone,
    });
    setEditModalOpen(true);
  };

  const handleEditSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      await agentScheduledTasksApi.update(editingTask!.id, values);
      setEditModalOpen(false);
      setEditingTask(null);
      fetchTasks();
    } catch (err: any) {
      if (err?.errorFields) return; // form validation
      message.error(ac?.saveError || 'Failed to save task');
    } finally {
      setSaving(false);
    }
  };

  // Delete
  const handleDelete = (task: AgentScheduledTask) => {
    modal.confirm({
      title: ac?.delete || 'Delete',
      content: ac?.deleteConfirm || 'Are you sure you want to delete this scheduled task?',
      okType: 'danger',
      onOk: async () => {
        try {
          await agentScheduledTasksApi.delete(task.id);
          fetchTasks();
        } catch {
          message.error(ac?.deleteError || 'Failed to delete task');
        }
      },
    });
  };

  const columns = [
    {
      title: ac?.description || 'Description',
      key: 'description',
      render: (_: any, record: AgentScheduledTask) => (
        <Space direction="vertical" size={0}>
          <Text strong>{record.description || record.question}</Text>
          {record.description && (
            <Text type="secondary" style={{ fontSize: 12 }}>{record.question}</Text>
          )}
        </Space>
      ),
    },
    {
      title: ac?.agent || 'Agent',
      key: 'agent',
      width: 140,
      render: (_: any, record: AgentScheduledTask) => (
        <Tag icon={<RobotOutlined />}>
          {record.agentConfig?.name || record.agentConfigId}
        </Tag>
      ),
    },
    {
      title: ac?.type || 'Type',
      key: 'type',
      width: 110,
      render: (_: any, record: AgentScheduledTask) => (
        <Tag color={record.type === 'recurring' ? 'green' : 'blue'}>
          {record.type === 'recurring'
            ? (ac?.recurring || 'Recurring')
            : (ac?.oneTime || 'One-time')}
        </Tag>
      ),
    },
    {
      title: ac?.schedule || 'Schedule',
      key: 'schedule',
      width: 160,
      render: (_: any, record: AgentScheduledTask) => (
        <Tooltip title={record.cronExpression || ''}>
          <Space size={4}>
            <ClockCircleOutlined />
            <span>{cronToHuman(record.cronExpression, ac)}</span>
          </Space>
        </Tooltip>
      ),
    },
    {
      title: ac?.status || 'Status',
      key: 'status',
      width: 80,
      render: (_: any, record: AgentScheduledTask) => (
        <Switch
          checked={record.isActive}
          size="small"
          onChange={() => handleToggle(record)}
        />
      ),
    },
    {
      title: ac?.lastRun || 'Last Run',
      key: 'lastRun',
      width: 150,
      render: (_: any, record: AgentScheduledTask) => (
        <Space direction="vertical" size={0}>
          <Text style={{ fontSize: 12 }}>{timeAgo(record.lastRunAt)}</Text>
          {record.lastRunStatus === 'success' && (
            <Tag color="success" icon={<CheckCircleOutlined />} style={{ fontSize: 11 }}>
              {ac?.success || 'Success'}
            </Tag>
          )}
          {record.lastRunStatus === 'failed' && (
            <Tooltip title={record.lastRunError}>
              <Tag color="error" icon={<CloseCircleOutlined />} style={{ fontSize: 11 }}>
                {ac?.failed || 'Failed'}
              </Tag>
            </Tooltip>
          )}
          {!record.lastRunAt && (
            <Text type="secondary" style={{ fontSize: 11 }}>{ac?.never || 'Never'}</Text>
          )}
        </Space>
      ),
    },
    {
      title: ac?.nextRun || 'Next Run',
      key: 'nextRun',
      width: 150,
      render: (_: any, record: AgentScheduledTask) =>
        record.nextRunAt ? (
          <Text style={{ fontSize: 12 }}>
            {new Date(record.nextRunAt).toLocaleString()}
          </Text>
        ) : (
          <Text type="secondary">\u2014</Text>
        ),
    },
    {
      title: ac?.runCount || 'Runs',
      dataIndex: 'runCount',
      key: 'runCount',
      width: 80,
      render: (count: number) => count?.toLocaleString() || '0',
    },
    {
      title: ac?.actions || 'Actions',
      key: 'actions',
      width: 130,
      align: 'center' as const,
      render: (_: any, record: AgentScheduledTask) => (
        <div className="table-actions">
          <button
            className="table-action-btn success"
            title={ac?.runNow || 'Run Now'}
            onClick={() => handleRunNow(record)}
          >
            <PlayCircleOutlined />
          </button>
          <button
            className="table-action-btn"
            title={ac?.edit || 'Edit'}
            onClick={() => handleEdit(record)}
          >
            <EditOutlined />
          </button>
          <button
            className="table-action-btn danger"
            title={ac?.delete || 'Delete'}
            onClick={() => handleDelete(record)}
          >
            <DeleteOutlined />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      {/* Page Header */}
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <ScheduleOutlined style={{ marginRight: 12 }} />
          {ac?.title || 'Agent Scheduled Tasks'}
        </Title>
        <Text type="secondary">
          {ac?.subtitle || 'Manage recurring and one-time agent tasks'}
        </Text>
      </div>

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <ScheduleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{totalCount}</div>
              <div className="b2b-table-stat-label">{ac?.total || 'Total'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{activeCount}</div>
              <div className="b2b-table-stat-label">{ac?.active || 'Active'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <ClockCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{recurringCount}</div>
              <div className="b2b-table-stat-label">{ac?.recurring || 'Recurring'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon red">
              <PlayCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{oneTimeCount}</div>
              <div className="b2b-table-stat-label">{ac?.oneTime || 'One-time'}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Space>
              <Switch
                checked={showInactive}
                onChange={(checked) => setShowInactive(checked)}
                size="small"
              />
              <Text>{ac?.showInactive || 'Show Inactive'}</Text>
            </Space>
          </div>
          <div className="b2b-table-toolbar-right">
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                createForm.resetFields();
                createForm.setFieldsValue({ type: 'recurring', timezone: 'Asia/Taipei' });
                setSelectedType('recurring');
                setCreateModalOpen(true);
              }}
            >
              {t?.common?.create || 'Create Task'}
            </Button>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '50px 0' }}>
            <Spin size="large">
              <div style={{ padding: 50 }} />
            </Spin>
          </div>
        ) : tasks.length === 0 ? (
          <Empty
            description={
              <Space direction="vertical" size={4}>
                <Text>{ac?.noTasks || 'No scheduled tasks yet'}</Text>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {ac?.createHint || 'Use Agent Chat to create scheduled tasks by asking the agent'}
                </Text>
              </Space>
            }
            style={{ padding: '60px 0' }}
          />
        ) : (
          <Table
            className="b2b-table"
            dataSource={tasks}
            columns={columns}
            rowKey="id"
            pagination={false}
            size="middle"
          />
        )}

        {/* Footer */}
        {tasks.length > 0 && (
          <div className="b2b-table-footer">
            <div className="b2b-table-footer-info">
              {(ac?.total || 'Total')}: {tasks.length}
            </div>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      <Modal
        title={ac?.editTask || 'Edit Task'}
        open={editModalOpen}
        onCancel={() => { setEditModalOpen(false); setEditingTask(null); }}
        onOk={handleEditSave}
        confirmLoading={saving}
        width={560}
        className="b2b-modal"
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="description"
            label={ac?.description || 'Description'}
          >
            <Input />
          </Form.Item>
          <Form.Item
            name="question"
            label={ac?.question || 'Question'}
            rules={[{ required: true, message: 'Required' }]}
          >
            <TextArea rows={3} />
          </Form.Item>
          <Form.Item
            name="cronExpression"
            label={ac?.cronExpression || 'Cron Expression'}
            extra={ac?.cronHelp || '5 fields: minute hour day month weekday'}
          >
            <Input placeholder="*/5 * * * *" style={{ fontFamily: 'var(--font-mono)' }} />
          </Form.Item>
          <Form.Item
            name="timezone"
            label={ac?.timezone || 'Timezone'}
          >
            <Input placeholder="Asia/Taipei" />
          </Form.Item>
        </Form>
      </Modal>
      {/* Create Modal */}
      <Modal
        title={t?.common?.create || 'Create Task'}
        open={createModalOpen}
        onCancel={() => setCreateModalOpen(false)}
        onOk={handleCreate}
        confirmLoading={creating}
        width={560}
        className="b2b-modal"
      >
        <Form form={createForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="agentConfigId"
            label={ac?.agent || 'Agent'}
            rules={[{ required: true, message: 'Agent is required' }]}
          >
            <Select placeholder={t?.agentConfig?.selectAgent || 'Select Agent'}>
              {agentConfigs.map((c: any) => (
                <Select.Option key={c.id} value={c.id}>{c.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            name="description"
            label={ac?.description || 'Description'}
            rules={[{ required: true, message: 'Description is required' }]}
          >
            <Input placeholder="Weekly revenue check" />
          </Form.Item>
          <Form.Item
            name="question"
            label={ac?.question || 'Question'}
            rules={[{ required: true, message: 'Question is required' }]}
          >
            <TextArea rows={3} placeholder="What was last week's total revenue?" />
          </Form.Item>
          <Form.Item
            name="type"
            label={ac?.type || 'Type'}
            rules={[{ required: true }]}
          >
            <Select onChange={(val) => setSelectedType(val)}>
              <Select.Option value="recurring">{ac?.recurring || 'Recurring'}</Select.Option>
              <Select.Option value="one_time">{ac?.oneTime || 'One-time'}</Select.Option>
            </Select>
          </Form.Item>
          {selectedType === 'recurring' ? (
            <Form.Item
              name="cronExpression"
              label={ac?.cronExpression || 'Cron Expression'}
              rules={[{ required: true, message: 'Cron expression is required' }]}
              extra={ac?.cronHelp || '5 fields: minute hour day month weekday. Example: */5 * * * * (every 5 min)'}
            >
              <Input placeholder="0 9 * * 1" style={{ fontFamily: 'var(--font-mono)' }} />
            </Form.Item>
          ) : (
            <Form.Item
              name="runAt"
              label={ac?.nextRun || 'Run At'}
              rules={[{ required: true, message: 'Run time is required' }]}
              extra="ISO 8601 format: 2026-04-01T09:00:00"
            >
              <Input placeholder="2026-04-01T09:00:00" />
            </Form.Item>
          )}
          <Form.Item
            name="timezone"
            label={ac?.timezone || 'Timezone'}
          >
            <Input placeholder="Asia/Taipei" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
