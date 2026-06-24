/**
 * SuggestedFollowUps Component
 * Suggest next questions based on conversation context
 */

import { Button, Space, Typography } from 'antd';
import { BulbOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';

const { Text } = Typography;

interface SuggestedFollowUpsProps {
  suggestions: string[];
  onSelectSuggestion: (suggestion: string) => void;
  disabled?: boolean;
  maxSuggestions?: number;
  title?: string;
}

export function SuggestedFollowUps({
  suggestions,
  onSelectSuggestion,
  disabled = false,
  maxSuggestions = 3,
  title = 'Suggested Follow-ups',
}: SuggestedFollowUpsProps) {
  const { isDark } = useApp();

  // No suggestions to show
  if (!suggestions || suggestions.length === 0) {
    return null;
  }

  // Limit suggestions
  const displayedSuggestions = suggestions.slice(0, maxSuggestions);

  return (
    <div
      style={{
        padding: '12px 16px',
        borderBottom: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
      }}
    >
      <div
        style={{
          fontSize: 12,
          fontWeight: 500,
          color: isDark ? 'rgba(255,255,255,0.65)' : 'rgba(0,0,0,0.65)',
          marginBottom: 8,
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <BulbOutlined style={{ marginRight: 6, color: '#faad14' }} />
        {title}
      </div>
      <Space direction="vertical" size={8} style={{ width: '100%' }}>
        {displayedSuggestions.map((suggestion, index) => (
          <Button
            key={index}
            type="text"
            block
            disabled={disabled}
            onClick={() => onSelectSuggestion(suggestion)}
            style={{
              textAlign: 'left',
              height: 'auto',
              padding: '8px 12px',
              whiteSpace: 'normal',
              backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)',
              borderRadius: 8,
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
            }}
          >
            <ArrowRightOutlined
              style={{
                marginTop: 4,
                color: '#1890ff',
                flexShrink: 0,
              }}
            />
            <Text
              style={{
                flex: 1,
                fontSize: 13,
                lineHeight: 1.4,
              }}
            >
              {suggestion}
            </Text>
          </Button>
        ))}
      </Space>
    </div>
  );
}

export default SuggestedFollowUps;
