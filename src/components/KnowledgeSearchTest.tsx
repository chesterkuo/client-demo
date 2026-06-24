import { useState, useEffect } from 'react';
import {
  Modal,
  Input,
  Select,
  Space,
  Card,
  List,
  Tag,
  Typography,
  Empty,
  Spin,
  Progress,
  Divider,
  Switch,
  Tooltip,
  Collapse,
} from 'antd';
import { SearchOutlined, FileTextOutlined, ExperimentOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { knowledgeApi, KnowledgeSearchResult, DocType, DocTypeOption } from '@/lib/api';
import type { SynthesisResult } from '@/lib/api';

const { Text, Paragraph } = Typography;

// Doc type tag colors
const docTypeColors: Record<DocType, string> = {
  POLICY: 'blue',
  SOP: 'green',
  INCIDENT_REPORT: 'red',
  MANUAL: 'purple',
  FAQ: 'orange',
};

interface KnowledgeSearchTestProps {
  visible: boolean;
  onClose: () => void;
  docTypes: DocTypeOption[];
}

export default function KnowledgeSearchTest({
  visible,
  onClose,
  docTypes,
}: KnowledgeSearchTestProps) {
  const { locale, t, isDark } = useApp();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<KnowledgeSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [docTypeFilter, setDocTypeFilter] = useState<DocType | undefined>();
  const [synthesizeEnabled, setSynthesizeEnabled] = useState(false);
  const [synthesisResult, setSynthesisResult] = useState<SynthesisResult | null>(null);
  const [synthesizerConfigured, setSynthesizerConfigured] = useState(false);

  // Check if synthesizer LLM is configured
  useEffect(() => {
    if (visible) {
      knowledgeApi.getSettings().then(res => {
        setSynthesizerConfigured(!!res.data.data.synthesizerLlmConfigId);
      }).catch(() => {});
    }
  }, [visible]);

  // Clear synthesis result when toggle is turned off
  useEffect(() => {
    if (!synthesizeEnabled) {
      setSynthesisResult(null);
    }
  }, [synthesizeEnabled]);

  // Handle search
  const handleSearch = async () => {
    if (!query.trim()) return;

    setSearching(true);
    setHasSearched(true);
    setSynthesisResult(null);
    try {
      if (synthesizeEnabled) {
        const filter = docTypeFilter ? { docTypes: [docTypeFilter] } : undefined;
        const response = await knowledgeApi.synthesize({ question: query, mode: 'qa', topN: 10, filter });
        if (response.data.data) {
          setSynthesisResult(response.data.data);
          setResults([]);
        } else {
          // No synthesis, fall back to regular search
          const searchResponse = await knowledgeApi.search(query, docTypeFilter ? { docTypes: [docTypeFilter] } : undefined, 10);
          setResults(searchResponse.data.results || []);
        }
      } else {
        const filter = docTypeFilter ? { docTypes: [docTypeFilter] } : undefined;
        const response = await knowledgeApi.search(query, filter, 10);
        setResults(response.data.results || []);
      }
    } catch (error) {
      console.error('Search failed:', error);
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  // Get doc type label
  const getDocTypeLabel = (docType: DocType) => {
    const option = docTypes.find((dt) => dt.value === docType);
    if (option) {
      return locale === 'en' ? option.label : option.labelZh;
    }
    return docType;
  };

  // Handle close
  const handleClose = () => {
    setQuery('');
    setResults([]);
    setHasSearched(false);
    setDocTypeFilter(undefined);
    setSynthesizeEnabled(false);
    setSynthesisResult(null);
    onClose();
  };

  return (
    <Modal
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 40,
            height: 40,
            borderRadius: 10,
            background: 'linear-gradient(135deg, #52c41a, #95de64)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <ExperimentOutlined style={{ color: '#fff', fontSize: 18 }} />
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>{t.knowledge.testSearch}</div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {t.knowledge.searchTestSubtitle}
            </Text>
          </div>
        </div>
      }
      open={visible}
      onCancel={handleClose}
      width={900}
      footer={null}
      className="b2b-modal"
    >
      <div className="modal-section">
        <div className="modal-section-header">
          <SearchOutlined style={{ color: '#1890ff' }} />
          <span>{t.knowledge.searchQueryLabel}</span>
        </div>
        <Space.Compact style={{ width: '100%' }}>
          <Input
            size="large"
            placeholder={t.knowledge.searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onPressEnter={handleSearch}
            prefix={<SearchOutlined />}
            style={{ flex: 1, borderRadius: '10px 0 0 10px' }}
          />
          <Select
            size="large"
            style={{ width: 180 }}
            placeholder={t.knowledge.allTypes}
            allowClear
            value={docTypeFilter}
            onChange={setDocTypeFilter}
            options={docTypes.map((dt) => ({
              value: dt.value,
              label: locale === 'en' ? dt.label : dt.labelZh,
            }))}
          />
          <Input.Search
            size="large"
            enterButton={t.common.search}
            loading={searching}
            onSearch={handleSearch}
            style={{ width: 120 }}
          />
        </Space.Compact>
        <div style={{ marginTop: 10, display: 'flex', alignItems: 'center' }}>
          <Tooltip title={synthesizerConfigured ? (t.knowledgeSettings?.synthesizeDesc || 'Get a reasoned answer') : (t.knowledgeSettings?.noSynthesizerLlm || 'Configure Synthesizer LLM first')}>
            <Space>
              <Switch
                checked={synthesizeEnabled}
                onChange={setSynthesizeEnabled}
                disabled={!synthesizerConfigured}
                size="small"
              />
              <Text type={synthesizeEnabled ? undefined : 'secondary'} style={{ fontSize: 13 }}>
                <ThunderboltOutlined /> {t.knowledgeSettings?.synthesize || 'Synthesize'}
              </Text>
            </Space>
          </Tooltip>
        </div>
      </div>

      <Divider style={{ margin: '20px 0' }} />

      {/* Results */}
      <div className="modal-section">
        <div className="modal-section-header">
          <FileTextOutlined style={{ color: '#52c41a' }} />
          <span>{t.knowledge.searchResults || 'Search Results'}</span>
        </div>
        {searching ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin size="large" />
          </div>
        ) : hasSearched ? (
          synthesisResult ? (
            <div style={{ marginTop: 16 }}>
              <Divider>{t.knowledgeSettings?.synthesisResult || 'Synthesis Result'}</Divider>

              <div style={{ marginBottom: 12 }}>
                <Tag color={
                  synthesisResult.confidence >= 0.8 ? 'green' :
                  synthesisResult.confidence >= 0.5 ? 'orange' : 'red'
                }>
                  {t.knowledgeSettings?.synthesisConfidence || 'Confidence'}: {(synthesisResult.confidence * 100).toFixed(0)}%
                  {' — '}
                  {synthesisResult.confidence >= 0.8
                    ? (t.knowledgeSettings?.synthesisConfidenceHigh || 'High')
                    : synthesisResult.confidence >= 0.5
                      ? (t.knowledgeSettings?.synthesisConfidenceMedium || 'Medium')
                      : (t.knowledgeSettings?.synthesisConfidenceLow || 'Low')
                  }
                </Tag>
                <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                  {synthesisResult.sourceDocIds.length} {t.knowledgeSettings?.synthesisSources || 'sources'} | {synthesisResult.model}
                </Text>
              </div>

              <Card size="small" style={{ marginBottom: 12 }}>
                <Paragraph style={{ whiteSpace: 'pre-wrap' }}>{synthesisResult.answer}</Paragraph>
              </Card>

              {synthesisResult.citations.length > 0 && (
                <Collapse
                  size="small"
                  items={[{
                    key: 'citations',
                    label: `${t.knowledgeSettings?.synthesisSources || 'Sources'} (${synthesisResult.citations.length})`,
                    children: (
                      <List
                        size="small"
                        dataSource={synthesisResult.citations}
                        renderItem={(citation, i) => (
                          <List.Item>
                            <div>
                              <Text strong>{i + 1}. {citation.docTitle}</Text>
                              {citation.excerpt && (
                                <Paragraph type="secondary" style={{ fontSize: 12, margin: '4px 0 0 0' }}>
                                  &ldquo;{citation.excerpt}&rdquo;
                                </Paragraph>
                              )}
                            </div>
                          </List.Item>
                        )}
                      />
                    ),
                  }]}
                />
              )}
            </div>
          ) : results.length > 0 ? (
            <div>
              <Text type="secondary" style={{ marginBottom: 16, display: 'block' }}>
                {t.knowledge.foundResults.replace('{count}', String(results.length))}
              </Text>
              <List
                dataSource={results}
                renderItem={(item, index) => (
                  <Card
                    size="small"
                    className="search-result-card"
                    style={{
                      background: isDark ? 'rgba(255, 255, 255, 0.04)' : undefined,
                      borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : undefined,
                    }}
                  >
                    <Space direction="vertical" style={{ width: '100%' }} size="small">
                      {/* Header */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Space>
                          <Tag color="blue">#{index + 1}</Tag>
                          <Tag color={docTypeColors[item.payload.docType]}>
                            {getDocTypeLabel(item.payload.docType)}
                          </Tag>
                          <Space size={4}>
                            <FileTextOutlined />
                            <Text strong>{item.payload.title}</Text>
                          </Space>
                        </Space>
                        <Space>
                          <Text type="secondary">{t.knowledge.relevanceScore}:</Text>
                          <Progress
                            type="circle"
                            size={40}
                            percent={Math.round(item.score * 100)}
                            format={(percent) => `${percent}%`}
                            strokeColor={
                              item.score >= 0.7 ? '#52c41a' : item.score >= 0.5 ? '#faad14' : '#ff4d4f'
                            }
                          />
                        </Space>
                      </div>

                      {/* Content Preview */}
                      <div
                        className="content-preview-box"
                        style={{
                          background: isDark ? 'rgba(255, 255, 255, 0.08)' : '#f5f5f5',
                        }}
                      >
                        <Paragraph
                          ellipsis={{ rows: 4, expandable: true }}
                          style={{ color: isDark ? 'rgba(255, 255, 255, 0.85)' : undefined }}
                        >
                          {item.payload.content}
                        </Paragraph>
                      </div>

                      {/* Metadata Tags */}
                      {(item.payload.departments?.length ||
                        item.payload.regions?.length ||
                        item.payload.productLines?.length) && (
                        <Space size={[0, 4]} wrap>
                          {item.payload.departments?.map((dept) => (
                            <Tag key={dept} color="cyan" style={{ fontSize: 11 }}>
                              {dept}
                            </Tag>
                          ))}
                          {item.payload.regions?.map((region) => (
                            <Tag key={region} color="geekblue" style={{ fontSize: 11 }}>
                              {region}
                            </Tag>
                          ))}
                          {item.payload.productLines?.map((pl) => (
                            <Tag key={pl} color="purple" style={{ fontSize: 11 }}>
                              {pl}
                            </Tag>
                          ))}
                        </Space>
                      )}
                    </Space>
                  </Card>
                )}
              />
            </div>
          ) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={t.knowledge.noResults}
            />
          )
        ) : (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={t.knowledge.enterQueryToSearch}
          />
        )}
      </div>
    </Modal>
  );
}
