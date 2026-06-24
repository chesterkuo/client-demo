/**
 * TutorPage — Lane G G2 (revised IA + B2B chrome, 2026-05-03)
 * ============================================================
 *
 * Single tabbed entry under AI Tools that hosts both:
 *   - Settings (TutorSettingsPage)
 *   - Student Preferences (StudentPreferencesList)
 *
 * Uses the project's B2B SaaS page chrome (`page-title-section` +
 * `b2b-table-container`, Title level=2) to match the rest of the
 * dashboard. URL state via `?tab=settings|students` (default settings).
 * Legacy deep-link /education-tutor/students redirects to ?tab=students.
 */
import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Space, Tabs, Tag, Tooltip, Typography } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';
import { useApp } from '../../../../contexts/AppContext';
import { TutorSettingsPage } from './TutorSettingsPage';
import { StudentPreferencesList } from './StudentPreferencesList';
import { LectureIngestTab } from './LectureIngestTab';

const { Title, Text } = Typography;

const TAB_KEYS = ['settings', 'students', 'lectures'] as const;
type TabKey = (typeof TAB_KEYS)[number];

function isTabKey(value: string | null): value is TabKey {
  return value === 'settings' || value === 'students' || value === 'lectures';
}

export function TutorPage() {
  const { t } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const raw = searchParams.get('tab');
  const activeKey: TabKey = isTabKey(raw) ? raw : 'settings';

  const handleChange = (next: string) => {
    if (!isTabKey(next)) return;
    navigate(`/dashboard/channelvex/education-tutor?tab=${next}`, {
      replace: false,
    });
  };

  const tutorTitle =
    t.channelVex?.tutor?.title ??
    t.channelVex?.tutor?.sidebar?.label ??
    'Tutor (Education)';
  const tutorDescription =
    t.channelVex?.tutor?.description ??
    t.channelVex?.tutor?.settingsPage?.subtitle ??
    'Tenant-wide settings for the education tutor pack.';
  const industryControlled =
    t.channelVex?.tutor?.sidebar?.industryControlled ??
    'Industry-controlled';

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div className="page-title-section">
        <Space align="center" wrap>
          <Title level={2} style={{ margin: 0 }}>
            {tutorTitle}
          </Title>
          <Tag color="blue" style={{ marginInlineEnd: 0 }}>
            {industryControlled}
          </Tag>
          <Tooltip title={tutorDescription}>
            <QuestionCircleOutlined
              style={{ marginLeft: 4, fontSize: 16, color: '#999', cursor: 'help' }}
            />
          </Tooltip>
        </Space>
        <Text type="secondary">{tutorDescription}</Text>
      </div>

      <div className="b2b-table-container" style={{ padding: 16 }}>
        <Tabs
          activeKey={activeKey}
          onChange={handleChange}
          destroyInactiveTabPane
          items={[
            {
              key: 'settings',
              label:
                t.channelVex?.tutor?.settingsPage?.title ?? 'Tutor Settings',
              children: <TutorSettingsPage embedded />,
            },
            {
              key: 'students',
              label:
                t.channelVex?.tutor?.studentPrefs?.pageTitle ??
                'Student Preferences',
              children: <StudentPreferencesList embedded />,
            },
            {
              key: 'lectures',
              label:
                t.channelVex?.tutor?.lectureIngest?.tabLabel ??
                'Lecture Ingest',
              children: <LectureIngestTab embedded />,
            },
          ]}
        />
      </div>
    </Space>
  );
}

export default TutorPage;
