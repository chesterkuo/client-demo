import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Drawer,
  Tabs,
  Descriptions,
  Tag,
  Table,
  Button,
  Space,
  Progress,
  Spin,
  Empty,
  message,
  Typography,
  Alert,
  Card,
  Badge,
} from 'antd';
import {
  ReloadOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  WarningOutlined,
  FileTextOutlined,
  SyncOutlined,
  SafetyCertificateOutlined,
  ApartmentOutlined,
  AuditOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { kycApi, type KycCaseDetail } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';

const { Text, Title } = Typography;

interface CaseDetailDrawerProps {
  visible: boolean;
  caseId: string | null;
  onClose: () => void;
  onUpdate: () => void;
}

// Risk level config
const riskConfig: Record<string, { color: string }> = {
  HIGH: { color: 'red' },
  MEDIUM: { color: 'orange' },
  LOW: { color: 'green' },
};

// Document processing status config
const docStatusConfig: Record<string, { color: string; icon: React.ReactNode }> = {
  processing: { color: 'processing', icon: <SyncOutlined spin /> },
  completed: { color: 'success', icon: <CheckCircleOutlined /> },
  failed: { color: 'error', icon: <CloseCircleOutlined /> },
};

export default function CaseDetailDrawer({
  visible,
  caseId,
  onClose,
  onUpdate,
}: CaseDetailDrawerProps) {
  const { t } = useApp();
  const [loading, setLoading] = useState(false);
  const [caseDetail, setCaseDetail] = useState<KycCaseDetail | null>(null);
  const [completenessLoading, setCompletenessLoading] = useState(false);
  const [uboLoading, setUboLoading] = useState(false);
  const [uboData, setUboData] = useState<any>(null);
  const [sanctionsLoading, setSanctionsLoading] = useState(false);

  const statusConfig = useMemo<Record<string, { color: string; label: string }>>(() => ({
    pending: { color: 'default', label: t.kyc.statusPending },
    in_progress: { color: 'processing', label: t.kyc.statusInProgress },
    completed: { color: 'success', label: t.kyc.statusCompleted },
    flagged: { color: 'error', label: t.kyc.statusFlagged },
  }), [t]);

  // Fetch case details
  const fetchCaseDetail = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    try {
      const response = await kycApi.getById(caseId);
      if (response.data?.success) {
        setCaseDetail(response.data.case);
      }
    } catch (error) {
      console.error('Failed to fetch case detail:', error);
      message.error(t.kyc.loadDetailFailed);
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    if (visible && caseId) {
      fetchCaseDetail();
      setUboData(null);
    }
  }, [visible, caseId, fetchCaseDetail]);

  // Run completeness check
  const handleRunCompleteness = async () => {
    if (!caseId) return;
    setCompletenessLoading(true);
    try {
      const response = await kycApi.runCompleteness(caseId);
      if (response.data?.success) {
        message.success(t.kyc.completenessCheckCompleted);
        fetchCaseDetail();
        onUpdate();
      }
    } catch (error: any) {
      console.error('Failed to run completeness check:', error);
      message.error(error?.response?.data?.error || t.kyc.completenessCheckFailed);
    } finally {
      setCompletenessLoading(false);
    }
  };

  // Fetch UBO analysis
  const handleFetchUbo = async () => {
    if (!caseId) return;
    setUboLoading(true);
    try {
      const response = await kycApi.getUbo(caseId);
      if (response.data?.success) {
        setUboData(response.data.ubo);
        if (response.data.cached) {
          message.info(t.kyc.uboCached);
        } else {
          message.success(t.kyc.uboCompleted);
        }
      }
    } catch (error: any) {
      console.error('Failed to fetch UBO analysis:', error);
      message.error(error?.response?.data?.error || t.kyc.uboFailed);
    } finally {
      setUboLoading(false);
    }
  };

  // Run sanctions re-check
  const handleSanctionsCheck = async () => {
    if (!caseDetail) return;
    setSanctionsLoading(true);
    try {
      const response = await kycApi.checkSanctions([
        { name: caseDetail.entityName, type: caseDetail.entityType === '個人' ? 'individual' : 'entity' },
      ]);
      if (response.data?.success) {
        message.success(t.kyc.sanctionsCheckCompleted);
        fetchCaseDetail();
      }
    } catch (error: any) {
      console.error('Failed to run sanctions check:', error);
      message.error(error?.response?.data?.error || t.kyc.sanctionsCheckFailed);
    } finally {
      setSanctionsLoading(false);
    }
  };

  // -------------------------------------------------------
  // Overview Tab
  // -------------------------------------------------------
  const renderOverview = () => {
    if (!caseDetail) return null;

    const statusCfg = statusConfig[caseDetail.status] || statusConfig.pending;
    const riskCfg = caseDetail.riskLevel ? riskConfig[caseDetail.riskLevel] || { color: 'default' } : null;

    return (
      <div>
        <Descriptions bordered column={2} size="small" style={{ marginBottom: 24 }}>
          <Descriptions.Item label={t.kyc.caseName} span={2}>
            <Text strong>{caseDetail.caseName}</Text>
          </Descriptions.Item>
          <Descriptions.Item label={t.kyc.entityName}>
            {caseDetail.entityName}
          </Descriptions.Item>
          <Descriptions.Item label={t.kyc.entityType}>
            <Tag>{caseDetail.entityType}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label={t.kyc.colStatus}>
            <Tag color={statusCfg.color}>{statusCfg.label}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label={t.kyc.riskLevel}>
            {riskCfg ? (
              <Tag color={riskCfg.color}>{caseDetail.riskLevel}</Tag>
            ) : (
              <Text type="secondary">{t.kyc.notAssessed}</Text>
            )}
          </Descriptions.Item>
          <Descriptions.Item label={t.kyc.createdBy}>
            {caseDetail.createdBy?.name || caseDetail.createdBy?.email || '-'}
          </Descriptions.Item>
          <Descriptions.Item label={t.kyc.assignedTo}>
            {caseDetail.assignedTo?.name || caseDetail.assignedTo?.email || (
              <Text type="secondary">{t.kyc.unassigned}</Text>
            )}
          </Descriptions.Item>
          <Descriptions.Item label={t.kyc.created}>
            {new Date(caseDetail.createdAt).toLocaleString()}
          </Descriptions.Item>
          <Descriptions.Item label={t.kyc.updated}>
            {new Date(caseDetail.updatedAt).toLocaleString()}
          </Descriptions.Item>
        </Descriptions>

        <Title level={5} style={{ marginBottom: 12 }}>
          <FileTextOutlined style={{ marginRight: 8 }} />
          {t.kyc.documents} ({caseDetail.documents?.length || 0})
        </Title>

        {caseDetail.documents && caseDetail.documents.length > 0 ? (
          <Table
            size="small"
            dataSource={caseDetail.documents}
            rowKey="id"
            pagination={false}
            columns={[
              {
                title: t.kyc.document,
                dataIndex: ['document', 'title'],
                key: 'title',
                ellipsis: true,
                render: (title: string) => (
                  <Space>
                    <FileTextOutlined />
                    <Text>{title}</Text>
                  </Space>
                ),
              },
              {
                title: t.kyc.role,
                dataIndex: 'docRole',
                key: 'docRole',
                width: 100,
                render: (role: string) => <Tag>{role}</Tag>,
              },
              {
                title: t.kyc.colStatus,
                dataIndex: ['document', 'processingStatus'],
                key: 'status',
                width: 120,
                render: (status: string) => {
                  const cfg = docStatusConfig[status] || docStatusConfig.completed;
                  return (
                    <Tag color={cfg.color} icon={cfg.icon}>
                      {status}
                    </Tag>
                  );
                },
              },
              {
                title: t.kyc.chunks,
                dataIndex: ['document', 'chunkCount'],
                key: 'chunks',
                width: 70,
                align: 'center' as const,
                render: (count: number | null) => count ?? '-',
              },
            ]}
          />
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t.kyc.noDocumentsUploaded} />
        )}
      </div>
    );
  };

  // -------------------------------------------------------
  // Completeness Tab
  // -------------------------------------------------------
  const renderCompleteness = () => {
    const completeness = caseDetail?.completeness;

    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Title level={5} style={{ margin: 0 }}>{t.kyc.completenessTitle}</Title>
          <Button
            icon={<ReloadOutlined />}
            onClick={handleRunCompleteness}
            loading={completenessLoading}
          >
            {t.kyc.rerunCheck}
          </Button>
        </div>

        {!completeness ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t.kyc.noCompletenessResults}
          />
        ) : (
          <div>
            <Card size="small" style={{ marginBottom: 16, textAlign: 'center' }}>
              <Progress
                type="circle"
                percent={completeness.completenessScore || 0}
                size={120}
                status={completeness.completenessScore >= 80 ? 'success' : completeness.completenessScore >= 50 ? 'normal' : 'exception'}
              />
              <div style={{ marginTop: 12 }}>
                <Text strong style={{ fontSize: 16 }}>
                  {completeness.totalFound || 0} / {completeness.totalRequired || 0} {t.kyc.mandatoryDocsFound}
                </Text>
              </div>
            </Card>

            {completeness.checklist && completeness.checklist.length > 0 && (
              <Table
                size="small"
                dataSource={completeness.checklist}
                rowKey={(record: any) => record.documentType || record.label || Math.random()}
                pagination={false}
                columns={[
                  {
                    title: t.kyc.colDocumentType,
                    dataIndex: 'documentType',
                    key: 'documentType',
                    render: (text: string, record: any) => (
                      <Space>
                        {record.found ? (
                          <CheckCircleOutlined style={{ color: '#52c41a' }} />
                        ) : (
                          <CloseCircleOutlined style={{ color: '#ff4d4f' }} />
                        )}
                        <Text>{text || record.label}</Text>
                      </Space>
                    ),
                  },
                  {
                    title: t.kyc.colRequired,
                    dataIndex: 'mandatory',
                    key: 'mandatory',
                    width: 80,
                    align: 'center' as const,
                    render: (val: boolean) => val ? (
                      <Tag color="red">{t.kyc.requiredTag}</Tag>
                    ) : (
                      <Tag>{t.kyc.optionalTag}</Tag>
                    ),
                  },
                  {
                    title: t.kyc.colCheckStatus,
                    dataIndex: 'found',
                    key: 'found',
                    width: 100,
                    render: (found: boolean) => found ? (
                      <Tag color="success" icon={<CheckCircleOutlined />}>{t.kyc.foundTag}</Tag>
                    ) : (
                      <Tag color="error" icon={<CloseCircleOutlined />}>{t.kyc.missingTag}</Tag>
                    ),
                  },
                  {
                    title: t.kyc.colConfidence,
                    dataIndex: 'confidence',
                    key: 'confidence',
                    width: 120,
                    render: (confidence: number | undefined) =>
                      confidence !== undefined ? (
                        <Progress
                          percent={Math.round(confidence * 100)}
                          size="small"
                          status={confidence >= 0.8 ? 'success' : confidence >= 0.5 ? 'normal' : 'exception'}
                        />
                      ) : (
                        <Text type="secondary">-</Text>
                      ),
                  },
                ]}
              />
            )}
          </div>
        )}
      </div>
    );
  };

  // -------------------------------------------------------
  // UBO Tab
  // -------------------------------------------------------
  const renderUbo = () => {
    const data = uboData || caseDetail?.uboChain;

    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Title level={5} style={{ margin: 0 }}>
            <ApartmentOutlined style={{ marginRight: 8 }} />
            {t.kyc.uboTitle}
          </Title>
          <Button
            icon={<ReloadOutlined />}
            onClick={handleFetchUbo}
            loading={uboLoading}
          >
            {data ? t.kyc.reanalyze : t.kyc.runAnalysis}
          </Button>
        </div>

        {!data ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t.kyc.noUboResults}
          />
        ) : (
          <div>
            {/* UBOs found */}
            {data.ubos && data.ubos.length > 0 && (
              <Card size="small" title={t.kyc.ultimateBeneficialOwners} style={{ marginBottom: 16 }}>
                <Table
                  size="small"
                  dataSource={data.ubos}
                  rowKey={(record: any) => record.name || Math.random()}
                  pagination={false}
                  columns={[
                    {
                      title: t.kyc.colName,
                      dataIndex: 'name',
                      key: 'name',
                      render: (name: string) => <Text strong>{name}</Text>,
                    },
                    {
                      title: t.kyc.colOwnershipPct,
                      dataIndex: 'ownershipPercentage',
                      key: 'ownership',
                      width: 120,
                      render: (pct: number) => (
                        <Progress
                          percent={pct || 0}
                          size="small"
                          format={(p) => `${p}%`}
                        />
                      ),
                    },
                    {
                      title: t.kyc.colUboType,
                      dataIndex: 'type',
                      key: 'type',
                      width: 100,
                      render: (type: string) => <Tag>{type || t.kyc.unknownType}</Tag>,
                    },
                    {
                      title: t.kyc.colNationality,
                      dataIndex: 'nationality',
                      key: 'nationality',
                      width: 100,
                      render: (val: string) => val || '-',
                    },
                  ]}
                />
              </Card>
            )}

            {/* Ownership Chain */}
            {data.ownershipChain && data.ownershipChain.length > 0 && (
              <Card size="small" title={t.kyc.ownershipChain}>
                <Table
                  size="small"
                  dataSource={data.ownershipChain}
                  rowKey={(record: any) => `${record.parent}-${record.child}-${Math.random()}`}
                  pagination={false}
                  columns={[
                    {
                      title: t.kyc.colParentEntity,
                      dataIndex: 'parent',
                      key: 'parent',
                    },
                    {
                      title: t.kyc.colChildEntity,
                      dataIndex: 'child',
                      key: 'child',
                    },
                    {
                      title: t.kyc.colOwnershipPct,
                      dataIndex: 'percentage',
                      key: 'percentage',
                      width: 100,
                      render: (pct: number) => pct != null ? `${pct}%` : '-',
                    },
                    {
                      title: t.kyc.colSource,
                      dataIndex: 'source',
                      key: 'source',
                      width: 120,
                      render: (source: string) => source ? <Tag>{source}</Tag> : '-',
                    },
                  ]}
                />
              </Card>
            )}

            {data.maxDepthReached && (
              <Alert
                type="warning"
                showIcon
                icon={<WarningOutlined />}
                message={t.kyc.maxDepthWarning}
                style={{ marginTop: 12 }}
              />
            )}
          </div>
        )}
      </div>
    );
  };

  // -------------------------------------------------------
  // Sanctions Tab
  // -------------------------------------------------------
  const renderSanctions = () => {
    const sanctions = caseDetail?.sanctions;
    // sanctions may be a single result or an array
    const results = Array.isArray(sanctions) ? sanctions : sanctions ? [sanctions] : [];

    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Title level={5} style={{ margin: 0 }}>
            <SafetyCertificateOutlined style={{ marginRight: 8 }} />
            {t.kyc.sanctionsTitle}
          </Title>
          <Button
            icon={<ReloadOutlined />}
            onClick={handleSanctionsCheck}
            loading={sanctionsLoading}
          >
            {t.kyc.recheck}
          </Button>
        </div>

        {results.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t.kyc.noSanctionsResults}
          />
        ) : (
          <div>
            {results.map((result: any, idx: number) => (
              <Card
                key={idx}
                size="small"
                style={{ marginBottom: 12 }}
                title={
                  <Space>
                    <Text strong>{result.entityName || caseDetail?.entityName || 'Entity'}</Text>
                    {result.matched ? (
                      <Badge status="error" text={<Text type="danger" strong>{t.kyc.matchFound}</Text>} />
                    ) : (
                      <Badge status="success" text={<Text type="success">{t.kyc.noMatch}</Text>} />
                    )}
                  </Space>
                }
              >
                {result.matched && result.matches && result.matches.length > 0 ? (
                  <Table
                    size="small"
                    dataSource={result.matches}
                    rowKey={(record: any) => `${record.listSource}-${record.entityName}-${Math.random()}`}
                    pagination={false}
                    columns={[
                      {
                        title: t.kyc.colListSource,
                        dataIndex: 'listSource',
                        key: 'listSource',
                        width: 120,
                        render: (source: string) => <Tag color="red">{source}</Tag>,
                      },
                      {
                        title: t.kyc.colEntityNameCol,
                        dataIndex: 'entityName',
                        key: 'entityName',
                      },
                      {
                        title: t.kyc.colScore,
                        dataIndex: 'score',
                        key: 'score',
                        width: 80,
                        render: (score: number) => score != null ? `${Math.round(score * 100)}%` : '-',
                      },
                      {
                        title: t.kyc.colPrograms,
                        dataIndex: 'programs',
                        key: 'programs',
                        render: (programs: string[]) =>
                          programs && programs.length > 0
                            ? programs.map((p, i) => <Tag key={i}>{p}</Tag>)
                            : '-',
                      },
                    ]}
                  />
                ) : !result.matched ? (
                  <Alert
                    type="success"
                    showIcon
                    icon={<CheckCircleOutlined />}
                    message={t.kyc.noSanctionsMatch}
                    description={result.checkedAgainst ? `${t.kyc.checkedAgainst}${result.checkedAgainst.join(', ')}` : undefined}
                  />
                ) : (
                  <Alert
                    type="warning"
                    showIcon
                    icon={<ExclamationCircleOutlined />}
                    message={t.kyc.potentialMatchNoData}
                  />
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  };

  // -------------------------------------------------------
  // Main render
  // -------------------------------------------------------
  const tabItems = [
    {
      key: 'overview',
      label: (
        <span>
          <FileTextOutlined /> {t.kyc.tabOverview}
        </span>
      ),
      children: renderOverview(),
    },
    {
      key: 'completeness',
      label: (
        <span>
          <AuditOutlined /> {t.kyc.tabCompleteness}
        </span>
      ),
      children: renderCompleteness(),
    },
    {
      key: 'ubo',
      label: (
        <span>
          <ApartmentOutlined /> {t.kyc.tabUbo}
        </span>
      ),
      children: renderUbo(),
    },
    {
      key: 'sanctions',
      label: (
        <span>
          <SafetyCertificateOutlined /> {t.kyc.tabSanctions}
        </span>
      ),
      children: renderSanctions(),
    },
  ];

  return (
    <Drawer
      title={
        <Space>
          <SafetyCertificateOutlined style={{ color: '#1677ff' }} />
          <span>{t.kyc.drawerTitle}</span>
          {caseDetail && (
            <Tag color={statusConfig[caseDetail.status]?.color || 'default'}>
              {statusConfig[caseDetail.status]?.label || caseDetail.status}
            </Tag>
          )}
        </Space>
      }
      placement="right"
      open={visible}
      onClose={onClose}
      width={720}
      destroyOnClose
    >
      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}>
          <Spin size="large" />
        </div>
      ) : caseDetail ? (
        <Tabs items={tabItems} defaultActiveKey="overview" />
      ) : (
        <Empty description={t.kyc.caseNotFound} />
      )}
    </Drawer>
  );
}
