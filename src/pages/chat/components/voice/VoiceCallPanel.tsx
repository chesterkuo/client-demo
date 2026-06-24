import React from 'react';
import { Card, Button, Space, Spin, Alert, Tag, notification } from 'antd';
import { AudioMutedOutlined, AudioOutlined, CloseOutlined } from '@ant-design/icons';
import { useLiveKitVoice } from '../../hooks/useLiveKitVoice';
import { useApp } from '../../../../contexts/AppContext';
import { VoiceCallHero } from './VoiceCallHero';

export function VoiceCallPanel({
  tenantSlug, sessionId, accessToken, onClose,
}: { tenantSlug: string; sessionId: string; accessToken?: string; onClose: () => void }) {
  const { t } = useApp();
  const { store, start, end, toggleMute } = useLiveKitVoice({ tenantSlug, sessionId, accessToken });
  const [api, ctx] = notification.useNotification();

  React.useEffect(() => {
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Surface idle warning as a non-blocking notification. Deduped on
  // secondsLeft so a single sidecar emission doesn't fire the toast
  // twice on React StrictMode double-render.
  const lastWarningRef = React.useRef<number | null>(null);
  React.useEffect(() => {
    const v = store.idleWarningSecondsLeft;
    if (v != null && v !== lastWarningRef.current) {
      lastWarningRef.current = v;
      const idleW = t.channelVex?.voice?.widget?.idleWarning;
      api.warning({
        key: 'voice-idle-warning',
        message: idleW?.title ?? 'Idle warning',
        description: (idleW?.descriptionTemplate ?? 'Auto-end in {n}s').replace('{n}', String(v)),
        duration: 4,
      });
    }
  }, [store.idleWarningSecondsLeft, api, t]);

  const w = t.channelVex?.voice?.widget;
  const stateKey = store.state.replace(/_([a-z])/g, (_, c) => c.toUpperCase()) as keyof NonNullable<typeof w>['states'];
  const stateLabel = w?.states?.[stateKey] ?? store.state;
  const showSpinner = ['connecting', 'reconnecting', 'requesting_permission', 'thinking'].includes(store.state);
  const showError = store.state === 'error' || store.state === 'permission_denied';
  const showSummary = store.state === 'ended';

  // Localized end-reason label, with fallback to the raw enum value for clarity.
  const reasonLabel = (() => {
    if (!showSummary || !store.endReason) return null;
    const map = w?.endedReason;
    if (!map) return store.endReason;
    const key = store.endReason.replace(/_([a-z])/g, (_, c) => c.toUpperCase()) as keyof typeof map;
    return map[key] ?? store.endReason;
  })();

  return (
    <>
      {ctx}
      <Card
        title={
          <Space>
            {showSpinner ? <Spin size="small" /> : <AudioOutlined />}
            {stateLabel}
            {store.state === 'poor_network' && <Tag color="warning">{w?.states?.poorNetwork ?? 'Poor network'}</Tag>}
          </Space>
        }
        extra={<Button icon={<CloseOutlined />} type="text" onClick={() => { end('user_ended'); onClose(); }} />}
        style={{ position: 'fixed', bottom: 16, right: 16, width: 320, zIndex: 9999 }}
      >
        {showError && (
          <Alert type="error" showIcon message={store.errorMessage || stateLabel} />
        )}
        {showSummary && (
          <Alert
            type="success" showIcon
            message={`${reasonLabel ?? w?.states?.ended ?? 'Ended'} · ${w?.summary?.duration ?? 'Duration'}: ${
              store.startedAt && store.endedAt ? Math.round((store.endedAt - store.startedAt) / 1000) : 0
            }s`}
          />
        )}
        {!showError && !showSummary && (
          <Space direction="vertical" style={{ width: '100%' }}>
            <VoiceCallHero state={store.state} isMuted={store.isMuted} />
            <Space wrap style={{ width: '100%', justifyContent: 'center' }}>
              <Button
                icon={store.isMuted ? <AudioMutedOutlined /> : <AudioOutlined />}
                onClick={toggleMute}
              >
                {store.isMuted ? (w?.actions?.unmute ?? 'Unmute') : (w?.actions?.mute ?? 'Mute')}
              </Button>
              <Button danger onClick={() => { end('user_ended'); onClose(); }}>
                {w?.actions?.endCall ?? 'End call'}
              </Button>
            </Space>
          </Space>
        )}
      </Card>
    </>
  );
}
