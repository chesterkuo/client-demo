

import { Card, Space, Typography, Button, Descriptions, Tag } from 'antd';
import { useApp } from '@/contexts/AppContext';
import { useEffect, useState } from 'react';

const { Title, Text } = Typography;

export default function DebugPage() {
  const { locale, setLocale, theme, setTheme, isDark, t } = useApp();
  const [localStorageLocale, setLocalStorageLocale] = useState<string>('');
  const [localStorageTheme, setLocalStorageTheme] = useState<string>('');

  useEffect(() => {
    setLocalStorageLocale(localStorage.getItem('locale') || 'not set');
    setLocalStorageTheme(localStorage.getItem('theme') || 'not set');
  }, [locale, theme]);

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div>
        <Title level={2}>Debug Page</Title>
        <Text type="secondary">Test locale and theme switching</Text>
      </div>

      {/* Current State */}
      <Card title="Current State">
        <Descriptions column={1} bordered>
          <Descriptions.Item label="Current Locale">
            <Tag color="blue">{locale}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Current Theme">
            <Tag color="green">{theme}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Is Dark Mode">
            <Tag color={isDark ? 'purple' : 'orange'}>{isDark ? 'true' : 'false'}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="LocalStorage Locale">
            <Tag>{localStorageLocale}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="LocalStorage Theme">
            <Tag>{localStorageTheme}</Tag>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      {/* Locale Test */}
      <Card title="Locale Switching Test">
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Text>Current translation test: {t.common.save}</Text>
          <Space>
            <Button
              type={locale === 'zh-TW' ? 'primary' : 'default'}
              onClick={() => {
                console.log('Switching to zh-TW');
                setLocale('zh-TW');
                setTimeout(() => {
                  setLocalStorageLocale(localStorage.getItem('locale') || 'not set');
                }, 100);
              }}
            >
              繁體中文
            </Button>
            <Button
              type={locale === 'en' ? 'primary' : 'default'}
              onClick={() => {
                console.log('Switching to en');
                setLocale('en');
                setTimeout(() => {
                  setLocalStorageLocale(localStorage.getItem('locale') || 'not set');
                }, 100);
              }}
            >
              English
            </Button>
          </Space>
        </Space>
      </Card>

      {/* Theme Test */}
      <Card title="Theme Switching Test">
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Text>Theme labels:</Text>
          <ul>
            <li>Light: {t.theme.light}</li>
            <li>Dark: {t.theme.dark}</li>
            <li>Auto: {t.theme.auto}</li>
          </ul>
          <Space>
            <Button
              type={theme === 'light' ? 'primary' : 'default'}
              onClick={() => {
                console.log('Switching to light');
                setTheme('light');
                setTimeout(() => {
                  setLocalStorageTheme(localStorage.getItem('theme') || 'not set');
                }, 100);
              }}
            >
              Light Mode
            </Button>
            <Button
              type={theme === 'dark' ? 'primary' : 'default'}
              onClick={() => {
                console.log('Switching to dark');
                setTheme('dark');
                setTimeout(() => {
                  setLocalStorageTheme(localStorage.getItem('theme') || 'not set');
                }, 100);
              }}
            >
              Dark Mode
            </Button>
            <Button
              type={theme === 'auto' ? 'primary' : 'default'}
              onClick={() => {
                console.log('Switching to auto');
                setTheme('auto');
                setTimeout(() => {
                  setLocalStorageTheme(localStorage.getItem('theme') || 'not set');
                }, 100);
              }}
            >
              Auto Mode
            </Button>
          </Space>
        </Space>
      </Card>

      {/* System Info */}
      <Card title="System Info">
        <Descriptions column={1}>
          <Descriptions.Item label="System Color Scheme">
            {typeof window !== 'undefined'
              ? window.matchMedia('(prefers-color-scheme: dark)').matches
                ? 'Dark'
                : 'Light'
              : 'Unknown'}
          </Descriptions.Item>
          <Descriptions.Item label="HTML dark class">
            {typeof document !== 'undefined'
              ? document.documentElement.classList.contains('dark')
                ? 'Yes'
                : 'No'
              : 'Unknown'}
          </Descriptions.Item>
        </Descriptions>
      </Card>
    </Space>
  );
}
