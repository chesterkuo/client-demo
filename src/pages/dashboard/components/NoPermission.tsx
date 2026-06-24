import { Typography } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';

const { Title, Text } = Typography;

interface NoPermissionProps {
  title?: string;
  description?: string;
}

/**
 * Shared "No Permission" empty state shown when a user lacks access to a page or feature.
 * Uses the same styling pattern as UsersPage and QueryCachePage.
 */
export default function NoPermission({ title, description }: NoPermissionProps) {
  const { isDark, t } = useApp();

  return (
    <div style={{ padding: '60px 20px', textAlign: 'center' }}>
      <div style={{
        fontSize: 64,
        color: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.15)',
        marginBottom: 24,
      }}>
        <LockOutlined />
      </div>
      <Title level={4} style={{ marginBottom: 8 }}>
        {title || t.common.accessDenied}
      </Title>
      <Text type="secondary" style={{ display: 'block', marginBottom: 24 }}>
        {description || t.common.accessDeniedDesc}
      </Text>
    </div>
  );
}
