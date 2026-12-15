import React from 'react';
import { Bot, RotateCcw, X } from 'lucide-react';
import type { SidekickConversationSummary, SidekickStatus } from './sidekick-types';
import { getSidekickStatusDisplay } from './sidekick-state';

export interface SidekickHeaderProps {
  status: SidekickStatus;
  hasMessages: boolean;
  mode?: 'demo' | 'live';
  conversations?: SidekickConversationSummary[];
  activeConversationId?: string;
  isPersistedConversation?: boolean;
  onSelectConversation?: (conversationId: string) => void;
  onNewConversation: () => void;
  onClose: () => void;
}

export const SidekickHeader: React.FC<SidekickHeaderProps> = ({
  status,
  hasMessages,
  mode = 'demo',
  conversations = [],
  activeConversationId,
  isPersistedConversation = false,
  onSelectConversation,
  onNewConversation,
  onClose,
}) => {
  const statusDisplay = getSidekickStatusDisplay(status);

  return (
    <div className="border-b border-[#E5E7EB] bg-white shrink-0">
      <div className="px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#EEF2FF] border border-[#635BFF]/20 flex items-center justify-center shrink-0">
            <Bot className="w-4 h-4 text-[#635BFF]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 id="yadava-sidekick-title" className="text-sm font-semibold text-[#172033] truncate">
                YADAVA Sidekick
              </h2>
              {mode === 'live' && (
                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-medium text-[#667085]">
                  Read-only
                </span>
              )}
            </div>
            <div
              className={`mt-0.5 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[10px] font-medium ${statusDisplay.toneClass}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${statusDisplay.dotClass}`} aria-hidden="true" />
              <span>{statusDisplay.label}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onNewConversation}
            disabled={!hasMessages && !isPersistedConversation}
            className="p-1.5 rounded-lg text-[#667085] hover:text-[#172033] hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            title="New conversation"
            aria-label="Start new Sidekick conversation"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#667085] hover:text-[#172033] hover:bg-slate-100 transition-colors cursor-pointer"
            title="Close Sidekick (Esc)"
            aria-label="Close YADAVA Sidekick"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {mode === 'live' && conversations.length > 0 && onSelectConversation && (
        <div className="px-4 pb-2.5">
          <label htmlFor="sidekick-history-select" className="sr-only">
            Previous Sidekick conversations
          </label>
          <select
            id="sidekick-history-select"
            value={isPersistedConversation ? activeConversationId || '' : ''}
            onChange={(e) => {
              if (e.target.value) {
                onSelectConversation(e.target.value);
              }
            }}
            className="w-full rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#172033] focus:outline-none focus:border-[#635BFF]"
          >
            <option value="">Current / New conversation</option>
            {conversations.map((conv) => (
              <option key={conv.id} value={conv.id}>
                {conv.title}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
};
