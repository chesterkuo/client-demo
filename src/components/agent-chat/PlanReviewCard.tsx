// client/src/components/agent-chat/PlanReviewCard.tsx
//
// Plan review UI shown after the agent emits an `exit_plan_mode` tool call
// and the server streams a `plan-ready` SSE event. Lets the user accept the
// plan (execute in normal mode), revise it inline, or cancel.
//
// This component is intentionally self-contained so it can be slotted into
// the chat stream with minimal integration. The parent should render it when
// a plan is pending and hide it once the user accepts or cancels.

import React, { useState } from 'react';
import { Card, Button, Input, Space } from 'antd';
import ReactMarkdown from 'react-markdown';

export interface PlanReviewCardProps {
  plan: string;
  onAccept: (plan: string) => void;
  onCancel: () => void;
}

export function PlanReviewCard({ plan, onAccept, onCancel }: PlanReviewCardProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(plan);

  return (
    <Card
      title="Plan ready for review"
      bordered
      style={{ marginTop: 12, borderColor: '#1677ff' }}
    >
      {editing ? (
        <Input.TextArea
          rows={16}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          style={{ fontFamily: 'monospace' }}
        />
      ) : (
        <div className="markdown-body">
          <ReactMarkdown>{draft}</ReactMarkdown>
        </div>
      )}

      <Space style={{ marginTop: 12 }}>
        <Button type="primary" onClick={() => onAccept(draft)}>
          Accept &amp; Execute
        </Button>
        {editing ? (
          <Button onClick={() => setEditing(false)}>Done Editing</Button>
        ) : (
          <Button onClick={() => setEditing(true)}>Revise</Button>
        )}
        <Button danger onClick={onCancel}>
          Cancel
        </Button>
      </Space>
    </Card>
  );
}

export default PlanReviewCard;
