import { useEffect, useState, useCallback } from 'react';
import {
  Table,
  Button,
  Tag,
  Space,
  Select,
  Card,
  Statistic,
  Row,
  Col,
  Segmented,
  Checkbox,
  App,
  Typography,
  Empty,
} from 'antd';
import type { TableProps } from 'antd';
import { SwapOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { evalApi, evalProblemSetApi } from '@/lib/api';

const { Text } = Typography;

interface EvalRun {
  id: string;
  name: string;
  status: string;
  llmConfigSnapshot: any;
  passRate: number | null;
  passedCount: number;
  warnedCount: number;
  failedCount: number;
  totalCases: number;
}

interface CompareResult {
  runA: { id: string; name: string; passRate: number; avgJudgeScore: number; totalCases: number };
  runB: { id: string; name: string; passRate: number; avgJudgeScore: number; totalCases: number };
  differences: Array<{
    testCaseId: string;
    testCaseName: string;
    category: string;
    statusA: string;
    statusB: string;
  }>;
}

export default function CompareTab() {
  const [view, setView] = useState<'single' | 'problemSet'>('single');
  const { t } = useApp();
  const { message } = App.useApp();
  const [runs, setRuns] = useState<EvalRun[]>([]);
  const [runA, setRunA] = useState<string | undefined>();
  const [runB, setRunB] = useState<string | undefined>();
  const [comparison, setComparison] = useState<CompareResult | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchRuns = useCallback(async () => {
    try {
      const res = await evalApi.listRuns();
      setRuns((res.data.data || []).filter((r: EvalRun) => r.status === 'completed'));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchRuns();
  }, [fetchRuns]);

  const handleCompare = async () => {
    if (!runA || !runB) {
      message.warning(t.eval?.selectBothRuns || 'Please select both runs');
      return;
    }
    try {
      setLoading(true);
      const res = await evalApi.compareRuns(runA, runB);
      setComparison(res.data.data);
    } catch (err: any) {
      message.error(err?.response?.data?.error || t.eval?.compareError || 'Failed to compare runs');
    } finally {
      setLoading(false);
    }
  };

  const statusTag = (status: string) => (
    <Tag color={status === 'passed' ? 'green' : status === 'warned' ? 'orange' : status === 'failed' ? 'red' : 'default'}>
      {status}
    </Tag>
  );

  const diffColumns: TableProps<CompareResult['differences'][0]>['columns'] = [
    {
      title: t.eval?.testCaseName || 'Test Case',
      dataIndex: 'testCaseName',
      key: 'name',
      ellipsis: true,
    },
    {
      title: t.eval?.category || 'Category',
      dataIndex: 'category',
      key: 'category',
      width: 140,
      render: (cat: string) => <Tag>{cat}</Tag>,
    },
    {
      title: 'Run A',
      dataIndex: 'statusA',
      key: 'statusA',
      width: 100,
      render: statusTag,
    },
    {
      title: 'Run B',
      dataIndex: 'statusB',
      key: 'statusB',
      width: 100,
      render: statusTag,
    },
  ];

  const runOptions = runs.map(r => ({
    label: `${r.name} (${r.llmConfigSnapshot?.model || 'unknown'})`,
    value: r.id,
  }));

  return (
    <>
      <Segmented
        options={[
          { label: t.eval?.problemSet?.singleRunCompare || 'Single Question', value: 'single' },
          { label: t.eval?.problemSet?.compareTabLabel || 'Problem Set Runs', value: 'problemSet' },
        ]}
        value={view}
        onChange={(v) => setView(v as 'single' | 'problemSet')}
        style={{ marginBottom: 16 }}
      />
      {view === 'single' ? (
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          {/* Selection */}
          <Card size="small">
            <Space wrap>
              <Select
                style={{ width: 280 }}
                placeholder="Select Run A"
                options={runOptions}
                value={runA}
                onChange={setRunA}
                allowClear
              />
              <SwapOutlined style={{ fontSize: 18, color: '#999' }} />
              <Select
                style={{ width: 280 }}
                placeholder="Select Run B"
                options={runOptions}
                value={runB}
                onChange={setRunB}
                allowClear
              />
              <Button type="primary" onClick={handleCompare} loading={loading} disabled={!runA || !runB}>
                {t.eval?.compareRuns || 'Compare'}
              </Button>
            </Space>
          </Card>

          {/* Summary */}
          {comparison && (
            <>
              <Row gutter={16}>
                <Col span={12}>
                  <Card title={`Run A: ${comparison.runA.name}`} size="small">
                    <Row gutter={16}>
                      <Col span={8}>
                        <Statistic title={t.eval?.passRate || 'Pass Rate'} value={Math.round(comparison.runA.passRate * 100)} suffix="%" />
                      </Col>
                      <Col span={8}>
                        <Statistic title="Avg Judge Score" value={comparison.runA.avgJudgeScore?.toFixed(2) || '-'} />
                      </Col>
                      <Col span={8}>
                        <Statistic title="Total Cases" value={comparison.runA.totalCases} />
                      </Col>
                    </Row>
                  </Card>
                </Col>
                <Col span={12}>
                  <Card title={`Run B: ${comparison.runB.name}`} size="small">
                    <Row gutter={16}>
                      <Col span={8}>
                        <Statistic title={t.eval?.passRate || 'Pass Rate'} value={Math.round(comparison.runB.passRate * 100)} suffix="%" />
                      </Col>
                      <Col span={8}>
                        <Statistic title="Avg Judge Score" value={comparison.runB.avgJudgeScore?.toFixed(2) || '-'} />
                      </Col>
                      <Col span={8}>
                        <Statistic title="Total Cases" value={comparison.runB.totalCases} />
                      </Col>
                    </Row>
                  </Card>
                </Col>
              </Row>

              {/* Differences */}
              <Card title={t.eval?.differences || 'Differences'} size="small">
                {comparison.differences.length > 0 ? (
                  <Table
                    size="small"
                    columns={diffColumns}
                    dataSource={comparison.differences}
                    rowKey="testCaseId"
                    pagination={false}
                  />
                ) : (
                  <Empty description="No differences found" />
                )}
              </Card>
            </>
          )}

          {!comparison && !loading && (
            <Empty description={t.eval?.noData || 'Select two completed runs to compare'} />
          )}
        </Space>
      ) : (
        <ProblemSetCompareView />
      )}
    </>
  );
}

interface PSRunOption {
  id: string;
  name: string;
  llmConfigSnapshot: any;
  trialsPerSet: number;
  totalSets: number;
  passed: number;
  warned: number;
  failed: number;
  passRate: number | null;
}

interface PSCompareStep {
  stepOrder: number;
  stepName: string;
  statusA: string | null;
  statusB: string | null;
  changed: boolean;
}

interface PSCompareTrial {
  trialNumber: number;
  runA: { status: string; passRate: number | null; passed: number; warned: number; failed: number } | null;
  runB: { status: string; passRate: number | null; passed: number; warned: number; failed: number } | null;
  steps: PSCompareStep[];
}

interface PSComparePS {
  problemSetId: string;
  problemSetName: string;
  trials: PSCompareTrial[];
}

interface PSCompareResult {
  runA: { id: string; name: string; passRate: number | null; totalSets: number; trialsPerSet: number; passed: number; warned: number; failed: number };
  runB: { id: string; name: string; passRate: number | null; totalSets: number; trialsPerSet: number; passed: number; warned: number; failed: number };
  problemSets: PSComparePS[];
}

const psRunStatusColors: Record<string, string> = {
  running: 'blue', completed: 'green', failed: 'red', cancelled: 'orange', pending: 'default',
};

function ProblemSetCompareView() {
  const { t } = useApp();
  const { message } = App.useApp();
  const ps = t.eval?.problemSet;
  const [psRuns, setPsRuns] = useState<PSRunOption[]>([]);
  const [runA, setRunA] = useState<string | undefined>();
  const [runB, setRunB] = useState<string | undefined>();
  const [comparison, setComparison] = useState<PSCompareResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [showDiffOnly, setShowDiffOnly] = useState(false);

  useEffect(() => {
    evalProblemSetApi.listRuns()
      .then(res => setPsRuns((res.data.data || []).filter((r: any) => r.status === 'completed')))
      .catch(() => {});
  }, []);

  const handleCompare = async () => {
    if (!runA || !runB) {
      message.warning(t.eval?.selectBothRuns || 'Please select both runs');
      return;
    }
    try {
      setLoading(true);
      const res = await evalProblemSetApi.compareRuns(runA, runB);
      setComparison(res.data.data);
    } catch (err: any) {
      message.error(err?.response?.data?.error || ps?.loadError || 'Failed to compare');
    } finally {
      setLoading(false);
    }
  };

  const runOptions = psRuns.map(r => ({
    label: `${r.name} (${r.llmConfigSnapshot?.model || 'unknown'})`,
    value: r.id,
  }));

  const displayedPs = comparison
    ? showDiffOnly
      ? comparison.problemSets.filter(p => p.trials.some(tr => tr.steps.some(s => s.changed)))
      : comparison.problemSets
    : [];

  const avgPassRate = (record: PSComparePS, side: 'runA' | 'runB'): number | null => {
    const rates = record.trials.map(tr => tr[side]?.passRate ?? null).filter((v): v is number => v != null);
    return rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null;
  };

  const psColumns = [
    {
      title: ps?.name || 'Problem Set',
      dataIndex: 'problemSetName',
      key: 'name',
    },
    {
      title: 'Run A Pass Rate',
      key: 'passRateA',
      render: (_: unknown, record: PSComparePS) => {
        const avg = avgPassRate(record, 'runA');
        return avg != null ? `${(avg * 100).toFixed(1)}%` : '—';
      },
    },
    {
      title: 'Run B Pass Rate',
      key: 'passRateB',
      render: (_: unknown, record: PSComparePS) => {
        const avgB = avgPassRate(record, 'runB');
        const avgA = avgPassRate(record, 'runA');
        if (avgB == null) return '—';
        const pct = `${(avgB * 100).toFixed(1)}%`;
        if (avgA == null) return pct;
        if (avgB > avgA) return <span>{pct} <span style={{ color: '#52c41a' }}>▲</span></span>;
        if (avgB < avgA) return <span>{pct} <span style={{ color: '#ff4d4f' }}>▼</span></span>;
        return pct;
      },
    },
  ];

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Card size="small">
        <Space wrap>
          <Select
            style={{ width: 280 }}
            placeholder={ps?.comparePSRunA || 'Select Run A'}
            options={runOptions}
            value={runA}
            onChange={setRunA}
            allowClear
          />
          <SwapOutlined style={{ fontSize: 18, color: '#999' }} />
          <Select
            style={{ width: 280 }}
            placeholder={ps?.comparePSRunB || 'Select Run B'}
            options={runOptions}
            value={runB}
            onChange={setRunB}
            allowClear
          />
          <Button type="primary" onClick={handleCompare} loading={loading} disabled={!runA || !runB}>
            {ps?.compareButton || 'Compare'}
          </Button>
        </Space>
      </Card>

      {comparison && (
        <>
          <Row gutter={16}>
            <Col span={12}>
              <Card title={`Run A: ${comparison.runA.name}`} size="small">
                <Row gutter={16}>
                  <Col span={8}><Statistic title={t.eval?.passRate || 'Pass Rate'} value={comparison.runA.passRate != null ? Math.round(comparison.runA.passRate * 100) : 0} suffix="%" /></Col>
                  <Col span={8}><Statistic title="Sets × Trials" value={`${comparison.runA.totalSets}×${comparison.runA.trialsPerSet}`} /></Col>
                  <Col span={8}><Statistic title="P / W / F" value={`${comparison.runA.passed} / ${comparison.runA.warned} / ${comparison.runA.failed}`} /></Col>
                </Row>
              </Card>
            </Col>
            <Col span={12}>
              <Card title={`Run B: ${comparison.runB.name}`} size="small">
                <Row gutter={16}>
                  <Col span={8}><Statistic title={t.eval?.passRate || 'Pass Rate'} value={comparison.runB.passRate != null ? Math.round(comparison.runB.passRate * 100) : 0} suffix="%" /></Col>
                  <Col span={8}><Statistic title="Sets × Trials" value={`${comparison.runB.totalSets}×${comparison.runB.trialsPerSet}`} /></Col>
                  <Col span={8}><Statistic title="P / W / F" value={`${comparison.runB.passed} / ${comparison.runB.warned} / ${comparison.runB.failed}`} /></Col>
                </Row>
              </Card>
            </Col>
          </Row>

          <Card
            title={t.eval?.differences || 'Differences'}
            size="small"
            extra={
              <Checkbox checked={showDiffOnly} onChange={e => setShowDiffOnly(e.target.checked)}>
                {ps?.showDiffOnly || 'Show differences only'}
              </Checkbox>
            }
          >
            <Table
              size="small"
              columns={psColumns}
              dataSource={displayedPs}
              rowKey="problemSetId"
              pagination={false}
              expandable={{
                expandedRowRender: (record: PSComparePS) => (
                  <div style={{ padding: '8px 0' }}>
                    {record.trials.map(trial => (
                      <div key={trial.trialNumber} style={{ marginBottom: 12 }}>
                        <div style={{ marginBottom: 4 }}>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {ps?.trial || 'Trial'} {trial.trialNumber}
                          </Text>
                          {trial.runA && (
                            <Tag color={psRunStatusColors[trial.runA.status] || 'default'} style={{ marginLeft: 8 }}>
                              A: {trial.runA.status}
                            </Tag>
                          )}
                          {trial.runB && (
                            <Tag color={psRunStatusColors[trial.runB.status] || 'default'} style={{ marginLeft: 8 }}>
                              B: {trial.runB.status}
                            </Tag>
                          )}
                        </div>
                        {trial.steps.map(step => (
                          <div
                            key={step.stepOrder}
                            style={{
                              display: 'flex', gap: 8, alignItems: 'center',
                              padding: '3px 6px',
                              background: step.changed ? '#fff7e6' : undefined,
                              borderRadius: 4, marginBottom: 2,
                            }}
                          >
                            <Text type="secondary" style={{ minWidth: 20, fontSize: 12 }}>{step.stepOrder}</Text>
                            <Text style={{ flex: 1, fontSize: 12 }}>{step.stepName}</Text>
                            <Tag
                              color={step.statusA === 'pass' ? 'green' : step.statusA === 'warn' ? 'orange' : step.statusA ? 'red' : 'default'}
                              style={{ minWidth: 52, textAlign: 'center' }}
                            >
                              {step.statusA || '—'}
                            </Tag>
                            <Tag
                              color={step.statusB === 'pass' ? 'green' : step.statusB === 'warn' ? 'orange' : step.statusB ? 'red' : 'default'}
                              style={{ minWidth: 52, textAlign: 'center' }}
                            >
                              {step.statusB || '—'}
                            </Tag>
                            {step.changed && (
                              <Tag color="orange" style={{ fontSize: 11 }}>
                                {ps?.stepChanged || 'Changed'}
                              </Tag>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                ),
              }}
            />
          </Card>
        </>
      )}

      {!comparison && !loading && (
        <Empty description={ps?.noComparison || 'Select two completed Problem Set runs to compare'} />
      )}
    </Space>
  );
}
