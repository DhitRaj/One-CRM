import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { SearchModal } from './SearchModal';
import { ToastContainer } from '../common/Toast';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { sidekickService, mapRunToPresentation } from '../../services/sidekick.service';
import { SidekickPanel } from '../sidekick/SidekickPanel';
import {
  createInitialSidekickState,
  createLiveSidekickState,
  resetSidekickConversation,
  submitSidekickPrompt,
} from '../sidekick/sidekick-state';
import type { SidekickConversationState } from '../sidekick/sidekick-types';

interface SidekickConnectedPanelProps {
  isOpen: boolean;
  isLiveSidekick: boolean;
  userId: string | null;
  workspaceId: string | null;
  onClose: () => void;
}

const SidekickConnectedPanel: React.FC<SidekickConnectedPanelProps> = ({
  isOpen,
  isLiveSidekick,
  userId,
  workspaceId,
  onClose,
}) => {
  const [sidekickState, setSidekickState] = useState<SidekickConversationState>(() =>
    isLiveSidekick ? createLiveSidekickState() : createInitialSidekickState()
  );

  const requestEpochRef = useRef(0);
  const inFlightRef = useRef(false);
  const hasLoadedHistoryRef = useRef(false);
  const stateRef = useRef(sidekickState);
  useEffect(() => {
    stateRef.current = sidekickState;
  }, [sidekickState]);

  // Lazy-load conversation history when Sidekick opens in live mode without wiping active state
  useEffect(() => {
    if (!isLiveSidekick || !isOpen || !userId || !workspaceId || hasLoadedHistoryRef.current) {
      return;
    }
    hasLoadedHistoryRef.current = true;
    const epoch = requestEpochRef.current;

    void (async () => {
      const { data: convs, error } = await sidekickService.listConversations(workspaceId, userId);
      if (requestEpochRef.current !== epoch) return;
      setSidekickState((prev) => ({
        ...prev,
        conversations: convs,
        errorMessage: error ?? prev.errorMessage,
      }));
    })();
  }, [isLiveSidekick, isOpen, userId, workspaceId]);

  const handleNewConversation = useCallback(() => {
    requestEpochRef.current += 1;
    inFlightRef.current = false;
    setSidekickState((prev) =>
      isLiveSidekick
        ? createLiveSidekickState(prev.conversations ?? [])
        : resetSidekickConversation(prev)
    );
  }, [isLiveSidekick]);

  const handleSelectConversation = useCallback(
    async (conversationId: string) => {
      if (!isLiveSidekick || !workspaceId) return;
      requestEpochRef.current += 1;
      inFlightRef.current = false;
      const epoch = requestEpochRef.current;

      setSidekickState((prev) => ({
        ...prev,
        conversationId,
        isPersistedConversation: true,
        status: 'running',
        errorMessage: null,
        activeRunId: null,
        lastFailedPrompt: null,
        lastFailedIdempotencyKey: null,
      }));

      const { messages, error } = await sidekickService.loadConversationThread(
        workspaceId,
        conversationId
      );
      if (requestEpochRef.current !== epoch) return;

      setSidekickState((prev) => ({
        ...prev,
        conversationId,
        isPersistedConversation: true,
        status: error ? 'error' : 'idle',
        messages,
        errorMessage: error,
        activeRunId: null,
      }));
    },
    [isLiveSidekick, workspaceId]
  );

  const executeLivePrompt = useCallback(
    async (trimmedPrompt: string, reuseIdempotencyKey?: string | null) => {
      if (!userId || !workspaceId) return;
      if (inFlightRef.current) return;

      inFlightRef.current = true;
      const epoch = requestEpochRef.current;
      const nowIso = new Date().toISOString();
      const optimisticUserMsgId = `pending-user-${Date.now()}`;
      const isRetry = Boolean(reuseIdempotencyKey);
      const idempotencyKey =
        reuseIdempotencyKey ||
        (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `sk-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`);

      const current = stateRef.current;
      const existingConvId = current.isPersistedConversation ? current.conversationId : undefined;

      setSidekickState((prev) => ({
        ...prev,
        status: 'running',
        errorMessage: null,
        lastFailedPrompt: null,
        lastFailedIdempotencyKey: null,
        messages: isRetry
          ? prev.messages
          : [
              ...prev.messages,
              {
                id: optimisticUserMsgId,
                role: 'user',
                content: trimmedPrompt,
                timestamp: nowIso,
              },
            ],
      }));

      try {
        const startRes = await sidekickService.startRun({
          workspaceId,
          agentConversationId: existingConvId,
          prompt: trimmedPrompt,
          idempotencyKey,
        });

        if (requestEpochRef.current !== epoch) return;

        if (!startRes.ok) {
          setSidekickState((prev) => ({
            ...prev,
            status: 'error',
            errorMessage: startRes.error,
            lastFailedPrompt: trimmedPrompt,
            lastFailedIdempotencyKey: idempotencyKey,
            activeRunId: null,
          }));
          return;
        }

        let activeRun = startRes.run;
        setSidekickState((prev) => ({
          ...prev,
          conversationId: startRes.agentConversationId,
          isPersistedConversation: true,
          activeRunId: activeRun.id,
        }));

        if (activeRun.status === 'queued' || activeRun.status === 'running') {
          const stepRes = await sidekickService.stepRun({
            workspaceId,
            runId: activeRun.id,
          });
          if (requestEpochRef.current !== epoch) return;
          if (stepRes.ok) {
            activeRun = stepRes.run;
          }
        }

        const [{ messages: persistedMessages }, { data: refreshedConvs }] = await Promise.all([
          sidekickService.loadConversationThread(workspaceId, startRes.agentConversationId),
          sidekickService.listConversations(workspaceId, userId),
        ]);

        if (requestEpochRef.current !== epoch) return;

        const finalMessages =
          persistedMessages.length > 0
            ? persistedMessages
            : [
                ...stateRef.current.messages,
                ...(startRes.assistantMessage
                  ? [
                      {
                        id: startRes.assistantMessage.id,
                        role: 'assistant' as const,
                        content: startRes.assistantMessage.content,
                        timestamp: startRes.assistantMessage.created_at,
                        run: mapRunToPresentation(activeRun, startRes.steps),
                      },
                    ]
                  : []),
              ];

        setSidekickState((prev) => ({
          ...prev,
          conversationId: startRes.agentConversationId,
          isPersistedConversation: true,
          activeRunId: null,
          conversations: refreshedConvs.length > 0 ? refreshedConvs : prev.conversations,
          status:
            activeRun.status === 'cancelled'
              ? 'cancelled'
              : activeRun.status === 'failed'
                ? 'error'
                : 'completed',
          errorMessage: activeRun.status === 'failed' ? activeRun.last_error || 'Run failed.' : null,
          messages: finalMessages,
        }));
      } finally {
        inFlightRef.current = false;
      }
    },
    [userId, workspaceId]
  );

  const handleSubmitPrompt = useCallback(
    (prompt: string) => {
      if (inFlightRef.current) {
        return { accepted: false, validationError: 'A Sidekick request is already running.' };
      }
      if (!isLiveSidekick) {
        const result = submitSidekickPrompt(stateRef.current, prompt);
        if (result.accepted) {
          setSidekickState(result.nextState);
        }
        return {
          accepted: result.accepted,
          validationError: result.validationError,
        };
      }

      const trimmed = prompt.trim();
      if (!trimmed) {
        return { accepted: false, validationError: 'Please enter an instruction before sending.' };
      }

      void executeLivePrompt(trimmed);
      return { accepted: true };
    },
    [isLiveSidekick, executeLivePrompt]
  );

  const handleCancelRun = useCallback(async () => {
    const runId = stateRef.current.activeRunId;
    if (!isLiveSidekick || !workspaceId || !runId) return;
    const epoch = requestEpochRef.current;

    const cancelRes = await sidekickService.cancelRun({
      workspaceId,
      runId,
    });
    if (requestEpochRef.current !== epoch) return;

    if (cancelRes.ok) {
      inFlightRef.current = false;
      setSidekickState((prev) => ({
        ...prev,
        status: 'cancelled',
        activeRunId: null,
      }));
    }
  }, [isLiveSidekick, workspaceId]);

  const handleRetry = useCallback(() => {
    const { lastFailedPrompt, lastFailedIdempotencyKey } = stateRef.current;
    if (!isLiveSidekick || !lastFailedPrompt) return;
    void executeLivePrompt(lastFailedPrompt, lastFailedIdempotencyKey);
  }, [isLiveSidekick, executeLivePrompt]);

  return (
    <SidekickPanel
      isOpen={isOpen}
      state={sidekickState}
      onClose={onClose}
      onNewConversation={handleNewConversation}
      onSelectConversation={isLiveSidekick ? handleSelectConversation : undefined}
      onCancelRun={isLiveSidekick ? handleCancelRun : undefined}
      onRetry={isLiveSidekick ? handleRetry : undefined}
      onSubmitPrompt={handleSubmitPrompt}
    />
  );
};

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isSidekickOpen, setIsSidekickOpen } = useApp();
  const { user, currentWorkspace, isDemoMode } = useAuth();
  const userId = user?.id ?? null;
  const workspaceId = currentWorkspace?.id ?? null;
  const isLiveSidekick = !isDemoMode && Boolean(userId) && Boolean(workspaceId);
  const sidekickScopeKey = isLiveSidekick ? `live:${userId}:${workspaceId}` : 'demo';

  const handleCloseSidekick = useCallback(() => {
    setIsSidekickOpen(false);
  }, [setIsSidekickOpen]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F8FAFC]">
      {/* Sidebar Navigation */}
      <Sidebar />

      {/* Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Header */}
        <Header />

        {/* Dynamic Route Content */}
        <main className="flex-1 overflow-y-auto bg-[#F8FAFC]">{children}</main>
      </div>

      {/* Persistent Right-Side Sidekick Panel (remounts cleanly on workspace/auth scope change) */}
      <SidekickConnectedPanel
        key={sidekickScopeKey}
        isOpen={isSidekickOpen}
        isLiveSidekick={isLiveSidekick}
        userId={userId}
        workspaceId={workspaceId}
        onClose={handleCloseSidekick}
      />

      {/* Global Modals & Notifications */}
      <SearchModal />
      <ToastContainer />
    </div>
  );
};
