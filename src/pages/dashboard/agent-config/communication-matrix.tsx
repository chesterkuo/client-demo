import { useState, useEffect, useCallback } from 'react';
import { Button, Checkbox, Space, Spin, Table, Typography, Popconfirm, App, Tag, Empty } from 'antd';
import type { TableProps } from 'antd';
import { LinkOutlined, DisconnectOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { agentCommunicationApi } from '@/lib/api';

const { Title, Text } = Typography;

interface AgentInfo {
  id: string;
  name: string;
  type: string;
}

interface TargetCell {
  agent: AgentInfo;
  ruleId: string | null;
  isActive: boolean;
  hasRule: boolean;
}

interface MatrixRow {
  agent: AgentInfo;
  targets: TargetCell[];
}

interface MatrixData {
  agents: AgentInfo[];
  matrix: MatrixRow[];
}

export default function CommunicationMatrix() {
  const { t, isDark } = useApp();
  const ac = t?.agentComm;
  const { message: messageApi } = App.useApp();

  const [matrix, setMatrix] = useState<MatrixData | null>(null);
  const [loading, setLoading] = useState(true);
  const [togglingCell, setTogglingCell] = useState<string | null>(null);
  const [allToAllLoading, setAllToAllLoading] = useState(false);
  const [clearAllLoading, setClearAllLoading] = useState(false);

  const loadMatrix = useCallback(async () => {
    setLoading(true);
    try {
      const res = await agentCommunicationApi.getMatrix();
      const data = res.data?.data || res.data;
      setMatrix(data);
    } catch {
      // silently fail
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadMatrix();
  }, [loadMatrix]);

  const handleCellToggle = async (fromId: string, toId: string, existingRuleId: string | null) => {
    const cellKey = `${fromId}-${toId}`;
    setTogglingCell(cellKey);
    try {
      if (existingRuleId) {
        await agentCommunicationApi.deleteRule(existingRuleId);
        messageApi.success(ac?.ruleDeleted || 'Communication rule removed');
      } else {
        await agentCommunicationApi.createRule(fromId, toId);
        messageApi.success(ac?.ruleCreated || 'Communication rule created');
      }
      await loadMatrix();
    } catch {
      // silently fail
    }
    setTogglingCell(null);
  };

  const handleAllToAll = async () => {
    if (!matrix?.agents?.length) return;
    setAllToAllLoading(true);
    try {
      const agentIds = matrix.agents.map((a) => a.id);
      await agentCommunicationApi.createBidirectional(agentIds);
      messageApi.success(ac?.batchCreated || 'Batch rules created');
      await loadMatrix();
    } catch {
      // silently fail
    }
    setAllToAllLoading(false);
  };

  const handleClearAll = async () => {
    setClearAllLoading(true);
    try {
      const rulesRes = await agentCommunicationApi.getRules();
      const rules = rulesRes.data?.data || rulesRes.data || [];
      await Promise.all(rules.map((r: any) => agentCommunicationApi.deleteRule(r.id)));
      messageApi.success(ac?.batchCleared || 'All rules cleared');
      await loadMatrix();
    } catch {
      // silently fail
    }
    setClearAllLoading(false);
  };

  if (loading) {
    return (
      <div
        style={{
          background: isDark ? 'rgba(255,255,255,0.04)' : '#fff',
          borderRadius: 8,
          padding: '40px 24px',
          textAlign: 'center',
          border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid #f0f0f0',
        }}
      >
        <Spin size="default" />
      </div>
    );
  }

  const agents = matrix?.agents || [];
  const matrixRows = matrix?.matrix || [];

  if (agents.length === 0) {
    return (
      <div
        style={{
          background: isDark ? 'rgba(255,255,255,0.04)' : '#fff',
          borderRadius: 8,
          padding: '40px 24px',
          border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid #f0f0f0',
        }}
      >
        <div style={{ marginBottom: 16 }}>
          <Title level={5} style={{ margin: 0 }}>
            <LinkOutlined style={{ marginRight: 8 }} />
            {ac?.title || 'Communication Matrix'}
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            {ac?.subtitle || 'Configure which agents can communicate with each other'}
          </Text>
        </div>
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={ac?.noAgents || 'No agents configured. Create agents first.'}
        />
      </div>
    );
  }

  // Build columns: first column is row-header (From agent), then one column per agent (To)
  const columns: TableProps<MatrixRow>['columns'] = [
    {
      title: ac?.from || 'From',
      key: 'agent',
      fixed: 'left',
      width: 160,
      render: (_: any, record: MatrixRow) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Tag
            color={record.agent.type === 'master' ? 'purple' : 'blue'}
            style={{ margin: 0, fontSize: 11 }}
          >
            {record.agent.type === 'master'
              ? t?.agentConfig?.master || 'Master'
              : t?.agentConfig?.child || 'Child'}
          </Tag>
          <Text style={{ fontSize: 13, fontWeight: 500 }}>{record.agent.name}</Text>
        </div>
      ),
    },
    ...agents.map((toAgent) => ({
      title: () => (
        <div style={{ textAlign: 'center' as const }}>
          <div>
            <Tag
              color={toAgent.type === 'master' ? 'purple' : 'blue'}
              style={{ margin: '0 0 2px 0', fontSize: 11 }}
            >
              {toAgent.type === 'master'
                ? t?.agentConfig?.master || 'Master'
                : t?.agentConfig?.child || 'Child'}
            </Tag>
          </div>
          <div style={{ fontSize: 12, fontWeight: 500 }}>{toAgent.name}</div>
        </div>
      ),
      key: toAgent.id,
      width: 120,
      align: 'center' as const,
      render: (_: any, record: MatrixRow) => {
        const isSelf = record.agent.id === toAgent.id;
        if (isSelf) {
          return (
            <div
              style={{
                width: 20,
                height: 20,
                margin: '0 auto',
                background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                borderRadius: 3,
              }}
            />
          );
        }

        const target = record.targets.find((tgt) => tgt.agent.id === toAgent.id);
        const hasRule = target?.hasRule ?? false;
        const ruleId = target?.ruleId ?? null;
        const cellKey = `${record.agent.id}-${toAgent.id}`;
        const isToggling = togglingCell === cellKey;

        return (
          <Checkbox
            checked={hasRule}
            disabled={isToggling}
            onChange={() => handleCellToggle(record.agent.id, toAgent.id, ruleId)}
          />
        );
      },
    })),
  ];

  return (
    <div
      className="b2b-table-container"
      style={{
        borderRadius: 8,
      }}
    >
      {/* Header */}
      <div style={{ padding: '16px 24px 0' }}>
        <div style={{ marginBottom: 12 }}>
          <Title level={5} style={{ margin: 0 }}>
            <LinkOutlined style={{ marginRight: 8 }} />
            {ac?.title || 'Communication Matrix'}
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            {ac?.subtitle || 'Configure which agents can communicate with each other'}
          </Text>
        </div>

        {/* Quick Actions */}
        <Space style={{ marginBottom: 12 }}>
          <Button
            type="primary"
            size="small"
            icon={<LinkOutlined />}
            loading={allToAllLoading}
            onClick={handleAllToAll}
          >
            {ac?.allToAll || 'All ↔ All'}
          </Button>
          <Popconfirm
            title={ac?.clearConfirm || 'Remove all communication rules?'}
            onConfirm={handleClearAll}
            okText={t?.common?.yes || 'Yes'}
            cancelText={t?.common?.no || 'No'}
            okButtonProps={{ danger: true }}
          >
            <Button
              size="small"
              danger
              icon={<DisconnectOutlined />}
              loading={clearAllLoading}
            >
              {ac?.clearAll || 'Clear All'}
            </Button>
          </Popconfirm>
        </Space>
      </div>

      {/* Matrix Table */}
      <div style={{ overflowX: 'auto' }}>
        <Table<MatrixRow>
          className="b2b-table"
          columns={columns}
          dataSource={matrixRows}
          rowKey={(record) => record.agent.id}
          pagination={false}
          scroll={{ x: 'max-content' }}
          size="small"
        />
      </div>

      {/* Footer */}
      <div className="b2b-table-footer">
        <div className="b2b-table-footer-info">
          {agents.length} {t?.agentConfig?.title || 'Agents'}
        </div>
      </div>
    </div>
  );
}
