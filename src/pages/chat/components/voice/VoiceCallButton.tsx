import React from 'react';
import { Button } from 'antd';
import { AudioOutlined } from '@ant-design/icons';
import { useApp } from '../../../../contexts/AppContext';

export function VoiceCallButton({ onStartCall, disabled }: { onStartCall: () => void; disabled?: boolean }) {
  const { t } = useApp();
  return (
    <Button
      shape="circle" size="large" icon={<AudioOutlined />}
      onClick={onStartCall} disabled={disabled}
      title={t.channelVex?.voice?.widget?.actions?.startCall ?? 'Start voice call'}
    />
  );
}
