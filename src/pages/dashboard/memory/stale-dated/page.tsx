// client/src/pages/dashboard/memory/stale-dated/page.tsx
//
// Admin review surface for stale, date-stamped project memory facts.
// Shows rows where factType='project', content contains a date literal, and
// createdAt is older than MEMORY_STALE_DATED_PROJECT_DAYS (default 60 days).
// Offers Archive (soft: isExcluded=true) and Delete (hard: removes DB row +
// vector point).

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  message,
  Empty,
  Typography,
  Popconfirm,
  Tooltip,
} from 'antd';
import {
  ReloadOutlined,
  InboxOutlined,
  DeleteOutlined,
} from '@ant-design/icons';
import { memoryApi } from '../../../../lib/api';
import { useApp } from '@/contexts/AppContext';

const { Title, Text, Paragraph } = Typography;

interface StaleDatedFact {
  id: string;
  content: string;
  factType: string;
  createdAt: string;
  userId: string | null;
  workflowId: string | null;
}

// Heuristic: extract the first date-looking literal from content for display.
// Does NOT duplicate the server-side regex — just picks the most human-friendly
// one so admins can see why the row was flagged at a glance.
function extractDateLiteral(content: string): string | null {
  // Mirrors the server-side containsDateLiteral() pattern set, minus the \b
  // anchors we can't fire between CJK characters.
  const patterns: RegExp[] = [
    /\b\d{4}-\d{1,2}(?:-\d{1,2})?\b/,
    /\b\d{4}\/\d{1,2}(?:\/\d{1,2})?\b/,
    /\d{4}年\d{1,2}月(?:\d{1,2}日)?/,
    /\d{1,2}月\d{1,2}日/,
    /(上|下|本)(個)?月/,
    /\b(last|previous|this|next)\s+month\b/i,
    /\bQ[1-4]\s*\d{2,4}\b/i,
    /\b\d{2,4}\s*Q[1-4]\b/i,
    /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{2,4}\b/i,
    /\b\d{1,2}\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*/i,
    /(十一月|十二月|一月|二月|三月|四月|五月|六月|七月|八月|九月|十月)/,
  ];
  for (const p of patterns) {
    const m = content.match(p);
    if (m) return m[0];
  }
  return null;
}

