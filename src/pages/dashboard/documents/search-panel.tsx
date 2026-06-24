import { useState } from 'react';
import {
  Drawer,
  Input,
  Button,
  Space,
  Switch,
  Slider,
  Card,
  Tag,
  Empty,
  Spin,
  Typography,
  Divider,
  Collapse,
  Tooltip,
  message,
} from 'antd';
import {
  SearchOutlined,
  FileTextOutlined,
  NumberOutlined,
  ThunderboltOutlined,
  InfoCircleOutlined,
  CopyOutlined,
  BookOutlined,
} from '@ant-design/icons';
import { documentIntelApi, type IntelSearchResult, type IntelQueryResult } from '@/lib/api';
import { useApp } from '@/contexts/AppContext';

const { TextArea } = Input;
const { Text, Paragraph, Title } = Typography;

interface SearchPanelProps {
  visible: boolean;
  onClose: () => void;
  documentId?: string;
  documentTitle?: string;
}

export default function SearchPanel({
  visible,
  onClose,
  documentId,
  documentTitle,
}: SearchPanelProps) {
  const { t } = useApp();
  const [question, setQuestion] = useState('');
  const [usePageIndex, setUsePageIndex] = useState(true);
  const [topN, setTopN] = useState(10);
  const [searching, setSearching] = useState(false);
  const [mode, setMode] = useState<'search' | 'query'>('query');

  // Results state
  const [searchResults, setSearchResults] = useState<IntelSearchResult[]>([]);
  const [queryResult, setQueryResult] = useState<IntelQueryResult | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = async () => {
    if (!question.trim()) {
      message.warning(t.documentIntelligence.enterQuestionWarning);
      return;
    }

    setSearching(true);
    setHasSearched(true);
    setSearchResults([]);
    setQueryResult(null);

    try {
      if (mode === 'search') {
        // Vector search only
        const response = await documentIntelApi.vectorSearch({
          question: question.trim(),
          topN,
          filter: documentId ? { documentId } : undefined,
        });
        if (response.data?.success) {
          setSearchResults(response.data.data.results || []);
        }
      } else {
        // Hybrid query (pgvector + PageIndex + LLM answer)
        const queryFn = documentId
          ? () =>
              documentIntelApi.queryDoc(documentId, {
                question: question.trim(),
                topN,
                usePageIndex,
              })
          : () =>
              documentIntelApi.query({
                question: question.trim(),
                topN,
                usePageIndex,
              });

        const response = await queryFn();
        if (response.data?.success) {
          setQueryResult(response.data.data);
          setSearchResults(response.data.data.chunks || []);
        }
      }
    } catch (error: any) {
      console.error('Search failed:', error);
      const errorMsg = error.response?.data?.error || 'Search failed';
      message.error(errorMsg);
    } finally {
      setSearching(false);
    }
  };

  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    message.success(t.documentIntelligence.copiedToClipboard);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSearch();
    }
  };

  const handleReset = () => {
    setQuestion('');
    setSearchResults([]);
    setQueryResult(null);
    setHasSearched(false);
  };

  const scoreColor = (score: number) => {
    if (score >= 0.8) return '#52c41a';
    if (score >= 0.6) return '#faad14';
    return '#ff4d4f';
  };

  return (
    <Drawer
      title={
        <Space>
          <SearchOutlined />
          <span>
            {documentTitle
              ? `${t.documentIntelligence.searchPrefix}${documentTitle}`
              : t.documentIntelligence.searchDrawerTitle}
          </span>
        </Space>
      }
      placement="right"
      open={visible}
      onClose={onClose}
      width={680}
      extra={
        <Button size="small" onClick={handleReset}>
          {t.common.clear}
        </Button>
      }
    >
      {/* Search Controls */}
      <div style={{ marginBottom: 20 }}>
        {/* Mode Toggle */}
        <div style={{ marginBottom: 16, display: 'flex', gap: 8 }}>
          <Button
            type={mode === 'query' ? 'primary' : 'default'}
            icon={<ThunderboltOutlined />}
            onClick={() => setMode('query')}
            size="small"
          >
            {t.documentIntelligence.hybridQA}
          </Button>
          <Button
            type={mode === 'search' ? 'primary' : 'default'}
            icon={<SearchOutlined />}
            onClick={() => setMode('search')}
            size="small"
          >
            {t.documentIntelligence.vectorSearch}
          </Button>
          {documentId && (
            <Tag color="blue" style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center' }}>
              <BookOutlined style={{ marginRight: 4 }} />
              {t.documentIntelligence.singleDocument}
            </Tag>
          )}
        </div>

        {/* Question Input */}
        <TextArea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            mode === 'query'
              ? t.documentIntelligence.queryPlaceholder
              : t.documentIntelligence.searchQueryPlaceholder
          }
          autoSize={{ minRows: 2, maxRows: 4 }}
          style={{ marginBottom: 12 }}
        />

        {/* Options */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <Space size="middle">
            {mode === 'query' && (
              <Space>
                <Tooltip title={t.documentIntelligence.usePageIndexTooltip}>
                  <InfoCircleOutlined style={{ color: '#999' }} />
                </Tooltip>
                <Text type="secondary" style={{ fontSize: 13 }}>
                  {t.documentIntelligence.usePageIndexLabel}
                </Text>
                <Switch
                  checked={usePageIndex}
                  onChange={setUsePageIndex}
                  size="small"
                />
              </Space>
            )}
            <Space>
              <Text type="secondary" style={{ fontSize: 13 }}>
                {t.documentIntelligence.topNLabel}
              </Text>
              <Slider
                value={topN}
                onChange={setTopN}
                min={5}
                max={20}
                step={1}
                style={{ width: 100 }}
                tooltip={{ formatter: (val) => `${val} ${t.documentIntelligence.nResults}` }}
              />
              <Text strong style={{ fontSize: 13, minWidth: 20 }}>
                {topN}
              </Text>
            </Space>
          </Space>

          <Button
            type="primary"
            icon={<SearchOutlined />}
            onClick={handleSearch}
            loading={searching}
            disabled={!question.trim()}
          >
            {mode === 'query' ? t.documentIntelligence.askBtn : t.documentIntelligence.searchBtn}
          </Button>
        </div>
      </div>

      <Divider style={{ margin: '12px 0' }} />

      {/* Results Section */}
      {searching ? (
        <div style={{ textAlign: 'center', padding: 60 }}>
          <Spin size="large" />
          <div style={{ marginTop: 16 }}>
            <Text type="secondary">
              {mode === 'query'
                ? t.documentIntelligence.analyzingDocs
                : t.documentIntelligence.searchingVectors}
            </Text>
          </div>
        </div>
      ) : !hasSearched ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            <Space direction="vertical" size={4}>
              <Text type="secondary">{t.documentIntelligence.enterQuestion}</Text>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {mode === 'query'
                  ? t.documentIntelligence.hybridModeDesc
                  : t.documentIntelligence.vectorModeDesc}
              </Text>
            </Space>
          }
        />
      ) : (
        <>
          {/* Answer Box (for hybrid query mode) */}
          {queryResult?.answer && (
            <Card
              size="small"
              style={{
                marginBottom: 16,
                borderLeft: '4px solid #1677ff',
                background: '#f6f8ff',
              }}
              title={
                <Space>
                  <ThunderboltOutlined style={{ color: '#1677ff' }} />
                  <span>{t.documentIntelligence.aiAnswer}</span>
                  <Tooltip title={t.documentIntelligence.copyAnswer}>
                    <Button
                      type="text"
                      size="small"
                      icon={<CopyOutlined />}
                      onClick={() => handleCopyText(queryResult.answer)}
                    />
                  </Tooltip>
                </Space>
              }
            >
              <Paragraph style={{ marginBottom: 8, whiteSpace: 'pre-wrap' }}>
                {queryResult.answer}
              </Paragraph>
              {queryResult.citations && queryResult.citations.length > 0 && (
                <>
                  <Divider style={{ margin: '8px 0' }} />
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {t.documentIntelligence.citationsLabel}
                  </Text>
                  <div style={{ marginTop: 4, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {queryResult.citations.map((cite, idx) => (
                      <Tag key={idx} color="blue" style={{ fontSize: 11 }}>
                        {cite.documentTitle} - p.{cite.pageNumber}
                        {cite.section ? ` (${cite.section})` : ''}
                      </Tag>
                    ))}
                  </div>
                </>
              )}
            </Card>
          )}

          {/* Search Results Count */}
          <div style={{ marginBottom: 12 }}>
            <Text type="secondary">
              {`${searchResults.length} ${t.documentIntelligence.foundChunks}`}
            </Text>
          </div>

          {/* Chunk Results */}
          {searchResults.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={t.documentIntelligence.noChunksFound}
            />
          ) : (
            <Collapse
              accordion
              defaultActiveKey={['0']}
              items={searchResults.map((result, index) => ({
                key: String(index),
                label: (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <Tag
                      color={scoreColor(result.score)}
                      style={{ margin: 0, fontWeight: 600, fontSize: 11 }}
                    >
                      {(result.score * 100).toFixed(1)}%
                    </Tag>
                    <FileTextOutlined style={{ color: '#999' }} />
                    <Text
                      ellipsis
                      style={{ maxWidth: 280, fontSize: 13 }}
                      title={result.documentTitle}
                    >
                      {result.documentTitle}
                    </Text>
                    <Tag icon={<NumberOutlined />} style={{ margin: 0, fontSize: 11 }}>
                      p.{result.pageNumber}
                    </Tag>
                    {result.section && (
                      <Tag color="default" style={{ margin: 0, fontSize: 11 }}>
                        {result.section}
                      </Tag>
                    )}
                  </div>
                ),
                children: (
                  <div>
                    <Paragraph
                      style={{
                        fontSize: 13,
                        lineHeight: 1.6,
                        whiteSpace: 'pre-wrap',
                        maxHeight: 300,
                        overflow: 'auto',
                      }}
                    >
                      {result.content}
                    </Paragraph>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        marginTop: 8,
                      }}
                    >
                      <Button
                        type="text"
                        size="small"
                        icon={<CopyOutlined />}
                        onClick={() => handleCopyText(result.content)}
                      >
                        {t.common.copy}
                      </Button>
                    </div>
                  </div>
                ),
              }))}
            />
          )}
        </>
      )}
    </Drawer>
  );
}
