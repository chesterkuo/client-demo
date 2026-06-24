import React from 'react';
import { Switch, Select, Table, Tag, Card, Space } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useApp } from '../../../../../contexts/AppContext';

type ChannelKey = 'webchat' | 'whatsapp_cloud' | 'line' | 'telegram';
type TtsMode = 'off' | 'text_only' | 'voice_only' | 'both';

interface PolicyEntry { stt: boolean; tts: TtsMode; realtime?: boolean }
type Policy = Partial<Record<ChannelKey, PolicyEntry>>;

const DEFAULT_ENTRY: PolicyEntry = { stt: false, tts: 'off', realtime: false };

interface RowData { key: ChannelKey; channel: string; entry: PolicyEntry }

export function PerChannelPolicyTable({
  value,
  onChange,
  disabled,
  realtimeAvailable,
}: {
  value: Policy;
  onChange: (next: Policy) => void;
  disabled?: boolean;
  realtimeAvailable: boolean;
}) {
  const { t } = useApp();
  const isMobile = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 768px)').matches;
  const channels: ChannelKey[] = ['webchat', 'whatsapp_cloud', 'line', 'telegram'];
  const data: RowData[] = channels.map((c) => ({
    key: c,
    channel: c.replace('_', ' '),
    entry: value[c] ?? DEFAULT_ENTRY,
  }));

  const update = (k: ChannelKey, patch: Partial<PolicyEntry>) => {
    onChange({ ...value, [k]: { ...DEFAULT_ENTRY, ...value[k], ...patch } });
  };

  const ttsOptions = (channel: ChannelKey) => {
    const baseOpts = [
      { value: 'off', label: t.channelVex?.voice?.policy?.tts?.off ?? 'Off' },
      { value: 'text_only', label: t.channelVex?.voice?.policy?.tts?.textOnly ?? 'Text only' },
      { value: 'voice_only', label: t.channelVex?.voice?.policy?.tts?.voiceOnly ?? 'Voice only' },
      { value: 'both', label: t.channelVex?.voice?.policy?.tts?.both ?? 'Text + Voice' },
    ];
    if (channel === 'line') {
      return baseOpts.filter((o) => o.value === 'off' || o.value === 'text_only');
    }
    return baseOpts;
  };

  const columns: ColumnsType<RowData> = [
    { title: 'Channel', dataIndex: 'channel', render: (v) => <Tag>{v}</Tag> },
    {
      title: t.channelVex?.voice?.policy?.stt ?? 'STT',
      render: (_, row) => (
        <Switch
          checked={row.entry.stt}
          disabled={disabled}
          onChange={(stt) => update(row.key, { stt })}
        />
      ),
    },
    {
      title: 'TTS',
      render: (_, row) => (
        <Space direction="vertical" size={2}>
          <Select
            style={{ width: 160 }}
            value={row.entry.tts}
            disabled={disabled}
            options={ttsOptions(row.key)}
            onChange={(tts) => update(row.key, { tts })}
          />
          {row.key === 'line' && (
            <Tag color="default" style={{ fontSize: 11 }}>LINE: text-only (Plan A)</Tag>
          )}
        </Space>
      ),
    },
    {
      title: t.channelVex?.voice?.policy?.realtime ?? 'Real-time',
      render: (_, row) => row.key === 'webchat'
        ? <Switch
            checked={!!row.entry.realtime}
            disabled={disabled || !realtimeAvailable}
            onChange={(realtime) => update(row.key, { realtime })}
          />
        : <Tag>N/A</Tag>,
    },
  ];

  if (isMobile) {
    return (
      <Space direction="vertical" style={{ width: '100%' }}>
        {data.map((row) => (
          <Card key={row.key} size="small" title={row.channel}>
            <Space wrap>
              <span>STT:</span>
              <Switch checked={row.entry.stt} disabled={disabled} onChange={(stt) => update(row.key, { stt })} />
            </Space>
            <div style={{ marginTop: 8 }}>
              TTS:&nbsp;
              <Select
                style={{ width: 160 }}
                value={row.entry.tts}
                disabled={disabled}
                options={ttsOptions(row.key)}
                onChange={(tts) => update(row.key, { tts })}
              />
            </div>
            {row.key === 'webchat' && (
              <div style={{ marginTop: 8 }}>
                Real-time:&nbsp;
                <Switch
                  checked={!!row.entry.realtime}
                  disabled={disabled || !realtimeAvailable}
                  onChange={(realtime) => update(row.key, { realtime })}
                />
              </div>
            )}
          </Card>
        ))}
      </Space>
    );
  }

  return <Table<RowData> dataSource={data} columns={columns} pagination={false} rowKey="key" />;
}
