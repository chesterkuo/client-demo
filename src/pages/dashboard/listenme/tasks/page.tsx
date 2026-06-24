import { useEffect, useState } from 'react';
import {
  Table,
  Tag,
  Space,
  Typography,
  Spin,
  Alert,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Tooltip,
  Popconfirm,
  message,
  Empty,
  Drawer,
  Descriptions,
} from 'antd';
import {
  UnorderedListOutlined,
  PlusOutlined,
  ReloadOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  StopOutlined,
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  SoundOutlined,
  SettingOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { formatDateTime } from '@/lib/i18n';
import { listenmeApi } from '@/lib/api';
import { useNavigate } from 'react-router-dom';

const { Title, Text } = Typography;
const { TextArea } = Input;

// Status configuration: code -> { color, icon } (labels resolved via i18n at render time)
const STATUS_CONFIG: Record<number, { color: string; icon: React.ReactNode }> = {
  0: { color: 'orange', icon: <ClockCircleOutlined /> },
  1: { color: 'green', icon: <CheckCircleOutlined /> },
  2: { color: 'blue', icon: <StopOutlined /> },
  3: { color: 'red', icon: <StopOutlined /> },
  4: { color: 'default', icon: <DeleteOutlined /> },
  5: { color: 'purple', icon: <ClockCircleOutlined /> },
  6: { color: 'cyan', icon: <ClockCircleOutlined /> },
  7: { color: 'lime', icon: <CheckCircleOutlined /> },
  8: { color: 'red', icon: <StopOutlined /> },
};

export default function ListenmeTasksPage() {
  const { locale, t } = useApp();

  // Status labels resolved via i18n
  const STATUS_LABELS: Record<number, string> = {
    0: t.listenme.statusUpcoming,
    1: t.listenme.statusActive,
    2: t.listenme.statusEnded,
    3: t.listenme.statusCancelled,
    4: t.common.delete,
    5: t.listenme.statusVerifying,
    6: t.listenme.statusPendingDistribution,
    7: t.listenme.statusDistributed,
    8: t.listenme.statusVerificationFailed,
  };

  // Filter options for toolbar (needs i18n)
  const statusFilterOptions = [
    { value: '', label: t.common.all },
    { value: '0', label: t.listenme.statusUpcoming },
    { value: '1', label: t.listenme.statusActive },
    { value: '2', label: t.listenme.statusEnded },
    { value: '3', label: t.listenme.statusCancelled },
    { value: '5', label: t.listenme.statusVerifying },
    { value: '6', label: t.listenme.statusPendingDistribution },
    { value: '7', label: t.listenme.statusDistributed },
  ];

  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [notConfigured, setNotConfigured] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0 });

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [searchText, setSearchText] = useState('');

  // Modal state
  const [modalVisible, setModalVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<any | null>(null);
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  // Detail drawer state
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [detailTask, setDetailTask] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Fetch tasks
  const fetchTasks = async (page = pagination.page) => {
    try {
      setLoading(true);
      setError('');
      const params: any = { page, limit: pagination.limit };
      if (statusFilter !== '') params.status = Number(statusFilter);
      if (searchText.trim()) params.search = searchText.trim();

      const response = await listenmeApi.getTasks(params);

      // Check notConfigured flag from server
      if (response.data?.notConfigured) {
        setNotConfigured(true);
        setTasks([]);
        setPagination((prev) => ({ ...prev, page, total: 0 }));
        return;
      }

      const data = response.data?.data || response.data;

      if (Array.isArray(data)) {
        setTasks(data);
        setPagination((prev) => ({ ...prev, page, total: data.length }));
      } else if (data?.tasks) {
        setTasks(data.tasks);
        setPagination((prev) => ({ ...prev, page, total: data.total || data.tasks.length }));
      } else if (data?.items) {
        setTasks(data.items);
        setPagination((prev) => ({ ...prev, page, total: data.total || data.items.length }));
      } else if (data?.list) {
        setTasks(data.list);
        setPagination((prev) => ({ ...prev, page, total: data.total || data.list.length }));
      } else {
        setTasks([]);
        setPagination((prev) => ({ ...prev, page, total: 0 }));
      }
    } catch (err: any) {
      console.error('Failed to fetch ListenME tasks:', err);
      const rawErr = err.response?.data?.error;
      setError((typeof rawErr === 'object' ? rawErr?.message : rawErr) || t.messages.loadFailed);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks(1);
  }, [statusFilter]);

  // Search on Enter
  const handleSearch = () => {
    fetchTasks(1);
  };

  // View task detail
  const handleViewDetail = async (task: any) => {
    setDrawerVisible(true);
    setDetailTask(task);
    setDetailLoading(true);
    try {
      const taskId = task.id || task.taskId;
      const response = await listenmeApi.getTask(String(taskId));
      const resData = response.data?.data || response.data;
      
      // Backend may return { detail: {...}, log: "..." }
      if (resData && resData.detail) {
        setDetailTask({ ...resData.detail, log: resData.log });
      } else {
        setDetailTask(resData);
      }
    } catch (err) {
      console.error('Failed to fetch task detail:', err);
      // Keep the existing task data
    } finally {
      setDetailLoading(false);
    }
  };

  // Create task
  const handleCreate = () => {
    setEditingTask(null);
    form.resetFields();
    setModalVisible(true);
  };

  // Edit task
  const handleEdit = (task: any) => {
    setEditingTask(task);
    form.setFieldsValue({
      name: task.name || task.taskName,
      description: task.description,
      taskType: task.taskType,
    });
    setModalVisible(true);
  };

  // Submit create/edit
  const handleSubmit = async (values: any) => {
    try {
      setSubmitting(true);
      if (editingTask) {
        const taskId = editingTask.id || editingTask.taskId;
        await listenmeApi.updateTask(String(taskId), values);
        message.success(t.messages.updateSuccess);
      } else {
        await listenmeApi.createTask(values);
        message.success(t.messages.createSuccess);
      }
      setModalVisible(false);
      fetchTasks(1);
    } catch (err: any) {
      const rawErr = err.response?.data?.error;
      message.error((typeof rawErr === 'object' ? rawErr?.message : rawErr) || t.messages.operationFailed);
    } finally {
      setSubmitting(false);
    }
  };

  // Delete task
  const handleDelete = async (task: any) => {
    try {
      const taskId = task.id || task.taskId;
      await listenmeApi.deleteTask(String(taskId));
      message.success(t.messages.deleteSuccess);
      fetchTasks();
    } catch (err: any) {
      const rawErr = err.response?.data?.error;
      message.error((typeof rawErr === 'object' ? rawErr?.message : rawErr) || t.messages.deleteFailed);
    }
  };

  // Render status tag
  const renderStatusTag = (status: number) => {
    const config = STATUS_CONFIG[status] || { color: 'default', icon: null };
    const label = STATUS_LABELS[status] || `${t.common.status} ${status}`;
    return (
      <Tag color={config.color} icon={config.icon}>
        {label}
      </Tag>
    );
  };

  // Helper for 10-digit UNIX timestamps
  const normalizeDate = (val: any) => {
    if (typeof val === 'number' && val < 20000000000) return val * 1000;
    return val;
  };

  // Stats
  const activeCount = tasks.filter((t) => (t.status ?? t.taskStatus) === 1).length;
  const endedCount = tasks.filter((t) => (t.status ?? t.taskStatus) === 2).length;
  const upcomingCount = tasks.filter((t) => (t.status ?? t.taskStatus) === 0).length;

  // Table columns
  const columns = [
    {
      title: t.common.name,
      key: 'name',
      render: (_: any, record: any) => (
        <Space direction="vertical" size={0}>
          <Text strong>{record.name || record.taskName || '-'}</Text>
          {record.description && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {record.description}
            </Text>
          )}
        </Space>
      ),
    },
    {
      title: t.common.type,
      key: 'taskType',
      width: 100,
      render: (_: any, record: any) => (
        <Tag>{record.taskType ?? '-'}</Tag>
      ),
    },
    {
      title: t.common.status,
      key: 'status',
      width: 160,
      render: (_: any, record: any) => renderStatusTag(record.status ?? record.taskStatus ?? record.taskStatusCode ?? 0),
    },
    {
      title: t.common.createdAt,
      key: 'created',
      width: 160,
      render: (_: any, record: any) => {
        const date = record.startTime || record.createdAt || record.created_at || record.createTime;
        return date ? (
          <Text style={{ fontSize: 12 }}>{formatDateTime(normalizeDate(date), locale)}</Text>
        ) : (
          <Text type="secondary">-</Text>
        );
      },
    },
    {
      title: t.common.actions,
      key: 'actions',
      width: 140,
      align: 'center' as const,
      render: (_: any, record: any) => (
        <div className="table-actions">
          <button
            className="table-action-btn"
            title={t.common.viewDetails}
            onClick={() => handleViewDetail(record)}
          >
            <EyeOutlined />
          </button>
          <button
            className="table-action-btn"
            title={t.common.edit}
            onClick={() => handleEdit(record)}
          >
            <EditOutlined />
          </button>
          <Popconfirm
            title={t.listenme.deleteTask}
            description={t.messages.confirmDelete}
            onConfirm={() => handleDelete(record)}
            okText={t.common.yes}
            cancelText={t.common.no}
          >
            <button className="table-action-btn danger" title={t.common.delete}>
              <DeleteOutlined />
            </button>
          </Popconfirm>
        </div>
      ),
    },
  ];

  return (
    <div>
      {/* Page Header */}
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          <SoundOutlined style={{ marginRight: 12 }} />
          {t.listenme.title} - {t.listenme.tasks}
          <Tooltip title={t.pageTips.listenmeTasks}>
            <QuestionCircleOutlined style={{ marginLeft: 8, fontSize: 16, color: '#999', cursor: 'help' }} />
          </Tooltip>
        </Title>
        <Text type="secondary">
          {`${t.listenme.title} ${t.listenme.tasks}`}
        </Text>
      </div>

      {/* Not Configured Warning */}
      {notConfigured && (
        <Alert
          message={t.listenme.notConfigured}
          description={t.listenme.notConfiguredDesc}
          type="warning"
          showIcon
          action={
            <Button size="small" icon={<SettingOutlined />} onClick={() => navigate('/dashboard/listenme/settings')}>
              {t.listenme.goToSettings}
            </Button>
          }
          style={{ marginBottom: 24 }}
        />
      )}

      {/* Error Alert */}
      {error && !notConfigured && (
        <Alert
          message={t.common.error}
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
              <UnorderedListOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{pagination.total || tasks.length}</div>
              <div className="b2b-table-stat-label">{t.common.total} {t.listenme.tasks}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{activeCount}</div>
              <div className="b2b-table-stat-label">{t.listenme.statusActive}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon blue">
              <StopOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{endedCount}</div>
              <div className="b2b-table-stat-label">{t.listenme.statusEnded}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <ClockCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{upcomingCount}</div>
              <div className="b2b-table-stat-label">{t.listenme.statusUpcoming}</div>
            </div>
          </div>
        </div>

        {/* Toolbar */}
        <div className="b2b-table-toolbar">
          <div className="b2b-table-toolbar-left">
            <Space>
              <Button icon={<ReloadOutlined />} onClick={() => fetchTasks()}>
                {t.common.refresh}
              </Button>
              <Select
                value={statusFilter}
                onChange={(val) => setStatusFilter(val)}
                options={statusFilterOptions}
                style={{ width: 180 }}
                placeholder={t.common.filter}
              />
              <Input.Search
                placeholder={`${t.common.search}...`}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onSearch={handleSearch}
                style={{ width: 240 }}
                allowClear
              />
            </Space>
          </div>
          <div className="b2b-table-toolbar-right">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
              {t.listenme.createTask}
            </Button>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '50px 0' }}>
            <Spin size="large" tip={`${t.common.loading}...`}>
              <div style={{ padding: 50 }} />
            </Spin>
          </div>
        ) : tasks.length === 0 ? (
          <Empty
            description={t.common.noData}
            style={{ padding: '60px 0' }}
          >
            <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
              {t.listenme.createTask}
            </Button>
          </Empty>
        ) : (
          <Table
            className="b2b-table"
            dataSource={tasks}
            columns={columns}
            rowKey={(record) => record.id || record.taskId || record.key}
            pagination={
              pagination.total > pagination.limit
                ? {
                    current: pagination.page,
                    pageSize: pagination.limit,
                    total: pagination.total,
                    onChange: (page) => fetchTasks(page),
                    showSizeChanger: false,
                  }
                : false
            }
            size="middle"
          />
        )}

        {/* Footer */}
        {tasks.length > 0 && (
          <div className="b2b-table-footer">
            <div className="b2b-table-footer-info">
              {tasks.length} {t.common.of} {pagination.total || tasks.length} {t.listenme.tasks}
            </div>
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      <Modal
        title={editingTask ? t.listenme.editTask : t.listenme.createTask}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={560}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={handleSubmit}>
          <Form.Item
            name="name"
            label={t.listenme.taskName}
            rules={[{ required: true, message: `${t.listenme.taskName} ${t.common.required}` }]}
          >
            <Input placeholder={t.listenme.taskName} />
          </Form.Item>

          <Form.Item name="description" label={t.common.description}>
            <TextArea rows={3} placeholder={`${t.common.description} (${t.common.optional})`} />
          </Form.Item>

          <Form.Item name="taskType" label={t.listenme.taskType}>
            <Select placeholder={t.listenme.taskType} allowClear>
              <Select.Option value={1}>{t.listenme.typeSurvey}</Select.Option>
              <Select.Option value={2}>{t.listenme.typePoll}</Select.Option>
              <Select.Option value={3}>{t.listenme.typeFeedback}</Select.Option>
            </Select>
          </Form.Item>

          <Form.Item style={{ marginBottom: 0 }}>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button onClick={() => setModalVisible(false)}>{t.common.cancel}</Button>
              <Button type="primary" htmlType="submit" loading={submitting}>
                {editingTask ? t.common.save : t.common.create}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Detail Drawer */}
      <Drawer
        title={
          <Space>
            <SoundOutlined />
            <span>{t.listenme.tasks} - {t.common.details}</span>
          </Space>
        }
        placement="right"
        open={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        width={520}
      >
        {detailLoading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin size="large" />
          </div>
        ) : detailTask ? (
          <div>
            <Descriptions
              column={1}
              bordered
              size="small"
              labelStyle={{ width: 140, fontWeight: 500 }}
            >
              <Descriptions.Item label={t.common.name}>
                {detailTask.name || detailTask.taskName || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t.common.description}>
                {detailTask.description || '-'}
              </Descriptions.Item>
              <Descriptions.Item label={t.common.status}>
                {renderStatusTag(detailTask.status ?? detailTask.taskStatus ?? detailTask.taskStatusCode ?? 0)}
              </Descriptions.Item>
              <Descriptions.Item label={t.common.type}>
                <Tag>{detailTask.taskType ?? '-'}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t.common.createdAt}>
                {detailTask.startTime || detailTask.createdAt || detailTask.created_at || detailTask.createTime
                  ? formatDateTime(
                      normalizeDate(detailTask.startTime || detailTask.createdAt || detailTask.created_at || detailTask.createTime),
                      locale
                    )
                  : '-'}
              </Descriptions.Item>
              {(detailTask.updatedAt || detailTask.updateTime || detailTask.updated_at) && (
                <Descriptions.Item label={t.common.updatedAt}>
                  {formatDateTime(normalizeDate(detailTask.updatedAt || detailTask.updateTime || detailTask.updated_at), locale)}
                </Descriptions.Item>
              )}
              {(detailTask.startDate || detailTask.startTime || detailTask.start_date) && (
                <Descriptions.Item label={t.dashboard.startDate}>
                  {formatDateTime(normalizeDate(detailTask.startDate || detailTask.startTime || detailTask.start_date), locale)}
                </Descriptions.Item>
              )}
              {(detailTask.endDate || detailTask.endTime || detailTask.end_date) && (
                <Descriptions.Item label={t.dashboard.endDate}>
                  {formatDateTime(normalizeDate(detailTask.endDate || detailTask.endTime || detailTask.end_date), locale)}
                </Descriptions.Item>
              )}
            </Descriptions>

            {/* Task Log / Additional info */}
            {detailTask.log && (
              <div style={{ marginTop: 24 }}>
                <Title level={5}>{t.listenme.taskLog}</Title>
                <pre
                  style={{
                    background: '#f5f5f5',
                    padding: 12,
                    borderRadius: 6,
                    fontSize: 12,
                    maxHeight: 300,
                    overflow: 'auto',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {typeof detailTask.log === 'string'
                    ? detailTask.log
                    : JSON.stringify(detailTask.log, null, 2)}
                </pre>
              </div>
            )}

            {/* Raw data for debugging */}
            {detailTask.metadata && (
              <div style={{ marginTop: 24 }}>
                <Title level={5}>{t.common.metadata}</Title>
                <pre
                  style={{
                    background: '#f5f5f5',
                    padding: 12,
                    borderRadius: 6,
                    fontSize: 12,
                    maxHeight: 200,
                    overflow: 'auto',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  {JSON.stringify(detailTask.metadata, null, 2)}
                </pre>
              </div>
            )}
          </div>
        ) : (
          <Empty description={t.common.noData} />
        )}
      </Drawer>
    </div>
  );
}
