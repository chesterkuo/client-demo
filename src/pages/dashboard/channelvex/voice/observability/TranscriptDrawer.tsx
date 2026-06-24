import React from 'react';
import { Drawer, Timeline, Empty, Statistic, Row, Col } from 'antd';
import { channelVexApi } from '../../../../../lib/api';
import { useApp } from '../../../../../contexts/AppContext';

export function TranscriptDrawer({
  tenantId, conversationId, onClose,
}: { tenantId: string; conversationId: string; onClose: () => void }) {
  const { t } = useApp();
  const [data, setData] = React.useState<any | null>(null);

  React.useEffect(() => {
    channelVexApi.voiceGetTranscripts({ limit: 200 }).then((r: any) => {
      const allItems = r.data.data.items ?? [];
      setData({ items: allItems.filter((m: any) => m.conversationId === conversationId) });
    });
  }, [conversationId]);

  return (
    <Drawer
      title={t.channelVex?.voice?.transcripts?.drawer?.title ?? 'Voice session detail'}
      open
      width={640}
      onClose={onClose}
    >
      {!data ? <Empty /> : (
        <>
          <Row gutter={16} style={{ marginBottom: 16 }}>
            <Col span={12}><Statistic title="Messages" value={data.items.length} /></Col>
            <Col span={12}><Statistic title="Conversation" value={conversationId} /></Col>
          </Row>
          <h4>{t.channelVex?.voice?.transcripts?.drawer?.transcript ?? 'Transcript'}</h4>
          <Timeline
            items={data.items.map((m: any) => ({
              color: m.direction === 'inbound' ? 'blue' : 'green',
              children: (
                <>
                  <strong>{m.direction === 'inbound' ? 'User' : 'AI'}</strong> · {new Date(m.createdAt).toLocaleString()}
                  <div>{m.content}</div>
                </>
              ),
            }))}
          />
        </>
      )}
    </Drawer>
  );
}
