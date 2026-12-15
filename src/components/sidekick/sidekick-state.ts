import type { SidekickConversationState, SidekickMessage, SidekickStatus } from './sidekick-types';

export const SIDEKICK_NOT_CONNECTED_NOTICE =
  'YADAVA Sidekick is in offline Demo Mode. Connect to an authenticated workspace to run live read-only CRM queries.';

export const SIDEKICK_DESKTOP_BREAKPOINT_PX = 1024;

let nextSequenceId = 1;

function createId(prefix: string): string {
  const id = `${prefix}-${Date.now()}-${nextSequenceId}`;
  nextSequenceId += 1;
  return id;
}

export function createInitialSidekickState(): SidekickConversationState {
  return {
    conversationId: createId('sidekick-conv'),
    status: 'ui_shell',
    messages: [],
    errorMessage: null,
    mode: 'demo',
    activeRunId: null,
    isPersistedConversation: false,
    conversations: [],
    lastFailedPrompt: null,
  };
}

export function createLiveSidekickState(
  conversations: SidekickConversationState['conversations'] = []
): SidekickConversationState {
  return {
    conversationId: createId('sidekick-live'),
    status: 'idle',
    messages: [],
    errorMessage: null,
    mode: 'live',
    activeRunId: null,
    isPersistedConversation: false,
    conversations,
    lastFailedPrompt: null,
  };
}

export function resetSidekickConversation(
  _prev: SidekickConversationState
): SidekickConversationState {
  return createInitialSidekickState();
}

export function submitSidekickPrompt(
  state: SidekickConversationState,
  rawPrompt: string,
  nowIso = new Date().toISOString()
): {
  nextState: SidekickConversationState;
  accepted: boolean;
  validationError?: string;
} {
  const trimmed = rawPrompt.trim();
  if (!trimmed) {
    return {
      nextState: state,
      accepted: false,
      validationError: 'Please enter an instruction before sending.',
    };
  }

  const userMessage: SidekickMessage = {
    id: createId('msg-user'),
    role: 'user',
    content: trimmed,
    timestamp: nowIso,
  };

  // Phase 1 boundary: truthful notice only — never fabricate AI replies or tool execution.
  const assistantNotice: SidekickMessage = {
    id: createId('msg-assistant'),
    role: 'assistant',
    content: SIDEKICK_NOT_CONNECTED_NOTICE,
    timestamp: nowIso,
  };

  return {
    accepted: true,
    nextState: {
      ...state,
      errorMessage: null,
      messages: [...state.messages, userMessage, assistantNotice],
    },
  };
}

export function getSidekickStatusDisplay(status: SidekickStatus): {
  label: string;
  toneClass: string;
  dotClass: string;
} {
  switch (status) {
    case 'planning':
      return {
        label: 'Planning',
        toneClass: 'bg-indigo-50 text-[#635BFF] border-indigo-200',
        dotClass: 'bg-[#635BFF]',
      };
    case 'running':
      return {
        label: 'Running',
        toneClass: 'bg-indigo-50 text-[#635BFF] border-indigo-200',
        dotClass: 'bg-[#635BFF]',
      };
    case 'awaiting_approval':
      return {
        label: 'Needs Approval',
        toneClass: 'bg-amber-50 text-amber-800 border-amber-200',
        dotClass: 'bg-amber-500',
      };
    case 'completed':
      return {
        label: 'Completed',
        toneClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        dotClass: 'bg-emerald-600',
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        toneClass: 'bg-amber-50 text-amber-800 border-amber-200',
        dotClass: 'bg-amber-500',
      };
    case 'error':
      return {
        label: 'Error',
        toneClass: 'bg-rose-50 text-rose-800 border-rose-200',
        dotClass: 'bg-rose-600',
      };
    case 'idle':
      return {
        label: 'Ready',
        toneClass: 'bg-slate-100 text-slate-700 border-slate-200',
        dotClass: 'bg-slate-500',
      };
    case 'ui_shell':
    default:
      return {
        label: 'UI Shell · Not Connected',
        toneClass: 'bg-slate-100 text-[#667085] border-[#E5E7EB]',
        dotClass: 'bg-slate-400',
      };
  }
}

export function getSidekickResponsiveMode(viewportWidth: number): 'docked' | 'overlay' {
  return viewportWidth >= SIDEKICK_DESKTOP_BREAKPOINT_PX ? 'docked' : 'overlay';
}
