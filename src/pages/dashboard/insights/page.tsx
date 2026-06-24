/**
 * Insights List Page
 * Displays all active insights with filtering and bulk actions
 */

import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Table,
  Button,
  Space,
  Typography,
  Tag,
  Tooltip,
  message,
  Empty,
  Spin,
  Select,
  DatePicker,
  Row,
  Col,
  Statistic,
  Checkbox,
} from 'antd';
import {
  BulbOutlined,
  ReloadOutlined,
  SearchOutlined,
  CloseOutlined,
  ExclamationCircleOutlined,
  WarningOutlined,
  InfoCircleOutlined,
  CheckCircleOutlined,
  FilterOutlined,
  ClearOutlined,
  BookOutlined,
  ThunderboltOutlined,
  RobotOutlined,
} from '@ant-design/icons';
import type { ColumnsType, TableRowSelection } from 'antd/es/table/interface';
import { useApp } from '@/contexts/AppContext';
import type { TranslationKeys } from '@/lib/i18n/types';
import {
  insightsApi,
  type ActiveInsight,
  type SeverityLevel,
  type InsightType,
  type InsightStatus,
} from '@/lib/api';
import { SeverityBadge } from '../components';
import { formatRelativeTime } from '@/lib/i18n/utils';
import dayjs from 'dayjs';
import { useInvestigation } from '@/hooks/useInvestigation';
import InvestigationProgress from '@/components/InvestigationProgress';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

// Filter options helper - returns localized options
const getFilterOptions = (t: TranslationKeys) => ({
  severity: [
    { label: t.insights?.critical || 'Critical', value: 'critical' },
    { label: t.insights?.high || 'High', value: 'high' },
    { label: t.insights?.medium || 'Medium', value: 'medium' },
    { label: t.insights?.low || 'Low', value: 'low' },
  ],
  type: [
    { label: t.insights?.anomaly || 'Anomaly', value: 'anomaly' },
    { label: t.insights?.trend || 'Trend', value: 'trend' },
    { label: t.insights?.threshold || 'Threshold', value: 'threshold' },
    { label: t.insights?.recommendation || 'Recommendation', value: 'recommendation' },
    { label: t.insights?.scheduled || 'Scheduled', value: 'scheduled' },
  ],
  status: [
    { label: t.insights?.active || 'Active', value: 'active' },
    { label: t.insights?.investigating || 'Investigating', value: 'investigating' },
    { label: t.insights?.dismissed || 'Dismissed', value: 'dismissed' },
    { label: t.insights?.resolved || 'Resolved', value: 'resolved' },
  ],
});

