import React from 'react';
import { useParams } from 'react-router-dom';
import { Tabs, Result } from 'antd';
import { VoiceConfigSection } from './components/VoiceConfigSection';
import { VoiceUsageTab } from './observability/VoiceUsageTab';
import { VoiceTranscriptsTab } from './observability/VoiceTranscriptsTab';
import { useApp } from '../../../../contexts/AppContext';

export default function VoiceConfigPage({ tenantId: tenantIdProp }: { tenantId?: string } = {}) {
  const params = useParams<{ tenantId: string }>();
  const tenantId = tenantIdProp ?? params.tenantId;
  const { t, canAccessFeature, tenantRole, isTenantAdminBypass } = useApp();
  const canEdit = tenantRole === 'tenant_admin' || tenantRole === 'platform_admin' || isTenantAdminBypass;

  if (!canAccessFeature('voice') && !canAccessFeature('channelvex')) {
    return <Result status="403" title="Voice not available" subTitle="License does not include voice." />;
  }
  if (!tenantId) return null;

  return (
    <div style={{ padding: 24 }}>
      <Tabs
        items={[
          { key: 'config', label: t.channelVex?.voice?.admin?.tabs?.config ?? 'Configuration',
            children: <VoiceConfigSection tenantId={tenantId} canEdit={canEdit} /> },
          { key: 'usage', label: t.channelVex?.voice?.admin?.tabs?.usage ?? 'Usage',
            children: <VoiceUsageTab tenantId={tenantId} /> },
          { key: 'transcripts', label: t.channelVex?.voice?.admin?.tabs?.transcripts ?? 'Transcripts',
            children: <VoiceTranscriptsTab tenantId={tenantId} /> },
        ]}
      />
    </div>
  );
}
