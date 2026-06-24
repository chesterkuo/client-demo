import { useMemo } from 'react';
import { Collapse, Space, Tag, Typography } from 'antd';
import {
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  LoadingOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons';
import { useApp } from '@/contexts/AppContext';

const { Text } = Typography;

interface TaskInfo {
  id: string;
  subject: string;
  ownerAgent?: string;
  status: 'pending' | 'approved' | 'in_progress' | 'completed' | 'failed';
  duration?: string;
}

interface PlanInfo {
  planId: string;
  planTitle: string;
  tasks: TaskInfo[];
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  metadata?: {
    taskId?: string;
    planId?: string;
    status?: string;
    subject?: string;
    ownerAgent?: string;
    planComplete?: boolean;
    completed?: number;
    failed?: number;
    [key: string]: unknown;
  };
}

interface TaskProgressProps {
  messages: ChatMessage[];
}

function statusIcon(status: TaskInfo['status']) {
  switch (status) {
    case 'pending':
      return <ClockCircleOutlined style={{ color: '#8c8c8c' }} />;
    case 'approved':
      return <PlayCircleOutlined style={{ color: '#1890ff' }} />;
    case 'in_progress':
      return <LoadingOutlined style={{ color: '#1890ff' }} />;
    case 'completed':
      return <CheckCircleOutlined style={{ color: '#52c41a' }} />;
    case 'failed':
      return <CloseCircleOutlined style={{ color: '#ff4d4f' }} />;
    default:
      return <ClockCircleOutlined style={{ color: '#8c8c8c' }} />;
  }
}

function statusColor(status: TaskInfo['status']): string {
  switch (status) {
    case 'pending': return 'default';
    case 'approved': return 'processing';
    case 'in_progress': return 'processing';
    case 'completed': return 'success';
    case 'failed': return 'error';
    default: return 'default';
  }
}

/**
 * Parse task plan information from message metadata (preferred) or content (regex fallback).
 * The executor posts messages with metadata: { taskId, planId, status, subject, ownerAgent }
 */
function parseTaskPlans(messages: ChatMessage[]): PlanInfo[] {
  const plans: Map<string, PlanInfo> = new Map();
  // Track tasks by taskId to update status as new messages arrive
  const taskMap: Map<string, TaskInfo> = new Map();

  for (const msg of messages) {
    // Prefer metadata-based extraction (robust)
    if (msg.metadata?.planId && msg.metadata?.taskId) {
      const planId = msg.metadata.planId as string;
      const taskId = msg.metadata.taskId as string;
      const subject = (msg.metadata.subject as string) || '';
      const ownerAgent = (msg.metadata.ownerAgent as string) || undefined;
      const status = (msg.metadata.status as TaskInfo['status']) || 'in_progress';

      if (!plans.has(planId)) {
        plans.set(planId, { planId, planTitle: 'Task Plan', tasks: [] });
      }
      const plan = plans.get(planId)!;

      if (taskMap.has(taskId)) {
        // Update existing task status (later messages override earlier ones)
        const existing = taskMap.get(taskId)!;
        existing.status = status;
        if (subject) existing.subject = subject;
        if (ownerAgent) existing.ownerAgent = ownerAgent;
      } else {
        const task: TaskInfo = { id: taskId, subject, ownerAgent, status };
        taskMap.set(taskId, task);
        plan.tasks.push(task);
      }

      // Update plan title from plan-complete messages
      if (msg.metadata.planComplete && msg.metadata.completed !== undefined) {
        // Extract title from content as fallback
        const titleMatch = msg.content?.match(/Plan Complete:\s*(.+?)(?:\n|$)/);
        if (titleMatch) plan.planTitle = titleMatch[1].trim();
      }

      continue;
    }

    // Regex fallback for messages without metadata
    if (!msg.content) continue;
    const content = msg.content;

    // Detect plan title from "Plan 'xxx' complete" or "📋 Plan: xxx"
    const planCompleteMatch = content.match(/Plan ['"](.+?)['"] complete/i);
    const planHeaderMatch = content.match(/Plan:\s*(.+?)(?:\n|$)/i);
    const planTitle = planCompleteMatch?.[1] || planHeaderMatch?.[1];

    // Detect task started lines: "📋 Task started: {subject} → {agent}"
    const taskStartedRegex = /Task started:\s*(.+?)\s*(?:→|->)\s*(.+?)(?:\n|$)/g;
    let taskMatch;
    while ((taskMatch = taskStartedRegex.exec(content)) !== null) {
      const subject = taskMatch[1].trim();
      const ownerAgent = taskMatch[2].trim();
      const fallbackTaskId = `task-${subject}-${ownerAgent}`;

      const resolvedPlanTitle = planTitle || 'Task Plan';
      const fallbackPlanId = resolvedPlanTitle;

      if (!plans.has(fallbackPlanId)) {
        plans.set(fallbackPlanId, { planId: fallbackPlanId, planTitle: resolvedPlanTitle, tasks: [] });
      }
      const plan = plans.get(fallbackPlanId)!;
      if (!plan.tasks.find(t => t.id === fallbackTaskId)) {
        plan.tasks.push({ id: fallbackTaskId, subject, ownerAgent, status: 'in_progress' });
      }
    }

    // Detect task completed lines
    const taskCompletedRegex = /Task completed:\s*\*{0,2}(.+?)\*{0,2}(?:\n|$)/g;
    while ((taskMatch = taskCompletedRegex.exec(content)) !== null) {
      const subject = taskMatch[1].trim();
      for (const plan of plans.values()) {
        const task = plan.tasks.find(t =>
          t.subject.toLowerCase() === subject.toLowerCase() ||
          subject.toLowerCase().includes(t.subject.toLowerCase().substring(0, 10))
        );
        if (task) task.status = 'completed';
      }
    }

    // Detect task failed lines
    const taskFailedRegex = /Task failed:\s*\*{0,2}(.+?)\*{0,2}(?:\n|$)/g;
    while ((taskMatch = taskFailedRegex.exec(content)) !== null) {
      const subject = taskMatch[1].trim();
      for (const plan of plans.values()) {
        const task = plan.tasks.find(t =>
          t.subject.toLowerCase() === subject.toLowerCase()
        );
        if (task) task.status = 'failed';
      }
    }
  }

  return Array.from(plans.values()).filter(p => p.tasks.length > 0);
}

export default function TaskProgress({ messages }: TaskProgressProps) {
  const { t, isDark } = useApp();
  const at = t?.agentTasks;

  const plans = useMemo(() => parseTaskPlans(messages), [messages]);

  if (plans.length === 0) return null;

  return (
    <div style={{ marginBottom: 12 }}>
      {plans.map((plan) => {
        const completedCount = plan.tasks.filter(t => t.status === 'completed').length;
        const totalCount = plan.tasks.length;
        const allDone = completedCount === totalCount;

        const headerText = `${at?.planTitle || 'Task Plan'}: ${plan.planTitle} (${completedCount}/${totalCount})`;

        return (
          <Collapse
            key={plan.planId}
            ghost
            size="small"
            style={{
              background: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)',
              borderRadius: 8,
              border: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'}`,
              marginBottom: 8,
            }}
            items={[{
              key: plan.planId,
              label: (
                <Space size={8}>
                  <Text style={{ fontSize: 13, fontWeight: 500 }}>
                    {headerText}
                  </Text>
                  {allDone && (
                    <Tag color="success" style={{ fontSize: 11 }}>
                      {at?.planComplete || 'Complete'}
                    </Tag>
                  )}
                </Space>
              ),
              children: (
                <div style={{ paddingTop: 4 }}>
                  {plan.tasks.map((task) => (
                    <div
                      key={task.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '4px 8px',
                        borderRadius: 4,
                        marginBottom: 4,
                        background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)',
                      }}
                    >
                      {statusIcon(task.status)}
                      <Text style={{ fontSize: 12, flex: 1 }}>{task.subject}</Text>
                      {task.ownerAgent && (
                        <Text type="secondary" style={{ fontSize: 11 }}>
                          → {task.ownerAgent}
                        </Text>
                      )}
                      <Tag color={statusColor(task.status)} style={{ fontSize: 11, margin: 0 }}>
                        {task.duration
                          ? task.duration
                          : (at?.[task.status] || task.status)}
                      </Tag>
                    </div>
                  ))}
                </div>
              ),
            }]}
          />
        );
      })}
    </div>
  );
}