export default function InsightsListPage() {
  const navigate = useNavigate();
  const { locale, isDark, t } = useApp();
  const filterOptions = getFilterOptions(t);
  const [loading, setLoading] = useState(true);
  const [insights, setInsights] = useState<ActiveInsight[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [investigatingInsight, setInvestigatingInsight] = useState<ActiveInsight | null>(null);

  // Unified investigation hook with progress tracking
  const { investigate, isInvestigating, progress, cancel } = useInvestigation();

  // Filter states
  const [severityFilter, setSeverityFilter] = useState<SeverityLevel[]>([]);
  const [typeFilter, setTypeFilter] = useState<InsightType[]>([]);
  const [statusFilter, setStatusFilter] = useState<InsightStatus[]>(['active', 'investigating']);
  const [dateRange, setDateRange] = useState<[dayjs.Dayjs | null, dayjs.Dayjs | null] | null>(null);

  // Summary stats
  const [stats, setStats] = useState({
    total: 0,
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  });

  const fetchInsights = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    else setRefreshing(true);

    try {
      const params: any = {
        limit: 100,
      };

      if (severityFilter.length > 0) {
        params.severity = severityFilter.join(',');
      }
      if (typeFilter.length > 0) {
        params.type = typeFilter.join(',');
      }
      if (statusFilter.length > 0) {
        params.status = statusFilter.join(',');
      }
      if (dateRange && dateRange[0] && dateRange[1]) {
        const hours = Math.ceil(
          (Date.now() - dateRange[0].valueOf()) / (1000 * 60 * 60)
        );
        params.hours = hours;
      }

      const response = await insightsApi.getAnomalies(params);
      if (response.data?.success) {
        const data = Array.isArray(response.data.data) ? response.data.data : [];
        setInsights(data);

        // Calculate stats
        setStats({
          total: data.length,
          critical: data.filter((i) => i.severity === 'critical').length,
          high: data.filter((i) => i.severity === 'high').length,
          medium: data.filter((i) => i.severity === 'medium').length,
          low: data.filter((i) => i.severity === 'low').length,
        });
      }
    } catch (error) {
      console.error('Failed to fetch insights:', error);
      message.error(t.insights?.loadError || 'Failed to load insights');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [severityFilter, typeFilter, statusFilter, dateRange]);

  useEffect(() => {
    fetchInsights();
  }, [fetchInsights]);

  const handleInvestigate = async (insight: ActiveInsight) => {
    setInvestigatingInsight(insight);
    await investigate(insight, {
      navigateOnComplete: true,
      onComplete: () => {
        setInvestigatingInsight(null);
      },
      onError: () => {
        setInvestigatingInsight(null);
      },
    });
  };

  const handleCancelInvestigation = () => {
    cancel();
    setInvestigatingInsight(null);
  };

  const handleDismiss = async (insightId: string) => {
    try {
      await insightsApi.dismiss(insightId);
      message.success(t.insights?.insightDismissed || 'Insight dismissed');
      setInsights((prev) => prev.filter((i) => i.id !== insightId));
      setSelectedRowKeys((prev) => prev.filter((k) => k !== insightId));
    } catch (error: any) {
      message.error(error.response?.data?.error?.message || t.insights?.dismissError || 'Failed to dismiss insight');
    }
  };

  const handleBulkDismiss = async () => {
    if (selectedRowKeys.length === 0) return;

    try {
      await Promise.all(selectedRowKeys.map((id) => insightsApi.dismiss(id as string)));
      message.success((t.insights?.bulkDismissSuccess || '{count} insights dismissed').replace('{count}', String(selectedRowKeys.length)));
      setInsights((prev) => prev.filter((i) => !selectedRowKeys.includes(i.id)));
      setSelectedRowKeys([]);
    } catch (error) {
      message.error(t.insights?.bulkDismissError || 'Failed to dismiss some insights');
    }
  };

  const handleClearFilters = () => {
    setSeverityFilter([]);
    setTypeFilter([]);
    setStatusFilter(['active', 'investigating']);
    setDateRange(null);
  };

  const columns: ColumnsType<ActiveInsight> = [
    {
      title: t.insights?.severity || 'Severity',
      dataIndex: 'severity',
      key: 'severity',
      width: 100,
      filters: filterOptions.severity.map((o) => ({ text: o.label, value: o.value })),
      onFilter: (value, record) => record.severity === value,
      sorter: (a, b) => {
        const order = { critical: 0, high: 1, medium: 2, low: 3 };
        return order[a.severity] - order[b.severity];
      },
      render: (severity: SeverityLevel) => <SeverityBadge severity={severity} />,
    },
    {
      title: t.insights?.insight || 'Insight',
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (title: string, record: ActiveInsight) => (
        <div>
          <Space size={4}>
            <Text strong ellipsis={{ tooltip: title }}>
              {title}
            </Text>
            {record.rca && (
              <Tooltip title={record.rca.knowledgeUsed
                ? (t.insights?.knowledgeEnhancedRca || 'AI analysis with knowledge docs')
                : (t.insights?.aiAnalysis || 'AI analysis available')}>
                <Tag
                  icon={record.rca.knowledgeUsed ? <BookOutlined /> : <RobotOutlined />}
                  color={record.rca.knowledgeUsed ? 'purple' : 'blue'}
                  style={{ marginLeft: 4, fontSize: 10 }}
                >
                  {record.rca.knowledgeUsed ? 'RCA+' : 'RCA'}
                </Tag>
              </Tooltip>
            )}
          </Space>
          <div>
            <Text type="secondary" style={{ fontSize: 12 }} ellipsis={{ tooltip: record.description }}>
              {record.description}
            </Text>
          </div>
        </div>
      ),
    },
    {
      title: t.insights?.source || 'Source',
      dataIndex: ['source', 'name'],
      key: 'source',
      width: 150,
      ellipsis: true,
      render: (name: string, record: ActiveInsight) => (
        <Tooltip title={record.source.name || record.source.type}>
          <Text>{name || record.source.type}</Text>
        </Tooltip>
      ),
    },
    {
      title: t.insights?.workflow || 'Workflow',
      dataIndex: 'workflowName',
      key: 'workflow',
      width: 150,
      ellipsis: true,
      render: (name: string) => name || <Text type="secondary">-</Text>,
    },
    {
      title: t.insights?.metric || 'Metric',
      key: 'metric',
      width: 140,
      render: (_: any, record: ActiveInsight) => {
        if (!record.metric) return <Text type="secondary">-</Text>;
        return (
          <div>
            <Text style={{ fontSize: 12 }}>{record.metric.name}</Text>
            <br />
            <Text
              type={record.metric.trend === 'up' ? 'danger' : record.metric.trend === 'down' ? 'success' : 'secondary'}
              style={{ fontSize: 12 }}
            >
              {record.metric.currentValue}
              {record.metric.deviation && (
                <span> ({record.metric.deviation > 0 ? '+' : ''}{record.metric.deviation.toFixed(1)}%)</span>
              )}
            </Text>
          </div>
        );
      },
    },
    {
      title: t.insights?.detected || 'Detected',
      dataIndex: 'detectedAt',
      key: 'detectedAt',
      width: 130,
      sorter: (a, b) => new Date(a.detectedAt).getTime() - new Date(b.detectedAt).getTime(),
      defaultSortOrder: 'descend',
      render: (date: string) => (
        <Tooltip title={dayjs(date).format('YYYY-MM-DD HH:mm:ss')}>
          <Text style={{ fontSize: 12 }}>{formatRelativeTime(date, locale)}</Text>
        </Tooltip>
      ),
    },
    {
      title: t.insights?.status || 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      filters: filterOptions.status.map((o) => ({ text: o.label, value: o.value })),
      onFilter: (value, record) => record.status === value,
      render: (status: InsightStatus) => {
        const statusConfig: Record<InsightStatus, { color: string; label: string }> = {
          active: { color: 'processing', label: t.insights?.active || 'Active' },
          investigating: { color: 'warning', label: t.insights?.investigating || 'Investigating' },
          dismissed: { color: 'default', label: t.insights?.dismissed || 'Dismissed' },
          resolved: { color: 'success', label: t.insights?.resolved || 'Resolved' },
          archived: { color: 'default', label: t.insights?.archived || 'Archived' },
        };
        const config = statusConfig[status] || statusConfig.active;
        return <Tag color={config.color}>{config.label}</Tag>;
      },
    },
    {
      title: t.insights?.actions || 'Actions',
      key: 'actions',
      width: 120,
      fixed: 'right',
      render: (_: any, record: ActiveInsight) => (
        <Space size={4}>
          <Tooltip title={t.insights?.investigate || 'Investigate'}>
            <Button
              type="primary"
              size="small"
              icon={<SearchOutlined />}
              loading={isInvestigating && investigatingInsight?.id === record.id}
              disabled={isInvestigating}
              onClick={() => handleInvestigate(record)}
            />
          </Tooltip>
          <Tooltip title={t.insights?.dismiss || 'Dismiss'}>
            <Button
              size="small"
              icon={<CloseOutlined />}
              disabled={isInvestigating}
              onClick={() => handleDismiss(record.id)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  const rowSelection: TableRowSelection<ActiveInsight> = {
    selectedRowKeys,
    onChange: (keys) => setSelectedRowKeys(keys),
  };

  const hasFilters = severityFilter.length > 0 || typeFilter.length > 0 ||
    statusFilter.length !== 2 || dateRange !== null;

  // Expandable row renderer for RCA details
  const expandedRowRender = (record: ActiveInsight) => {
    const rca = record.rca;

    if (!rca) {
      return (
        <div style={{ padding: '12px 24px', color: isDark ? '#8c8c8c' : '#595959' }}>
          <Text type="secondary">{t.insights?.noRcaData || 'No root cause analysis available for this insight.'}</Text>
        </div>
      );
    }

    return (
      <div style={{ padding: '16px 24px', background: isDark ? '#1f1f1f' : '#fafafa', borderRadius: 8 }}>
        <Row gutter={[24, 16]}>
          {/* Knowledge Badge */}
          {rca.knowledgeUsed && (
            <Col span={24}>
              <Tag icon={<BookOutlined />} color="purple">
                {t.insights?.knowledgeEnhanced || 'Knowledge-Enhanced RCA'}
                {rca.retrievedDocCount && ` (${rca.retrievedDocCount} ${t.insights?.docsUsed || 'docs used'})`}
              </Tag>
            </Col>
          )}

          {/* Root Causes */}
          {rca.rootCauses && rca.rootCauses.length > 0 && (
            <Col xs={24} lg={12}>
              <Card
                size="small"
                title={
                  <Space>
                    <ThunderboltOutlined style={{ color: '#fa8c16' }} />
                    <span>{t.insights?.rootCauses || 'Root Causes'}</span>
                  </Space>
                }
                style={{ height: '100%' }}
              >
                <ul style={{ margin: 0, paddingLeft: 20 }}>
                  {rca.rootCauses.map((cause, index) => (
                    <li key={index} style={{ marginBottom: 8 }}>
                      <Text>{cause}</Text>
                    </li>
                  ))}
                </ul>
              </Card>
            </Col>
          )}

          {/* Recommended Actions */}
          {rca.recommendedActions && rca.recommendedActions.length > 0 && (
            <Col xs={24} lg={12}>
              <Card
                size="small"
                title={
                  <Space>
                    <RobotOutlined style={{ color: '#1890ff' }} />
                    <span>{t.insights?.recommendedActions || 'Recommended Actions'}</span>
                  </Space>
                }
                style={{ height: '100%' }}
              >
                <ul style={{ margin: 0, paddingLeft: 20 }}>
                  {rca.recommendedActions.map((action, index) => (
                    <li key={index} style={{ marginBottom: 8 }}>
                      <Text>{action}</Text>
                    </li>
                  ))}
                </ul>
              </Card>
            </Col>
          )}

          {/* Document Links */}
          {rca.documentLinks && rca.documentLinks.length > 0 && (
            <Col span={24}>
              <Card
                size="small"
                title={
                  <Space>
                    <BookOutlined style={{ color: '#722ed1' }} />
                    <span>{t.insights?.relatedDocuments || 'Related Knowledge Documents'}</span>
                  </Space>
                }
              >
                <Space wrap>
                  {rca.documentLinks.map((doc) => (
                    <Tag
                      key={doc.id}
                      icon={<BookOutlined />}
                      color="purple"
                      style={{ cursor: 'pointer' }}
                      onClick={() => navigate(`/dashboard/knowledge/${doc.id}`)}
                    >
                      {doc.title}
                      {doc.relevanceScore && ` (${Math.round(doc.relevanceScore * 100)}%)`}
                    </Tag>
                  ))}
                </Space>
              </Card>
            </Col>
          )}
        </Row>
      </div>
    );
  };

  // Check if any insight has RCA data
  const hasAnyRcaData = insights.some((i) => i.rca);

  return (
    <div>
      {/* Page Header */}
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div className="page-title-section">
          <Title level={2} style={{ margin: 0 }}>
            <BulbOutlined style={{ marginRight: 8, color: '#faad14' }} />
            {t.insights?.title || 'Insights'}
          </Title>
          <Text type="secondary">{t.insights?.subtitle || 'Proactive insights and anomaly detection'}</Text>
        </div>
        <Space>
          <Tooltip title={t.insights?.refresh || 'Refresh'}>
            <Button
              icon={<ReloadOutlined spin={refreshing} />}
              onClick={() => fetchInsights(false)}
              loading={refreshing}
            >
              {t.insights?.refresh || 'Refresh'}
            </Button>
          </Tooltip>
        </Space>
      </div>

      {/* Stats Cards */}
      <div className="b2b-table-container" style={{ marginBottom: 24 }}>
        <div className="b2b-table-stats">
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon red">
              <ExclamationCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{stats.critical}</div>
              <div className="b2b-table-stat-label">{t.insights?.critical || 'Critical'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon orange">
              <WarningOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{stats.high}</div>
              <div className="b2b-table-stat-label">{t.insights?.high || 'High'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon" style={{ backgroundColor: 'rgba(250, 173, 20, 0.1)', color: '#faad14' }}>
              <InfoCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{stats.medium}</div>
              <div className="b2b-table-stat-label">{t.insights?.medium || 'Medium'}</div>
            </div>
          </div>
          <div className="b2b-table-stat-item">
            <div className="b2b-table-stat-icon green">
              <CheckCircleOutlined />
            </div>
            <div className="b2b-table-stat-content">
              <div className="b2b-table-stat-value">{stats.low}</div>
              <div className="b2b-table-stat-label">{t.insights?.low || 'Low'}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <Card variant="borderless" style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]} align="middle">
          <Col>
            <Space>
              <FilterOutlined />
              <Text strong>{t.insights?.filters || 'Filters'}:</Text>
            </Space>
          </Col>
          <Col>
            <Select
              mode="multiple"
              placeholder={t.insights?.severity || 'Severity'}
              value={severityFilter}
              onChange={setSeverityFilter}
              options={filterOptions.severity}
              style={{ minWidth: 150 }}
              allowClear
              maxTagCount={1}
            />
          </Col>
          <Col>
            <Select
              mode="multiple"
              placeholder={t.insights?.type || 'Type'}
              value={typeFilter}
              onChange={setTypeFilter}
              options={filterOptions.type}
              style={{ minWidth: 150 }}
              allowClear
              maxTagCount={1}
            />
          </Col>
          <Col>
            <Select
              mode="multiple"
              placeholder={t.insights?.status || 'Status'}
              value={statusFilter}
              onChange={setStatusFilter}
              options={filterOptions.status}
              style={{ minWidth: 150 }}
              allowClear
              maxTagCount={1}
            />
          </Col>
          <Col>
            <RangePicker
              value={dateRange}
              onChange={(dates) => setDateRange(dates)}
              placeholder={[t.insights?.startDate || 'Start Date', t.insights?.endDate || 'End Date']}
            />
          </Col>
          {hasFilters && (
            <Col>
              <Button
                icon={<ClearOutlined />}
                onClick={handleClearFilters}
              >
                {t.insights?.clearFilters || 'Clear Filters'}
              </Button>
            </Col>
          )}
        </Row>
      </Card>

      {/* Bulk Actions */}
      {selectedRowKeys.length > 0 && (
        <Card variant="borderless" style={{ marginBottom: 16 }}>
          <Space>
            <Text>{selectedRowKeys.length} {t.insights?.selected || 'selected'}</Text>
            <Button
              danger
              icon={<CloseOutlined />}
              onClick={handleBulkDismiss}
            >
              {t.insights?.dismissSelected || 'Dismiss Selected'}
            </Button>
            <Button onClick={() => setSelectedRowKeys([])}>
              {t.insights?.clearSelection || 'Clear Selection'}
            </Button>
          </Space>
        </Card>
      )}

      {/* Table */}
      <Card variant="borderless">
        <Table
          rowSelection={rowSelection}
          columns={columns}
          dataSource={insights}
          rowKey="id"
          loading={loading}
          expandable={hasAnyRcaData ? {
            expandedRowRender,
            rowExpandable: (record) => !!record.rca,
          } : undefined}
          pagination={{
            pageSize: 20,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => (t.insights?.totalInsights || 'Total {total} insights').replace('{total}', String(total)),
          }}
          scroll={{ x: 1200 }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={t.insights?.noInsightsFound || 'No insights found'}
              />
            ),
          }}
        />
      </Card>

      {/* Investigation Progress Modal */}
      <InvestigationProgress
        open={isInvestigating}
        progress={progress}
        onCancel={handleCancelInvestigation}
        insightTitle={investigatingInsight?.title}
      />
    </div>
  );
}
