/**
 * Chat Components - Exports
 */

// Conversation Components
export { ConversationPanel } from './ConversationPanel';
export { MessageList } from './MessageList';
export { MessageBubble } from './MessageBubble';
export { ChatInput } from './ChatInput';
export { StreamingIndicator, type StreamingStep } from './StreamingIndicator';
export { PrivacyBadge } from './PrivacyBadge';

// Session Management Components
export { SessionSidebar } from './SessionSidebar';
export { SessionList } from './SessionList';
export { SessionItem } from './SessionItem';

// Insights Panel Components
export { InsightsPanel } from './InsightsPanel';
export { ActiveInsightsCard, type Insight, type InsightSeverity } from './ActiveInsightsCard';
export { RelatedChartsWidget, type ChartData as RelatedChartData, type ChartType as RelatedChartType } from './RelatedChartsWidget';
export { DynamicChart, type ChartData, type ChartType } from './DynamicChart';
export { QuickActionsBar } from './QuickActionsBar';
export { SuggestedFollowUps } from './SuggestedFollowUps';

// Workflow Selection Components
export { WorkflowSelector } from './WorkflowSelector';
export { WorkflowSuggestion } from './WorkflowSuggestion';
export { WorkflowCandidates, type WorkflowCandidate } from './WorkflowCandidates';

// New Feature Components
export { QuestionEnrichmentModal, type FollowUpType, type FollowUpDetectionResult } from './QuestionEnrichmentModal';
export { AIAccessDetails, type AIAccessInfo } from './AIAccessDetails';
export { ColleaguesViewing, type ColleagueActivity, type TrendingQuery } from './ColleaguesViewing';
export { CustomWatchList, type WatchListItem } from './CustomWatchList';
export { RelatedInsights } from './RelatedInsights';
