import { useCallback, useEffect, useRef, useState } from 'react';
import { App, Alert, Button, Modal, Popconfirm, Result, Space, Spin, Tag, Typography } from 'antd';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  DisconnectOutlined,
  QrcodeOutlined,
  ReloadOutlined,
  WarningOutlined,
  WhatsAppOutlined,
} from '@ant-design/icons';
import { QRCodeSVG } from 'qrcode.react';
import { useApp } from '@/contexts/AppContext';
import { messagingApi } from '@/lib/api';

const { Text } = Typography;

interface ConnectionStatus {
  linked: boolean;
  status: string;
  displayName: string | null;
  whatsappJid: string | null;
  linkedAt: string | null;
}

type QrPhase = 'waiting' | 'scanning' | 'connected' | 'error' | 'timeout';

interface Props {
  onPairingChange?: () => void;
}

export default function WhatsAppPairingControl({ onPairingChange }: Props) {
  const { t } = useApp();
  const { message } = App.useApp();

  const [status, setStatus] = useState<ConnectionStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);

  const [qrModal, setQrModal] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [qrPhase, setQrPhase] = useState<QrPhase>('waiting');
  const [qrError, setQrError] = useState<string | null>(null);
  const esRef = useRef<EventSource | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      setStatusLoading(true);
      const res = await messagingApi.getStatus();
      setStatus(res.data?.data || null);
    } catch {
      // non-critical
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Cleanup SSE on unmount.
  useEffect(() => {
    return () => {
      esRef.current?.close();
    };
  }, []);

  const startQr = useCallback(() => {
    esRef.current?.close();
    setQrCode(null);
    setQrPhase('waiting');
    setQrError(null);
    setQrModal(true);

    const token = localStorage.getItem('token');
    if (!token) {
      setQrPhase('error');
      setQrError('Not authenticated');
      return;
    }

    const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
    const url = `${baseUrl}/v1/messaging/qr-stream?token=${encodeURIComponent(token)}`;
    const es = new EventSource(url);
    esRef.current = es;

    es.addEventListener('qr', (event: any) => {
      try {
        const data = JSON.parse(event.data);
        setQrCode(data.qr);
        setQrPhase('scanning');
      } catch {
        // ignore parse errors
      }
    });

    es.addEventListener('connected', () => {
      setQrPhase('connected');
      message.success(t.messaging?.linkSuccess || 'Linked');
      es.close();
      esRef.current = null;
      setTimeout(() => {
        fetchStatus();
        onPairingChange?.();
      }, 1000);
    });

    es.addEventListener('timeout', () => {
      setQrPhase('timeout');
      es.close();
      esRef.current = null;
    });

    es.onerror = (event: any) => {
      if (es.readyState === EventSource.CLOSED) return;
      try {
        if (event?.data) {
          const data = JSON.parse(event.data);
          setQrError(data.message || 'Connection error');
        } else {
          setQrError('Connection lost');
        }
      } catch {
        setQrError('Connection lost');
      }
      setQrPhase('error');
      es.close();
      esRef.current = null;
    };
  }, [message, t, fetchStatus, onPairingChange]);

  const closeQr = useCallback(() => {
    esRef.current?.close();
    esRef.current = null;
    setQrModal(false);
    setQrCode(null);
    setQrPhase('waiting');
    setQrError(null);
  }, []);

  const handleDisconnect = async () => {
    try {
      await messagingApi.disconnect();
      message.success(t.messaging?.disconnect || 'Disconnected');
      fetchStatus();
      onPairingChange?.();
    } catch {
      message.error(t.messaging?.linkFailed || 'Failed');
    }
  };

  const renderStatusTag = () => {
    const s = status?.status || '';
    switch (s) {
      case 'connected':
        return <Tag icon={<CheckCircleOutlined />} color="success">{t.messaging?.connected || 'Connected'}</Tag>;
      case 'disconnected':
        return <Tag icon={<CloseCircleOutlined />} color="warning">{t.messaging?.disconnected || 'Disconnected'}</Tag>;
      case 'qr_pending':
        return <Tag icon={<QrcodeOutlined />} color="processing">{t.messaging?.connecting || 'Connecting…'}</Tag>;
      case 'logged_out':
        return <Tag icon={<DisconnectOutlined />} color="error">{t.messaging?.loggedOut || 'Logged out'}</Tag>;
      case 'banned':
        return <Tag icon={<WarningOutlined />} color="error">Restricted</Tag>;
      default:
        return <Tag color="default">{t.messaging?.notLinked || 'Not linked'}</Tag>;
    }
  };

  const isLinked = status?.linked && status?.status === 'connected';

  return (
    <>
      <Alert
        type="info"
        showIcon
        icon={<WhatsAppOutlined />}
        style={{ marginBottom: 16 }}
        message={
          <Space size="middle" wrap>
            <Text strong>{t.messaging?.connectionTitle || 'Personal WhatsApp pairing'}</Text>
            {statusLoading ? <Spin size="small" /> : renderStatusTag()}
            {status?.displayName && <Text type="secondary">{status.displayName}</Text>}
            {status?.whatsappJid && <Text code>{status.whatsappJid}</Text>}
          </Space>
        }
        description={
          <div style={{ marginTop: 8 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {t.messaging?.pairingScopeHint ||
                'One QR pairing per user; covers all Baileys bindings created above. WhatsApp Business API bindings do NOT need pairing.'}
            </Text>
            <div style={{ marginTop: 12 }}>
              <Space>
                <Button
                  type="primary"
                  icon={<QrcodeOutlined />}
                  onClick={startQr}
                  disabled={statusLoading}
                >
                  {isLinked
                    ? (t.messaging?.rePair || 'Re-pair WhatsApp')
                    : (t.messaging?.pairWhatsapp || 'Pair WhatsApp')}
                </Button>
                <Button
                  icon={<ReloadOutlined />}
                  onClick={fetchStatus}
                  disabled={statusLoading}
                >
                  {t.common?.refresh || 'Refresh'}
                </Button>
                {isLinked && (
                  <Popconfirm
                    title={t.messaging?.disconnectConfirm || 'Disconnect WhatsApp pairing?'}
                    onConfirm={handleDisconnect}
                    okText={t.common?.confirm || 'Confirm'}
                    cancelText={t.common?.cancel || 'Cancel'}
                  >
                    <Button danger icon={<DisconnectOutlined />}>
                      {t.messaging?.disconnect || 'Disconnect'}
                    </Button>
                  </Popconfirm>
                )}
              </Space>
            </div>
          </div>
        }
      />

      <Modal
        title={t.messaging?.scanQrTitle || 'Scan QR Code'}
        open={qrModal}
        onCancel={closeQr}
        footer={
          qrPhase === 'timeout' || qrPhase === 'error'
            ? [
                <Button key="retry" type="primary" onClick={startQr}>
                  {t.messaging?.qrRetry || 'Retry'}
                </Button>,
                <Button key="close" onClick={closeQr}>
                  {t.common?.close || 'Close'}
                </Button>,
              ]
            : [
                <Button key="close" onClick={closeQr}>
                  {t.common?.close || 'Close'}
                </Button>,
              ]
        }
        width={440}
        centered
      >
        <div style={{ textAlign: 'center', padding: '16px 0' }}>
          {qrPhase === 'waiting' && (
            <div style={{ padding: 40 }}>
              <Spin size="large" />
              <Typography.Paragraph style={{ marginTop: 16 }} type="secondary">
                {t.messaging?.connecting || 'Connecting…'}
              </Typography.Paragraph>
            </div>
          )}

          {qrPhase === 'scanning' && qrCode && (
            <>
              <div
                style={{
                  display: 'inline-block',
                  padding: 16,
                  background: '#fff',
                  borderRadius: 8,
                  border: '1px solid #f0f0f0',
                }}
              >
                <QRCodeSVG value={qrCode} size={256} level="M" includeMargin={false} />
              </div>
              <div style={{ marginTop: 20 }}>
                <Typography.Paragraph type="secondary">
                  {t.messaging?.scanQrInstructions || 'Open WhatsApp on your phone and scan'}
                </Typography.Paragraph>
                <Typography.Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 4 }}>
                  {t.messaging?.scanQrStep1}
                </Typography.Paragraph>
                <Typography.Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 4 }}>
                  {t.messaging?.scanQrStep2}
                </Typography.Paragraph>
                <Typography.Paragraph type="secondary" style={{ fontSize: 13 }}>
                  {t.messaging?.scanQrStep3}
                </Typography.Paragraph>
              </div>
            </>
          )}

          {qrPhase === 'connected' && (
            <Result status="success" title={t.messaging?.linkSuccess || 'Connected'} />
          )}

          {qrPhase === 'timeout' && (
            <Result status="warning" title={t.messaging?.qrExpired || 'QR code expired'} />
          )}

          {qrPhase === 'error' && (
            <Result status="error" title={t.messaging?.linkFailed || 'Pairing failed'} subTitle={qrError} />
          )}
        </div>
      </Modal>
    </>
  );
}
