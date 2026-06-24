import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Button,
  Typography,
  Space,
  Tag,
  Table,
  Popconfirm,
  Empty,
  Spin,
  Alert,
  Collapse,
  Tooltip,
} from 'antd';
import {
  DeleteOutlined,
  ReloadOutlined,
  KeyOutlined,
  LinkOutlined,
  TableOutlined,
} from '@ant-design/icons';
import DOMPurify from 'dompurify';
import { schemaApi, TableInfo, ColumnInfo } from '../lib/api';
import { useApp } from '../contexts/AppContext';

const { Text, Paragraph } = Typography;

// Type for parsed guideline
export interface ParsedGuideline {
  id: string;  // Guideline ID from Flowise (used for DELETE operations)
  index: number;  // Display index (1-based)
  userQuestion: string;
  userAnswer: string;
  hints: string[];
  detectedTables: string[];
}

interface GuidelinesListProps {
  guidelines: ParsedGuideline[];
  databaseConnectionId: string | null;
  onDelete?: (id: string) => void;  // Changed from index to id
  onRefresh?: () => void;
  loading?: boolean;
  showDeleteButton?: boolean;
}

// Cache for table columns metadata
const columnsCache = new Map<string, ColumnInfo[]>();

export function GuidelinesList({
  guidelines,
  databaseConnectionId,
  onDelete,
  onRefresh,
  loading = false,
  showDeleteButton = true,
}: GuidelinesListProps) {
  const { locale, t } = useApp();
  const [tableMetadata, setTableMetadata] = useState<Record<string, ColumnInfo[]>>({});
  const [loadingMetadata, setLoadingMetadata] = useState(false);

  // Extract all unique table names from guidelines
  const allDetectedTables = useMemo(() => {
    const tables = new Set<string>();
    guidelines.forEach((g) => {
      g.detectedTables.forEach((t) => tables.add(t));
    });
    return Array.from(tables);
  }, [guidelines]);

  // Fetch metadata for detected tables
  useEffect(() => {
    if (!databaseConnectionId || allDetectedTables.length === 0) return;

    const fetchMetadata = async () => {
      setLoadingMetadata(true);
      const newMetadata: Record<string, ColumnInfo[]> = {};

      for (const tableName of allDetectedTables) {
        // Check cache first
        if (columnsCache.has(tableName)) {
          newMetadata[tableName] = columnsCache.get(tableName)!;
          continue;
        }

        try {
          // Parse table name (schema.table or just table)
          const parts = tableName.split('.');
          let table = tableName;
          let schema: string | undefined;
          if (parts.length >= 2) {
            schema = parts[0];
            table = parts.slice(1).join('.');
          }

          const response = await schemaApi.getColumns(databaseConnectionId, table, schema);
          if (response.data.success && response.data.data) {
            newMetadata[tableName] = response.data.data;
            columnsCache.set(tableName, response.data.data);
          }
        } catch (err) {
          console.error(`Failed to fetch metadata for ${tableName}:`, err);
        }
      }

      setTableMetadata(newMetadata);
      setLoadingMetadata(false);
    };

    fetchMetadata();
  }, [databaseConnectionId, allDetectedTables]);

  const handleDelete = (id: string) => {
    if (onDelete) {
      onDelete(id);
    }
  };

  const renderTableMetadata = (tableName: string) => {
    const columns = tableMetadata[tableName];
    if (!columns || columns.length === 0) {
      return null;
    }

    return (
      <Table
        size="small"
        dataSource={columns.slice(0, 10)} // Show max 10 columns
        rowKey="columnName"
        pagination={false}
        className="guidelines-metadata-table"
        style={{ marginTop: 8 }}
        columns={[
          {
            title: t.workflows.columnLabel,
            dataIndex: 'columnName',
            key: 'columnName',
            render: (text: string, record: ColumnInfo) => (
              <Space size={4}>
                <Text>{text}</Text>
                {record.isPrimaryKey && (
                  <Tooltip title={t.workflows.primaryKey}>
                    <KeyOutlined style={{ color: '#faad14' }} />
                  </Tooltip>
                )}
                {record.isForeignKey && (
                  <Tooltip title={t.workflows.foreignKey}>
                    <LinkOutlined style={{ color: '#1890ff' }} />
                  </Tooltip>
                )}
              </Space>
            ),
          },
          {
            title: t.workflows.typeLabel,
            dataIndex: 'dataType',
            key: 'dataType',
            render: (text: string, record: ColumnInfo) => {
              let display = text.toUpperCase();
              if (record.maxLength && record.maxLength > 0) {
                display += `(${record.maxLength})`;
              }
              return <Tag>{display}</Tag>;
            },
          },
          {
            title: t.workflows.nullableLabel,
            dataIndex: 'isNullable',
            key: 'isNullable',
            width: 80,
            render: (val: boolean) =>
              val ? <Tag color="default">{t.workflows.nullableNull}</Tag> : <Tag color="red">{t.workflows.nullableNotNull}</Tag>,
          },
        ]}
      />
    );
  };

  const highlightTableReferences = (text: string, detectedTables: string[]) => {
    if (!text || detectedTables.length === 0) return text;

    // Sort tables by length (longest first) to avoid partial matches
    const sortedTables = [...detectedTables].sort((a, b) => b.length - a.length);
    let result = text;

    for (const table of sortedTables) {
      const regex = new RegExp(`(${table.replace('.', '\\.')})`, 'g');
      result = result.replace(
        regex,
        `<span class="guideline-table-highlight">$1</span>`
      );
    }

    return result;
  };

  if (guidelines.length === 0 && !loading) {
    return (
      <Empty
        description={t.workflows.noGuidelinesFound}
        style={{ marginTop: 24 }}
      >
        {onRefresh && (
          <Button
            type="primary"
            icon={<ReloadOutlined />}
            onClick={onRefresh}
          >
            {t.workflows.refresh}
          </Button>
        )}
      </Empty>
    );
  }

  return (
    <Spin spinning={loading}>
      <Space direction="vertical" style={{ width: '100%' }} size="middle">
        {onRefresh && (
          <div style={{ textAlign: 'right' }}>
            <Button
              icon={<ReloadOutlined />}
              onClick={onRefresh}
              size="small"
            >
              {t.workflows.refresh}
            </Button>
          </div>
        )}

        {guidelines.map((guideline) => (
          <Card
            key={guideline.id}
            size="small"
            style={{ borderColor: '#722ed1' }}
            title={
              <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                <Tag color="purple">
                  {t.workflows.guidelineNumber.replace('{num}', String(guideline.index))}
                </Tag>
                {showDeleteButton && onDelete && (
                  <Popconfirm
                    title={t.workflows.deleteGuidelineConfirm}
                    onConfirm={() => handleDelete(guideline.id)}
                    okText={t.common.yes}
                    cancelText={t.common.no}
                  >
                    <Button
                      type="text"
                      danger
                      size="small"
                      icon={<DeleteOutlined />}
                    />
                  </Popconfirm>
                )}
              </Space>
            }
          >
            {/* Question */}
            <div style={{ marginBottom: 12 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {t.workflows.questionLabel}
              </Text>
              <Paragraph style={{ margin: '4px 0', fontWeight: 500 }}>
                {guideline.userQuestion}
              </Paragraph>
            </div>

            {/* Hints */}
            {guideline.hints.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {t.workflows.hintsLabel}
                </Text>
                {guideline.hints.map((hint, idx) => (
                  <div
                    key={idx}
                    className="guideline-hint-item"
                  >
                    <div
                      dangerouslySetInnerHTML={{
                        __html: DOMPurify.sanitize(highlightTableReferences(
                          `${idx + 1}. ${hint}`,
                          guideline.detectedTables
                        )),
                      }}
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Table Metadata (collapsible) */}
            {guideline.detectedTables.length > 0 && databaseConnectionId && (
              <Collapse
                ghost
                size="small"
                items={[
                  {
                    key: '1',
                    label: (
                      <Space>
                        <TableOutlined />
                        <Text type="secondary">
                          {t.workflows.referencedTables.replace('{count}', String(guideline.detectedTables.length))}
                        </Text>
                        {loadingMetadata && <Spin size="small" />}
                      </Space>
                    ),
                    children: (
                      <div>
                        {guideline.detectedTables.map((table) => (
                          <div key={table} style={{ marginBottom: 12 }}>
                            <Tag color="blue" icon={<TableOutlined />}>
                              {table}
                            </Tag>
                            {renderTableMetadata(table)}
                            {!tableMetadata[table] && !loadingMetadata && (
                              <Text type="secondary" style={{ fontSize: 12 }}>
                                {t.workflows.metadataNotAvailable}
                              </Text>
                            )}
                          </div>
                        ))}
                      </div>
                    ),
                  },
                ]}
              />
            )}

            {/* Answer */}
            {guideline.userAnswer && (
              <div style={{ marginTop: 12 }}>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {t.workflows.answerLabel}
                </Text>
                <Paragraph className="guideline-answer-box">
                  {guideline.userAnswer}
                </Paragraph>
              </div>
            )}
          </Card>
        ))}

        {guidelines.length > 0 && showDeleteButton && (
          <Alert
            type="info"
            message={t.workflows.deleteGuidelineInfo}
            showIcon
          />
        )}
      </Space>
    </Spin>
  );
}

// Helper function to parse guidelines from response
export function parseGuidelinesFromResponse(result: string): ParsedGuideline[] {
  try {
    // Try to parse as JSON first
    let data: any;

    // Check if result is wrapped in "Guidelines:" prefix
    const cleaned = result.replace(/^Guidelines:\s*/i, '').trim();

    // First, try to parse as a wrapper object with "data" field
    // Format: { "status": "success", "data": [...] }
    try {
      const wrapperObj = JSON.parse(cleaned);
      if (wrapperObj && Array.isArray(wrapperObj.data)) {
        data = wrapperObj.data;
      }
    } catch {
      // Not a wrapper object, continue with array extraction
    }

    // If not extracted from wrapper, try to extract JSON array
    if (!data) {
      const jsonMatch = cleaned.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        data = JSON.parse(jsonMatch[0]);
      } else {
        // Try parsing the whole thing
        data = JSON.parse(cleaned);
      }
    }

    if (!Array.isArray(data)) {
      data = [data];
    }

    return data.map((item: any, index: number) => {
      // Handle new format where data is inside "payload" field
      const actualItem = item.payload || item;

      // Use condition as primary question if available (it's unique per guideline)
      const userQuestion = actualItem.condition || actualItem.userQuestion || actualItem.question || '';
      const userAnswer = actualItem.userAnswer || actualItem.answer || '';

      // Extract hints from guidelines array or from userAnswer
      let hints: string[] = [];
      if (Array.isArray(actualItem.guidelines)) {
        hints = actualItem.guidelines.map(
          (g: any) => g.action || g.condition || JSON.stringify(g)
        );
      } else if (actualItem.condition && actualItem.action) {
        // New format has condition/action at the same level
        hints = [actualItem.action];
      } else if (userAnswer) {
        // Try to parse numbered hints from answer
        const hintMatches = userAnswer.match(/\d+\.\s*[^\n]+/g);
        if (hintMatches) {
          hints = hintMatches.map((h: string) => h.replace(/^\d+\.\s*/, ''));
        }
      }

      // Detect table references (pattern: word.word)
      const fullText = `${userQuestion} ${userAnswer} ${hints.join(' ')} ${actualItem.action || ''} ${actualItem.content || ''}`;
      const tablePattern = /(\w+)\.(\w+)/g;
      const detectedTables = new Set<string>();
      let match;
      while ((match = tablePattern.exec(fullText)) !== null) {
        // Filter out common false positives
        const candidate = match[0];
        if (
          !candidate.match(/^\d/) && // Not starting with number
          !candidate.match(/\.js$|\.ts$|\.json$|\.css$|\.html$/) // Not file extensions
        ) {
          detectedTables.add(candidate);
        }
      }

      return {
        id: item.id || String(index + 1),  // Use id from Flowise response, fallback to index string
        index: item.index || index + 1,
        userQuestion,
        userAnswer,
        hints,
        detectedTables: Array.from(detectedTables),
      };
    });
  } catch (error) {
    console.error('Failed to parse guidelines:', error);
    return [];
  }
}

export default GuidelinesList;
