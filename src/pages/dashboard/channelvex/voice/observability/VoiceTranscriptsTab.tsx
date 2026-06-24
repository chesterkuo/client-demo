import React from 'react';
import { Card, Input, Table, Empty, Tag } from 'antd';
import { channelVexApi } from '../../../../../lib/api';
import { useApp } from '../../../../../contexts/AppContext';
import { TranscriptDrawer } from './TranscriptDrawer';

export function VoiceTranscriptsTab({ tenantId }: { tenantId: string }) {
  const { t } = useApp();
  const [items, setItems] = React.useState<any[] | null>(null);
  const [search, setSearch] = React.useState('');
  const [drawerSession, setDrawerSession] = React.useState<string | null>(null);

  React.useEffect(() => {
    channelVexApi.voiceGetTranscripts({ limit: 100 }).then((r: any) => setItems(r.data.data.items ?? []));
  }, [tenantId]);

  const filtered = (items ?? []).filter((m) =>
    !search ||
    m.content?.toLowerCase().includes(search.toLowerCase()) ||
    m.channelType?.includes(search) ||
    m.conversationId?.includes(search),
  );

  if (items === null) return <Card loading />;
  if (filtered.length === 0) return <Empty description={t.channelVex?.voice?.transcripts?.empty ?? 'No transcripts'} />;

  return (
    <>
      <Input.Search
        placeholder={t.channelVex?.voice?.transcripts?.searchPlaceholder ?? 'Search…'}
        onChange={(e) => setSearch(e.target.value)}
        style={{ marginBottom: 16, maxWidth: 360 }}
      />
      <Table
        dataSource={filtered}
        rowKey="id"
        onRow={(row) => ({ onClick: () => setDrawerSession(row.conversationId) })}
        columns={[
          { title: 'Time', dataIndex: 'createdAt', render: (v) => new Date(v).toLocaleString() },
          { title: 'Channel', dataIndex: 'channelType', render: (v) => <Tag>{v ?? 'webchat'}</Tag> },
          { title: 'Mode', dataIndex: 'voiceMode' },
          { title: 'Direction', dataIndex: 'direction' },
          { title: 'Snippet', dataIndex: 'content', render: (v) => (v ?? '').slice(0, 80) + ((v?.length ?? 0) > 80 ? '…' : '') },
        ]}
      />
      {drawerSession && (
        <TranscriptDrawer
          tenantId={tenantId}
          conversationId={drawerSession}
          onClose={() => setDrawerSession(null)}
        />
      )}
    </>
  );
}
