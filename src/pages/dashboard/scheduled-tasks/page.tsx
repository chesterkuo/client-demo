import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Table,
  Tag,
  Space,
  Typography,
  Spin,
  Alert,
  Button,
  Switch,
  Modal,
  Form,
  Input,
  Select,
  TimePicker,
  Row,
  Col,
  Statistic,
  Tooltip,
  Popconfirm,
  message,
  Collapse,
  Empty,
  Checkbox,
  Divider,
} from 'antd';
import {
  ClockCircleOutlined,
  PlayCircleOutlined,
  PauseCircleOutlined,
  DeleteOutlined,
  PlusOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  HistoryOutlined,
  ThunderboltOutlined,
  ScheduleOutlined,
  EditOutlined,
  CaretRightOutlined,
  MailOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { formatDateTime } from '@/lib/i18n';
import { scheduledTasksApi, workflowApi, type ScheduledTask, type CreateScheduledTaskData } from '@/lib/api';
import dayjs from 'dayjs';

const { Title, Text, Paragraph } = Typography;
const { TextArea } = Input;

export default function ScheduledTasksPage() {
  const navigate = useNavigate();
  const { locale, isDark, t, canAccessFeature } = useApp();

  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState<ScheduledTask[]>([]);
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [error, setError] = useState('');

  // Modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<ScheduledTask | null>(null);
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  // Execution history modal
  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [historyTask, setHistoryTask] = useState<ScheduledTask | null>(null);
  const [executions, setExecutions] = useState<any[]>([]);
  const [loadingExecutions, setLoadingExecutions] = useState(false);

  // Running task state
  const [runningTaskId, setRunningTaskId] = useState<string | null>(null);

  const fetchTasks = async () => {
    try {
      setLoading(true);
      setError('');
      const response = await scheduledTasksApi.getAll();
      setTasks(response.data.data || []);
    } catch (err: any) {
      console.error('Failed to fetch tasks:', err);
      setError(t.scheduledTasks.loadFailed);
    } finally {
      setLoading(false);
    }
  };

  const fetchWorkflows = async () => {
    if (!canAccessFeature('ai_chat')) return;
    try {
      const response = await workflowApi.getAll();
      setWorkflows(response.data.data || response.data || []);
    } catch {
      // silently skip
    }
  };

  useEffect(() => {
    fetchTasks();
    fetchWorkflows();
  }, []);

  const handleToggle = async (task: ScheduledTask) => {
    try {
      await scheduledTasksApi.toggle(task.id);
      message.success(
        task.isActive
          ? t.scheduledTasks.taskPaused
          : t.scheduledTasks.taskResumed
      );
      fetchTasks();
    } catch (err: any) {
      message.error(t.scheduledTasks.toggleFailed);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await scheduledTasksApi.delete(id);
      message.success(t.scheduledTasks.deleteSuccess);
      fetchTasks();
    } catch (err: any) {
      message.error(t.scheduledTasks.deleteFailed);
    }
  };

  const handleRun = async (task: ScheduledTask) => {
    try {
      setRunningTaskId(task.id);
      const response = await scheduledTasksApi.run(task.id);
      if (response.data.success) {
        message.success(
          t.scheduledTasks.taskExecutedSuccess.replace('{count}', String(response.data.rowCount))
        );
      } else {
        message.error(response.data.error || t.scheduledTasks.taskFailedMsg);
      }
      fetchTasks();
    } catch (err: any) {
      message.error(err.response?.data?.error || t.scheduledTasks.runFailed);
    } finally {
      setRunningTaskId(null);
    }
  };

  const handleEdit = (task: ScheduledTask) => {
    setEditingTask(task);
    const config = task.repeatConfig ? JSON.parse(task.repeatConfig) : {};
    const emailRecipients = task.emailRecipients ? JSON.parse(task.emailRecipients) : [];
    form.setFieldsValue({
      name: task.name,
      description: task.description,
      taskQuery: task.taskQuery,
      sql: task.sql,
      workflowId: task.workflowId,
      repeatType: task.repeatType,
      time: dayjs().hour(config.hour || 9).minute(config.minute || 0),
      dayOfWeek: config.dayOfWeek,
      dayOfMonth: config.dayOfMonth,
      isActive: task.isActive,
      // Email settings
      emailEnabled: task.emailEnabled,
      emailRecipients: emailRecipients,
      emailOnSuccess: task.emailOnSuccess,
      emailOnFailure: task.emailOnFailure,
    });
    setModalVisible(true);
  };

  const handleCreate = () => {
    setEditingTask(null);
    form.resetFields();
    form.setFieldsValue({
      repeatType: 'daily',
      time: dayjs().hour(9).minute(0),
      isActive: true,
      // Default email settings
      emailEnabled: false,
      emailRecipients: [],
      emailOnSuccess: true,
      emailOnFailure: true,
    });
    setModalVisible(true);
  };

  const handleSubmit = async (values: any) => {
    try {
      setSubmitting(true);
      const time = values.time as dayjs.Dayjs;
      const data: CreateScheduledTaskData = {
        name: values.name,
        description: values.description,
        taskQuery: values.taskQuery,
        sql: values.sql,
        workflowId: values.workflowId,
        repeatType: values.repeatType,
        hour: time.hour(),
        minute: time.minute(),
        dayOfWeek: values.dayOfWeek,
        dayOfMonth: values.dayOfMonth,
        isActive: values.isActive,
        // Email settings
        emailEnabled: values.emailEnabled,
        emailRecipients: values.emailRecipients || [],
        emailOnSuccess: values.emailOnSuccess,
        emailOnFailure: values.emailOnFailure,
      };

      if (editingTask) {
        await scheduledTasksApi.update(editingTask.id, data);
        message.success(t.scheduledTasks.updateSuccess);
      } else {
        await scheduledTasksApi.create(data);
        message.success(t.scheduledTasks.createSuccess);
      }

      setModalVisible(false);
      fetchTasks();
    } catch (err: any) {
      message.error(err.response?.data?.error || t.scheduledTasks.operationFailed);
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewHistory = async (task: ScheduledTask) => {
    setHistoryTask(task);
    setHistoryModalVisible(true);
    setLoadingExecutions(true);
    try {
      const response = await scheduledTasksApi.getExecutions(task.id, { limit: 20 });
      setExecutions(response.data.data || []);
    } catch (err) {
      console.error('Failed to fetch executions:', err);
    } finally {
      setLoadingExecutions(false);
    }
  };

  // Stats
  const activeCount = tasks.filter(t => t.isActive).length;
  const totalRuns = tasks.reduce((sum, t) => sum + t.runCount, 0);
  const successCount = tasks.filter(t => t.lastRunStatus === 'success').length;

  // Helper to get repeat type label
  const getRepeatLabel = (repeatType: string): string => {
    const labels: Record<string, string> = {
      once: t.scheduledTasks.once,
      daily: t.scheduledTasks.daily,
      weekly: t.scheduledTasks.weekly,
      monthly: t.scheduledTasks.monthly,
    };
    return labels[repeatType] || repeatType;
  };

  // Helper to build email enabled hint
  const getEmailHint = (onSuccess: boolean, onFailure: boolean): string => {
    const parts = [];
    if (onSuccess) parts.push(t.scheduledTasks.successLabel);
    if (onFailure) parts.push(t.scheduledTasks.failedLabel);
    return t.scheduledTasks.emailEnabledHint.replace('{successFailure}', parts.join(' & '));
  };

  const columns = [
    {
      title: t.scheduledTasks.statusLabel,
      key: 'status',
      width: 80,
      render: (_: any, record: ScheduledTask) => (
        <Switch
          checked={record.isActive}
          onChange={() => handleToggle(record)}
          checkedChildren={<PlayCircleOutlined />}
          unCheckedChildren={<PauseCircleOutlined />}
        />
      ),
    },
    {
      title: t.scheduledTasks.nameLabel,
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: ScheduledTask) => (
        <Space direction="vertical" size={0}>
          <Text strong>{name}</Text>
          {record.description && (
            <Text type="secondary" style={{ fontSize: 12 }}>{record.description}</Text>
          )}
        </Space>
      ),
    },
    {
      title: t.scheduledTasks.queryLabel,
      dataIndex: 'taskQuery',
      key: 'taskQuery',
      ellipsis: true,
      width: 200,
      render: (query: string) => (
        <Tooltip title={query}>
          <Text ellipsis style={{ maxWidth: 180 }}>{query}</Text>
        </Tooltip>
      ),
    },
    {
      title: t.scheduledTasks.workflowLabel,
      key: 'workflow',
      width: 150,
      render: (_: any, record: ScheduledTask) => (
        <Tag>{record.workflow?.name || record.workflowId}</Tag>
      ),
    },
    {
      title: t.scheduledTasks.scheduleLabel,
      key: 'schedule',
      width: 150,
      render: (_: any, record: ScheduledTask) => {
        const config = record.repeatConfig ? JSON.parse(record.repeatConfig) : {};
        const time = `${String(config.hour || 0).padStart(2, '0')}:${String(config.minute || 0).padStart(2, '0')}`;
        return (
          <Space direction="vertical" size={0}>
            <Tag color="blue">{getRepeatLabel(record.repeatType)}</Tag>
            <Text type="secondary" style={{ fontSize: 12 }}>
              <ClockCircleOutlined /> {time}
            </Text>
          </Space>
        );
      },
    },
    {
      title: t.scheduledTasks.nextRunLabel,
      dataIndex: 'nextRunAt',
      key: 'nextRunAt',
      width: 150,
      render: (date: string | null) =>
        date ? (
          <Text style={{ fontSize: 12 }}>
            {formatDateTime(date, locale)}
          </Text>
        ) : (
          <Text type="secondary">-</Text>
        ),
    },
    {
      title: t.scheduledTasks.lastRunLabel,
      key: 'lastRun',
      width: 150,
      render: (_: any, record: ScheduledTask) => (
        <Space direction="vertical" size={0}>
          {record.lastRunAt ? (
            <>
              <Text style={{ fontSize: 12 }}>
                {formatDateTime(record.lastRunAt, locale)}
              </Text>
              {record.lastRunStatus === 'success' ? (
                <Tag color="success" icon={<CheckCircleOutlined />}>
                  {t.scheduledTasks.successLabel}
                </Tag>
              ) : record.lastRunStatus === 'failed' ? (
                <Tooltip title={record.lastRunError}>
                  <Tag color="error" icon={<CloseCircleOutlined />}>
                    {t.scheduledTasks.failedLabel}
                  </Tag>
                </Tooltip>
              ) : null}
            </>
          ) : (
            <Text type="secondary">{t.scheduledTasks.neverLabel}</Text>
          )}
        </Space>
      ),
    },
    {
      title: t.scheduledTasks.runsLabel,
      dataIndex: 'runCount',
      key: 'runCount',
      width: 80,
      render: (count: number) => count.toLocaleString(),
    },
    {
      title: t.scheduledTasks.emailLabel,
      key: 'email',
      width: 60,
      render: (_: any, record: ScheduledTask) => (
        record.emailEnabled ? (
          <Tooltip title={getEmailHint(record.emailOnSuccess, record.emailOnFailure)}>
            <Tag color="blue" icon={<MailOutlined />}>
              {t.scheduledTasks.emailOnLabel}
            </Tag>
          </Tooltip>
        ) : (
          <Tag>{t.scheduledTasks.emailOffLabel}</Tag>
        )
      ),
    },
    {
      title: t.scheduledTasks.actionsLabel,
      key: 'actions',
      width: 160,
      align: 'center' as const,
      render: (_: any, record: ScheduledTask) => (
        <div className="table-actions">
          <button
            className="table-action-btn success"
            title={t.scheduledTasks.runNowTooltip}
            disabled={runningTaskId === record.id}
            onClick={() => handleRun(record)}
          >
            <ThunderboltOutlined />
          </button>
          <button
            className="table-action-btn"
            title={t.scheduledTasks.historyTooltip}
            onClick={() => handleViewHistory(record)}
          >
            <HistoryOutlined />
          </button>
          <button
            className="table-action-btn"
            title={t.scheduledTasks.editTooltip}
            onClick={() => handleEdit(record)}
          >
            <EditOutlined />
          </button>
          <Popconfirm
            title={t.scheduledTasks.deleteConfirm}
            onConfirm={() => handleDelete(record.id)}
            okText={t.scheduledTasks.yesLabel}
            cancelText={t.scheduledTasks.noLabel}
          >
            <button
              className="table-action-btn danger"
              title={t.scheduledTasks.deleteTooltip}
            >
              <DeleteOutlined />
            </button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  // State for expanded row to show result data
  const [expandedRowKeys, setExpandedRowKeys] = useState<string[]>([]);

  const executionColumns = [
    {
      title: t.scheduledTasks.timeLabel,
      dataIndex: 'startedAt',
      key: 'startedAt',
      render: (date: string) => formatDateTime(date, locale),
    },
    {
      title: t.scheduledTasks.statusColumnLabel,
      dataIndex: 'status',
      key: 'status',
      render: (status: string) =>
        status === 'success' ? (
          <Tag color="success">{t.scheduledTasks.successLabel}</Tag>
        ) : status === 'failed' ? (
          <Tag color="error">{t.scheduledTasks.failedLabel}</Tag>
        ) : (
          <Tag color="processing">{status}</Tag>
        ),
    },
    {
      title: t.scheduledTasks.rowsLabel,
      dataIndex: 'rowCount',
      key: 'rowCount',
      render: (count: number | null) => (count !== null ? count.toLocaleString() : '-'),
    },
    {
      title: t.scheduledTasks.durationLabel,
      dataIndex: 'executionTime',
      key: 'executionTime',
      render: (time: number | null) => (time !== null ? `${time.toFixed(2)}s` : '-'),
    },
    {
      title: t.scheduledTasks.errorLabel,
      dataIndex: 'error',
      key: 'error',
      ellipsis: true,
      render: (error: string | null) => error || '-',
    },
  ];

  // Render result data table for expanded row
  const renderResultData = (record: any) => {
    if (!record.result) {
      return <Empty description={t.scheduledTasks.noDataLabel} />;
    }

    try {
      const data = typeof record.result === 'string' ? JSON.parse(record.result) : record.result;
      if (!Array.isArray(data) || data.length === 0) {
        return <Empty description={t.scheduledTasks.noDataLabel} />;
      }

      // Generate columns from first row keys
      const columns = Object.keys(data[0]).map((key) => ({
        title: key,
        dataIndex: key,
        key,
        ellipsis: true,
        render: (value: any) => {
          if (value === null || value === undefined) return '-';
          if (typeof value === 'object') return JSON.stringify(value);
          return String(value);
        },
      }));

      return (
        <div style={{ padding: '8px 0' }}>
          <Text strong style={{ marginBottom: 8, display: 'block' }}>
            {t.scheduledTasks.queryResultData} ({t.scheduledTasks.rowsCount.replace('{count}', String(data.length))})
          </Text>
          <Table
            dataSource={data.slice(0, 100)} // Limit to first 100 rows for display
            columns={columns}
            rowKey={(_, index) => `row-${index}`}
            size="small"
            scroll={{ x: 'max-content', y: 300 }}
            pagination={data.length > 100 ? { pageSize: 100, showSizeChanger: false } : false}
          />
          {data.length > 100 && (
            <Text type="secondary" style={{ marginTop: 8, display: 'block' }}>
              {t.scheduledTasks.showingFirstRows.replace('{total}', String(data.length))}
            </Text>
          )}
        </div>
      );
    } catch (e) {
      console.error('Failed to parse result:', e);
      return <Text type="secondary">{t.scheduledTasks.parseResultFailed}</Text>;
    }
  };

  return (
    <div>
      {/* Page Header */}
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <ScheduleOutlined style={{ marginRight: 12 }} />
          {t.scheduledTasks.scheduledTasksTitle}
          <Tooltip title={t.pageTips.scheduledTasks}>
            <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
          </Tooltip>
        </Title>
        <Text type="secondary">
          {t.scheduledTasks.scheduledTasksSubtitle}
        </Text>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert
          message={t.scheduledTasks.errorTitle}
          description={error}
          type="error"
          showIcon
          closable
          onClose={() => setError('')}
          style={{ marginBottom: 24 }}
        />
      )}

      {/* B2B Table Container */}
      <div className="b2b-table-container">
        {/* Stats Bar */}
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <ScheduleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{tasks.length}</div>
              <div className="b2b-table-stat-label">{t.scheduledTasks.totalTasks}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <PlayCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{activeCount}</div>
              <div className="b2b-table-stat-label">{t.scheduledTasks.activeTasksLabel}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <ThunderboltOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{totalRuns}</div>
              <div className="b2b-table-stat-label">{t.scheduledTasks.totalExecutionsLabel}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{successCount}</div>
              <div className="b2b-table-stat-label">{t.scheduledTasks.lastSuccessLabel}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Space>
              <Button icon={<ReloadOutlined />} onClick={fetchTasks}>
                {t.scheduledTasks.refreshLabel}
              </Button>
            </Space>
          </div>
          <div className="b2b-table-toolbar-right">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
              {t.scheduledTasks.createTaskButton}
            </Button>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '50px 0' }}>
            <Spin size="large" tip={t.scheduledTasks.loadingLabel}>
              <div style={{ padding: 50 }} />
            </Spin>
          </div>
        ) : tasks.length === 0 ? (
          <Empty
            description={t.scheduledTasks.noScheduledTasks}
            style={{ padding: '60px 0' }}
          >
            <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
              {t.scheduledTasks.createFirstTask}
            </Button>
          </Empty>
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
              {t.scheduledTasks.showingTasks.replace('{count}', String(tasks.length))}
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      <Modal
        title={editingTask ? t.scheduledTasks.editTask : t.scheduledTasks.createTask}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Form.Item
            name="name"
            label={t.scheduledTasks.taskNameLabel}
            rules={[{ required: true, message: t.scheduledTasks.taskNameRequired }]}
          >
            <Input placeholder={t.scheduledTasks.taskNamePlaceholder} />
          </Form.Item>

          <Form.Item
            name="description"
            label={t.scheduledTasks.descriptionLabel}
          >
            <Input placeholder={t.scheduledTasks.descriptionPlaceholder} />
          </Form.Item>

          <Form.Item
            name="workflowId"
            label={t.scheduledTasks.workflowLabel}
            rules={[{ required: true, message: t.scheduledTasks.workflowRequired }]}
          >
            <Select
              placeholder={t.scheduledTasks.selectWorkflow}
              options={workflows.map(w => ({ value: w.id, label: w.name }))}
            />
          </Form.Item>

          <Form.Item
            name="taskQuery"
            label={t.scheduledTasks.queryLabel}
            rules={[{ required: true, message: t.scheduledTasks.queryRequired }]}
          >
            <Input placeholder={t.scheduledTasks.queryPlaceholder} />
          </Form.Item>

          <Form.Item
            name="sql"
            label={t.scheduledTasks.sqlLabel}
            rules={[{ required: true, message: t.scheduledTasks.sqlRequired }]}
          >
            <TextArea
              rows={4}
              placeholder="SELECT * FROM ..."
              style={{ fontFamily: 'var(--font-mono)' }}
            />
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="repeatType"
                label={t.scheduledTasks.repeatLabel}
                rules={[{ required: true }]}
              >
                <Select
                  options={[
                    { value: 'once', label: t.scheduledTasks.once },
                    { value: 'daily', label: t.scheduledTasks.daily },
                    { value: 'weekly', label: t.scheduledTasks.weekly },
                    { value: 'monthly', label: t.scheduledTasks.monthly },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="time"
                label={t.scheduledTasks.executionTimeLabel}
                rules={[{ required: true }]}
              >
                <TimePicker format="HH:mm" style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            noStyle
            shouldUpdate={(prev, curr) => prev.repeatType !== curr.repeatType}
          >
            {({ getFieldValue }) => {
              const repeatType = getFieldValue('repeatType');
              if (repeatType === 'weekly') {
                return (
                  <Form.Item
                    name="dayOfWeek"
                    label={t.scheduledTasks.dayOfWeekLabel}
                  >
                    <Select
                      placeholder={t.scheduledTasks.selectDayLabel}
                      options={[
                        { value: 0, label: t.scheduledTasks.sunday },
                        { value: 1, label: t.scheduledTasks.monday },
                        { value: 2, label: t.scheduledTasks.tuesday },
                        { value: 3, label: t.scheduledTasks.wednesday },
                        { value: 4, label: t.scheduledTasks.thursday },
                        { value: 5, label: t.scheduledTasks.friday },
                        { value: 6, label: t.scheduledTasks.saturday },
                      ]}
                    />
                  </Form.Item>
                );
              }
              if (repeatType === 'monthly') {
                return (
                  <Form.Item
                    name="dayOfMonth"
                    label={t.scheduledTasks.dayOfMonthLabel}
                  >
                    <Select
                      placeholder={t.scheduledTasks.selectDayLabel}
                      options={Array.from({ length: 28 }, (_, i) => ({
                        value: i + 1,
                        label: `${i + 1}`,
                      }))}
                    />
                  </Form.Item>
                );
              }
              return null;
            }}
          </Form.Item>

          <Form.Item
            name="isActive"
            label={t.scheduledTasks.activeLabel}
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>

          {/* Email Notification Settings */}
          <Divider orientation="left">
            <Space>
              <MailOutlined />
              {t.scheduledTasks.emailNotificationTitle}
            </Space>
          </Divider>

          <Form.Item
            name="emailEnabled"
            label={t.scheduledTasks.enableEmailNotification}
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>

          <Form.Item
            noStyle
            shouldUpdate={(prev, curr) => prev.emailEnabled !== curr.emailEnabled}
          >
            {({ getFieldValue }) => {
              const emailEnabled = getFieldValue('emailEnabled');
              if (!emailEnabled) return null;
              return (
                <>
                  <Form.Item
                    name="emailRecipients"
                    label={t.scheduledTasks.recipientsLabel}
                    rules={[
                      {
                        required: true,
                        message: t.scheduledTasks.recipientsRequired,
                      },
                    ]}
                    extra={t.scheduledTasks.recipientsHint}
                  >
                    <Select
                      mode="tags"
                      placeholder={t.scheduledTasks.recipientsPlaceholder}
                      tokenSeparators={[',', ' ']}
                      style={{ width: '100%' }}
                    />
                  </Form.Item>

                  <Row gutter={16}>
                    <Col span={12}>
                      <Form.Item
                        name="emailOnSuccess"
                        valuePropName="checked"
                      >
                        <Checkbox>
                          <Space>
                            <CheckCircleOutlined style={{ color: '#52c41a' }} />
                            {t.scheduledTasks.sendOnSuccess}
                          </Space>
                        </Checkbox>
                      </Form.Item>
                    </Col>
                    <Col span={12}>
                      <Form.Item
                        name="emailOnFailure"
                        valuePropName="checked"
                      >
                        <Checkbox>
                          <Space>
                            <CloseCircleOutlined style={{ color: '#ff4d4f' }} />
                            {t.scheduledTasks.sendOnFailure}
                          </Space>
                        </Checkbox>
                      </Form.Item>
                    </Col>
                  </Row>
                </>
              );
            }}
          </Form.Item>

          <Form.Item style={{ marginBottom: 0 }}>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button onClick={() => setModalVisible(false)}>
                {t.scheduledTasks.cancelButton}
              </Button>
              <Button type="primary" htmlType="submit" loading={submitting}>
                {editingTask ? t.scheduledTasks.updateButton : t.scheduledTasks.createButton}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Execution History Modal */}
      <Modal
        title={`${t.scheduledTasks.executionHistoryTitle}: ${historyTask?.name || ''}`}
        open={historyModalVisible}
        onCancel={() => {
          setHistoryModalVisible(false);
          setExpandedRowKeys([]);
        }}
        footer={null}
        width={1000}
      >
        {loadingExecutions ? (
          <div style={{ textAlign: 'center', padding: 50 }}>
            <Spin />
          </div>
        ) : executions.length === 0 ? (
          <Empty description={t.scheduledTasks.noExecutionHistory} />
        ) : (
          <>
            <Text type="secondary" style={{ marginBottom: 12, display: 'block' }}>
              {t.scheduledTasks.expandRowHint}
            </Text>
            <Table
              dataSource={executions}
              columns={executionColumns}
              rowKey="id"
              pagination={false}
              size="small"
              expandable={{
                expandedRowRender: renderResultData,
                expandedRowKeys,
                onExpandedRowsChange: (keys) => setExpandedRowKeys(keys as string[]),
                rowExpandable: (record) => record.status === 'success' && record.result,
              }}
            />
          </>
        )}
      </Modal>
    </div>
  );
}
