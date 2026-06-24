/**
 * ChatInput Component
 * Input box with send button and multiline support
 */

import { Input, Button, Space, Tooltip } from 'antd';
import { SendOutlined, LoadingOutlined, StopOutlined } from '@ant-design/icons';
import { useState, useRef, useEffect } from 'react';
import { useApp } from '@/contexts/AppContext';

const { TextArea } = Input;

interface ChatInputProps {
  onSend: (message: string) => void;
  onCancel?: () => void;
  disabled?: boolean;
  loading?: boolean;
  placeholder?: string;
  maxLength?: number;
}

export function ChatInput({
  onSend,
  onCancel,
  disabled = false,
  loading = false,
  placeholder = 'Type your question...',
  maxLength = 2000,
}: ChatInputProps) {
  const { isDark } = useApp();
  const [value, setValue] = useState('');
  const textAreaRef = useRef<any>(null);

  // Focus on mount
  useEffect(() => {
    if (textAreaRef.current && !disabled) {
      textAreaRef.current.focus();
    }
  }, [disabled]);

  const handleSend = () => {
    const trimmed = value.trim();
    if (trimmed && !disabled && !loading) {
      onSend(trimmed);
      setValue('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Send on Enter (without Shift)
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleCancel = () => {
    if (onCancel) {
      onCancel();
    }
  };

  const charCount = value.length;
  const isNearLimit = charCount > maxLength * 0.9;
  const isOverLimit = charCount > maxLength;

  return (
    <div
      style={{
        padding: 16,
        borderTop: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
        backgroundColor: isDark ? '#1f1f1f' : '#fff',
      }}
    >
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1, position: 'relative' }}>
          <TextArea
            ref={textAreaRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            autoSize={{ minRows: 1, maxRows: 6 }}
            disabled={disabled || loading}
            maxLength={maxLength}
            style={{
              resize: 'none',
              paddingRight: 50,
            }}
          />
          {/* Character count */}
          {charCount > 0 && (
            <div
              style={{
                position: 'absolute',
                right: 8,
                bottom: 8,
                fontSize: 11,
                color: isOverLimit
                  ? '#ff4d4f'
                  : isNearLimit
                  ? '#faad14'
                  : isDark
                  ? 'rgba(255,255,255,0.45)'
                  : 'rgba(0,0,0,0.45)',
              }}
            >
              {charCount}/{maxLength}
            </div>
          )}
        </div>
        <Space direction="vertical" size={0}>
          {loading && onCancel ? (
            <Tooltip title="Cancel">
              <Button
                type="default"
                danger
                icon={<StopOutlined />}
                onClick={handleCancel}
                style={{ height: 'auto', minHeight: 32 }}
              >
                Cancel
              </Button>
            </Tooltip>
          ) : (
            <Button
              type="primary"
              icon={loading ? <LoadingOutlined /> : <SendOutlined />}
              onClick={handleSend}
              disabled={!value.trim() || disabled || loading || isOverLimit}
              style={{ height: 'auto', minHeight: 32 }}
            >
              Send
            </Button>
          )}
        </Space>
      </div>
      {/* Hint text */}
      <div
        style={{
          marginTop: 4,
          fontSize: 11,
          color: isDark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.45)',
        }}
      >
        Press <kbd style={{ background: isDark ? '#333' : '#f0f0f0', padding: '0 4px', borderRadius: 2 }}>Enter</kbd> to send,{' '}
        <kbd style={{ background: isDark ? '#333' : '#f0f0f0', padding: '0 4px', borderRadius: 2 }}>Shift+Enter</kbd> for new line
      </div>
    </div>
  );
}

export default ChatInput;
