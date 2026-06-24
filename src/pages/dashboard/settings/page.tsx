import { useNavigate } from 'react-router-dom';
import {
  Card,
  Form,
  Select,
  Typography,
  Space,
  Button,
  Divider,
  message,
  Radio,
  List,
} from 'antd';
import {
  SettingOutlined,
  BulbOutlined,
  GlobalOutlined,
  SaveOutlined,
  StarOutlined,
  RightOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';
import { locales, localeNames, type Locale } from '@/lib/i18n/locales';

const { Title, Text } = Typography;

export default function SettingsPage() {
  const navigate = useNavigate();
  const { locale, setLocale, theme, setTheme, t } = useApp();
  const [form] = Form.useForm();

  const handleSave = () => {
    message.success(t.settings.savedSuccessfully);
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div>
        <Title level={2}>
          <SettingOutlined /> {t.common.settings}
        </Title>
        <Text type="secondary">
          {t.settings.subtitle}
        </Text>
      </div>

      {/* Theme Settings */}
      <Card title={t.settings.appearance} variant="borderless">
        <Form form={form} layout="vertical">
          <Form.Item
            label={
              <Space>
                <BulbOutlined />
                <span>{t.settings.themeMode}</span>
              </Space>
            }
          >
            <Radio.Group
              value={theme}
              onChange={(e) => {
                setTheme(e.target.value);
                const modeLabel = e.target.value === 'light' ? t.theme.light : e.target.value === 'dark' ? t.theme.dark : t.theme.auto;
                message.success(t.settings.switchedToMode.replace('{mode}', modeLabel));
              }}
            >
              <Radio.Button value="light">
                <BulbOutlined /> {t.theme.light}
              </Radio.Button>
              <Radio.Button value="dark">
                <BulbOutlined /> {t.theme.dark}
              </Radio.Button>
              <Radio.Button value="auto">
                <SettingOutlined /> {t.theme.auto}
              </Radio.Button>
            </Radio.Group>
          </Form.Item>

          <Text type="secondary" style={{ fontSize: 12 }}>
            {t.settings.autoModeHint}
          </Text>
        </Form>
      </Card>

      {/* Language Settings */}
      <Card title={t.settings.languageRegion} variant="borderless">
        <Form layout="vertical">
          <Form.Item
            label={
              <Space>
                <GlobalOutlined />
                <span>{t.settings.displayLanguage}</span>
              </Space>
            }
          >
            <Select
              value={locale}
              onChange={(value: Locale) => {
                setLocale(value);
                message.success(t.settings.languageChanged);
              }}
              style={{ width: 280 }}
              options={locales.map((loc) => ({
                value: loc,
                label: localeNames[loc],
              }))}
            />
          </Form.Item>

          <Text type="secondary" style={{ fontSize: 12 }}>
            {t.settings.languageChangeHint}
          </Text>
        </Form>
      </Card>

      {/* Personalization Settings */}
      <Card title={t.settings.personalization} variant="borderless">
        <List
          itemLayout="horizontal"
          dataSource={[
            {
              key: 'preferences',
              icon: <StarOutlined style={{ fontSize: 20, color: '#faad14' }} />,
              title: t.settings.myPreferences,
              description: t.settings.myPreferencesDesc,
              path: '/dashboard/settings/preferences',
            },
          ]}
          renderItem={(item) => (
            <List.Item
              style={{ cursor: 'pointer', padding: '12px 0' }}
              onClick={() => navigate(item.path)}
              extra={<RightOutlined style={{ color: '#999' }} />}
            >
              <List.Item.Meta
                avatar={item.icon}
                title={<span style={{ fontWeight: 500 }}>{item.title}</span>}
                description={item.description}
              />
            </List.Item>
          )}
        />
      </Card>

      <Divider />

      {/* Save Button */}
      <div style={{ textAlign: 'center' }}>
        <Button type="primary" size="large" icon={<SaveOutlined />} onClick={handleSave}>
          {t.common.save}
        </Button>
      </div>
    </Space>
  );
}
