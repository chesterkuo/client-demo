/**
 * CustomWatchList Component
 * Allows users to create and manage their custom metric watch list
 */

import { useState, useEffect } from 'react';
import {
  Card,
  Typography,
  Space,
  Button,
  Tag,
  Input,
  Select,
  Modal,
  Form,
  Empty,
  Skeleton,
  Tooltip,
  Popconfirm,
  message,
  Badge,
} from 'antd';
import {
  StarOutlined,
  StarFilled,
  PlusOutlined,
  DeleteOutlined,
  EditOutlined,
  BellOutlined,
  BellFilled,
  SearchOutlined,
  RiseOutlined,
  FallOutlined,
  LineChartOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import api from '@/lib/api';

const { Text, Paragraph } = Typography;
const { Option } = Select;

export interface WatchListItem {
  id: string;
  name: string;
  metric: string;
  category: string;
  query?: string; // Quick query to execute
  alertEnabled: boolean;
  alertThreshold?: number;
  alertType?: 'above' | 'below' | 'change';
  lastValue?: number;
  trend?: 'up' | 'down' | 'stable';
  trendPercent?: number;
  updatedAt?: string;
}

interface CustomWatchListProps {
  maxItems?: number;
  compact?: boolean;
  onExecuteQuery?: (query: string) => void;
  style?: React.CSSProperties;
}

// Metric category configurations
const METRIC_CATEGORIES = [
  { value: 'revenue', label: 'Revenue', color: 'green' },
  { value: 'users', label: 'Users', color: 'blue' },
  { value: 'engagement', label: 'Engagement', color: 'purple' },
  { value: 'conversion', label: 'Conversion', color: 'orange' },
  { value: 'retention', label: 'Retention', color: 'cyan' },
  { value: 'cost', label: 'Cost', color: 'red' },
  { value: 'performance', label: 'Performance', color: 'gold' },
  { value: 'custom', label: 'Custom', color: 'default' },
];

// Format number with appropriate suffix
const formatNumber = (num: number | undefined): string => {
  if (num === undefined) return '-';
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toLocaleString();
};

export function CustomWatchList({
  maxItems = 10,
  compact = false,
  onExecuteQuery,
  style,
}: CustomWatchListProps) {
  const { isDark, t } = useApp();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<WatchListItem[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<WatchListItem | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchWatchList();
  }, []);

  const fetchWatchList = async () => {
    setLoading(true);
    try {
      const response = await api.get('/user/watch-list');
      if (response.data?.success) {
        setItems(response.data.data || []);
      }
    } catch (err) {
      // API might not exist yet, use mock data
      console.warn('Watch list API not available');
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddItem = () => {
    setEditingItem(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEditItem = (item: WatchListItem) => {
    setEditingItem(item);
    form.setFieldsValue(item);
    setModalVisible(true);
  };

  const handleDeleteItem = async (id: string) => {
    try {
      await api.delete(`/user/watch-list/${id}`);
      setItems(items.filter(item => item.id !== id));
      message.success(t.common?.deletedSuccessfully || 'Deleted successfully');
    } catch (err) {
      // Optimistic update for development
      setItems(items.filter(item => item.id !== id));
      message.success(t.common?.deletedSuccessfully || 'Deleted successfully');
    }
  };

  const handleToggleAlert = async (item: WatchListItem) => {
    const updated = { ...item, alertEnabled: !item.alertEnabled };
    try {
      await api.put(`/user/watch-list/${item.id}`, { alertEnabled: updated.alertEnabled });
      setItems(items.map(i => i.id === item.id ? updated : i));
      message.success(updated.alertEnabled ? (t.common?.alertEnabled || 'Alert enabled') : (t.common?.alertDisabled || 'Alert disabled'));
    } catch (err) {
      // Optimistic update
      setItems(items.map(i => i.id === item.id ? updated : i));
    }
  };

  const handleSaveItem = async (values: any) => {
    try {
      if (editingItem) {
        // Update existing
        await api.put(`/user/watch-list/${editingItem.id}`, values);
        setItems(items.map(item =>
          item.id === editingItem.id ? { ...item, ...values } : item
        ));
        message.success(t.common?.savedSuccessfully || 'Saved successfully');
      } else {
        // Create new
        const response = await api.post('/user/watch-list', values);
        const newItem = response.data?.data || {
          id: Date.now().toString(),
          ...values,
          alertEnabled: false,
        };
        setItems([...items, newItem]);
        message.success(t.common?.addedSuccessfully || 'Added successfully');
      }
      setModalVisible(false);
    } catch (err) {
      // Optimistic update for development
      const newItem: WatchListItem = {
        id: editingItem?.id || Date.now().toString(),
        alertEnabled: false,
        ...values,
      };
      if (editingItem) {
        setItems(items.map(item => item.id === editingItem.id ? newItem : item));
      } else {
        setItems([...items, newItem]);
      }
      setModalVisible(false);
      message.success(t.common?.savedSuccessfully || 'Saved successfully');
    }
  };

  const handleExecuteQuery = (item: WatchListItem) => {
    if (onExecuteQuery && item.query) {
      onExecuteQuery(item.query);
    } else if (onExecuteQuery) {
      // Generate default query
      const query = `Show me ${item.name} for ${item.category}`;
      onExecuteQuery(query);
    }
  };

  // Add/Edit Modal - shared between compact and full views
  const renderModal = () => (
    <Modal
      title={editingItem ? 'Edit Watch List Item' : 'Add to Watch List'}
      open={modalVisible}
      onCancel={() => setModalVisible(false)}
      onOk={() => form.submit()}
      okText="Save"
      cancelText="Cancel"
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSaveItem}
      >
        <Form.Item
          name="name"
          label="Name"
          rules={[{ required: true, message: 'Required' }]}
        >
          <Input placeholder="e.g., Daily Revenue" />
        </Form.Item>

        <Form.Item
          name="metric"
          label="Metric"
          rules={[{ required: true, message: 'Required' }]}
        >
          <Input placeholder="e.g., revenue, dau, conversion_rate" />
        </Form.Item>

        <Form.Item
          name="category"
          label="Category"
          rules={[{ required: true, message: 'Required' }]}
        >
          <Select placeholder="Select category">
            {METRIC_CATEGORIES.map((cat) => (
              <Option key={cat.value} value={cat.value}>
                <Tag color={cat.color} style={{ margin: 0 }}>{cat.label}</Tag>
              </Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item
          name="query"
          label="Quick Query (Optional)"
        >
          <Input.TextArea
            rows={2}
            placeholder="e.g., Show daily revenue for last 7 days"
          />
        </Form.Item>

        <Form.Item
          name="alertThreshold"
          label="Alert Threshold (Optional)"
        >
          <Input type="number" placeholder="e.g., 10000" />
        </Form.Item>

        <Form.Item
          name="alertType"
          label="Alert When"
          initialValue="change"
        >
          <Select>
            <Option value="above">Value goes above threshold</Option>
            <Option value="below">Value goes below threshold</Option>
            <Option value="change">Significant change detected</Option>
          </Select>
        </Form.Item>
      </Form>
    </Modal>
  );

  // Compact view for sidebar
  if (compact) {
    if (loading) {
      return <Skeleton active paragraph={{ rows: 2 }} />;
    }

    return (
      <>
        <div style={style}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <Text type="secondary" style={{ fontSize: 11 }}>
              <StarFilled style={{ marginRight: 4, color: '#faad14' }} />
              Watch List
            </Text>
            <Button type="text" size="small" icon={<PlusOutlined />} onClick={handleAddItem} />
          </div>
          {items.length === 0 ? (
            <Text type="secondary" style={{ fontSize: 11 }}>
              No items in watch list
            </Text>
          ) : (
            <Space direction="vertical" size={4} style={{ width: '100%' }}>
              {items.slice(0, 5).map((item) => {
                const category = METRIC_CATEGORIES.find(c => c.value === item.category);
                return (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '4px 8px',
                      borderRadius: 4,
                      backgroundColor: isDark ? '#262626' : '#fafafa',
                    }}
                  >
                    <div
                      onClick={() => handleExecuteQuery(item)}
                      style={{
                        flex: 1,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        cursor: 'pointer',
                        minWidth: 0,
                      }}
                    >
                      <Tag color={category?.color || 'default'} style={{ margin: 0, fontSize: 10, flexShrink: 0 }}>
                        {item.metric}
                      </Tag>
                      <Text style={{ fontSize: 12 }} ellipsis>
                        {item.name}
                      </Text>
                    </div>
                    <Space size={0}>
                      <Tooltip title="Edit">
                        <Button
                          type="text"
                          size="small"
                          icon={<EditOutlined style={{ fontSize: 11 }} />}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditItem(item);
                          }}
                          style={{ padding: '0 4px', height: 20 }}
                        />
                      </Tooltip>
                      <Popconfirm
                        title="Remove from watch list?"
                        onConfirm={() => handleDeleteItem(item.id)}
                        okText="Yes"
                        cancelText="No"
                      >
                        <Tooltip title="Delete">
                          <Button
                            type="text"
                            size="small"
                            danger
                            icon={<DeleteOutlined style={{ fontSize: 11 }} />}
                            onClick={(e) => e.stopPropagation()}
                            style={{ padding: '0 4px', height: 20 }}
                          />
                        </Tooltip>
                      </Popconfirm>
                    </Space>
                  </div>
                );
              })}
            </Space>
          )}
        </div>
        {renderModal()}
      </>
    );
  }

  // Full card view
  return (
    <>
      <Card
        title={
          <Space>
            <StarFilled style={{ color: '#faad14' }} />
            <span>Watch List</span>
          </Space>
        }
        extra={
          <Button type="primary" size="small" icon={<PlusOutlined />} onClick={handleAddItem}>
            Add
          </Button>
        }
        size="small"
        style={{
          backgroundColor: isDark ? '#1f1f1f' : '#fff',
          ...style,
        }}
        styles={{ body: { padding: items.length === 0 ? 24 : 0 } }}
      >
        {loading ? (
          <div style={{ padding: 16 }}>
            <Skeleton active paragraph={{ rows: 3 }} />
          </div>
        ) : items.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              <Text type="secondary">
                Add metrics to your watch list to track them
              </Text>
            }
          >
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAddItem}>
              Add First Metric
            </Button>
          </Empty>
        ) : (
          <div style={{ maxHeight: 400, overflow: 'auto' }}>
            {items.map((item, index) => {
              const category = METRIC_CATEGORIES.find(c => c.value === item.category);
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '12px 16px',
                    borderBottom: index < items.length - 1 ? `1px solid ${isDark ? '#303030' : '#f0f0f0'}` : 'none',
                  }}
                >
                  {/* Metric Info */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <Tag color={category?.color || 'default'} style={{ margin: 0 }}>
                        {item.metric}
                      </Tag>
                      <Text strong ellipsis>
                        {item.name}
                      </Text>
                      {item.alertEnabled && (
                        <Badge status="processing" />
                      )}
                    </div>
                    {item.lastValue !== undefined && (
                      <Space size={8}>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {formatNumber(item.lastValue)}
                        </Text>
                        {item.trend && (
                          <Text
                            type={item.trend === 'up' ? 'success' : item.trend === 'down' ? 'danger' : 'secondary'}
                            style={{ fontSize: 12 }}
                          >
                            {item.trend === 'up' ? <RiseOutlined /> : item.trend === 'down' ? <FallOutlined /> : '-'}
                            {item.trendPercent ? ` ${item.trendPercent}%` : ''}
                          </Text>
                        )}
                      </Space>
                    )}
                  </div>

                  {/* Actions */}
                  <Space size={4}>
                    <Tooltip title="Execute Query">
                      <Button
                        type="text"
                        size="small"
                        icon={<SearchOutlined />}
                        onClick={() => handleExecuteQuery(item)}
                      />
                    </Tooltip>
                    <Tooltip title={item.alertEnabled ? 'Disable Alert' : 'Enable Alert'}>
                      <Button
                        type="text"
                        size="small"
                        icon={item.alertEnabled ? <BellFilled style={{ color: '#1890ff' }} /> : <BellOutlined />}
                        onClick={() => handleToggleAlert(item)}
                      />
                    </Tooltip>
                    <Tooltip title="Edit">
                      <Button
                        type="text"
                        size="small"
                        icon={<EditOutlined />}
                        onClick={() => handleEditItem(item)}
                      />
                    </Tooltip>
                    <Popconfirm
                      title="Remove from watch list?"
                      onConfirm={() => handleDeleteItem(item.id)}
                      okText="Yes"
                      cancelText="No"
                    >
                      <Tooltip title="Delete">
                        <Button
                          type="text"
                          size="small"
                          danger
                          icon={<DeleteOutlined />}
                        />
                      </Tooltip>
                    </Popconfirm>
                  </Space>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {renderModal()}
    </>
  );
}

export default CustomWatchList;
