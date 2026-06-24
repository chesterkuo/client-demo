import React from 'react';
import { Card, Button, Typography } from 'antd';
import { AudioOutlined } from '@ant-design/icons';
import { useApp } from '../../../../../contexts/AppContext';

export function EmptyVoiceState({ onEnable }: { onEnable: () => void }) {
  const { t } = useApp();
  return (
    <Card style={{ textAlign: 'center', padding: 48 }}>
      <AudioOutlined style={{ fontSize: 48, color: '#1677ff' }} />
      <Typography.Title level={4} style={{ marginTop: 16 }}>
        {t.channelVex?.voice?.section?.empty?.title ?? 'Voice features are not enabled'}
      </Typography.Title>
      <Typography.Paragraph type="secondary">
        {t.channelVex?.voice?.section?.empty?.body ?? ''}
      </Typography.Paragraph>
      <Button type="primary" size="large" onClick={onEnable} icon={<AudioOutlined />}>
        {t.channelVex?.voice?.section?.empty?.cta ?? 'Enable voice'}
      </Button>
    </Card>
  );
}
