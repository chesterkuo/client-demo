import React from 'react';
import { Form, Switch, Card, InputNumber, Space, message, Alert, Select, Input } from 'antd';
import { VoiceProviderSelect } from './VoiceProviderSelect';
import { VoicePresetSelect } from './VoicePresetSelect';
import { PerChannelPolicyTable } from './PerChannelPolicyTable';
import { SaveCancelFooter } from './SaveCancelFooter';
import { EmptyVoiceState } from './EmptyVoiceState';
import { useApp } from '../../../../../contexts/AppContext';
import { channelVexApi } from '../../../../../lib/api';

// Sigtron Option A2 (2026-05-23): STT language enum from Qwen3-ASR HF model card
// (https://huggingface.co/Qwen/Qwen3-ASR-1.7B) — 30 languages full-English names。
// Deepgram backend 端會自動 mapping 成 ISO 短碼 ('Japanese'→'ja')。常用 17 種列入
// dropdown；其餘 13 種可由 admin 直接編輯 JSON 或之後加。`__DEFAULT__` = 不在
// voiceChannelPolicy 內設此欄（由 sidecar env default 決定）；`__AUTO__` = null
// (explicit auto-detect, spec §5.1)。
const STT_LANGUAGE_OPTIONS = [
  '__DEFAULT__', '__AUTO__',
  'Chinese', 'Cantonese', 'English', 'Japanese', 'Korean',
  'Spanish', 'French', 'German', 'Russian', 'Portuguese', 'Italian',
  'Vietnamese', 'Thai', 'Indonesian', 'Dutch', 'Turkish', 'Hindi',
];

interface VoiceConfig {
  voiceEnabled: boolean;
  sttLlmConfigId: string | null;
  ttsLlmConfigId: string | null;
  ttsVoiceId: string | null;
  voiceChannelPolicy: any | null;
  maxVoiceMinutesPerDay: number;
  maxAudioSecondsInbound: number;
}

