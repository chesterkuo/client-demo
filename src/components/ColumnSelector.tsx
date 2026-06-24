import React, { useState, useEffect, useMemo } from 'react';
import { Select, Tag, Checkbox, Spin, Alert, Space, Typography, Tooltip, Badge, Divider } from 'antd';
import { TableOutlined, KeyOutlined, LinkOutlined, CheckCircleOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { schemaApi, TableInfo, ColumnInfo, SelectedColumn } from '../lib/api';
import { useApp } from '../contexts/AppContext';

interface ColumnSelectorProps {
  databaseConnectionId: string;
  tables: TableInfo[];
  onColumnsSelected: (columns: SelectedColumn[]) => void;
  selectedColumns: SelectedColumn[];
  disabled?: boolean;
}

export function ColumnSelector({
  databaseConnectionId,
  tables,
  onColumnsSelected,
  selectedColumns,
  disabled = false,
}: ColumnSelectorProps) {
  const { t } = useApp();
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [selectedTableSchema, setSelectedTableSchema] = useState<string | null>(null);
  const [columns, setColumns] = useState<ColumnInfo[]>([]);
  const [loadingColumns, setLoadingColumns] = useState(false);
  const [error, setError] = useState('');

  // Calculate selected column counts per table for badge display
  const selectedCountByTable = useMemo(() => {
    const counts: Record<string, number> = {};
    selectedColumns.forEach((col) => {
      const fullTableName = col.tableSchema ? `${col.tableSchema}.${col.tableName}` : col.tableName;
      counts[fullTableName] = (counts[fullTableName] || 0) + 1;
    });
    return counts;
  }, [selectedColumns]);

  // Group selected columns by table for better display
  const selectedColumnsByTable = useMemo(() => {
    const grouped: Record<string, SelectedColumn[]> = {};
    selectedColumns.forEach((col) => {
      const fullTableName = col.tableSchema ? `${col.tableSchema}.${col.tableName}` : col.tableName;
      if (!grouped[fullTableName]) {
        grouped[fullTableName] = [];
      }
      grouped[fullTableName].push(col);
    });
    return grouped;
  }, [selectedColumns]);

  // Fetch columns when table is selected
  useEffect(() => {
    if (selectedTable && databaseConnectionId) {
      fetchColumns();
    } else {
      setColumns([]);
    }
  }, [selectedTable, selectedTableSchema, databaseConnectionId]);

  const fetchColumns = async () => {
    if (!databaseConnectionId || !selectedTable) return;

    setLoadingColumns(true);
    setError('');
    try {
      const response = await schemaApi.getColumns(
        databaseConnectionId,
        selectedTable,
        selectedTableSchema || undefined
      );
      if (response.data.success) {
        setColumns(response.data.data || []);
      } else {
        setError(t.workflows.failedToFetchColumns);
      }
    } catch (err: any) {
      setError(err.message || t.workflows.networkError);
    } finally {
      setLoadingColumns(false);
    }
  };

  const handleTableSelect = (value: string) => {
    // Parse fullName (e.g., "dbo.Users" or just "Users")
    const parts = value.split('.');
    if (parts.length >= 2) {
      setSelectedTableSchema(parts[0]);
      setSelectedTable(parts.slice(1).join('.'));
    } else {
      setSelectedTableSchema(null);
      setSelectedTable(value);
    }
  };

  const handleColumnToggle = (column: ColumnInfo) => {
    if (!selectedTable) return;

    const exists = selectedColumns.find(
      (c) => c.tableName === selectedTable && c.columnName === column.columnName
    );

    if (exists) {
      onColumnsSelected(
        selectedColumns.filter(
          (c) => !(c.tableName === selectedTable && c.columnName === column.columnName)
        )
      );
    } else {
      onColumnsSelected([
        ...selectedColumns,
        {
          tableName: selectedTable,
          tableSchema: selectedTableSchema || undefined,
          columnName: column.columnName,
          dataType: column.dataType,
          isPrimaryKey: column.isPrimaryKey,
          isForeignKey: column.isForeignKey,
          isNullable: column.isNullable,
        },
      ]);
    }
  };

  const isColumnSelected = (column: ColumnInfo) => {
    return selectedColumns.some(
      (c) => c.tableName === selectedTable && c.columnName === column.columnName
    );
  };

  const formatDataType = (col: ColumnInfo) => {
    let display = col.dataType.toUpperCase();
    if (col.maxLength && col.maxLength > 0) {
      display += `(${col.maxLength})`;
    } else if (col.numericPrecision) {
      display += col.numericScale
        ? `(${col.numericPrecision},${col.numericScale})`
        : `(${col.numericPrecision})`;
    }
    return display;
  };

  return (
    <div style={{ marginBottom: 8 }}>
      {error && (
        <Alert
          type="error"
          message={error}
          showIcon
          closable
          onClose={() => setError('')}
          style={{ marginBottom: 8 }}
        />
      )}

      {/* Multi-table hint */}
      {selectedColumns.length > 0 && Object.keys(selectedColumnsByTable).length > 0 && (
        <Alert
          type="info"
          showIcon
          icon={<InfoCircleOutlined />}
          message={t.workflows.tablesSelectedHint.replace('{count}', String(Object.keys(selectedColumnsByTable).length))}
          style={{ marginBottom: 8, padding: '4px 12px' }}
        />
      )}

      {/* Table Selector with badges */}
      <Select
        style={{ width: '100%', marginBottom: 8 }}
        placeholder={t.workflows.selectTablePlaceholder}
        disabled={disabled || tables.length === 0}
        value={
          selectedTable
            ? selectedTableSchema
              ? `${selectedTableSchema}.${selectedTable}`
              : selectedTable
            : undefined
        }
        onChange={handleTableSelect}
        showSearch
        filterOption={(input, option) => {
          const searchText = option?.searchText?.toString() ?? '';
          return searchText.toLowerCase().includes(input.toLowerCase());
        }}
        options={tables.map((t) => {
          const count = selectedCountByTable[t.fullName] || 0;
          return {
            value: t.fullName,
            searchText: t.fullName,
            label: (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>{t.fullName}</span>
                {count > 0 && (
                  <Badge
                    count={count}
                    style={{ backgroundColor: '#1890ff' }}
                    size="small"
                  />
                )}
              </div>
            ),
          };
        })}
        suffixIcon={<TableOutlined />}
      />

      {/* Columns */}
      {selectedTable && (
        <Spin spinning={loadingColumns} size="small">
          {/* Quick actions for current table */}
          {columns.length > 0 && (
            <div style={{ marginBottom: 4, display: 'flex', gap: 8 }}>
              <Typography.Link
                disabled={disabled}
                onClick={() => {
                  if (disabled) return;
                  // Select all columns from current table
                  const currentFullName = selectedTableSchema
                    ? `${selectedTableSchema}.${selectedTable}`
                    : selectedTable;
                  const existingOtherTables = selectedColumns.filter(
                    (c) => {
                      const colFullName = c.tableSchema
                        ? `${c.tableSchema}.${c.tableName}`
                        : c.tableName;
                      return colFullName !== currentFullName;
                    }
                  );
                  const allCurrentTableCols = columns.map((col) => ({
                    tableName: selectedTable,
                    tableSchema: selectedTableSchema || undefined,
                    columnName: col.columnName,
                    dataType: col.dataType,
                    isPrimaryKey: col.isPrimaryKey,
                    isForeignKey: col.isForeignKey,
                    isNullable: col.isNullable,
                  }));
                  onColumnsSelected([...existingOtherTables, ...allCurrentTableCols]);
                }}
                style={{ fontSize: 12 }}
              >
                {t.workflows.selectAll}
              </Typography.Link>
              <Typography.Link
                disabled={disabled}
                onClick={() => {
                  if (disabled) return;
                  // Clear columns from current table only
                  const currentFullName = selectedTableSchema
                    ? `${selectedTableSchema}.${selectedTable}`
                    : selectedTable;
                  onColumnsSelected(
                    selectedColumns.filter((c) => {
                      const colFullName = c.tableSchema
                        ? `${c.tableSchema}.${c.tableName}`
                        : c.tableName;
                      return colFullName !== currentFullName;
                    })
                  );
                }}
                style={{ fontSize: 12 }}
              >
                {t.workflows.clearTable}
              </Typography.Link>
            </div>
          )}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 4,
              maxHeight: 150,
              overflowY: 'auto',
              padding: 4,
              border: '1px solid #d9d9d9',
              borderRadius: 4,
              background: '#fafafa',
            }}
          >
            {columns.map((col) => (
              <Tooltip
                key={col.columnName}
                title={
                  <div>
                    <div>{formatDataType(col)}</div>
                    <div>{col.isNullable ? t.workflows.nullableNull : t.workflows.nullableNotNull}</div>
                    {col.isPrimaryKey && <div>{t.workflows.primaryKey}</div>}
                    {col.isForeignKey && <div>{t.workflows.foreignKey}</div>}
                  </div>
                }
              >
                <Tag
                  style={{ cursor: disabled ? 'not-allowed' : 'pointer', marginBottom: 2 }}
                  color={isColumnSelected(col) ? 'blue' : 'default'}
                  onClick={() => !disabled && handleColumnToggle(col)}
                >
                  <Checkbox
                    checked={isColumnSelected(col)}
                    disabled={disabled}
                    style={{ marginRight: 4 }}
                    onChange={() => handleColumnToggle(col)}
                  />
                  {col.columnName}
                  {col.isPrimaryKey && (
                    <KeyOutlined style={{ marginLeft: 4, color: '#faad14' }} />
                  )}
                  {col.isForeignKey && (
                    <LinkOutlined style={{ marginLeft: 4, color: '#1890ff' }} />
                  )}
                  <Typography.Text type="secondary" style={{ marginLeft: 4, fontSize: 11 }}>
                    {col.dataType.toUpperCase()}
                  </Typography.Text>
                </Tag>
              </Tooltip>
            ))}
            {columns.length === 0 && !loadingColumns && (
              <Typography.Text type="secondary" style={{ padding: 8 }}>
                {t.workflows.noColumnsFound}
              </Typography.Text>
            )}
          </div>
        </Spin>
      )}

      {/* Selected Columns Summary - Grouped by Table */}
      {selectedColumns.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <CheckCircleOutlined style={{ color: '#52c41a' }} />
            <Typography.Text strong style={{ fontSize: 12 }}>
              {t.workflows.selectedColumnsSummary
                .replace('{columns}', String(selectedColumns.length))
                .replace('{tables}', String(Object.keys(selectedColumnsByTable).length))}
            </Typography.Text>
          </div>
          <div
            style={{
              background: '#f6ffed',
              border: '1px solid #b7eb8f',
              borderRadius: 4,
              padding: 8,
              maxHeight: 120,
              overflowY: 'auto',
            }}
          >
            {Object.entries(selectedColumnsByTable).map(([tableName, cols]) => (
              <div key={tableName} style={{ marginBottom: 4 }}>
                <Typography.Text
                  type="secondary"
                  style={{ fontSize: 11, display: 'block', marginBottom: 2 }}
                >
                  <TableOutlined style={{ marginRight: 4 }} />
                  {tableName}:
                </Typography.Text>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, paddingLeft: 16 }}>
                  {cols.map((col, idx) => (
                    <Tag
                      key={`${tableName}-${col.columnName}-${idx}`}
                      closable={!disabled}
                      onClose={() => {
                        onColumnsSelected(
                          selectedColumns.filter(
                            (c) =>
                              !(
                                c.tableName === col.tableName &&
                                c.columnName === col.columnName &&
                                c.tableSchema === col.tableSchema
                              )
                          )
                        );
                      }}
                      color="green"
                      style={{ marginBottom: 2 }}
                    >
                      {col.columnName}
                      <Typography.Text type="secondary" style={{ marginLeft: 4, fontSize: 10 }}>
                        {col.dataType.toUpperCase()}
                      </Typography.Text>
                    </Tag>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default ColumnSelector;
