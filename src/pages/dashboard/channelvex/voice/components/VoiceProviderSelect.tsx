import React from 'react';
import { Select, Empty, Button } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../../../../contexts/AppContext';
import { llmConfigApi } from '../../../../../lib/api';

interface LlmConfig { id: string; name: string; provider: string; model: string; tenantId: string }

// Mirrors the backend's registered STT/TTS backend keys (see
// server/src/lib/channelvex/voice/backends/*-stt.ts / *-tts.ts). Keep in sync
// when adding a provider on the server side — otherwise its LlmConfig rows
// won't appear in the admin dropdown even though they validate.
const STT_PROVIDER_ALLOWLIST = ['openai', 'ollama', 'custom', 'deepgram', 'qwen', 'sigtron'];
const TTS_PROVIDER_ALLOWLIST = ['openai', 'ollama', 'custom', 'edge', 'elevenlabs', 'sigtron'];

export function VoiceProviderSelect({
  capability,
  value,
  onChange,
  disabled,
}: {
  capability: 'stt' | 'tts';
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
}) {
  const { t } = useApp();
  const navigate = useNavigate();
  const [configs, setConfigs] = React.useState<LlmConfig[] | null>(null);

  React.useEffect(() => {
    // Bug #10 (2026-04-30 PM smoke): until this lands, channelVexApi.getLlmConfigs
    // was undefined and the dropdown was permanently empty regardless of seeding,
    // negating Bug #7 + #8. The list endpoint already exists on llmConfigApi.
    llmConfigApi.getAll()
      .then((r) => setConfigs((r.data as LlmConfig[]) ?? []))
      .catch(() => setConfigs([]));
  }, []);

  const filtered = (configs ?? []).filter((c) => {
    const allowlist = capability === 'stt' ? STT_PROVIDER_ALLOWLIST : TTS_PROVIDER_ALLOWLIST;
    return allowlist.includes(c.provider);
  });

  if (configs === null) {
    return <Select loading style={{ width: 280 }} />;
  }

  if (filtered.length === 0) {
    return (
      <Empty
        description={t.channelVex?.voice?.admin?.providerNotConfigured ?? 'No provider configured.'}
        image={Empty.PRESENTED_IMAGE_SIMPLE}
      >
        <Button type="link" onClick={() => navigate(`/dashboard/llm-configs?capability=${capability}`)}>
          {t.channelVex?.voice?.admin?.addProvider ?? 'Add a provider →'}
        </Button>
      </Empty>
    );
  }

  return (
    <Select
      style={{ width: 280 }}
      value={value ?? undefined}
      onChange={onChange}
      disabled={disabled}
      placeholder={t.channelVex?.voice?.admin?.providerSelectPlaceholder ?? 'Select a provider'}
      options={filtered.map((c) => ({
        value: c.id,
        label: `${c.name} · ${c.provider}/${c.model}`,
      }))}
      allowClear
    />
  );
}