export function VoiceConfigSection({ tenantId, canEdit }: { tenantId: string; canEdit: boolean }) {
  const { t } = useApp();
  const [config, setConfig] = React.useState<VoiceConfig | null>(null);
  const [draft, setDraft] = React.useState<VoiceConfig | null>(null);
  const [saving, setSaving] = React.useState(false);
  const realtimeAvailable = true;

  React.useEffect(() => {
    channelVexApi.voiceGetConfig(tenantId).then((r: any) => {
      setConfig(r.data.data);
      setDraft(r.data.data);
    });
  }, [tenantId]);

  if (!config || !draft) return <Card loading />;

  const dirty = JSON.stringify(config) !== JSON.stringify(draft);

  const enable = () => setDraft({ ...draft, voiceEnabled: true });

  const save = async () => {
    setSaving(true);
    try {
      const r: any = await channelVexApi.voicePutConfig(tenantId, draft);
      setConfig(r.data.data);
      setDraft(r.data.data);
      message.success((t.channelVex?.voice?.admin?.saveButton ?? 'Save') + ' ✓');
    } catch (e: any) {
      message.error(e.response?.data?.error?.message ?? 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (!draft.voiceEnabled) {
    return <EmptyVoiceState onEnable={enable} />;
  }

  // Sigtron Option A2: 從 voiceChannelPolicy JSON 抽出 sttLanguage / sttPrompt 給 UI 顯示
  // 三態：未設欄位 → __DEFAULT__ (UI 顯示 "Use sidecar default")；null → __AUTO__；string → 字串
  const vcp = (draft.voiceChannelPolicy as any) ?? {};
  const sttLanguageUiValue =
    !('sttLanguage' in vcp) ? '__DEFAULT__' :
    vcp.sttLanguage === null ? '__AUTO__' :
    String(vcp.sttLanguage);
  const sttPromptValue = typeof vcp.sttPrompt === 'string' ? vcp.sttPrompt : '';

  // P2 (2026-06-05) sttOpencc: 4-state UI — DEFAULT (use sidecar env) /
  // s2twp (recommended) / s2tw (literal) / OFF (null = explicit disable)
  const sttOpenccUiValue =
    !('sttOpencc' in vcp) ? '__DEFAULT__' :
    vcp.sttOpencc === null ? '__OFF__' :
    String(vcp.sttOpencc);

  const updateSttLanguage = (uiValue: string) => {
    const next = { ...(draft.voiceChannelPolicy as any || {}) };
    if (uiValue === '__DEFAULT__') {
      delete next.sttLanguage;
    } else if (uiValue === '__AUTO__') {
      next.sttLanguage = null;
    } else {
      next.sttLanguage = uiValue;
    }
    setDraft({ ...draft, voiceChannelPolicy: next });
  };

  const updateSttPrompt = (value: string) => {
    const next = { ...(draft.voiceChannelPolicy as any || {}) };
    if (value.trim() === '') {
      delete next.sttPrompt;
    } else {
      next.sttPrompt = value;
    }
    setDraft({ ...draft, voiceChannelPolicy: next });
  };

  const updateSttOpencc = (uiValue: string) => {
    const next = { ...(draft.voiceChannelPolicy as any || {}) };
    if (uiValue === '__DEFAULT__') {
      delete next.sttOpencc;
    } else if (uiValue === '__OFF__') {
      next.sttOpencc = null;
    } else {
      next.sttOpencc = uiValue;  // 's2twp' | 's2tw'
    }
    setDraft({ ...draft, voiceChannelPolicy: next });
  };

  return (
    <>
      {!canEdit && (
        <Alert
          type="info" showIcon style={{ marginBottom: 16 }}
          message={t.channelVex?.voice?.admin?.headerEditNotice ?? 'Read-only'}
        />
      )}
      <Card title={t.channelVex?.voice?.admin?.cardTitle ?? 'Voice Settings'}>
        <Form layout="vertical" disabled={!canEdit || saving}>
          <Form.Item label={t.channelVex?.voice?.enabled?.label ?? 'Enable voice'}>
            <Switch
              checked={draft.voiceEnabled}
              onChange={(voiceEnabled) => setDraft({ ...draft, voiceEnabled })}
            />
          </Form.Item>
          <Form.Item label={t.channelVex?.voice?.stt?.provider?.label ?? 'STT provider'}>
            <VoiceProviderSelect
              capability="stt"
              value={draft.sttLlmConfigId}
              onChange={(sttLlmConfigId) => setDraft({ ...draft, sttLlmConfigId })}
              disabled={!canEdit}
            />
          </Form.Item>
          <Form.Item label={t.channelVex?.voice?.tts?.provider?.label ?? 'TTS provider'}>
            <VoiceProviderSelect
              capability="tts"
              value={draft.ttsLlmConfigId}
              onChange={(ttsLlmConfigId) => setDraft({ ...draft, ttsLlmConfigId })}
              disabled={!canEdit}
            />
          </Form.Item>
          <Form.Item label={t.channelVex?.voice?.tts?.voice?.label ?? 'TTS voice'}>
            <VoicePresetSelect
              value={draft.ttsVoiceId}
              onChange={(ttsVoiceId) => setDraft({ ...draft, ttsVoiceId })}
              disabled={!canEdit}
            />
          </Form.Item>

          {/* Sigtron Option A2 (2026-05-23): per-tenant STT language + prompt。
              不顯示為 "Required" 因為兩個都 optional — 未設 = 由 sidecar env default 決定。
              Sigtron Qwen3-ASR + Deepgram backend 都會用這兩個欄位（Deepgram 自動
              full-name → ISO mapping）。詳見 plan §2.7 / runbook §0 / spec
              docs/reference/sigtron-qwen3-asr-spec-2026-05-23.md §5.1。 */}
          <Form.Item
            label={t.channelVex?.voice?.stt?.language?.label ?? 'STT language hint'}
            tooltip={t.channelVex?.voice?.stt?.language?.tooltip ??
              'Hints the STT model which language to recognize. Auto-detect lets the model figure it out from audio. Default uses the sidecar env value (typically Chinese for zh-TW deployments).'}
          >
            <Select
              style={{ width: 280 }}
              value={sttLanguageUiValue}
              onChange={updateSttLanguage}
              disabled={!canEdit}
              options={STT_LANGUAGE_OPTIONS.map(v => ({
                value: v,
                label:
                  v === '__DEFAULT__' ? (t.channelVex?.voice?.stt?.language?.useDefault ?? 'Use sidecar default') :
                  v === '__AUTO__' ? (t.channelVex?.voice?.stt?.language?.autoDetect ?? 'Auto-detect') :
                  v,
              }))}
            />
          </Form.Item>
          <Form.Item
            label={t.channelVex?.voice?.stt?.prompt?.label ?? 'STT context prompt (optional)'}
            tooltip={t.channelVex?.voice?.stt?.prompt?.tooltip ??
              'Context biasing hint sent to the STT model. Useful for domain vocabulary or output style (e.g. "請以繁體中文輸出。可能出現的詞彙：產品名 A、產品名 B").'}
          >
            <Input.TextArea
              rows={2}
              value={sttPromptValue}
              onChange={(e) => updateSttPrompt(e.target.value)}
              disabled={!canEdit}
              placeholder={t.channelVex?.voice?.stt?.prompt?.placeholder ??
                'Leave empty to use sidecar default. Example: 請以繁體中文輸出。'}
              maxLength={500}
              showCount
            />
          </Form.Item>
          {/* P2 (2026-06-05): Sigtron 新 endpoint 支援 server-side OpenCC 簡→繁
              轉換。Sigtron-only；OpenAI / Deepgram 忽略此欄位。 */}
          <Form.Item
            label={t.channelVex?.voice?.stt?.opencc?.label ?? 'STT OpenCC mode (Sigtron only)'}
            tooltip={t.channelVex?.voice?.stt?.opencc?.tooltip ??
              'Server-side OpenCC converts Sigtron Qwen3-ASR output (which tends to emit simplified Chinese) to traditional. s2twp = Taiwan style + vocab localization (recommended). s2tw = literal char-level. Off = raw simplified output. Default uses sidecar env (currently s2twp).'}
          >
            <Select
              style={{ width: 280 }}
              value={sttOpenccUiValue}
              onChange={updateSttOpencc}
              disabled={!canEdit}
              options={[
                {
                  value: '__DEFAULT__',
                  label: t.channelVex?.voice?.stt?.opencc?.useDefault ?? 'Use sidecar default',
                },
                {
                  value: 's2twp',
                  label: t.channelVex?.voice?.stt?.opencc?.s2twp ?? 's2twp — Taiwan vocab (recommended)',
                },
                {
                  value: 's2tw',
                  label: t.channelVex?.voice?.stt?.opencc?.s2tw ?? 's2tw — Literal char-level',
                },
                {
                  value: '__OFF__',
                  label: t.channelVex?.voice?.stt?.opencc?.off ?? 'Off — Raw simplified output',
                },
              ]}
            />
          </Form.Item>
          <Space>
            <Form.Item label={t.channelVex?.voice?.cost?.capLabel ?? 'Daily voice limit (min)'}>
              <InputNumber
                min={0} max={1440}
                value={draft.maxVoiceMinutesPerDay}
                onChange={(maxVoiceMinutesPerDay) =>
                  setDraft({ ...draft, maxVoiceMinutesPerDay: maxVoiceMinutesPerDay ?? 60 })
                }
              />
            </Form.Item>
            <Form.Item label={t.channelVex?.voice?.cost?.inboundCapLabel ?? 'Inbound audio cap (s)'}>
              <InputNumber
                min={5} max={300}
                value={draft.maxAudioSecondsInbound}
                onChange={(maxAudioSecondsInbound) =>
                  setDraft({ ...draft, maxAudioSecondsInbound: maxAudioSecondsInbound ?? 60 })
                }
              />
            </Form.Item>
          </Space>
        </Form>
      </Card>

      <Card title={t.channelVex?.voice?.policy?.table?.title ?? 'Per-channel voice policy'} style={{ marginTop: 16 }}>
        <PerChannelPolicyTable
          value={draft.voiceChannelPolicy ?? {}}
          onChange={(voiceChannelPolicy) => setDraft({ ...draft, voiceChannelPolicy })}
          disabled={!canEdit}
          realtimeAvailable={realtimeAvailable}
        />
      </Card>

      {canEdit && (
        // R9-1 (Sigtron sidecar integration plan §5.3): voicePolicy / sttLlmConfigId /
        // ttsLlmConfigId changes only apply to future calls; in-flight calls keep the
        // previously-built stt/tts instance until they end naturally.
        <Alert
          type="info"
          showIcon
          style={{ marginTop: 16 }}
          message={t.channelVex?.voice?.changeAffectsNextCallBanner?.title ?? 'Changes only affect future calls.'}
          description={
            t.channelVex?.voice?.changeAffectsNextCallBanner?.description ??
              'In-progress calls will continue using the previous settings until they end.'
          }
        />
      )}

      <SaveCancelFooter
        visible={dirty && canEdit}
        saving={saving}
        onSave={save}
        onCancel={() => setDraft(config)}
      />
    </>
  );
}
