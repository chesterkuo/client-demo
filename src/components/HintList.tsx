import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, Button, Input, Space, Typography, Alert, Spin, Divider, Tooltip } from 'antd';
import { PlusOutlined, DeleteOutlined, DatabaseOutlined, WarningOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { ColumnSelector } from './ColumnSelector';
import { schemaApi, TableInfo, SelectedColumn, ColumnInfo } from '../lib/api';
import { useApp } from '../contexts/AppContext';

const { TextArea } = Input;

// Cache for column info per table to avoid repeated API calls
const columnCache: Record<string, ColumnInfo[]> = {};

// Parse table.column references from hint text
function parseTableColumnReferences(text: string): Array<{ table: string; column?: string; full: string }> {
  // Match patterns like: schema.table.column, table.column, or just schema.table
  // Pattern: word.word or word.word.word (with optional Chinese characters)
  const pattern = /([a-zA-Z_][\w]*(?:\.[a-zA-Z_][\w]*){1,2})/g;
  const matches = text.match(pattern) || [];

  return matches.map(match => {
    const parts = match.split('.');
    if (parts.length === 3) {
      // schema.table.column
      return { table: `${parts[0]}.${parts[1]}`, column: parts[2], full: match };
    } else if (parts.length === 2) {
      // Could be table.column or schema.table
      return { table: parts[0], column: parts[1], full: match };
    }
    return { table: match, full: match };
  });
}

export interface HintEntry {
  id: string;
  selectedColumns: SelectedColumn[];
  hintText: string;
}

interface HintListProps {
  databaseConnectionId: string | null;
  onHintsChange: (hints: HintEntry[]) => void;
  disabled?: boolean;
}

// Generate unique ID
const generateId = () => Math.random().toString(36).substring(2, 9);

// Simple debounce helper
const debounceTimers: Record<string, NodeJS.Timeout> = {};
function debounce(key: string, fn: () => void, delay: number) {
  if (debounceTimers[key]) {
    clearTimeout(debounceTimers[key]);
  }
  debounceTimers[key] = setTimeout(fn, delay);
}

interface ValidationWarning {
  type: 'table' | 'column';
  reference: string;
  message: string;
}

export function HintList({
  databaseConnectionId,
  onHintsChange,
  disabled = false,
}: HintListProps) {
  const { locale, t } = useApp();
  const [hints, setHints] = useState<HintEntry[]>([
    { id: generateId(), selectedColumns: [], hintText: '' },
  ]);
  const [tables, setTables] = useState<TableInfo[]>([]);
  const [loadingTables, setLoadingTables] = useState(false);
  const [error, setError] = useState('');
  const [validationWarnings, setValidationWarnings] = useState<Record<string, ValidationWarning[]>>({});
  const [validatingHints, setValidatingHints] = useState<Record<string, boolean>>({});

  // Build a set of valid table names for quick lookup
  const validTableNames = useMemo(() => {
    const names = new Set<string>();
    tables.forEach(t => {
      names.add(t.fullName.toLowerCase());
      names.add(t.tableName.toLowerCase());
      // Also add without schema prefix
      if (t.fullName.includes('.')) {
        const parts = t.fullName.split('.');
        names.add(parts[parts.length - 1].toLowerCase());
      }
    });
    return names;
  }, [tables]);

  // Fetch tables when connection ID changes
  useEffect(() => {
    if (databaseConnectionId) {
      fetchTables();
    } else {
      setTables([]);
    }
  }, [databaseConnectionId]);

  // Notify parent when hints change
  useEffect(() => {
    onHintsChange(hints);
  }, [hints, onHintsChange]);

  const fetchTables = async () => {
    if (!databaseConnectionId) return;

    setLoadingTables(true);
    setError('');
    try {
      const response = await schemaApi.getTables(databaseConnectionId);
      if (response.data.success) {
        setTables(response.data.data || []);
      } else {
        setError(t.workflows.failedToFetchTables);
      }
    } catch (err: any) {
      setError(err.message || t.workflows.networkError);
    } finally {
      setLoadingTables(false);
    }
  };

  const handleAddHint = () => {
    setHints([...hints, { id: generateId(), selectedColumns: [], hintText: '' }]);
  };

  const handleDeleteHint = (id: string) => {
    if (hints.length <= 1) return; // Keep at least one hint
    setHints(hints.filter((h) => h.id !== id));
  };

  const handleColumnsChange = useCallback((id: string, columns: SelectedColumn[]) => {
    setHints((prev) =>
      prev.map((h) => (h.id === id ? { ...h, selectedColumns: columns } : h))
    );
  }, []);

  const handleHintTextChange = (id: string, text: string) => {
    setHints((prev) => prev.map((h) => (h.id === id ? { ...h, hintText: text } : h)));
    // Debounced validation (500ms delay)
    debounce(`validate-${id}`, () => validateHintText(id, text), 500);
  };

  // Validate hint text for table/column references
  const validateHintText = useCallback(
    async (hintId: string, text: string) => {
      if (!databaseConnectionId || !text.trim() || tables.length === 0) {
        setValidationWarnings(prev => ({ ...prev, [hintId]: [] }));
        return;
      }

      setValidatingHints(prev => ({ ...prev, [hintId]: true }));

      const references = parseTableColumnReferences(text);
      const warnings: ValidationWarning[] = [];
      const tablesToCheck = new Set<string>();

      // First pass: check table names
      for (const ref of references) {
        const tableLower = ref.table.toLowerCase();

        // Check if this looks like a table reference
        let tableExists = validTableNames.has(tableLower);

        // Also check if ref.column might actually be a table name (for schema.table pattern)
        if (!tableExists && ref.column) {
          const fullTableName = `${ref.table}.${ref.column}`.toLowerCase();
          tableExists = validTableNames.has(fullTableName);
          if (tableExists) {
            // This is schema.table, not table.column
            continue;
          }
        }

        if (!tableExists && ref.column) {
          // This might be table.column where table doesn't exist
          warnings.push({
            type: 'table',
            reference: ref.table,
            message: t.workflows.tableNotFoundInDb.replace('{table}', ref.table),
          });
        } else if (tableExists && ref.column) {
          // Table exists, need to check column
          tablesToCheck.add(ref.table);
        }
      }

      // Second pass: check column names (with caching)
      for (const ref of references) {
        if (!ref.column) continue;

        const tableLower = ref.table.toLowerCase();
        if (!validTableNames.has(tableLower)) continue;

        // Find the actual table info
        const tableInfo = tables.find(
          t => t.fullName.toLowerCase() === tableLower || t.tableName.toLowerCase() === tableLower
        );

        if (tableInfo) {
          // Check cache first
          const cacheKey = `${databaseConnectionId}:${tableInfo.fullName}`;
          let columns = columnCache[cacheKey];

          if (!columns) {
            try {
              const parts = tableInfo.fullName.split('.');
              const tableName = parts.length > 1 ? parts.slice(1).join('.') : parts[0];
              const schema = parts.length > 1 ? parts[0] : undefined;

              const response = await schemaApi.getColumns(databaseConnectionId, tableName, schema);
              if (response.data.success && response.data.data) {
                columns = response.data.data;
                columnCache[cacheKey] = columns;
              }
            } catch {
              // Skip column validation if fetch fails
              continue;
            }
          }

          if (columns) {
            const columnExists = columns.some(
              c => c.columnName.toLowerCase() === ref.column!.toLowerCase()
            );
            if (!columnExists) {
              warnings.push({
                type: 'column',
                reference: ref.full,
                message: t.workflows.columnNotFoundInTable
                  .replace('{column}', ref.column!)
                  .replace('{table}', ref.table),
              });
            }
          }
        }
      }

      setValidationWarnings(prev => ({ ...prev, [hintId]: warnings }));
      setValidatingHints(prev => ({ ...prev, [hintId]: false }));
    },
    [databaseConnectionId, tables, validTableNames, locale]
  );

  const generateColumnReference = (columns: SelectedColumn[]) => {
    if (columns.length === 0) return '';

    // Group by table
    const byTable: Record<string, SelectedColumn[]> = {};
    for (const col of columns) {
      const key = col.tableSchema ? `${col.tableSchema}.${col.tableName}` : col.tableName;
      if (!byTable[key]) byTable[key] = [];
      byTable[key].push(col);
    }

    const parts: string[] = [];
    for (const [table, cols] of Object.entries(byTable)) {
      const colList = cols
        .map((c) => {
          const annotations: string[] = [];
          if (c.isPrimaryKey) annotations.push('PK');
          if (c.isForeignKey) annotations.push('FK');
          return annotations.length > 0
            ? `${c.columnName}(${annotations.join(',')})`
            : c.columnName;
        })
        .join(', ');
      parts.push(`${table}: ${colList}`);
    }

    return parts.join(' | ');
  };

  if (!databaseConnectionId) {
    return (
      <Alert
        type="warning"
        message={t.workflows.noDatabaseConnection}
        showIcon
      />
    );
  }

  return (
    <Card
      title={
        <Space>
          <DatabaseOutlined />
          <span>{t.workflows.sqlHints}</span>
        </Space>
      }
      size="small"
      style={{ marginBottom: 16 }}
    >
      {error && (
        <Alert
          type="error"
          message={error}
          showIcon
          closable
          onClose={() => setError('')}
          style={{ marginBottom: 16 }}
        />
      )}

      <Spin spinning={loadingTables}>
        {hints.map((hint, index) => (
          <Card
            key={hint.id}
            size="small"
            style={{ marginBottom: 12, borderColor: '#722ed1' }}
            title={
              <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                <Typography.Text strong style={{ color: '#722ed1' }}>
                  {t.workflows.hintNumber.replace('{num}', String(index + 1))}
                </Typography.Text>
                {hints.length > 1 && (
                  <Button
                    type="text"
                    danger
                    size="small"
                    icon={<DeleteOutlined />}
                    onClick={() => handleDeleteHint(hint.id)}
                    disabled={disabled}
                  />
                )}
              </Space>
            }
          >
            {/* Column Selector */}
            <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>
              {t.workflows.selectTableColumns}
            </Typography.Text>
            <ColumnSelector
              databaseConnectionId={databaseConnectionId}
              tables={tables}
              onColumnsSelected={(cols) => handleColumnsChange(hint.id, cols)}
              selectedColumns={hint.selectedColumns}
              disabled={disabled}
            />

            {/* Column Reference Preview */}
            {hint.selectedColumns.length > 0 && (
              <Typography.Text
                type="secondary"
                style={{
                  display: 'block',
                  fontSize: 11,
                  marginBottom: 8,
                  background: '#f5f5f5',
                  padding: '4px 8px',
                  borderRadius: 4,
                }}
              >
                {generateColumnReference(hint.selectedColumns)}
              </Typography.Text>
            )}

            <Divider style={{ margin: '12px 0' }} />

            {/* Hint Text */}
            <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>
              {t.workflows.hintTextLabel}
            </Typography.Text>
            <TextArea
              rows={3}
              value={hint.hintText}
              onChange={(e) => handleHintTextChange(hint.id, e.target.value)}
              placeholder={t.workflows.hintTextPlaceholder}
              disabled={disabled}
              status={validationWarnings[hint.id]?.length > 0 ? 'warning' : undefined}
            />

            {/* Validation Status */}
            {validatingHints[hint.id] && (
              <Typography.Text type="secondary" style={{ fontSize: 11, marginTop: 4, display: 'block' }}>
                <Spin size="small" style={{ marginRight: 4 }} />
                {t.workflows.validatingReferences}
              </Typography.Text>
            )}

            {/* Validation Warnings */}
            {validationWarnings[hint.id]?.length > 0 && (
              <div style={{ marginTop: 8 }}>
                {validationWarnings[hint.id].map((warning, wIdx) => (
                  <Alert
                    key={wIdx}
                    type="warning"
                    showIcon
                    icon={<WarningOutlined />}
                    message={
                      <span style={{ fontSize: 12 }}>
                        <code style={{ background: '#fff7e6', padding: '0 4px', borderRadius: 2 }}>
                          {warning.reference}
                        </code>
                        {' - '}
                        {warning.message}
                      </span>
                    }
                    style={{ marginBottom: 4, padding: '4px 12px' }}
                  />
                ))}
              </div>
            )}

            {/* Validation Success */}
            {hint.hintText.trim() &&
              !validatingHints[hint.id] &&
              validationWarnings[hint.id]?.length === 0 &&
              parseTableColumnReferences(hint.hintText).length > 0 && (
                <Typography.Text
                  type="success"
                  style={{ fontSize: 11, marginTop: 4, display: 'block' }}
                >
                  <CheckCircleOutlined style={{ marginRight: 4 }} />
                  {t.workflows.allReferencesValidated}
                </Typography.Text>
              )}
          </Card>
        ))}

        {/* Add Hint Button */}
        <Button
          type="dashed"
          block
          icon={<PlusOutlined />}
          onClick={handleAddHint}
          disabled={disabled}
          style={{ marginTop: 8 }}
        >
          {t.workflows.addHint}
        </Button>
      </Spin>
    </Card>
  );
}

export default HintList;
