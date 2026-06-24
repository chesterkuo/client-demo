import { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  Table,
  Input,
  Space,
  Tag,
  Typography,
  Alert,
  Empty,
  Button,
  theme,
} from 'antd';
import {
  TeamOutlined,
  SearchOutlined,
  MessageOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { customer360Api, type CustomerListItem } from '@/lib/api';
import type { ColumnsType } from 'antd/es/table';

const { Text } = Typography;

interface CustomerBrowseModalProps {
  open: boolean;
  configId: string | null;
  onClose: () => void;
  onSelect: (customerId: string) => void;
}

export default function CustomerBrowseModal({
  open,
  configId,
  onClose,
  onSelect,
}: CustomerBrowseModalProps) {
  const { t } = useApp();
  const { token } = theme.useToken();
  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState<CustomerListItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [meta, setMeta] = useState<{
    totalCustomers: number;
    worksheetsQueried: string[];
    queryTimeMs: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load customers when modal opens
  useEffect(() => {
    if (open && configId) {
      loadCustomers();
    } else {
      // Reset state when modal closes
      setCustomers([]);
      setSearchTerm('');
      setSelectedCustomerId(null);
      setMeta(null);
      setError(null);
    }
  }, [open, configId]);

  const loadCustomers = async () => {
    if (!configId) return;

    setLoading(true);
    setError(null);

    try {
      const response = await customer360Api.getCustomers(configId, { limit: 200 });
      if (response.data?.data) {
        setCustomers(response.data.data.customers);
        setMeta(response.data.data.meta);
      }
    } catch (err: any) {
      setError(err.response?.data?.error?.message || t.customer360?.loadCustomersFailed || 'Failed to load customers');
    } finally {
      setLoading(false);
    }
  };

  // Filter customers by search term
  const filteredCustomers = useMemo(() => {
    if (!searchTerm.trim()) return customers;
    const term = searchTerm.toLowerCase();
    return customers.filter(c => c.customerId.toLowerCase().includes(term));
  }, [customers, searchTerm]);

  const handleSelect = () => {
    if (selectedCustomerId) {
      onSelect(selectedCustomerId);
      onClose();
    }
  };

  const handleRowClick = (record: CustomerListItem) => {
    setSelectedCustomerId(record.customerId);
  };

  const handleRowDoubleClick = (record: CustomerListItem) => {
    onSelect(record.customerId);
    onClose();
  };

  const columns: ColumnsType<CustomerListItem> = [
    {
      title: t.customer360?.customerId || 'Customer ID',
      dataIndex: 'customerId',
      key: 'customerId',
      sorter: (a, b) => a.customerId.localeCompare(b.customerId),
      render: (id: string) => (
        <Text strong style={{ color: selectedCustomerId === id ? token.colorPrimary : undefined }}>
          {id}
        </Text>
      ),
    },
    {
      title: t.customer360?.messageCount || 'Messages',
      dataIndex: 'messageCount',
      key: 'messageCount',
      sorter: (a, b) => a.messageCount - b.messageCount,
      defaultSortOrder: 'descend',
      width: 100,
      render: (count: number) => (
        <Space>
          <MessageOutlined style={{ color: '#1890ff' }} />
          <span>{count}</span>
        </Space>
      ),
    },
    {
      title: t.customer360?.platforms || 'Platforms',
      dataIndex: 'platforms',
      key: 'platforms',
      width: 150,
      render: (platforms: string[]) => (
        <Space wrap size={[0, 4]}>
          {platforms.map(p => (
            <Tag key={p} color="blue">{p}</Tag>
          ))}
        </Space>
      ),
    },
    {
      title: t.customer360?.firstSeen || 'First Seen',
      dataIndex: 'firstSeen',
      key: 'firstSeen',
      width: 100,
      render: (month: string) => (
        <Text type="secondary">
          <ClockCircleOutlined style={{ marginRight: 4 }} />
          {month}
        </Text>
      ),
    },
    {
      title: t.customer360?.lastSeen || 'Last Seen',
      dataIndex: 'lastSeen',
      key: 'lastSeen',
      width: 100,
      render: (month: string) => (
        <Text type="secondary">
          <ClockCircleOutlined style={{ marginRight: 4 }} />
          {month}
        </Text>
      ),
    },
  ];

  return (
    <Modal
      title={
        <Space>
          <TeamOutlined />
          <span>{t.customer360?.browseCustomersTitle || 'Browse Available Customers'}</span>
        </Space>
      }
      open={open}
      onCancel={onClose}
      width={900}
      footer={
        <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
          <Button onClick={onClose}>
            {t.common?.cancel || 'Cancel'}
          </Button>
          <Button
            type="primary"
            onClick={handleSelect}
            disabled={!selectedCustomerId}
          >
            {t.customer360?.selectCustomer || 'Select Customer'}
          </Button>
        </Space>
      }
    >
      {/* Search input */}
      <Input
        placeholder={t.customer360?.searchCustomerPlaceholder || 'Search by customer ID...'}
        prefix={<SearchOutlined />}
        value={searchTerm}
        onChange={e => setSearchTerm(e.target.value)}
        style={{ marginBottom: 16 }}
        allowClear
      />

      {/* Stats bar */}
      {meta && !error && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={
            <Space split={<span style={{ color: '#d9d9d9' }}>|</span>}>
              <span>
                {t.customer360?.customersFound || 'Customers found'}: <strong>{meta.totalCustomers}</strong>
              </span>
              <span>
                {t.customer360?.worksheetsQueried || 'Worksheets'}: <strong>{meta.worksheetsQueried.join(', ')}</strong>
              </span>
              <span>
                {t.customer360?.queryTime || 'Query time'}: <strong>{meta.queryTimeMs}ms</strong>
              </span>
            </Space>
          }
        />
      )}

      {/* Error alert */}
      {error && (
        <Alert
          type="error"
          showIcon
          message={error}
          style={{ marginBottom: 16 }}
        />
      )}

      {/* Customer table */}
      <Table
        columns={columns}
        dataSource={filteredCustomers}
        rowKey="customerId"
        loading={loading}
        pagination={{ pageSize: 10, showSizeChanger: false }}
        size="small"
        onRow={(record) => ({
          onClick: () => handleRowClick(record),
          onDoubleClick: () => handleRowDoubleClick(record),
          style: {
            cursor: 'pointer',
            backgroundColor: selectedCustomerId === record.customerId ? token.colorPrimaryBg : undefined,
          },
        })}
        locale={{
          emptyText: (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                loading
                  ? (t.customer360?.loadingCustomers || 'Loading customers...')
                  : (t.customer360?.noCustomersFound || 'No customers found')
              }
            />
          ),
        }}
      />

      {/* Help text */}
      <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 12 }}>
        {t.customer360?.browseCustomersHelp || 'Click to select, double-click to select and close'}
      </Text>
    </Modal>
  );
}
