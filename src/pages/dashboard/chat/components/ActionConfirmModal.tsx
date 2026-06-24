/**
 * ActionConfirmModal Component
 * Confirmation dialog for executing actionable AI proposals
 */

import { useState, useEffect, useCallback } from 'react';
import { Modal, Button, Space, Tag, Typography, Input, Alert, Table, Statistic } from 'antd';
import {
  ExclamationCircleOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CodeOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { useApp } from '@/contexts/AppContext';
import type { ActionProposalResponse, DryRunResultResponse } from '@/lib/api';

const { Text, Title } = Typography;
const { TextArea } = Input;
const { Countdown } = Statistic;

interface ActionConfirmModalProps {
  open: boolean;
  action: ActionProposalResponse | null;
  dryRunResult: DryRunResultResponse | null;
  loading: boolean;
  onDryRun: () => void;
  onExecute: (sql?: string) => void;
  onCancel: () => void;
  onClose: () => void;
}

const severityColors: Record<string, string> = {
  low: 'green',
  medium: 'blue',
  high: 'orange',
  critical: 'red',
};

export function ActionConfirmModal({
  open,
  action,
  dryRunResult,
  loading,
  onDryRun,
  onExecute,
  onCancel,
  onClose,
}: ActionConfirmModalProps) {
  const { isDark, t } = useApp();
  const [editedSql, setEditedSql] = useState('');
  const [sqlModified, setSqlModified] = useState(false);

  // Initialize SQL when action changes
  useEffect(() => {
    if (action?.sqlAction?.sql) {
      setEditedSql(action.sqlAction.sql);
      setSqlModified(false);
    }
  }, [action?.sqlAction?.sql]);

  // Detect SQL modifications
  const handleSqlChange = useCallback((value: string) => {
    setEditedSql(value);
    if (action?.sqlAction?.sql) {
      const normalize = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
      setSqlModified(normalize(value) !== normalize(action.sqlAction.sql));
    }
  }, [action?.sqlAction?.sql]);

  if (!action) return null;

  const isDryRunValid = dryRunResult?.success && action.dryRunExpiresAt && new Date(action.dryRunExpiresAt) > new Date();
  const hasDryRun = action.status === 'dry_run_complete' || action.status === 'approved';

  // Build before/after table columns from snapshot data
  const buildColumns = (snapshot: Record<string, any>[]) => {
    if (!snapshot || snapshot.length === 0) return [];
    return Object.keys(snapshot[0]).map(key => ({
      title: key,
      dataIndex: key,
      key,
      ellipsis: true,
      width: 150,
    }));
  };

  const beforeData = dryRunResult?.beforeSnapshot || [];
  const afterData = dryRunResult?.afterSnapshot || [];
  const columns = buildColumns(beforeData.length > 0 ? beforeData : afterData);

  return (
    <Modal
      open={open}
      title={
        <Space>
          <ExclamationCircleOutlined style={{ color: '#faad14' }} />
          <span>{t?.actionable?.confirmExecute || 'Confirm Action Execution'}</span>
        </Space>
      }
      footer={[
        <Button key="close" onClick={onClose}>
          {t?.common?.close || 'Close'}
        </Button>,
        <Button key="cancel-action" danger onClick={onCancel}>
          {t?.common?.cancel || 'Cancel Action'}
        </Button>,
        sqlModified ? (
          <Button key="re-dryrun" type="primary" ghost onClick={onDryRun} loading={loading}>
            {t?.actionable?.rerunDryRun || 'Re-run Dry Run'}
          </Button>
        ) : !hasDryRun ? (
          <Button key="dryrun" type="primary" ghost onClick={onDryRun} loading={loading}>
            {t?.actionable?.dryRun || 'Dry Run'}
          </Button>
        ) : (
          <Button
            key="execute"
            type="primary"
            onClick={() => onExecute(sqlModified ? editedSql : undefined)}
            loading={loading}
            disabled={!isDryRunValid}
          >
            {t?.actionable?.execute || 'Execute'}
          </Button>
        ),
      ]}
      width={720}
      onCancel={onClose}
    >
      {/* Action Summary */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <Tag color={severityColors[action.severity] || 'default'}>{action.severity.toUpperCase()}</Tag>
          <Tag>{action.actionType === 'sql_write' ? 'SQL Write' : 'Knowledge Update'}</Tag>
          <Tag color={action.status === 'dry_run_complete' ? 'green' : 'default'}>{action.status}</Tag>
        </div>
        <Title level={5} style={{ margin: '4px 0' }}>{action.title}</Title>
        <Text type="secondary">{action.description}</Text>
      </div>

      {/* SQL Editor */}
      {action.sqlAction && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <CodeOutlined />
            <Text strong>{t?.actionable?.sqlStatement || 'SQL Statement'}</Text>
            {action.sqlAction.targetTable && (
              <Tag style={{ fontSize: 10 }}>Table: {action.sqlAction.targetTable}</Tag>
            )}
          </div>

          <TextArea
            value={editedSql}
            onChange={(e) => handleSqlChange(e.target.value)}
            autoSize={{ minRows: 3, maxRows: 10 }}
            style={{
              fontFamily: 'monospace',
              fontSize: 12,
              backgroundColor: isDark ? '#1a1a1a' : '#fafafa',
            }}
          />

          {sqlModified && (
            <Alert
              type="warning"
              showIcon
              icon={<WarningOutlined />}
              message={t?.actionable?.sqlModifiedWarning || 'SQL has been modified. You must run a new Dry Run before executing.'}
              style={{ marginTop: 8 }}
            />
          )}
        </div>
      )}

      {/* Dry-Run Results */}
      {dryRunResult && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <Space>
              {dryRunResult.success ? (
                <CheckCircleOutlined style={{ color: '#52c41a' }} />
              ) : (
                <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />
              )}
              <Text strong>{t?.actionable?.dryRunResults || 'Dry Run Results'}</Text>
            </Space>
            <Tag color={dryRunResult.success ? 'green' : 'red'}>
              {dryRunResult.affectedRows} {t?.actionable?.rowsAffected || 'rows affected'}
            </Tag>
            {action.dryRunExpiresAt && (
              <Space size={4}>
                <ClockCircleOutlined style={{ fontSize: 12, color: '#999' }} />
                <Countdown
                  value={new Date(action.dryRunExpiresAt).getTime()}
                  format="mm:ss"
                  valueStyle={{ fontSize: 12, color: '#999' }}
                />
              </Space>
            )}
          </div>

          {dryRunResult.error && (
            <Alert type="error" message={dryRunResult.error} style={{ marginBottom: 8 }} />
          )}

          {/* Before snapshot */}
          {beforeData.length > 0 && (
            <div style={{ marginBottom: 8 }}>
              <Text type="secondary" style={{ fontSize: 11 }}>{t?.actionable?.beforeState || 'Before'}:</Text>
              <Table
                dataSource={beforeData.map((row, i) => ({ ...row, _key: i }))}
                columns={columns}
                size="small"
                pagination={false}
                scroll={{ x: 'max-content' }}
                rowKey="_key"
                style={{ marginTop: 4 }}
              />
            </div>
          )}

          {/* After snapshot */}
          {afterData.length > 0 && (
            <div>
              <Text type="secondary" style={{ fontSize: 11 }}>{t?.actionable?.afterState || 'After'}:</Text>
              <Table
                dataSource={afterData.map((row, i) => ({ ...row, _key: i }))}
                columns={columns}
                size="small"
                pagination={false}
                scroll={{ x: 'max-content' }}
                rowKey="_key"
                style={{ marginTop: 4 }}
              />
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

export default ActionConfirmModal;
