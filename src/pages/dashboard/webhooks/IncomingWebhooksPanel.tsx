import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Collapse,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import type { TableProps } from 'antd';
import {
  CopyOutlined,
  EditOutlined,
  HistoryOutlined,
  KeyOutlined,
  PlusOutlined,
  ReloadOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import {
  incomingWebhookApi,
  adminTenantsApi,
  type CreateIncomingWebhookPayload,
  type IncomingWebhookConfig,
  type IncomingWebhookDatabaseGrant,
  type IncomingWebhookDeliveryLog,
  type IncomingWebhookGrantImpact,
  type UpdateIncomingWebhookPayload,
} from '@/lib/api';
import dayjs from 'dayjs';

const { Text, Paragraph } = Typography;
const { TextArea } = Input;

interface IncomingEventColumnSchema {
  name: string;
  type: string;
  required?: boolean;
}

interface IncomingEventSchemaEntry {
  eventType: string;
  tableName: string;
  columns: IncomingEventColumnSchema[];
}

interface OrderingKeyCandidate {
  name: string;
  type: string;
  requiredInAllEvents: boolean;
}

function getSchemaEvents(schema: unknown): IncomingEventSchemaEntry[] {
  if (!schema || typeof schema !== 'object') return [];
  const events = (schema as { events?: unknown }).events;
  if (!Array.isArray(events)) return [];

  return events
    .filter((event): event is IncomingEventSchemaEntry => {
      if (!event || typeof event !== 'object') return false;
      const item = event as Partial<IncomingEventSchemaEntry>;
      return typeof item.eventType === 'string'
        && typeof item.tableName === 'string'
        && Array.isArray(item.columns);
    })
    .map((event) => ({
      eventType: event.eventType,
      tableName: event.tableName,
      columns: event.columns.filter((column): column is IncomingEventColumnSchema => (
        Boolean(column)
        && typeof column === 'object'
        && typeof (column as IncomingEventColumnSchema).name === 'string'
        && typeof (column as IncomingEventColumnSchema).type === 'string'
      )),
    }));
}

function parseSchemaJsonOrFallback(value: unknown, fallback: unknown): unknown {
  if (typeof value !== 'string' || !value.trim()) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function getOrderingKeyCandidates(schema: unknown): OrderingKeyCandidate[] {
  const events = getSchemaEvents(schema);
  if (events.length === 0) return [];
  const allowedTypes = new Set(['text', 'integer', 'bigint']);
  const [firstEvent, ...restEvents] = events;

  return firstEvent.columns
    .filter((column) => allowedTypes.has(column.type))
    .filter((column) => restEvents.every((event) => {
      const match = event.columns.find((item) => item.name === column.name);
      return Boolean(match && match.type === column.type && allowedTypes.has(match.type));
    }))
    .map((column) => ({
      name: column.name,
      type: column.type,
      requiredInAllEvents: events.every((event) => (
        event.columns.find((item) => item.name === column.name)?.required === true
      )),
    }));
}

function sampleValueForColumn(column: IncomingEventColumnSchema): unknown {
  const name = column.name.toLowerCase();
  if (name.includes('player')) return 'player_001';
  if (name.includes('order')) return 'order_001';
  if (name.includes('session')) return 'session_001';
  if (name.includes('guild')) return name.includes('name') ? 'Alpha Guild' : 'guild_001';
  if (name.includes('boss')) return name.includes('name') ? 'Ancient Dragon' : 'boss_001';
  if (name.includes('currency')) return 'TWD';
  if (name.includes('rarity')) return 'SSR';
  if (name.includes('country')) return 'TW';
  if (name.includes('platform')) return 'ios';
  if (name.includes('method')) return 'credit_card';
  if (name.includes('result')) return 'success';
  if (name.includes('duration')) return 180;
  if (name.includes('amount')) return 100;
  if (name.includes('level_before')) return 9;
  if (name.includes('level_after')) return 10;

  if (column.type === 'integer' || column.type === 'bigint') return 1;
  if (column.type === 'numeric') return 100;
  if (column.type === 'boolean') return true;
  if (column.type === 'timestamptz') return '2026-04-28T05:40:00.000Z';
  if (column.type === 'jsonb') return { sample: true };
  return `${column.name}_value`;
}

function buildPayloadExample(event: IncomingEventSchemaEntry): string {
  const data = event.columns.reduce<Record<string, unknown>>((acc, column) => {
    acc[column.name] = sampleValueForColumn(column);
    return acc;
  }, {});

  return JSON.stringify({
    event_id: `evt_${event.eventType.replace(/[^a-z0-9]+/gi, '_')}_001`,
    event_type: event.eventType,
    occurred_at: '2026-04-28T05:40:00.000Z',
    data,
  }, null, 2);
}

export default function IncomingWebhooksPanel() {
  const { t } = useApp();
  const [configs, setConfigs] = useState<IncomingWebhookConfig[]>([]);
  const [tenants, setTenants] = useState<Array<{ id: string; name?: string | null }>>([]);
  const [loading, setLoading] = useState(false);

  function statusColor(status?: string) {
    if (status === 'ready') return 'green';
    if (status === 'failed') return 'red';
    if (status === 'pending') return 'gold';
    return 'default';
  }

  function statusLabel(status?: string) {
    if (status === 'ready') return t.webhooks.incoming.statusReady;
    if (status === 'failed') return t.webhooks.incoming.statusFailed;
    if (status === 'pending') return t.webhooks.incoming.statusPending;
    return t.webhooks.incoming.statusUnknown;
  }

  function splitLines(value?: string): string[] | undefined {
    const lines = value?.split('\n').map((line) => line.trim()).filter(Boolean);
    return lines && lines.length > 0 ? lines : undefined;
  }
  const [modalVisible, setModalVisible] = useState(false);
  const [editingConfig, setEditingConfig] = useState<IncomingWebhookConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [logsVisible, setLogsVisible] = useState(false);
  const [logsLoading, setLogsLoading] = useState(false);
  const [selected, setSelected] = useState<IncomingWebhookConfig | null>(null);
  const [logs, setLogs] = useState<IncomingWebhookDeliveryLog[]>([]);
  const [payloadExamplesVisible, setPayloadExamplesVisible] = useState(false);
  const [grantsVisible, setGrantsVisible] = useState(false);
  const [grantsLoading, setGrantsLoading] = useState(false);
  const [grantSaving, setGrantSaving] = useState(false);
  const [grants, setGrants] = useState<IncomingWebhookDatabaseGrant[]>([]);
  const [grantTenantId, setGrantTenantId] = useState<string | undefined>();
  const [defaultSchema, setDefaultSchema] = useState<any>(null);
  const [secretsModalVisible, setSecretsModalVisible] = useState(false);
  const [createdSecrets, setCreatedSecrets] = useState<{ apiKey?: string; hmacSecret?: string } | null>(null);
  const [form] = Form.useForm();
  const eventSchemaJson = Form.useWatch('eventSchemaJson', form);
  const orderingMode = Form.useWatch('orderingMode', form);
  const orderingSchema = useMemo(
    () => parseSchemaJsonOrFallback(eventSchemaJson, editingConfig?.eventSchema ?? defaultSchema),
    [eventSchemaJson, editingConfig?.eventSchema, defaultSchema],
  );
  const orderingKeyCandidates = useMemo(() => getOrderingKeyCandidates(orderingSchema), [orderingSchema]);

  const fetchConfigs = async () => {
    setLoading(true);
    try {
      const [configsRes, schemaRes, tenantsRes] = await Promise.all([
        incomingWebhookApi.getAll(),
        incomingWebhookApi.getDefaultSchema(),
        adminTenantsApi.list(),
      ]);
      setConfigs(configsRes.data.data || []);
      setDefaultSchema(schemaRes.data.data);
      const tenantRows = tenantsRes.data?.data?.tenants ?? tenantsRes.data?.tenants ?? [];
      setTenants(Array.isArray(tenantRows) ? tenantRows : []);
    } catch (error: any) {
      message.error(error.response?.data?.error?.message || t.webhooks.incoming.loadFailed);
    } finally {
      setLoading(false);
    }
  };

  function renderSyncStatus(record: IncomingWebhookConfig) {
    const syncStatus = record.syncStatus;
    if (!syncStatus) return <Text type="secondary">-</Text>;

    return (
      <Space direction="vertical" size={0}>
        <Text style={{ fontSize: 12 }}>Queue: {syncStatus.queueDepth}</Text>
        <Text type="secondary" style={{ fontSize: 12 }}>
          Last: {syncStatus.lastSyncAt ? dayjs(syncStatus.lastSyncAt).format('YYYY-MM-DD HH:mm:ss') : '-'}
        </Text>
        <Text type="secondary" style={{ fontSize: 12 }}>
          Next: {syncStatus.nextSyncEstimate ? dayjs(syncStatus.nextSyncEstimate).format('YYYY-MM-DD HH:mm:ss') : '-'}
        </Text>
      </Space>
    );
  }

  function renderEngineerModeGuide(record: IncomingWebhookConfig) {
    const grantedTenants = record.grantedTenants ?? [];

    return (
      <div style={{ marginBottom: 16 }}>
        <Collapse
          ghost
          items={[
            {
              key: 'workflow-wiring-guide',
              label: (
                <Space size="small">
                  <Text strong>{t.webhooks.incoming.engineerModeGuideTitle}</Text>
                  <Text type="secondary">{record.schemaName}</Text>
                </Space>
              ),
              children: (
                <Alert
                  type="info"
                  showIcon
                  message={t.webhooks.incoming.engineerModeGuideIntro}
                  description={(
                    <Space direction="vertical" size={4} style={{ width: '100%' }}>
                      <Text>
                        {t.webhooks.incoming.engineerModeGuideSchemaLabel} <Text code>{record.schemaName}</Text>
                      </Text>
                      <Text>
                        {t.webhooks.incoming.engineerModeGuideConnectionLabel} <Text code>{record.databaseConnectionId ?? '-'}</Text>
                      </Text>
                      {grantedTenants.length > 0 ? (
                        <Text>
                          {t.webhooks.incoming.engineerModeGuideGrantedTenants} {grantedTenants.map((tenant) => tenant.name || tenant.id).join(', ')}
                        </Text>
                      ) : null}
                      <Text>{t.webhooks.incoming.engineerModeGuideStep1}</Text>
                      <Text>{t.webhooks.incoming.engineerModeGuideStep2}</Text>
                      <Text>{t.webhooks.incoming.engineerModeGuideStep3}</Text>
                    </Space>
                  )}
                />
              ),
            },
          ]}
        />
      </div>
    );
  }

  useEffect(() => {
    void fetchConfigs();
  }, []);

  const openCreate = () => {
    setEditingConfig(null);
    form.resetFields();
    form.setFieldsValue({
      authType: 'api_key',
      isEnabled: true,
      rateLimitPerMinute: 600,
      queueMaxDepth: 10000,
      maxBodyBytes: 262144,
      syncIntervalMinutes: 10,
      syncBatchSize: 1000,
      orderingMode: 'none',
      orderingKey: null,
      orderingShardCount: 16,
    });
    setModalVisible(true);
  };

  const openEdit = (record: IncomingWebhookConfig) => {
    setEditingConfig(record);
    form.resetFields();
    form.setFieldsValue({
      authType: record.authType,
      isEnabled: record.isEnabled,
      incomingPath: record.incomingPath,
      name: record.name,
      description: record.description,
      ipAllowlist: Array.isArray(record.ipAllowlist) ? record.ipAllowlist.join('\n') : undefined,
      hmacHeaderName: record.hmacHeaderName ?? 'x-signature',
      hmacTimestampHeader: record.hmacTimestampHeader ?? 'x-timestamp',
      hmacToleranceSec: record.hmacToleranceSec ?? 300,
      eventSchemaJson: record.eventSchema ? JSON.stringify(record.eventSchema, null, 2) : undefined,
      rateLimitPerMinute: record.rateLimitPerMinute,
      queueMaxDepth: record.queueMaxDepth,
      maxBodyBytes: record.maxBodyBytes,
      syncIntervalMinutes: record.syncIntervalMinutes ?? 10,
      syncBatchSize: record.syncBatchSize ?? 1000,
      orderingMode: record.orderingMode ?? 'none',
      orderingKey: record.orderingKey ?? null,
      orderingShardCount: record.orderingShardCount ?? 16,
    });
    setModalVisible(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      const payload: CreateIncomingWebhookPayload | UpdateIncomingWebhookPayload = editingConfig
        ? {
          authType: values.authType !== editingConfig.authType ? values.authType : undefined,
          ipAllowlist: splitLines(values.ipAllowlist) ?? null,
          isEnabled: values.isEnabled,
          hmacHeaderName: values.hmacHeaderName || undefined,
          hmacTimestampHeader: values.hmacTimestampHeader || undefined,
          hmacToleranceSec: values.hmacToleranceSec,
          syncIntervalMinutes: values.syncIntervalMinutes,
          syncBatchSize: values.syncBatchSize,
          orderingMode: values.orderingMode,
          orderingKey: values.orderingMode === 'entity' ? values.orderingKey : null,
          orderingShardCount: values.orderingShardCount,
        }
        : {
          name: values.name,
          description: values.description || undefined,
          incomingPath: values.incomingPath,
          authType: values.authType,
          ipAllowlist: splitLines(values.ipAllowlist),
          isEnabled: values.isEnabled,
          rateLimitPerMinute: values.rateLimitPerMinute,
          queueMaxDepth: values.queueMaxDepth,
          maxBodyBytes: values.maxBodyBytes,
          syncIntervalMinutes: values.syncIntervalMinutes,
          syncBatchSize: values.syncBatchSize,
          orderingMode: values.orderingMode,
          orderingKey: values.orderingMode === 'entity' ? values.orderingKey : null,
          orderingShardCount: values.orderingShardCount,
        };
      if (values.eventSchemaJson) {
        payload.eventSchema = JSON.parse(values.eventSchemaJson);
      }
      const response = editingConfig
        ? await incomingWebhookApi.update(editingConfig.id, payload as UpdateIncomingWebhookPayload)
        : await incomingWebhookApi.create(payload as CreateIncomingWebhookPayload);
      const config = response.data.data;
      
      message.success(editingConfig ? t.webhooks.incoming.updated : t.webhooks.incoming.created);
      setModalVisible(false);
      setEditingConfig(null);
      
      if (config.apiKey || config.hmacSecret) {
        setCreatedSecrets({ apiKey: config.apiKey, hmacSecret: config.hmacSecret });
        setSecretsModalVisible(true);
      }
      
      await fetchConfigs();
    } catch (error: any) {
      if (error instanceof SyntaxError) {
        message.error(t.webhooks.incoming.schemaJsonError);
        return;
      }
      if (!error?.errorFields) {
        message.error(error.response?.data?.error?.message || t.webhooks.incoming.saveFailed);
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleEnabled = async (record: IncomingWebhookConfig) => {
    try {
      await incomingWebhookApi.update(record.id, { isEnabled: !record.isEnabled });
      message.success(record.isEnabled ? t.webhooks.incoming.disabled : t.webhooks.incoming.enabled);
      await fetchConfigs();
    } catch (error: any) {
      message.error(error.response?.data?.error?.message || t.webhooks.updated);
    }
  };

  const copyUrl = async (record: IncomingWebhookConfig) => {
    const origin = window.location.origin.replace(/:\d+$/, ':3010');
    await navigator.clipboard.writeText(`${origin}/webhooks/incoming/${record.incomingPath}`);
    message.success(t.webhooks.incoming.urlCopied);
  };

  const openLogs = async (record: IncomingWebhookConfig) => {
    setSelected(record);
    setLogsVisible(true);
    setLogsLoading(true);
    try {
      const response = await incomingWebhookApi.getLogs(record.id);
      setLogs(response.data.data || []);
    } catch (error: any) {
      message.error(error.response?.data?.error?.message || t.webhooks.incoming.logs);
    } finally {
      setLogsLoading(false);
    }
  };

  const openPayloadExamples = (record: IncomingWebhookConfig) => {
    setSelected(record);
    setPayloadExamplesVisible(true);
  };

  const openGrants = async (record: IncomingWebhookConfig) => {
    setSelected(record);
    setGrantTenantId(undefined);
    setGrantsVisible(true);
    setGrantsLoading(true);
    try {
      const response = await incomingWebhookApi.listGrants(record.id);
      setGrants(response.data.data || []);
    } catch (error: any) {
      message.error(error.response?.data?.error?.message || t.webhooks.incoming.grantsLoadFailed);
    } finally {
      setGrantsLoading(false);
    }
  };

  const addGrant = async () => {
    if (!selected || !grantTenantId) return;
    setGrantSaving(true);
    try {
      const response = await incomingWebhookApi.addGrant(selected.id, grantTenantId);
      setGrants(response.data.data || []);
      setGrantTenantId(undefined);
      await fetchConfigs();
      message.success(t.webhooks.incoming.grantsAddSuccess);
    } catch (error: any) {
      message.error(error.response?.data?.error?.message || t.webhooks.incoming.grantsAddFailed);
    } finally {
      setGrantSaving(false);
    }
  };

  const removeGrant = async (tenantId: string) => {
    if (!selected) return;
    setGrantSaving(true);
    try {
      const response = await incomingWebhookApi.removeGrant(selected.id, tenantId);
      setGrants(response.data.data || []);
      await fetchConfigs();
      message.success(t.webhooks.incoming.grantsRemoveSuccess);
    } catch (error: any) {
      message.error(error.response?.data?.error?.message || t.webhooks.incoming.grantsRemoveFailed);
    } finally {
      setGrantSaving(false);
    }
  };

  const confirmRemoveGrant = async (grant: IncomingWebhookDatabaseGrant) => {
    if (!selected) return;
    setGrantSaving(true);
    try {
      const response = await incomingWebhookApi.getGrantImpact(selected.id, grant.id);
      const impact = response.data.data;
      Modal.confirm({
        title: impact.affectedCount > 0
          ? t.webhooks.incoming.grantsImpactTitleDanger
          : t.webhooks.incoming.grantsImpactTitle,
        okText: t.webhooks.incoming.grantsRemove,
        okButtonProps: { danger: true },
        cancelText: t.common.cancel,
        content: renderGrantImpact(grant, impact),
        onOk: async () => {
          await removeGrant(grant.id);
        },
      });
    } catch (error: any) {
      message.error(error.response?.data?.error?.message || t.webhooks.incoming.grantsImpactInspectFailed);
    } finally {
      setGrantSaving(false);
    }
  };

  const runDryTest = async (record: IncomingWebhookConfig) => {
    try {
      const response = await incomingWebhookApi.test(record.id);
      message.success(t.webhooks.incoming.acceptedEventTypes.replace('{count}', String(response.data.data.acceptedEventTypes.length)));
    } catch (error: any) {
      message.error(error.response?.data?.error?.message || t.webhooks.incoming.testFailed);
    }
  };

  const copyPayloadExample = async (payload: string) => {
    await navigator.clipboard.writeText(payload);
    message.success(t.webhooks.incoming.payloadCopied);
  };

  const renderPayloadExamples = (record: IncomingWebhookConfig) => {
    const events = getSchemaEvents(record.eventSchema);
    if (events.length === 0) {
      return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t.webhooks.incoming.noPayloadExamples} />;
    }

    return (
      <Space direction="vertical" size="small" style={{ width: '100%' }}>
        <Text type="secondary">{t.webhooks.incoming.eventPayloadExampleHelp}</Text>
        <Collapse
          size="small"
          items={events.map((event) => {
            const payload = buildPayloadExample(event);
            return {
              key: event.eventType,
              label: (
                <Space wrap>
                  <Text code>{event.eventType}</Text>
                  <Tag>{event.tableName}</Tag>
                </Space>
              ),
              children: (
                <Space direction="vertical" size="small" style={{ width: '100%' }}>
                  <Button
                    size="small"
                    icon={<CopyOutlined />}
                    onClick={() => void copyPayloadExample(payload)}
                  >
                    {t.webhooks.incoming.copyPayloadExample}
                  </Button>
                  <pre style={{
                    margin: 0,
                    padding: 12,
                    overflowX: 'auto',
                    background: '#f6f8fa',
                    color: '#1f2937',
                    border: '1px solid #d9dee7',
                    borderRadius: 6,
                    fontSize: 12,
                    lineHeight: 1.5,
                  }}>
                    {payload}
                  </pre>
                </Space>
              ),
            };
          })}
        />
      </Space>
    );
  };

  const renderGrantImpact = (grant: IncomingWebhookDatabaseGrant, impact: IncomingWebhookGrantImpact) => (
    <Space direction="vertical" size="small" style={{ width: '100%' }}>
      <Text>
        {t.webhooks.incoming.grantsImpactRevokeForTenant.replace('{tenant}', grant.name || grant.id)}
      </Text>
      {impact.affectedCount > 0 ? (
        <>
          <Text type="danger">
            {t.webhooks.incoming.grantsImpactAffectedSummary.replace('{count}', String(impact.affectedCount))}
          </Text>
          <Space direction="vertical" size={4} style={{ width: '100%' }}>
            {impact.workflows.map((workflow) => (
              <Space key={workflow.id} size="small" wrap>
                <Text strong>{workflow.name}</Text>
                <Text code>{workflow.id}</Text>
                <Tag color={workflow.isActive === false ? 'default' : 'blue'}>
                  {workflow.isActive === false
                    ? t.webhooks.incoming.grantsImpactInactive
                    : t.webhooks.incoming.grantsImpactActive}
                </Tag>
              </Space>
            ))}
          </Space>
        </>
      ) : (
        <Text type="secondary">{t.webhooks.incoming.grantsImpactNoWorkflows}</Text>
      )}
    </Space>
  );

  const columns: TableProps<IncomingWebhookConfig>['columns'] = [
    {
      title: t.webhooks.incoming.name,
      dataIndex: 'name',
      key: 'name',
      render: (name, record) => (
        <Space direction="vertical" size={0}>
          <Text strong>{name}</Text>
          <Text type="secondary" style={{ fontSize: 12 }}>{record.incomingPath}</Text>
        </Space>
      ),
    },
    {
      title: t.webhooks.incoming.colDatabase,
      dataIndex: 'schemaName',
      key: 'schemaName',
      ellipsis: true,
      render: (schemaName, record) => (
        <Space direction="vertical" size={0}>
          <Text code>{schemaName}</Text>
          {record.databaseConnectionId ? <Text type="secondary" style={{ fontSize: 12 }}>{record.databaseConnectionId}</Text> : null}
        </Space>
      ),
    },
    {
      title: t.webhooks.incoming.colGrantedTenants,
      dataIndex: 'grantedTenants',
      key: 'grantedTenants',
      render: (_, record) => {
        const granted = record.grantedTenants ?? [];
        if (granted.length === 0) return <Text type="secondary">-</Text>;
        return (
          <Space size={[4, 4]} wrap>
            {granted.map((tenant) => (
              <Tag key={tenant.id}>{tenant.name || tenant.id}</Tag>
            ))}
          </Space>
        );
      },
    },
    {
      title: t.webhooks.incoming.colAuth,
      dataIndex: 'authType',
      key: 'authType',
      render: (authType, record) => (
        <Space>
          <Tag>{authType}</Tag>
          {record.hasApiKey ? <KeyOutlined /> : null}
        </Space>
      ),
    },
    {
      title: t.webhooks.incoming.colOrdering,
      dataIndex: 'orderingMode',
      key: 'orderingMode',
      render: (mode, record) => (
        <Space direction="vertical" size={0}>
          <Tag>{mode ?? 'none'}</Tag>
          {mode === 'entity' && record.orderingKey ? <Text type="secondary" style={{ fontSize: 12 }}>{record.orderingKey}</Text> : null}
        </Space>
      ),
    },
    {
      title: t.common.status,
      dataIndex: 'provisioningStatus',
      key: 'provisioningStatus',
      render: (status) => <Tag color={statusColor(status)}>{statusLabel(status)}</Tag>,
    },
    {
      title: 'Sync',
      key: 'syncStatus',
      width: 220,
      render: (_, record) => renderSyncStatus(record),
    },
    {
      title: t.webhooks.incoming.isEnabled,
      dataIndex: 'isEnabled',
      key: 'isEnabled',
      render: (_, record) => <Switch checked={record.isEnabled} onChange={() => void toggleEnabled(record)} />,
    },
    {
      title: t.common.actions,
      key: 'actions',
      width: 240,
      fixed: 'right',
      render: (_, record) => (
        <Space size={4} wrap={false}>
          <Tooltip title={t.webhooks.incoming.copyUrl}>
            <Button icon={<CopyOutlined />} onClick={() => void copyUrl(record)} />
          </Tooltip>
          <Tooltip title={t.webhooks.incoming.edit}>
            <Button icon={<EditOutlined />} onClick={() => openEdit(record)} />
          </Tooltip>
          <Tooltip title={t.webhooks.incoming.manageGrants}>
            <Button icon={<PlusOutlined />} onClick={() => void openGrants(record)} />
          </Tooltip>
          <Tooltip title={t.webhooks.incoming.eventPayloadExamples}>
            <Button
              icon={<KeyOutlined />}
              disabled={getSchemaEvents(record.eventSchema).length === 0}
              onClick={() => openPayloadExamples(record)}
            />
          </Tooltip>
          <Tooltip title={t.webhooks.incoming.dryTest}>
            <Button icon={<ThunderboltOutlined />} onClick={() => void runDryTest(record)} />
          </Tooltip>
          <Tooltip title={t.webhooks.incoming.logs}>
            <Button icon={<HistoryOutlined />} onClick={() => void openLogs(record)} />
          </Tooltip>
        </Space>
      ),
    },
  ];

  const logColumns: TableProps<IncomingWebhookDeliveryLog>['columns'] = [
    { title: t.webhooks.incoming.logReceived, dataIndex: 'receivedAt', key: 'receivedAt', render: (value) => dayjs(value).format('YYYY-MM-DD HH:mm:ss') },
    { title: t.webhooks.incoming.logStatus, dataIndex: 'status', key: 'status', render: (value) => <Tag>{value}</Tag> },
    { title: t.webhooks.incoming.logEventType, dataIndex: 'eventType', key: 'eventType' },
    { title: t.webhooks.incoming.logHttp, dataIndex: 'httpStatus', key: 'httpStatus' },
    { title: t.webhooks.incoming.logError, dataIndex: 'errorCode', key: 'errorCode', render: (value) => value ? <Text type="danger">{value}</Text> : '-' },
  ];

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Alert
        type="info"
        showIcon
        message={t.webhooks.incoming.subtitle}
      />
      <div className="b2b-table-toolbar">
        <div className="b2b-table-toolbar-left">
          <Text type="secondary">{configs.length} {t.webhooks.incoming.title}</Text>
        </div>
        <div className="b2b-table-toolbar-right">
          <Button icon={<ReloadOutlined />} onClick={() => void fetchConfigs()} />
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>{t.webhooks.incoming.create}</Button>
        </div>
      </div>
      {configs.length === 0 && !loading ? (
        <div style={{ padding: '48px 24px' }}>
          <Empty description={t.webhooks.incoming.noWebhooks}>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>{t.webhooks.incoming.create}</Button>
          </Empty>
        </div>
      ) : (
        <Table<IncomingWebhookConfig>
          className="b2b-table"
          columns={columns}
          dataSource={configs}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 10 }}
          scroll={{ x: 1200 }}
        />
      )}

      <Modal
        title={editingConfig ? t.webhooks.incoming.edit : t.webhooks.incoming.create}
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false);
          setEditingConfig(null);
        }}
        onOk={() => void handleSave()}
        confirmLoading={saving}
        width={800}
      >
        <Form form={form} layout="vertical">
          {editingConfig ? renderEngineerModeGuide(editingConfig) : null}
          <Space style={{ width: '100%' }} size="middle">
            <Form.Item name="authType" label={t.webhooks.incoming.authType} rules={[{ required: true }]} style={{ width: 300 }}>
              <Select
                options={[
                  { value: 'api_key', label: t.webhooks.incoming.authApiKey },
                  { value: 'hmac', label: t.webhooks.incoming.authHmac },
                  { value: 'ip_allowlist', label: t.webhooks.incoming.authIpAllowlist },
                  { value: 'api_key_hmac', label: t.webhooks.incoming.authApiKeyHmac },
                  { value: 'none_dev_only', label: t.webhooks.incoming.authNoneDev },
                ]}
              />
            </Form.Item>
            <Form.Item name="isEnabled" label={t.webhooks.incoming.isEnabled} valuePropName="checked">
              <Switch />
            </Form.Item>
          </Space>

          <Form.Item label={t.webhooks.incoming.incomingPath} required>
            <Input.Group compact style={{ display: 'flex' }}>
              <Input
                disabled
                style={{ width: '320px', backgroundColor: '#f5f5f5', color: '#888' }}
                value={`${window.location.origin.replace(/:\d+$/, ':3010')}/webhooks/incoming/`}
              />
              <Form.Item
                name="incomingPath"
                noStyle
                rules={[
                  { required: true },
                  { pattern: /^[a-z][a-z0-9_]{5,49}$/, message: t.webhooks.incoming.incomingPathRule }
                ]}
              >
                <Input disabled={Boolean(editingConfig)} placeholder={t.webhooks.incoming.incomingPathPlaceholder} style={{ flex: 1 }} />
              </Form.Item>
            </Input.Group>
          </Form.Item>

          <Space style={{ width: '100%' }} size="middle">
            <Form.Item name="name" label={t.webhooks.incoming.name} style={{ flex: 1 }}>
              <Input disabled={Boolean(editingConfig)} placeholder={t.webhooks.incoming.namePlaceholder} />
            </Form.Item>
            <Form.Item name="description" label={t.webhooks.incoming.description} style={{ flex: 2 }}>
              <Input disabled={Boolean(editingConfig)} placeholder={t.webhooks.incoming.descriptionPlaceholder} />
            </Form.Item>
          </Space>

          <Form.Item noStyle shouldUpdate={(prev, next) => prev.authType !== next.authType}>
            {({ getFieldValue }) => {
              const authType = getFieldValue('authType');
              if (authType === 'ip_allowlist') {
                return (
                  <Form.Item name="ipAllowlist" label={t.webhooks.incoming.ipAllowlist}>
                    <TextArea rows={2} placeholder={t.webhooks.incoming.ipAllowlistPlaceholder} />
                  </Form.Item>
                );
              }
              if (authType === 'hmac' || authType === 'api_key_hmac') {
                return (
                  <Space style={{ width: '100%' }} size="middle">
                    <Form.Item name="hmacHeaderName" label={t.webhooks.incoming.hmacHeaderName} style={{ flex: 1 }}>
                      <Input placeholder="x-signature" />
                    </Form.Item>
                    <Form.Item name="hmacTimestampHeader" label={t.webhooks.incoming.hmacTimestampHeader} style={{ flex: 1 }}>
                      <Input placeholder="x-timestamp" />
                    </Form.Item>
                    <Form.Item name="hmacToleranceSec" label={t.webhooks.incoming.hmacToleranceSec} style={{ width: 180 }}>
                      <InputNumber min={30} max={3600} style={{ width: '100%' }} />
                    </Form.Item>
                  </Space>
                );
              }
              return null;
            }}
          </Form.Item>

          <Form.Item label={t.webhooks.incoming.eventSchema}>
            <div style={{ marginBottom: 8 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {t.webhooks.incoming.defaultEventsLabel}: {(defaultSchema?.events || []).map((e: any) => e.eventType).join(', ')}
              </Text>
            </div>
            <Form.Item name="eventSchemaJson" noStyle>
              <TextArea rows={5} placeholder={t.webhooks.incoming.eventSchemaPlaceholder} />
            </Form.Item>
            <div style={{ marginTop: 4 }}>
              <Text type="secondary" style={{ fontSize: 11 }}>
                {t.webhooks.incoming.schemaExampleLabel}: {`{"version": 1, "events": [{"eventType": "custom.event", "tableName": "event_custom", "columns": [{"name": "user_id", "type": "text"}]}]}`}
              </Text>
            </div>
          </Form.Item>

          <Space style={{ width: '100%' }} size="middle" align="start">
            <Form.Item name="orderingMode" label={t.webhooks.incoming.orderingMode} style={{ flex: 1 }}>
              <Select
                options={[
                  { value: 'none', label: t.webhooks.incoming.orderingNone },
                  { value: 'entity', label: t.webhooks.incoming.orderingEntity, disabled: orderingKeyCandidates.length === 0 },
                  { value: 'webhook', label: t.webhooks.incoming.orderingWebhook },
                ]}
                onChange={(value) => {
                  if (value !== 'entity') {
                    form.setFieldValue('orderingKey', null);
                  } else if (!form.getFieldValue('orderingKey') && orderingKeyCandidates[0]) {
                    form.setFieldValue('orderingKey', orderingKeyCandidates[0].name);
                  }
                }}
              />
            </Form.Item>
            <Form.Item
              name="orderingKey"
              label={t.webhooks.incoming.orderingKey}
              style={{ flex: 1 }}
              rules={orderingMode === 'entity' ? [{ required: true, message: t.webhooks.incoming.orderingKeyRequired }] : []}
            >
              <Select
                disabled={orderingMode !== 'entity' || orderingKeyCandidates.length === 0}
                options={orderingKeyCandidates.map((candidate) => ({
                  value: candidate.name,
                  label: `${candidate.name} (${candidate.type})`,
                }))}
                placeholder={orderingKeyCandidates.length === 0 ? t.webhooks.incoming.orderingNoKeys : t.webhooks.incoming.orderingKeyPlaceholder}
              />
            </Form.Item>
            <Form.Item name="orderingShardCount" label={t.webhooks.incoming.orderingShardCount} style={{ width: 180 }}>
              <InputNumber disabled={orderingMode !== 'entity'} min={1} max={128} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          {orderingMode === 'webhook' ? (
            <Alert type="warning" showIcon message={t.webhooks.incoming.orderingWebhookWarning} style={{ marginBottom: 16 }} />
          ) : null}
          {orderingMode === 'entity' && orderingKeyCandidates.length === 0 ? (
            <Alert type="warning" showIcon message={t.webhooks.incoming.orderingNoKeys} style={{ marginBottom: 16 }} />
          ) : null}

          <Space style={{ width: '100%' }} size="middle">
            <Form.Item name="rateLimitPerMinute" label={t.webhooks.incoming.rateLimit} style={{ flex: 1 }}>
              <InputNumber disabled={Boolean(editingConfig)} min={1} max={6000} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="queueMaxDepth" label={t.webhooks.incoming.queueDepth} style={{ flex: 1 }}>
              <InputNumber disabled={Boolean(editingConfig)} min={100} max={100000} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="maxBodyBytes" label={t.webhooks.incoming.maxBody} style={{ flex: 1 }}>
              <InputNumber disabled={Boolean(editingConfig)} min={1024} max={1048576} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Space style={{ width: '100%' }} size="middle">
            <Form.Item name="syncIntervalMinutes" label={t.webhooks.incoming.syncIntervalMinutes} style={{ flex: 1 }}>
              <InputNumber min={1} max={1440} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="syncBatchSize" label={t.webhooks.incoming.syncBatchSize} style={{ flex: 1 }}>
              <InputNumber min={1} max={10000} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      <Modal
        title={t.webhooks.incoming.secretsModalTitle}
        open={secretsModalVisible}
        onCancel={() => setSecretsModalVisible(false)}
        footer={[
          <Button key="close" type="primary" onClick={() => setSecretsModalVisible(false)}>
            {t.common.close}
          </Button>
        ]}
      >
        <Alert
          type="warning"
          showIcon
          message={t.webhooks.incoming.secretsModalDesc}
          style={{ marginBottom: 16 }}
        />
        {createdSecrets?.apiKey && (
          <div style={{ marginBottom: 16 }}>
            <Paragraph strong>{t.webhooks.incoming.apiKeyLabel}</Paragraph>
            <Text copyable code>{createdSecrets.apiKey}</Text>
          </div>
        )}
        {createdSecrets?.hmacSecret && (
          <div>
            <Paragraph strong>{t.webhooks.incoming.hmacSecretLabel}</Paragraph>
            <Text copyable code>{createdSecrets.hmacSecret}</Text>
          </div>
        )}
      </Modal>

      <Modal
        title={`${t.webhooks.incoming.logs}: ${selected?.name || ''}`}
        open={logsVisible}
        onCancel={() => setLogsVisible(false)}
        footer={null}
        width={900}
      >
        <Table
          columns={logColumns}
          dataSource={logs}
          rowKey="id"
          loading={logsLoading}
          pagination={{ pageSize: 10 }}
        />
      </Modal>

      <Modal
        title={`${t.webhooks.incoming.grantsTitle}: ${selected?.name || ''}`}
        open={grantsVisible}
        onCancel={() => setGrantsVisible(false)}
        footer={null}
        width={720}
      >
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Space.Compact style={{ width: '100%' }}>
            <Select
              style={{ flex: 1 }}
              value={grantTenantId}
              onChange={setGrantTenantId}
              placeholder={t.webhooks.incoming.grantsSelectTenant}
              options={tenants
                .filter((tenant) => !(grants || []).some((grant) => grant.id === tenant.id))
                .map((tenant) => ({ value: tenant.id, label: tenant.name || tenant.id }))}
            />
            <Button type="primary" loading={grantSaving} onClick={() => void addGrant()} disabled={!grantTenantId}>
              {t.webhooks.incoming.grantsAdd}
            </Button>
          </Space.Compact>

          <Table<IncomingWebhookDatabaseGrant>
            rowKey="id"
            loading={grantsLoading}
            pagination={false}
            dataSource={grants}
            columns={[
              {
                title: t.webhooks.incoming.grantsTenantColumn,
                dataIndex: 'name',
                key: 'name',
                render: (_, record) => record.name || record.id,
              },
              {
                title: t.webhooks.incoming.grantsTenantIdColumn,
                dataIndex: 'id',
                key: 'id',
                render: (value) => <Text code>{value}</Text>,
              },
              {
                title: t.common.actions,
                key: 'actions',
                width: 120,
                render: (_, record) => (
                  <Button danger size="small" loading={grantSaving} onClick={() => void confirmRemoveGrant(record)}>
                    {t.webhooks.incoming.grantsRemove}
                  </Button>
                ),
              },
            ]}
            locale={{ emptyText: t.webhooks.incoming.grantsNoTenants }}
          />
        </Space>
      </Modal>

      <Modal
        title={`${t.webhooks.incoming.eventPayloadExamples}: ${selected?.name || ''}`}
        open={payloadExamplesVisible}
        onCancel={() => setPayloadExamplesVisible(false)}
        footer={null}
        width={900}
      >
        {selected ? renderPayloadExamples(selected) : null}
      </Modal>
    </Space>
  );
}
