/**
 * WorkflowSelector Component
 * Dropdown/modal for manual workflow selection
 */

import { useState, useEffect } from 'react';
import {
  Modal,
  Select,
  Input,
  List,
  Avatar,
  Typography,
  Space,
  Tag,
  Empty,
  Spin,
  Button,
  Radio,
} from 'antd';
import {
  RocketOutlined,
  SearchOutlined,
  CheckCircleOutlined,
  DatabaseOutlined,
  RobotOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { workflowApi, type Workflow } from '@/lib/api';

const { Text, Paragraph } = Typography;
const { Search } = Input;

interface WorkflowSelectorProps {
  open: boolean;
  currentWorkflowId?: string;
  onSelect: (workflow: Workflow) => void;
  onCancel: () => void;
  title?: string;
}

export function WorkflowSelector({
  open,
  currentWorkflowId,
  onSelect,
  onCancel,
  title,
}: WorkflowSelectorProps) {
  const { isDark, t, canAccessFeature } = useApp();
  const defaultTitle = t.aiDashboard?.selectWorkflow || 'Select Workflow';
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [filteredWorkflows, setFilteredWorkflows] = useState<Workflow[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [selectedId, setSelectedId] = useState<string | undefined>(currentWorkflowId);

  // Load workflows when modal opens
  useEffect(() => {
    if (open) {
      loadWorkflows();
      setSelectedId(currentWorkflowId);
      setSearchValue('');
    }
  }, [open, currentWorkflowId]);

  // Filter workflows based on search
  useEffect(() => {
    if (!searchValue.trim()) {
      setFilteredWorkflows(workflows);
    } else {
      const search = searchValue.toLowerCase();
      setFilteredWorkflows(
        workflows.filter(
          (w) =>
            w.name.toLowerCase().includes(search) ||
            w.description?.toLowerCase().includes(search)
        )
      );
    }
  }, [workflows, searchValue]);

  const loadWorkflows = async () => {
    if (!canAccessFeature('ai_chat')) return;
    try {
      setLoading(true);
      const response = await workflowApi.getAll();
      if (response.data?.data && Array.isArray(response.data.data)) {
        // Filter to only active workflows
        const activeWorkflows = response.data.data.filter((w: Workflow) => w.isActive);
        setWorkflows(activeWorkflows);
        setFilteredWorkflows(activeWorkflows);
      }
    } catch {
      // 403 or unavailable — show empty workflow list
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = () => {
    const selected = workflows.find((w) => w.id === selectedId);
    if (selected) {
      onSelect(selected);
    }
  };

  const getWorkflowTypeIcon = (type?: string) => {
    switch (type) {
      case 'chatbot':
        return <RobotOutlined />;
      case 'data_analysis':
        return <DatabaseOutlined />;
      default:
        return <RocketOutlined />;
    }
  };

  return (
    <Modal
      title={
        <Space>
          <RocketOutlined />
          <span>{title || defaultTitle}</span>
        </Space>
      }
      open={open}
      onCancel={onCancel}
      onOk={handleSelect}
      okText={t.aiDashboard?.select || 'Select'}
      cancelText={t.common?.cancel || 'Cancel'}
      okButtonProps={{ disabled: !selectedId }}
      width={600}
    >
      {/* Search */}
      <Search
        placeholder={t.aiDashboard?.searchWorkflows || 'Search workflows...'}
        value={searchValue}
        onChange={(e) => setSearchValue(e.target.value)}
        style={{ marginBottom: 16 }}
        allowClear
      />

      {/* Workflow List */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: 48 }}>
          <Spin size="large" />
        </div>
      ) : filteredWorkflows.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            searchValue
              ? (t.aiDashboard?.noWorkflowsMatching || 'No workflows matching "{search}"').replace('{search}', searchValue)
              : (t.aiDashboard?.noWorkflowsAvailable || 'No workflows available')
          }
        />
      ) : (
        <Radio.Group
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          style={{ width: '100%' }}
        >
          <List
            dataSource={filteredWorkflows}
            style={{
              maxHeight: 400,
              overflow: 'auto',
            }}
            renderItem={(workflow) => (
              <List.Item
                style={{
                  padding: '12px 16px',
                  cursor: 'pointer',
                  backgroundColor:
                    selectedId === workflow.id
                      ? isDark
                        ? 'rgba(24, 144, 255, 0.2)'
                        : 'rgba(24, 144, 255, 0.1)'
                      : 'transparent',
                  borderRadius: 8,
                  marginBottom: 8,
                  border: `1px solid ${
                    selectedId === workflow.id
                      ? '#1890ff'
                      : isDark
                      ? '#303030'
                      : '#f0f0f0'
                  }`,
                }}
                onClick={() => setSelectedId(workflow.id)}
              >
                <List.Item.Meta
                  avatar={
                    <Radio value={workflow.id} style={{ marginRight: 8 }}>
                      <Avatar
                        icon={getWorkflowTypeIcon(workflow.type)}
                        style={{
                          backgroundColor:
                            selectedId === workflow.id ? '#1890ff' : '#595959',
                        }}
                      />
                    </Radio>
                  }
                  title={
                    <Space>
                      <Text strong>{workflow.name}</Text>
                      {workflow.id === currentWorkflowId && (
                        <Tag color="green" style={{ margin: 0 }}>
                          <CheckCircleOutlined /> {t.aiDashboard?.current || 'Current'}
                        </Tag>
                      )}
                    </Space>
                  }
                  description={
                    <div>
                      <Text
                        type="secondary"
                        ellipsis
                        style={{ display: 'block', marginBottom: 4 }}
                      >
                        {workflow.description || (t.aiDashboard?.noDescription || 'No description')}
                      </Text>
                      <Space size={4}>
                        {workflow.type && (
                          <Tag style={{ margin: 0, fontSize: 10 }}>
                            {workflow.type}
                          </Tag>
                        )}
                      </Space>
                    </div>
                  }
                />
              </List.Item>
            )}
          />
        </Radio.Group>
      )}
    </Modal>
  );
}

export default WorkflowSelector;
