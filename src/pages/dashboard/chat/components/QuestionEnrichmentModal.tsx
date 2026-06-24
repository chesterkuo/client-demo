/**
 * QuestionEnrichmentModal Component
 * Shows when a follow-up question is detected and allows user to confirm/edit the enriched question
 */

import { useState, useEffect } from 'react';
import { Modal, Input, Typography, Tag, Space, Button, Alert, Tooltip } from 'antd';
import {
  EditOutlined,
  CheckCircleOutlined,
  QuestionCircleOutlined,
  ThunderboltOutlined,
  ClockCircleOutlined,
  BarChartOutlined,
  BulbOutlined,
  SwapOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';

const { Text, Paragraph } = Typography;
const { TextArea } = Input;

// Follow-up type definitions
export type FollowUpType =
  | 'time_refinement'
  | 'dimension_refinement'
  | 'causality'
  | 'action_request'
  | 'comparison'
  | 'clarification'
  | 'none';

export interface FollowUpDetectionResult {
  isFollowUp: boolean;
  followUpType: FollowUpType;
  confidence: number;
  referencedQueryIndex?: number;
  referencedQuery?: {
    question: string;
    topics?: string[];
  };
  detectedKeywords: string[];
  reasoning?: string;
  enrichedQuestion?: string;
}

interface QuestionEnrichmentModalProps {
  open: boolean;
  originalQuestion: string;
  detectionResult: FollowUpDetectionResult | null;
  onConfirm: (enrichedQuestion: string) => void;
  onCancel: () => void;
  onUseOriginal: () => void;
  loading?: boolean;
}

// Get follow-up type icon and color
const getFollowUpTypeIcon = (type: FollowUpType) => {
  const icons: Record<FollowUpType, { icon: React.ReactNode; color: string }> = {
    time_refinement: { icon: <ClockCircleOutlined />, color: 'blue' },
    dimension_refinement: { icon: <BarChartOutlined />, color: 'cyan' },
    causality: { icon: <BulbOutlined />, color: 'orange' },
    action_request: { icon: <ThunderboltOutlined />, color: 'purple' },
    comparison: { icon: <SwapOutlined />, color: 'green' },
    clarification: { icon: <SearchOutlined />, color: 'gold' },
    none: { icon: <QuestionCircleOutlined />, color: 'default' },
  };
  return icons[type] || icons.none;
};

// Get follow-up type labels from translations
const getFollowUpTypeLabels = (type: FollowUpType, t: ReturnType<typeof useApp>['t']) => {
  const labelKeys: Record<FollowUpType, { label: string; description: string }> = {
    time_refinement: {
      label: t?.aiDashboard?.followUpTypeTimeRefinement || 'Time Refinement',
      description: t?.aiDashboard?.followUpTypeTimeRefinementDesc || 'Asking about a different time period',
    },
    dimension_refinement: {
      label: t?.aiDashboard?.followUpTypeDimensionRefinement || 'Dimension Refinement',
      description: t?.aiDashboard?.followUpTypeDimensionRefinementDesc || 'Asking about a different category or dimension',
    },
    causality: {
      label: t?.aiDashboard?.followUpTypeCausality || 'Causality',
      description: t?.aiDashboard?.followUpTypeCausalityDesc || 'Asking why something happened',
    },
    action_request: {
      label: t?.aiDashboard?.followUpTypeActionRequest || 'Action Request',
      description: t?.aiDashboard?.followUpTypeActionRequestDesc || 'Requesting an action on previous results',
    },
    comparison: {
      label: t?.aiDashboard?.followUpTypeComparison || 'Comparison',
      description: t?.aiDashboard?.followUpTypeComparisonDesc || 'Asking to compare with something else',
    },
    clarification: {
      label: t?.aiDashboard?.followUpTypeClarification || 'Clarification',
      description: t?.aiDashboard?.followUpTypeClarificationDesc || 'Asking for more details or explanation',
    },
    none: {
      label: t?.aiDashboard?.followUpTypeNewQuestion || 'New Question',
      description: t?.aiDashboard?.followUpTypeNewQuestionDesc || 'Independent question, not a follow-up',
    },
  };
  return labelKeys[type] || labelKeys.none;
};

/**
 * Detect if enriched question has obvious errors (duplications, mixed languages)
 */
const detectEnrichmentIssues = (enriched: string, original: string): { hasIssue: boolean; issueType?: string } => {
  // Chinese duplications
  if (/的的|了了|嗎嗎|呢呢/.test(enriched)) {
    return { hasIssue: true, issueType: 'duplication_zh' };
  }
  // English duplications
  if (/'s\s+'s|of\s+of|the\s+the|for\s+for/i.test(enriched)) {
    return { hasIssue: true, issueType: 'duplication_en' };
  }
  // Mixed language (Chinese particle with English text or vice versa)
  const hasChineseParticle = /的/.test(enriched);
  const isPrimarilyEnglish = /^[a-zA-Z\s\d.,!?'"()-]+$/.test(original.trim());
  if (hasChineseParticle && isPrimarilyEnglish) {
    return { hasIssue: true, issueType: 'mixed_language' };
  }
  // Enriched is significantly different from original (potential wrong context)
  if (enriched.length > original.length * 3 && enriched.length > 50) {
    return { hasIssue: true, issueType: 'over_enriched' };
  }
  return { hasIssue: false };
};

export function QuestionEnrichmentModal({
  open,
  originalQuestion,
  detectionResult,
  onConfirm,
  onCancel,
  onUseOriginal,
  loading = false,
}: QuestionEnrichmentModalProps) {
  const { isDark, t } = useApp();
  const [editedQuestion, setEditedQuestion] = useState('');
  const [isEditing, setIsEditing] = useState(false);

  // Initialize edited question when detection result changes
  useEffect(() => {
    if (detectionResult?.enrichedQuestion) {
      setEditedQuestion(detectionResult.enrichedQuestion);
    } else {
      setEditedQuestion(originalQuestion);
    }
    setIsEditing(false);
  }, [detectionResult, originalQuestion]);

  if (!detectionResult) return null;

  // Check for enrichment issues
  const enrichmentIssue = detectEnrichmentIssues(editedQuestion, originalQuestion);

  const typeIcon = getFollowUpTypeIcon(detectionResult.followUpType);
  const typeLabels = getFollowUpTypeLabels(detectionResult.followUpType, t);
  const confidencePercent = Math.round(detectionResult.confidence * 100);

  const handleConfirm = () => {
    onConfirm(editedQuestion || originalQuestion);
  };

  return (
    <Modal
      open={open}
      title={
        <Space>
          <CheckCircleOutlined style={{ color: '#52c41a' }} />
          <span>{t?.aiDashboard?.followUpDetected || 'Follow-up Question Detected'}</span>
        </Space>
      }
      onCancel={onCancel}
      footer={[
        <Button key="cancel" onClick={onCancel}>
          {t?.common?.cancel || 'Cancel'}
        </Button>,
        <Button key="original" onClick={onUseOriginal}>
          {t?.aiDashboard?.useOriginal || 'Use Original'}
        </Button>,
        <Button
          key="confirm"
          type="primary"
          onClick={handleConfirm}
          loading={loading}
          icon={<CheckCircleOutlined />}
        >
          {t?.aiDashboard?.sendEnrichedQuestion || 'Send Enriched Question'}
        </Button>,
      ]}
      width={600}
      className={isDark ? 'dark-modal' : ''}
    >
      <div style={{ marginBottom: 16 }}>
        {/* Detection Type */}
        <div style={{ marginBottom: 16 }}>
          <Space>
            <Tag color={typeIcon.color} icon={typeIcon.icon}>
              {typeLabels.label}
            </Tag>
            <Tooltip title="AI confidence in detecting this as a follow-up">
              <Tag color={confidencePercent >= 80 ? 'green' : confidencePercent >= 60 ? 'orange' : 'red'}>
                {confidencePercent}% {t?.aiDashboard?.confidence || 'Confidence'}
              </Tag>
            </Tooltip>
          </Space>
          <Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>
            {typeLabels.description}
          </Paragraph>
        </div>

        {/* Referenced Query */}
        {detectionResult.referencedQuery && (
          <Alert
            type="info"
            showIcon
            icon={<QuestionCircleOutlined />}
            message={t?.aiDashboard?.referencedPreviousQuery || 'Referenced Previous Query'}
            description={
              <div>
                <Text italic>"{detectionResult.referencedQuery.question}"</Text>
                {detectionResult.referencedQuery.topics && detectionResult.referencedQuery.topics.length > 0 && (
                  <div style={{ marginTop: 8 }}>
                    <Text type="secondary">{t?.aiDashboard?.topics || 'Topics'}: </Text>
                    {detectionResult.referencedQuery.topics.map((topic, i) => (
                      <Tag key={i} style={{ fontSize: 11 }}>{topic}</Tag>
                    ))}
                  </div>
                )}
              </div>
            }
            style={{ marginBottom: 16 }}
          />
        )}

        {/* Detected Keywords */}
        {detectionResult.detectedKeywords.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <Text type="secondary">{t?.aiDashboard?.detectedKeywords || 'Detected Keywords'}: </Text>
            {detectionResult.detectedKeywords.map((keyword, i) => (
              <Tag key={i} color="blue" style={{ fontSize: 11 }}>{keyword}</Tag>
            ))}
          </div>
        )}

        {/* Original Question */}
        <div
          style={{
            padding: 12,
            backgroundColor: isDark ? '#262626' : '#fafafa',
            borderRadius: 8,
            marginBottom: 16,
          }}
        >
          <Text type="secondary" style={{ display: 'block', marginBottom: 4, fontSize: 12 }}>
            {t?.aiDashboard?.yourOriginalQuestion || 'Your Original Question'}:
          </Text>
          <Text>{originalQuestion}</Text>
        </div>

        {/* Enrichment Issue Warning */}
        {enrichmentIssue.hasIssue && (
          <Alert
            type="warning"
            showIcon
            message={t?.aiDashboard?.enrichmentIssueDetected || 'Potential Issue Detected'}
            description={
              enrichmentIssue.issueType === 'duplication_zh' || enrichmentIssue.issueType === 'duplication_en'
                ? (t?.aiDashboard?.enrichmentDuplicationWarning || 'The enriched question contains duplicate words. Consider using the original question or editing.')
                : enrichmentIssue.issueType === 'mixed_language'
                ? (t?.aiDashboard?.enrichmentMixedLanguageWarning || 'The enriched question mixes languages unexpectedly. Consider using the original question.')
                : (t?.aiDashboard?.enrichmentOverEnrichedWarning || 'The enriched question is significantly longer than expected. Please review before sending.')
            }
            style={{ marginBottom: 16 }}
            action={
              <Button size="small" onClick={onUseOriginal}>
                {t?.aiDashboard?.useOriginal || 'Use Original'}
              </Button>
            }
          />
        )}

        {/* Enriched Question */}
        <div
          style={{
            padding: 12,
            backgroundColor: enrichmentIssue.hasIssue
              ? (isDark ? '#3a2a1a' : '#fff7e6')
              : (isDark ? '#1a3a1a' : '#f6ffed'),
            borderRadius: 8,
            border: `1px solid ${enrichmentIssue.hasIssue
              ? (isDark ? '#614700' : '#ffd591')
              : (isDark ? '#274916' : '#b7eb8f')}`,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {t?.aiDashboard?.enrichedQuestionWithContext || 'Enriched Question (with context)'}:
            </Text>
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => setIsEditing(!isEditing)}
            >
              {isEditing ? (t?.aiDashboard?.done || 'Done') : (t?.common?.edit || 'Edit')}
            </Button>
          </div>
          {isEditing ? (
            <TextArea
              value={editedQuestion}
              onChange={(e) => setEditedQuestion(e.target.value)}
              autoSize={{ minRows: 2, maxRows: 6 }}
              style={{
                backgroundColor: isDark ? '#1f1f1f' : '#fff',
              }}
            />
          ) : (
            <Text strong style={{ color: isDark ? '#95de64' : '#389e0d' }}>
              {editedQuestion}
            </Text>
          )}
        </div>

        {/* AI Reasoning */}
        {detectionResult.reasoning && (
          <div style={{ marginTop: 12 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {t?.aiDashboard?.aiAnalysis || 'AI Analysis'}:
            </Text>
            <Paragraph
              type="secondary"
              style={{
                marginTop: 4,
                marginBottom: 0,
                fontSize: 13,
                fontStyle: 'italic',
              }}
            >
              {detectionResult.reasoning}
            </Paragraph>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default QuestionEnrichmentModal;