export default function StaleDatedMemoryPage() {
  const { t } = useApp();
  const tStale = (t as any)?.memory?.staleDated ?? {};
  const [rows, setRows] = useState<StaleDatedFact[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await memoryApi.listStaleDated();
      if (res.data?.success) {
        // I44: backend returns { rows, total, hasMore, nextCursor }.
        // Tolerate old bare-array shape for forward/back compat.
        const body = res.data.data;
        setRows(Array.isArray(body) ? body : body?.rows ?? []);
      } else {
        setRows([]);
      }
      setSelected([]);
    } catch (err: any) {
      message.error(err?.response?.data?.error?.message ?? err?.message ?? 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const archiveOne = async (id: string) => {
    setBusyId((s) => ({ ...s, [id]: true }));
    try {
      await memoryApi.archiveFact(id);
      setRows((rs) => rs.filter((r) => r.id !== id));
      setSelected((sel) => sel.filter((s) => s !== id));
      message.success(tStale.archiveSuccess || 'Fact archived');
    } catch (err: any) {
      message.error(err?.response?.data?.error?.message ?? err?.message ?? 'Failed');
    } finally {
      setBusyId((s) => ({ ...s, [id]: false }));
    }
  };

  const deleteOne = async (id: string) => {
    setBusyId((s) => ({ ...s, [id]: true }));
    try {
      await memoryApi.deleteFact(id);
      setRows((rs) => rs.filter((r) => r.id !== id));
      setSelected((sel) => sel.filter((s) => s !== id));
      message.success('Deleted');
    } catch (err: any) {
      message.error(err?.response?.data?.error?.message ?? err?.message ?? 'Failed');
    } finally {
      setBusyId((s) => ({ ...s, [id]: false }));
    }
  };

  const bulkArchive = async () => {
    if (selected.length === 0) return;
    setBulkBusy(true);
    try {
      const results = await Promise.allSettled(selected.map((id) => memoryApi.archiveFact(id)));
      const okIds = selected.filter((_, i) => results[i].status === 'fulfilled');
      setRows((rs) => rs.filter((r) => !okIds.includes(r.id)));
      setSelected([]);
      const failed = results.length - okIds.length;
      message.success(`Archived ${okIds.length}${failed ? `, ${failed} failed` : ''}`);
    } finally {
      setBulkBusy(false);
    }
  };

  const selectedCount = selected.length;

  const columns = useMemo(() => [
    {
      title: 'Content',
      dataIndex: 'content',
      key: 'content',
      render: (text: string) => (
        <Tooltip title={text} placement="topLeft">
          <span style={{ display: 'inline-block', maxWidth: 520, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', verticalAlign: 'bottom' }}>
            {text}
          </span>
        </Tooltip>
      ),
    },
    {
      title: 'Type',
      dataIndex: 'factType',
      key: 'factType',
      width: 100,
      render: (v: string) => <Tag color="purple">{v}</Tag>,
    },
    {
      title: 'Ref Date',
      key: 'refDate',
      width: 140,
      render: (_: any, row: StaleDatedFact) => {
        const d = extractDateLiteral(row.content);
        return d ? <Tag>{d}</Tag> : <Text type="secondary">—</Text>;
      },
    },
    {
      title: 'Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 180,
      render: (v: string) => new Date(v).toLocaleString(),
    },
    {
      title: 'Action',
      key: 'action',
      width: 220,
      render: (_: any, row: StaleDatedFact) => (
        <Space size="small">
          <Popconfirm
            title={tStale.archiveConfirm || 'Archive this fact?'}
            onConfirm={() => archiveOne(row.id)}
            okText="OK"
            cancelText="Cancel"
          >
            <Button size="small" icon={<InboxOutlined />} loading={busyId[row.id]}>
              {tStale.archive || 'Archive'}
            </Button>
          </Popconfirm>
          <Popconfirm
            title={tStale.deleteConfirm || 'Permanently delete?'}
            onConfirm={() => deleteOne(row.id)}
            okText="Delete"
            okButtonProps={{ danger: true }}
            cancelText="Cancel"
          >
            <Button size="small" danger icon={<DeleteOutlined />} loading={busyId[row.id]}>
              Delete
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ], [busyId, tStale]);

  return (
    <div style={{ padding: 24 }}>
      <div className="page-title-section" style={{ marginBottom: 24 }}>
        <Title level={2} style={{ margin: 0 }}>
          {tStale.title || 'Stale Dated Project Facts'}
        </Title>
        <Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0, maxWidth: 820 }}>
          {tStale.subtitle || 'Project-scope facts with date references older than the stale threshold (default 60 days). These rows remain in the database for audit but are filtered out of memory retrieval.'}
        </Paragraph>
      </div>

      <Space style={{ marginBottom: 16 }}>
        <Button icon={<ReloadOutlined />} onClick={load} loading={loading}>
          Refresh
        </Button>
        <Popconfirm
          title={tStale.archiveConfirm || 'Archive selected facts?'}
          disabled={selectedCount === 0}
          onConfirm={bulkArchive}
        >
          <Button
            type="primary"
            icon={<InboxOutlined />}
            disabled={selectedCount === 0}
            loading={bulkBusy}
          >
            {(tStale.bulkArchive || 'Archive Selected')} ({selectedCount})
          </Button>
        </Popconfirm>
      </Space>

      <Table
        dataSource={rows}
        loading={loading}
        rowKey="id"
        rowSelection={{
          selectedRowKeys: selected,
          onChange: (keys) => setSelected(keys as string[]),
        }}
        locale={{
          emptyText: (
            <Empty description={tStale.empty || "No stale dated facts — retrieval is clean."} />
          ),
        }}
        columns={columns}
      />
    </div>
  );
}
