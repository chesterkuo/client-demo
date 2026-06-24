/**
 * ThinkingIndicator Component
 * Animated thinking/loading indicator with progress steps
 */

import { Avatar, Typography, Space } from 'antd';
import {
  RobotOutlined,
  CheckCircleOutlined,
  LoadingOutlined,
  SearchOutlined,
  DatabaseOutlined,
  BulbOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';

const { Text } = Typography;

export type ThinkingStep =
  | 'analyzing'
  | 'querying'
  | 'processing'
  | 'generating';

interface ThinkingIndicatorProps {
  currentStep?: ThinkingStep | string;
  message?: string;
}

const stepConfig: Record<ThinkingStep, { icon: React.ReactNode; label: string }> = {
  analyzing: { icon: <SearchOutlined />, label: 'Analyzing question' },
  querying: { icon: <DatabaseOutlined />, label: 'Querying data' },
  processing: { icon: <LoadingOutlined spin />, label: 'Processing results' },
  generating: { icon: <BulbOutlined />, label: 'Generating response' },
};

export function ThinkingIndicator({ currentStep, message }: ThinkingIndicatorProps) {
  const { isDark, t } = useApp();

  const steps: ThinkingStep[] = ['analyzing', 'querying', 'processing', 'generating'];
  const currentIndex = currentStep ? steps.indexOf(currentStep as ThinkingStep) : -1;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        marginBottom: 20,
        animation: 'fadeIn 0.3s ease-out',
      }}
    >
      <Avatar
        icon={<RobotOutlined />}
        style={{
          backgroundColor: '#52c41a',
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          marginRight: 12,
        }}
        size={36}
      />
      <div style={{ flex: 1 }}>
        {/* Thinking bubble */}
        <div
          style={{
            padding: '16px 20px',
            borderRadius: '18px 18px 18px 4px',
            backgroundColor: isDark ? '#262626' : '#ffffff',
            boxShadow: isDark
              ? '0 2px 12px rgba(0,0,0,0.3)'
              : '0 2px 12px rgba(0,0,0,0.06)',
            border: `1px solid ${isDark ? '#303030' : '#f0f0f0'}`,
            minWidth: 280,
          }}
        >
          {/* Animated dots */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: message ? 12 : 0 }}>
            <div className="thinking-dots" style={{ display: 'flex', gap: 4 }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  backgroundColor: '#1890ff',
                  animation: 'bounce 1.4s ease-in-out infinite',
                  animationDelay: '0s',
                }}
              />
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  backgroundColor: '#1890ff',
                  animation: 'bounce 1.4s ease-in-out infinite',
                  animationDelay: '0.2s',
                }}
              />
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  backgroundColor: '#1890ff',
                  animation: 'bounce 1.4s ease-in-out infinite',
                  animationDelay: '0.4s',
                }}
              />
            </div>
            <Text style={{ color: isDark ? '#e8e8e8' : '#1f1f1f', fontWeight: 500 }}>
              {t?.aiDashboard?.thinking || 'Thinking'}...
            </Text>
          </div>

          {/* Progress steps */}
          {currentStep && (
            <div style={{ marginTop: 8 }}>
              <Space direction="vertical" size={4} style={{ width: '100%' }}>
                {steps.map((step, index) => {
                  const config = stepConfig[step];
                  const isActive = index === currentIndex;
                  const isCompleted = index < currentIndex;
                  const isPending = index > currentIndex;

                  return (
                    <div
                      key={step}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '4px 0',
                        opacity: isPending ? 0.4 : 1,
                        transition: 'opacity 0.3s ease',
                      }}
                    >
                      <span
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: 20,
                          height: 20,
                          borderRadius: '50%',
                          backgroundColor: isCompleted
                            ? '#52c41a'
                            : isActive
                            ? '#1890ff'
                            : isDark
                            ? '#303030'
                            : '#f0f0f0',
                          color: isCompleted || isActive ? '#fff' : isDark ? '#666' : '#999',
                          fontSize: 11,
                        }}
                      >
                        {isCompleted ? (
                          <CheckCircleOutlined />
                        ) : isActive ? (
                          <LoadingOutlined spin />
                        ) : (
                          config.icon
                        )}
                      </span>
                      <Text
                        style={{
                          fontSize: 12,
                          color: isActive
                            ? isDark
                              ? '#fff'
                              : '#1f1f1f'
                            : isDark
                            ? '#888'
                            : '#666',
                          fontWeight: isActive ? 500 : 400,
                        }}
                      >
                        {config.label}
                        {isActive && '...'}
                        {isCompleted && ' ✓'}
                      </Text>
                    </div>
                  );
                })}
              </Space>
            </div>
          )}

          {/* Optional message */}
          {message && !currentStep && (
            <Text type="secondary" style={{ fontSize: 13 }}>
              {message}
            </Text>
          )}
        </div>
      </div>

      {/* CSS for animations */}
      <style>{`
        @keyframes bounce {
          0%, 80%, 100% {
            transform: translateY(0);
          }
          40% {
            transform: translateY(-6px);
          }
        }
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}

export default ThinkingIndicator;
