import React, { useEffect } from 'react';
import type { SidekickConversationState } from './sidekick-types';
import { SidekickHeader } from './SidekickHeader';
import { SidekickConversation } from './SidekickConversation';
import { SidekickComposer } from './SidekickComposer';

export interface SidekickPanelProps {
  isOpen: boolean;
  state: SidekickConversationState;
  onClose: () => void;
  onNewConversation: () => void;
  onSelectConversation?: (conversationId: string) => void;
  onCancelRun?: () => void;
  onRetry?: () => void;
  onSubmitPrompt: (prompt: string) => { accepted: boolean; validationError?: string };
}

export const SidekickPanel: React.FC<SidekickPanelProps> = ({
  isOpen,
  state,
  onClose,
  onNewConversation,
  onSelectConversation,
  onCancelRun,
  onRetry,
  onSubmitPrompt,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const isRunning = state.status === 'running' || state.status === 'planning';

  return (
    <>
      {/* Backdrop for tablet/mobile overlay mode */}
      <div
        className="fixed inset-0 bg-slate-900/25 z-40 lg:hidden motion-reduce:transition-none"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        id="yadava-sidekick-panel"
        role="complementary"
        aria-labelledby="yadava-sidekick-title"
        className="fixed inset-y-0 right-0 z-50 w-full max-w-[400px] lg:static lg:z-auto lg:w-[400px] lg:max-w-[38vw] lg:shrink-0 h-full bg-white border-l border-[#E5E7EB] shadow-2xl lg:shadow-none flex flex-col motion-reduce:transition-none"
      >
        <SidekickHeader
          status={state.status}
          hasMessages={state.messages.length > 0}
          mode={state.mode}
          conversations={state.conversations}
          activeConversationId={state.conversationId}
          isPersistedConversation={state.isPersistedConversation}
          onSelectConversation={onSelectConversation}
          onNewConversation={onNewConversation}
          onClose={onClose}
        />

        <SidekickConversation
          messages={state.messages}
          errorMessage={state.errorMessage}
          status={state.status}
          mode={state.mode}
          onSelectExamplePrompt={(prompt) => {
            onSubmitPrompt(prompt);
          }}
          onRetry={state.lastFailedPrompt ? onRetry : undefined}
        />

        <SidekickComposer
          disabled={isRunning}
          isRunning={isRunning}
          onCancelRun={onCancelRun}
          onSubmitPrompt={onSubmitPrompt}
        />
      </aside>
    </>
  );
};
