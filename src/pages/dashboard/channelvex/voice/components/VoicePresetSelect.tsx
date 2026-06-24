import React from 'react';
import { AutoComplete, Tooltip } from 'antd';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import { useApp } from '../../../../../contexts/AppContext';

export function VoicePresetSelect({ value, onChange, disabled }: {
  value: string | null;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const { t } = useApp();
  const presets = t.channelVex?.voice?.admin?.voiceIdPresets ?? [];
  const allPresetValues = new Set(presets.flatMap((g: any) => g.voices.map((v: any) => v.value)));
  const isCustom = value && !allPresetValues.has(value);

  const options = presets.map((g: any) => ({
    label: g.provider,
    options: g.voices.map((v: any) => ({ value: v.value, label: v.label })),
  }));

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <AutoComplete
        style={{ width: 240 }}
        value={value ?? ''}
        onChange={onChange}
        options={options as any}
        placeholder={t.channelVex?.voice?.admin?.voiceIdLabel ?? 'TTS voice'}
        disabled={disabled}
      />
      {isCustom && (
        <Tooltip title={t.channelVex?.voice?.admin?.voiceIdCustomWarn ?? 'Custom voice ID'}>
          <ExclamationCircleOutlined style={{ color: '#faad14' }} />
        </Tooltip>
      )}
    </div>
  );
}
