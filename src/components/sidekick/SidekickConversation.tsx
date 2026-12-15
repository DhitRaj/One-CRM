import React, { useEffect, useRef } from 'react';
import { AlertCircle, Bot, Info, Loader2, RefreshCw } from 'lucide-react';
import type { SidekickMessage, SidekickStatus } from './sidekick-types';
import { AgentStepTimeline } from './AgentStepTimeline';

export interface SidekickConversationProps {
  messages: SidekickMessage[];
  errorMessage: string | null;
  status?: SidekickStatus;
  mode?: 'demo' | 'live';
  onSelectExamplePrompt?: (prompt: string) => void;
  onRetry?: () => void;
}

const EXAMPLE_QUESTIONS = [
  'Which high-priority leads or VIP customers need follow-up?',
  'List pending tasks and upcoming due dates.',
  'Search our FAQs for refund or cancellation policies.',
  'Summarize our current business settings and hours.',
];

export const SidekickConversation: React.FC<SidekickConversationProps> = ({
  messages,
  errorMessage,
  status = 'ui_shell',
  mode = 'demo',
  onSelectExamplePrompt,
  onRetry,
}) => {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (bottomRef.current && typeof bottomRef.current.scrollIntoView === 'function') {
      bottomRef.current.scrollIntoView({ behavior: 'auto' });
    }
  }, [messages.length, status]);

  const isRunning = status === 'running' || status === 'planning';

  return (
    <div
      className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#F8FAFC]"
      role="log"
      aria-live="polite"
      aria-label="YADAVA Sidekick conversation"
    >
      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800 flex items-start justify-between gap-2"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-rose-200 text-[11px] font-medium text-rose-700 hover:bg-rose-100 shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              Retry
            </button>
          )}
        </div>
      )}

      {messages.length === 0 ? (
        <div className="space-y-3 pt-2">
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-4 space-y-2.5">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-[#EEF2FF] flex items-center justify-center">
                <Bot className="w-4 h-4 text-[#635BFF]" aria-hidden="true" />
              </div>
              <h3 className="text-xs font-semibold text-[#172033]">
                YADAVA Sidekick Workspace Assistant
              </h3>
            </div>
            <p className="text-xs text-[#667085] leading-relaxed">
              {mode === 'live'
                ? 'Ask read-only questions about your workspace customers, conversations, tasks, products, FAQs, and business settings.'
                : 'Offline Demo Mode is active. Sign in to an authenticated workspace to run live Sidekick queries.'}
            </p>
            <div className="pt-1">
              <div className="text-[11px] font-medium text-[#172033] mb-1.5">
                Example questions:
              </div>
              <div className="space-y-1.5">
                {EXAMPLE_QUESTIONS.map((item) =>
                  mode === 'live' && onSelectExamplePrompt ? (
                    <button
                      key={item}
                      type="button"
                      onClick={() => onSelectExamplePrompt(item)}
                      className="w-full text-left rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] hover:bg-[#EEF2FF]/60 hover:border-[#635BFF]/40 px-2.5 py-2 text-xs text-[#172033] transition-colors cursor-pointer"
                    >
                      {item}
                    </button>
                  ) : (
                    <div
                      key={item}
                      className="rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-2 text-xs text-[#667085]"
                    >
                      {item}
                    </div>
                  )
                )}
              </div>
            </div>
          </div>

          {mode !== 'live' && (
            <div className="rounded-lg border border-[#E5E7EB] bg-white px-3 py-2.5 flex items-start gap-2 text-[11px] text-[#667085]">
              <Info className="w-3.5 h-3.5 text-[#635BFF] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Demo Mode: live CRM tool execution is disabled. Prompts entered below will not
                query live records or call OpenAI.
              </span>
            </div>
          )}
        </div>
      ) : (
        messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  isUser
                    ? 'bg-[#635BFF] text-white'
                    : msg.isError
                      ? 'bg-rose-50 text-rose-800 border border-rose-200'
                      : 'bg-white text-[#172033] border border-[#E5E7EB]'
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                {msg.run && <AgentStepTimeline run={msg.run} />}
              </div>
            </div>
          );
        })
      )}

      {isRunning && (
        <div className="flex items-center gap-2 text-xs text-[#667085] px-1">
          <Loader2 className="w-3.5 h-3.5 text-[#635BFF] animate-spin motion-reduce:animate-none" aria-hidden="true" />
          <span>Running read-only workspace query...</span>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
};
