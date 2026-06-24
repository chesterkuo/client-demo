import React from 'react';
import { Button, Space, theme } from 'antd';
import { useApp } from '../../../../../contexts/AppContext';

export function SaveCancelFooter({
  visible, saving, onSave, onCancel,
}: {
  visible: boolean;
  saving: boolean;
  onSave: () => void;
  onCancel: () => void;
}) {
  const { t } = useApp();
  // 2026-05-27 fix: 用 Ant Design theme token 取 background / border / shadow，
  // dark mode 也會跟著切。原本寫死 '#fff' + '#f0f0f0' 在 dark theme 下變成亮條。
  const { token } = theme.useToken();
  if (!visible) return null;
  return (
    <div style={{
      position: 'sticky', bottom: 0, padding: 16,
      background: token.colorBgContainer,
      borderTop: `1px solid ${token.colorBorderSecondary}`,
      textAlign: 'right',
      boxShadow: token.boxShadowTertiary,
    }}>
      <Space>
        <Button onClick={onCancel} disabled={saving}>
          {t.channelVex?.voice?.admin?.cancelButton ?? 'Discard'}
        </Button>
        <Button type="primary" onClick={onSave} loading={saving}>
          {t.channelVex?.voice?.admin?.saveButton ?? 'Save'}
        </Button>
      </Space>
    </div>
  );
}
