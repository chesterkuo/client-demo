/**
 * QuickActionButton Component
 * Individual action button with tooltip and loading state
 */

import { Button, Tooltip, Badge } from 'antd';
import { ThunderboltOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';

export interface QuickActionItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  query: string;
  description?: string;
  score?: number;
  type?: 'frequent' | 'recommended' | 'sequential';
  isNew?: boolean;
}

interface QuickActionButtonProps {
  action: QuickActionItem;
  onClick: (query: string) => void;
  disabled?: boolean;
  size?: 'small' | 'middle' | 'large';
}

export function QuickActionButton({
  action,
  onClick,
  disabled = false,
  size = 'small',
}: QuickActionButtonProps) {
  const { isDark } = useApp();

  const getTypeColor = () => {
    switch (action.type) {
      case 'frequent':
        return isDark ? '#177ddc' : '#1890ff';
      case 'recommended':
        return isDark ? '#49aa19' : '#52c41a';
      case 'sequential':
        return isDark ? '#d89614' : '#faad14';
      default:
        return undefined;
    }
  };

  const button = (
    <Button
      size={size}
      icon={action.icon || <ThunderboltOutlined />}
      onClick={() => onClick(action.query)}
      disabled={disabled}
      style={{
        borderRadius: 16,
        borderColor: getTypeColor(),
        color: disabled ? undefined : getTypeColor(),
      }}
    >
      {action.label}
    </Button>
  );

  const content = action.isNew ? (
    <Badge dot color="red" offset={[-2, 2]}>
      {button}
    </Badge>
  ) : (
    button
  );

  return (
    <Tooltip
      title={
        <div>
          <div>{action.description || action.query}</div>
          {action.score !== undefined && (
            <div style={{ fontSize: 11, opacity: 0.8, marginTop: 4 }}>
              Relevance: {Math.round(action.score * 100)}%
            </div>
          )}
        </div>
      }
    >
      {content}
    </Tooltip>
  );
}

export default QuickActionButton;
