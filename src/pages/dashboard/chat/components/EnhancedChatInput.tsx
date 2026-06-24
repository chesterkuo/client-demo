/**
 * EnhancedChatInput Component
 * Input area with quick prompts and keyboard hints
 */

import { useState, useRef, useEffect } from 'react';
import { Input, Button, Typography, Space, Tag, Tooltip } from 'antd';
import {
  SendOutlined,
  LoadingOutlined,
  AudioOutlined,
  PaperClipOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';

const { Text } = Typography;
const { TextArea } = Input;

interface QuickPrompt {
  label: string;
  value: string;
}

interface EnhancedChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onCancel?: () => void;
  disabled?: boolean;
  loading?: boolean;
  placeholder?: string;
  showQuickPrompts?: boolean;
  quickPrompts?: QuickPrompt[];
}

const defaultQuickPrompts: QuickPrompt[] = [
  { label: 'Revenue', value: 'Show me revenue trends' },
  { label: 'Top customers', value: 'List top 10 customers' },
  { label: 'Compare', value: 'Compare this month vs last month' },
];

export function EnhancedChatInput({
  value,
  onChange,
  onSend,
  onCancel,
  disabled = false,
  loading = false,
  placeholder,
  showQuickPrompts = true,
  quickPrompts = defaultQuickPrompts,
}: EnhancedChatInputProps) {
  const { isDark, t } = useApp();
  const textAreaRef = useRef<any>(null);
  const [isFocused, setIsFocused] = useState(false);

  // Auto-focus on mount
  useEffect(() => {
    if (!disabled) {
      textAreaRef.current?.focus();
    }
  }, [disabled]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (value.trim() && !loading) {
        onSend();
      }
    }
  };

  const handleQuickPrompt = (prompt: QuickPrompt) => {
    onChange(prompt.value);
    textAreaRef.current?.focus();
  };

  return (
    <div
      style={{
        padding: '12px 16px 16px',
        borderTop: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
        backgroundColor: isDark ? '#1f1f1f' : '#fff',
      }}
    >
      {/* Quick prompts */}
      {showQuickPrompts && !value && !loading && (
        <div style={{ marginBottom: 12 }}>
          <Space size={6} wrap>
            {quickPrompts.map((prompt, index) => (
              <Tag
                key={index}
                onClick={() => handleQuickPrompt(prompt)}
                style={{
                  cursor: 'pointer',
                  padding: '4px 12px',
                  borderRadius: 16,
                  border: `1px solid ${isDark ? '#404040' : '#d9d9d9'}`,
                  backgroundColor: isDark ? '#262626' : '#fafafa',
                  color: isDark ? '#e8e8e8' : '#595959',
                  transition: 'all 0.2s ease',
                  fontSize: 12,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#1890ff';
                  e.currentTarget.style.color = '#1890ff';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = isDark ? '#404040' : '#d9d9d9';
                  e.currentTarget.style.color = isDark ? '#e8e8e8' : '#595959';
                }}
              >
                {prompt.label}
              </Tag>
            ))}
          </Space>
        </div>
      )}

      {/* Input area */}
      <div
        style={{
          display: 'flex',
          gap: 12,
          alignItems: 'flex-end',
        }}
      >
        <div
          style={{
            flex: 1,
            position: 'relative',
            borderRadius: 12,
            border: `1px solid ${isFocused ? '#1890ff' : isDark ? '#303030' : '#d9d9d9'}`,
            backgroundColor: isDark ? '#262626' : '#fff',
            transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
            boxShadow: isFocused
              ? '0 0 0 2px rgba(24, 144, 255, 0.2)'
              : 'none',
          }}
        >
          <TextArea
            ref={textAreaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyPress={handleKeyPress}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={placeholder || t?.aiDashboard?.typeYourQuestion || 'Ask anything about your data...'}
            autoSize={{ minRows: 1, maxRows: 5 }}
            disabled={disabled || loading}
            style={{
              border: 'none',
              boxShadow: 'none',
              padding: '10px 14px',
              fontSize: 14,
              resize: 'none',
              backgroundColor: 'transparent',
            }}
          />

          {/* Optional action buttons inside input */}
          {!loading && (
            <div
              style={{
                position: 'absolute',
                right: 8,
                bottom: 8,
                display: 'flex',
                gap: 4,
                opacity: 0.6,
              }}
            >
              {/* Voice input - placeholder */}
              {/* <Tooltip title="Voice input">
                <Button
                  type="text"
                  size="small"
                  icon={<AudioOutlined />}
                  style={{ color: isDark ? '#666' : '#999' }}
                />
              </Tooltip> */}
            </div>
          )}
        </div>

        {/* Send/Cancel button */}
        {loading ? (
          <Button
            type="default"
            danger
            onClick={onCancel}
            style={{
              height: 42,
              minWidth: 80,
              borderRadius: 10,
            }}
          >
            {t?.common?.cancel || 'Cancel'}
          </Button>
        ) : (
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={onSend}
            disabled={!value.trim() || disabled}
            style={{
              height: 42,
              minWidth: 80,
              borderRadius: 10,
              background: value.trim()
                ? 'linear-gradient(135deg, #1890ff 0%, #096dd9 100%)'
                : undefined,
            }}
          >
            {t?.aiDashboard?.send || 'Send'}
          </Button>
        )}
      </div>

      {/* Keyboard hint */}
      <div
        style={{
          marginTop: 8,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Text type="secondary" style={{ fontSize: 11 }}>
          <kbd style={{
            padding: '2px 6px',
            borderRadius: 4,
            backgroundColor: isDark ? '#303030' : '#f5f5f5',
            border: `1px solid ${isDark ? '#404040' : '#e8e8e8'}`,
            fontSize: 10,
            fontFamily: 'inherit',
          }}>
            Enter
          </kbd>
          {' '}{t?.aiDashboard?.toSend || 'to send'}
          {' • '}
          <kbd style={{
            padding: '2px 6px',
            borderRadius: 4,
            backgroundColor: isDark ? '#303030' : '#f5f5f5',
            border: `1px solid ${isDark ? '#404040' : '#e8e8e8'}`,
            fontSize: 10,
            fontFamily: 'inherit',
          }}>
            Shift+Enter
          </kbd>
          {' '}{t?.aiDashboard?.forNewLine || 'for new line'}
        </Text>

        {loading && (
          <Space size={4}>
            <LoadingOutlined spin style={{ color: '#1890ff', fontSize: 12 }} />
            <Text type="secondary" style={{ fontSize: 11 }}>
              {t?.aiDashboard?.processing || 'Processing...'}
            </Text>
          </Space>
        )}
      </div>
    </div>
  );
}

export default EnhancedChatInput;
