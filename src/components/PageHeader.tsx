import { ReactNode } from 'react';
import { Typography, Tooltip } from 'antd';
import { QuestionCircleOutlined } from '@ant-design/icons';

const { Title, Text } = Typography;

export interface PageHeaderProps {
  /** Required. Main heading text. Typically `t.x.title`. */
  title: ReactNode;
  /** Optional secondary line below the title. Typically `t.x.subtitle`. */
  subtitle?: ReactNode;
  /** Optional Tooltip text shown on a help icon next to the title. */
  tooltip?: ReactNode;
  /** Optional actions block rendered on the right side of the header. */
  actions?: ReactNode;
  /** Heading level (1-4). Default 2 — matches the project SaaS baseline. */
  level?: 1 | 2 | 3 | 4;
}

/**
 * Shared dashboard page header. Maps to the `page-title-section` CSS markup
 * defined in `client/src/styles/index.css`. Phase 3 follow-up after Phase 2
 * design polish. Use this instead of hand-rolling `<div className="page-title-section">`
 * markup so new pages can't drift visually.
 */
export function PageHeader({
  title,
  subtitle,
  tooltip,
  actions,
  level = 2,
}: PageHeaderProps) {
  // When actions are present, we lay out title-block + actions in a flex row.
  // Otherwise just the title-block (preserves CSS rule that targets first-child).
  const titleBlock = (
    <div>
      <Title level={level} style={{ margin: 0 }}>
        {title}
        {tooltip && (
          <Tooltip title={tooltip}>
            <QuestionCircleOutlined
              style={{
                marginLeft: 8,
                fontSize: 16,
                color: '#999',
                cursor: 'help',
              }}
            />
          </Tooltip>
        )}
      </Title>
      {subtitle && <Text type="secondary">{subtitle}</Text>}
    </div>
  );

  if (!actions) {
    return <div className="page-title-section">{titleBlock}</div>;
  }

  return (
    <div
      className="page-title-section"
      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}
    >
      {titleBlock}
      <div>{actions}</div>
    </div>
  );
}

export default PageHeader;
