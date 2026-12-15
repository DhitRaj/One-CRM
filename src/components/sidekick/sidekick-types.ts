export type SidekickStatus =
  | 'ui_shell'
  | 'idle'
  | 'planning'
  | 'running'
  | 'awaiting_approval'
  | 'completed'
  | 'cancelled'
  | 'error';

export type SidekickStepStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped';

export interface SidekickStep {
  id: string;
  title: string;
  detail?: string;
  status: SidekickStepStatus;
  kind?: 'plan' | 'tool_call' | 'observation' | 'approval' | 'verify';
  toolName?: string | null;
  durationMs?: number | null;
}

export interface SidekickConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
}

export interface SidekickApprovalItem {
  id: string;
  title: string;
  actionType: string;
  description: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface SidekickRunPresentation {
  id: string;
  goal: string;
  planSummary?: string;
  steps: SidekickStep[];
  approvals?: SidekickApprovalItem[];
  executionSummary?: string;
}

export interface SidekickMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  run?: SidekickRunPresentation;
  isError?: boolean;
}

export interface SidekickConversationState {
  conversationId: string;
  status: SidekickStatus;
  messages: SidekickMessage[];
  errorMessage: string | null;
  mode?: 'demo' | 'live';
  activeRunId?: string | null;
  isPersistedConversation?: boolean;
  conversations?: SidekickConversationSummary[];
  lastFailedPrompt?: string | null;
  lastFailedIdempotencyKey?: string | null;
}
