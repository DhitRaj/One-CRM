import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { 
  Search, 
  Send, 
  Sparkles, 
  RotateCcw, 
  User, 
  Paperclip, 
  X, 
  Plus, 
  ExternalLink,
  ArrowLeft,
  Volume2,
  Play,
  Pause,
  AlertTriangle,
  Tag,
  ShieldCheck,
  FileText,
  Check,
  ShieldAlert
} from 'lucide-react';
import type { ConversationStatus } from '../../types';
import type { AIDraftResponse, AISuggestedTask } from '../../types/ai-brain';
import { ChannelBadge, IntentBadge, PriorityBadge, CustomerStatusBadge } from '../common/Badge';
import { Button } from '../common/Button';
import {
  isDraftBoundToContext,
  resolveInboxProductBadges,
} from './price-badge-helpers';
import {
  EMPTY_COMPOSER_STATE,
  bindInsertedDraftToComposer,
  clearComposerAfterSendIfMatching,
  createBoundComposerState,
  reconcileComposerOnConversationChange,
  validateComposerSend,
  type BoundComposerState,
} from './composer-context-helpers';
import {
  INITIAL_AI_GENERATION_STATE,
  finishGeneration,
  invalidateGeneration,
  shouldApplyGenerationResult,
  startGeneration,
  type AIGenerationLifecycleState,
} from './ai-generation-lifecycle';
import {
  acquireSuggestedTaskLock,
  buildSuggestedTaskIdentity,
  isSuggestedTaskAlreadyCreated,
  releaseSuggestedTaskLock,
} from './suggested-task-helpers';
import { resolveActiveConversation } from './active-conversation-helpers';
import {
  EMPTY_PANEL_NOTE_STATE,
  EMPTY_QUICK_TASK_STATE,
  beginPanelNoteSubmission,
  beginQuickTaskSubmission,
  buildCustomerPanelContextKey,
  completePanelNoteSubmission,
  completeQuickTaskSubmission,
  createPanelSubmissionLock,
  invalidatePanelSubmissionLock,
  reconcilePanelNoteOnContextChange,
  reconcileQuickTaskOnContextChange,
  setPanelNoteDraft,
  setQuickTaskDraftTitle,
  setQuickTaskFormOpen,
  type BoundPanelNoteState,
  type BoundQuickTaskState,
  type PanelSubmissionLock,
} from './customer-panel-helpers';

export const InboxView: React.FC = () => {
  const { currentWorkspace, isDemoMode } = useAuth();
  const { 
    conversations, 
    activeConversationId, 
    setActiveConversationId,
    sendMessage,
    generateAIDraft,
    markConversationStatus,
    markConversationRead,
    toggleConversationPriority,
    customers,
    addCustomerNote,
    tasks,
    addTask,
    products,
    policies,
    setSelectedCustomerId,
    setActiveTab,
    addToast
  } = useApp();

  const [filter, setFilter] = useState<'all' | 'unread' | 'needs_attention' | 'ai_handled' | 'human_required'>('all');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  
  // Mobile navigation state
  const [mobileView, setMobileView] = useState<'list' | 'thread'>('list');

  // Composer state (explicitly bound to its originating conversationId)
  const [composerState, setComposerState] = useState<BoundComposerState>(EMPTY_COMPOSER_STATE);
  const [replyTone, setReplyTone] = useState<'professional' | 'friendly' | 'concise'>('professional');
  const [aiDraftResult, setAiDraftResult] = useState<AIDraftResponse | null>(null);
  const [createdTaskKeys, setCreatedTaskKeys] = useState<Set<string>>(new Set());
  const [creatingTaskKeys, setCreatingTaskKeys] = useState<Set<string>>(new Set());
  const inFlightTaskLocksRef = useRef<Map<string, number>>(new Map());
  const nextTaskLockTokenRef = useRef<number>(1);
  const [generationLifecycle, setGenerationLifecycle] = useState<AIGenerationLifecycleState>(
    INITIAL_AI_GENERATION_STATE
  );
  const isSuggesting = generationLifecycle.activeRequestId !== null;
  const [isSending, setIsSending] = useState<boolean>(false);
  const [showRightPanel, setShowRightPanel] = useState(true);

  // Active conversation object (single resolved source of truth)
  const { activeConv, resolvedConversationId } = resolveActiveConversation(
    conversations,
    activeConversationId
  );
  const activeCustomer = customers.find((c) => c.id === activeConv?.customerId);
  const replyText =
    resolvedConversationId && composerState.conversationId === resolvedConversationId
      ? composerState.text
      : '';

  // Priority 1 & 8: Mutable refs for current-state verification & request tracking
  const activeConversationRef = useRef<string>(resolvedConversationId);
  const currentWorkspaceRef = useRef<string | null>(currentWorkspace?.id ?? null);
  const isDemoModeRef = useRef(isDemoMode);
  const generationLifecycleRef = useRef<AIGenerationLifecycleState>(INITIAL_AI_GENERATION_STATE);

  // Synchronize mutable refs via effects to respect React hooks conventions
  useEffect(() => {
    activeConversationRef.current = resolvedConversationId;
    setComposerState((prev) =>
      reconcileComposerOnConversationChange(prev, resolvedConversationId || undefined)
    );
    setGenerationLifecycle((prev) => {
      const next = invalidateGeneration(prev);
      generationLifecycleRef.current = next;
      return next;
    });
  }, [resolvedConversationId]);

  useEffect(() => {
    currentWorkspaceRef.current = currentWorkspace?.id ?? null;
    isDemoModeRef.current = isDemoMode;
    setGenerationLifecycle((prev) => {
      const next = invalidateGeneration(prev);
      generationLifecycleRef.current = next;
      return next;
    });
  }, [currentWorkspace?.id, isDemoMode]);

  // Derived validation guard: Draft must strictly belong to active mode, conversation, and workspace
  const isDraftValid = isDraftBoundToContext({
    draft: aiDraftResult,
    activeConversationId: activeConv?.id,
    activeWorkspaceId: currentWorkspace?.id,
    isDemoMode,
  });
  const groundedProductBadges = resolveInboxProductBadges({
    draft: aiDraftResult,
    activeConversationId: activeConv?.id,
    activeWorkspaceId: currentWorkspace?.id,
    isDemoMode,
    products,
  });

  // Audio simulation state
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);

  // Note state in right panel (context-bound)
  const [noteState, setNoteState] = useState<BoundPanelNoteState>(EMPTY_PANEL_NOTE_STATE);
  const noteSubmissionLockRef = useRef<PanelSubmissionLock>(createPanelSubmissionLock());

  // Quick task modal state in right panel (context-bound)
  const [quickTaskState, setQuickTaskState] = useState<BoundQuickTaskState>(
    EMPTY_QUICK_TASK_STATE
  );
  const quickTaskSubmissionLockRef = useRef<PanelSubmissionLock>(createPanelSubmissionLock());

  const panelContextKey = buildCustomerPanelContextKey({
    isDemoMode,
    workspaceId: currentWorkspace?.id,
    conversationId: resolvedConversationId,
    customerId: activeCustomer?.id,
  });

  const newNote =
    panelContextKey && noteState.contextKey === panelContextKey ? noteState.text : '';
  const isNoteSubmitting = Boolean(
    panelContextKey &&
      noteState.contextKey === panelContextKey &&
      noteState.submittingRequestId !== null
  );
  const quickTaskTitle =
    panelContextKey && quickTaskState.contextKey === panelContextKey
      ? quickTaskState.title
      : '';
  const isAddingTask = Boolean(
    panelContextKey && quickTaskState.contextKey === panelContextKey && quickTaskState.isOpen
  );
  const isSavingQuickTask = Boolean(
    panelContextKey &&
      quickTaskState.contextKey === panelContextKey &&
      quickTaskState.submittingRequestId !== null
  );

  useEffect(() => {
    invalidatePanelSubmissionLock(noteSubmissionLockRef.current);
    invalidatePanelSubmissionLock(quickTaskSubmissionLockRef.current);
    setNoteState((prev) => reconcilePanelNoteOnContextChange(prev, panelContextKey));
    setQuickTaskState((prev) => reconcileQuickTaskOnContextChange(prev, panelContextKey));
  }, [panelContextKey]);

  // Customer tasks for panel
  const customerTasks = activeCustomer ? tasks.filter((t) => t.customerId === activeCustomer.id) : [];

  // Filtering logic
  const filteredConversations = conversations.filter((c) => {
    if (filter === 'unread' && !c.unread) return false;
    if (filter === 'needs_attention' && c.status !== 'needs_attention') return false;
    if (filter === 'ai_handled' && c.status !== 'ai_handled') return false;
    if (filter === 'human_required' && c.status !== 'human_required') return false;
    if (channelFilter !== 'all' && c.channel !== channelFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        c.customerName.toLowerCase().includes(q) ||
        c.lastMessageText.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleSend = async () => {
    if (!activeConv || isSending) return;
    const validation = validateComposerSend(composerState, activeConv.id);
    if ('reason' in validation) {
      if (validation.reason === 'conversation_mismatch' || validation.reason === 'unbound_composer') {
        setComposerState(EMPTY_COMPOSER_STATE);
        addToast({
          title: 'Composer Context Mismatch',
          description: 'Refused to send: message draft was not bound to the active conversation.',
          type: 'error',
        });
      }
      return;
    }

    const { targetConversationId, text } = validation;
    setIsSending(true);
    try {
      const sent = await sendMessage(targetConversationId, text, 'human');
      if (sent) {
        setComposerState((prev) =>
          clearComposerAfterSendIfMatching(prev, targetConversationId, text)
        );
        setAiDraftResult((prev) =>
          prev && prev.conversationId === targetConversationId ? null : prev
        );
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleGenerateSuggestion = async (tone = replyTone) => {
    if (!activeConv || !currentWorkspace?.id) return;
    const targetConvId = activeConv.id;
    const targetWorkspaceId = currentWorkspace.id;
    const targetIsDemoMode = isDemoMode;

    // Priority 1 & 3: Monotonic request ownership prevents stale results or cross-request unlocking
    const { nextState, requestId: currentRequestId } = startGeneration(
      generationLifecycleRef.current
    );
    generationLifecycleRef.current = nextState;
    setGenerationLifecycle(nextState);

    try {
      const draft = await generateAIDraft(targetConvId, tone);

      const canApply = shouldApplyGenerationResult({
        state: generationLifecycleRef.current,
        requestId: currentRequestId,
        targetConversationId: targetConvId,
        targetWorkspaceId,
        targetIsDemoMode,
        currentConversationId: activeConversationRef.current,
        currentWorkspaceId: currentWorkspaceRef.current,
        currentIsDemoMode: isDemoModeRef.current,
        draft,
      });

      if (canApply && draft) {
        setAiDraftResult(draft);
      } else {
        console.info(
          `[NEXORA AI] Discarded stale AI draft: activeReq=${generationLifecycleRef.current.activeRequestId}, reqId=${currentRequestId}`
        );
      }
    } catch (err) {
      console.error('Error generating AI draft:', err);
      if (generationLifecycleRef.current.activeRequestId === currentRequestId) {
        addToast({
          title: 'Draft Generation Failed',
          description: 'Could not generate draft for this conversation.',
          type: 'error'
        });
      }
    } finally {
      setGenerationLifecycle((prev) => {
        const next = finishGeneration(prev, currentRequestId);
        generationLifecycleRef.current = next;
        return next;
      });
    }
  };

  // Priority 4: Scoped suggested-task identity & synchronous duplicate-request guard
  const getSuggestedTaskKey = (st: AISuggestedTask): string | null =>
    buildSuggestedTaskIdentity({
      isDemoMode,
      workspaceId: currentWorkspace?.id,
      conversationId: activeConv?.id,
      task: st,
    });

  const isTaskAlreadyCreated = (
    st: AISuggestedTask,
    identityKey: string | null = getSuggestedTaskKey(st)
  ): boolean =>
    isSuggestedTaskAlreadyCreated({
      identityKey,
      conversationId: activeConv?.id,
      task: st,
      createdTaskKeys,
      tasks,
    });

  const handleCreateSuggestedTask = async (st: AISuggestedTask) => {
    if (!activeConv || !aiDraftResult) return;
    if (
      !isDraftBoundToContext({
        draft: aiDraftResult,
        activeConversationId: activeConv.id,
        activeWorkspaceId: currentWorkspace?.id,
        isDemoMode,
      })
    ) {
      return;
    }

    const targetKey = getSuggestedTaskKey(st);
    if (!targetKey || isTaskAlreadyCreated(st, targetKey)) return;

    const lockToken = nextTaskLockTokenRef.current++;
    if (!acquireSuggestedTaskLock(inFlightTaskLocksRef.current, targetKey, lockToken)) {
      return;
    }

    const targetConv = activeConv;
    setCreatingTaskKeys((prev) => new Set([...prev, targetKey]));
    try {
      // Priority 4: Preserve unestablished due date as empty string; do not manufacture arbitrary deadlines
      const newTask = await addTask({
        title: st.title,
        customerId: targetConv.customerId,
        customerName: targetConv.customerName,
        type: st.type,
        priority: st.priority,
        dueDate: st.dueDate || '',
        status: 'pending',
        assignedUser: 'Alex Morgan',
        conversationId: targetConv.id
      });
      if (newTask) {
        setCreatedTaskKeys((prev) => new Set([...prev, targetKey]));
      }
    } catch (err) {
      console.error('Failed to create suggested task:', err);
      addToast({
        title: 'Task Creation Failed',
        description: 'Could not create suggested task on workspace board.',
        type: 'error'
      });
    } finally {
      if (releaseSuggestedTaskLock(inFlightTaskLocksRef.current, targetKey, lockToken)) {
        setCreatingTaskKeys((prev) => {
          const next = new Set(prev);
          next.delete(targetKey);
          return next;
        });
      }
    }
  };

  // Priority 1: Validate draft ownership before inserting into composer
  const handleInsertDraft = () => {
    if (!aiDraftResult || !activeConv) return;

    const insertion = bindInsertedDraftToComposer({
      draft: aiDraftResult,
      activeConversationId: activeConv.id,
      activeWorkspaceId: currentWorkspace?.id,
      isDemoMode,
    });

    if (!insertion.ok) {
      setAiDraftResult(null);
      addToast({
        title: 'Draft Mismatch',
        description: 'AI draft does not belong to the active conversation and was discarded.',
        type: 'error'
      });
      return;
    }

    setComposerState(insertion.nextComposer);
    addToast({
      title: 'Draft Copied',
      description: 'AI draft inserted into composer for review.',
      type: 'info'
    });
  };

  // Priority 1 & 2: Reliable, guarded Send Now
  const handleSendNow = async () => {
    if (!aiDraftResult || !activeConv || isSending) return;

    // Validate draft ownership: refuse dispatch if conversation or workspace ID doesn't match
    if (!isDraftValid || aiDraftResult.conversationId !== activeConv.id) {
      setAiDraftResult(null);
      addToast({
        title: 'Security Alert: Draft Mismatch',
        description: 'Refused to dispatch: draft does not belong to the active conversation.',
        type: 'error'
      });
      return;
    }

    const targetConvId = aiDraftResult.conversationId;
    const draftText = aiDraftResult.replyText;

    setIsSending(true);
    try {
      const sent = await sendMessage(targetConvId, draftText, 'human');
      if (sent) {
        setAiDraftResult(null);
      }
    } catch (err) {
      console.error('Send Now failed:', err);
      addToast({
        title: 'Message Delivery Failed',
        description: 'Failed to send drafted message. You can edit and retry.',
        type: 'error'
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleAddNote = async () => {
    if (!activeCustomer) return;
    const submission = beginPanelNoteSubmission(
      noteState,
      panelContextKey,
      noteSubmissionLockRef.current
    );
    if (!('token' in submission)) return;

    const targetCustomerId = activeCustomer.id;
    const { token, targetContextKey, text, nextState } = submission;
    setNoteState(nextState);

    let succeeded = false;
    try {
      succeeded = await addCustomerNote(targetCustomerId, text);
    } catch (err) {
      console.error('Failed to add customer note:', err);
      succeeded = false;
    } finally {
      setNoteState((prev) =>
        completePanelNoteSubmission(
          prev,
          noteSubmissionLockRef.current,
          token,
          targetContextKey,
          succeeded
        )
      );
    }
  };

  const handleCreateQuickTask = async () => {
    if (!activeConv) return;
    const submission = beginQuickTaskSubmission(
      quickTaskState,
      panelContextKey,
      quickTaskSubmissionLockRef.current
    );
    if (!('token' in submission)) return;

    const targetConv = activeConv;
    const { token, targetContextKey, title, nextState } = submission;
    setQuickTaskState(nextState);

    let succeeded = false;
    try {
      const created = await addTask({
        title,
        customerId: targetConv.customerId,
        customerName: targetConv.customerName,
        type: 'follow_up',
        priority: targetConv.priority,
        dueDate: new Date().toISOString().split('T')[0],
        status: 'pending',
        assignedUser: 'Alex Morgan',
        conversationId: targetConv.id
      });
      succeeded = Boolean(created);
    } catch (err) {
      console.error('Failed to create quick task:', err);
      addToast({
        title: 'Task Creation Failed',
        description: 'Could not save quick task. Please try again.',
        type: 'error'
      });
      succeeded = false;
    } finally {
      setQuickTaskState((prev) =>
        completeQuickTaskSubmission(
          prev,
          quickTaskSubmissionLockRef.current,
          token,
          targetContextKey,
          succeeded
        )
      );
    }
  };

  const toggleAudioPlay = (msgId: string) => {
    if (playingAudioId === msgId) {
      setPlayingAudioId(null);
    } else {
      setPlayingAudioId(msgId);
      addToast({
        title: 'Voice Audio Log (Simulation)',
        description: 'Playing synthesized recording audio stream...',
        type: 'info'
      });
    }
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-white relative">
      {/* COLUMN 1: Conversation List & Filters (320px) */}
      <div 
        className={`w-full md:w-80 lg:w-88 border-r border-[#E5E7EB] flex flex-col h-full bg-[#F8FAFC] shrink-0 ${
          mobileView === 'thread' ? 'hidden md:flex' : 'flex'
        }`}
      >
        {/* Search & Channel Selector */}
        <div className="p-3 border-b border-[#E5E7EB] bg-white space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search conversations..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-slate-50 text-xs text-[#172033] placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#635BFF]"
              />
            </div>

            {/* Channel filter dropdown */}
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="text-xs border border-[#E5E7EB] rounded-lg px-2 py-1.5 bg-slate-50 text-slate-700 outline-none"
              aria-label="Filter by channel"
            >
              <option value="all">All</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="call">Calls</option>
              <option value="web">Web Chat</option>
              <option value="email">Email</option>
              <option value="instagram">Instagram</option>
              <option value="facebook">Facebook</option>
            </select>
          </div>

          {/* Filter Status Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 text-[11px] font-medium no-scrollbar">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'unread', label: 'Unread' },
                { id: 'needs_attention', label: 'Urgent' },
                { id: 'ai_handled', label: 'AI Handled' },
                { id: 'human_required', label: 'Human' }
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`px-2.5 py-1 rounded-md shrink-0 transition-colors cursor-pointer ${
                  filter === f.id
                    ? 'bg-[#172033] text-white shadow-2xs'
                    : 'bg-white border border-[#E5E7EB] text-[#667085] hover:text-[#172033]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#E5E7EB]">
          {filteredConversations.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#667085]">
              No conversations found matching this filter.
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const isSelected = conv.id === activeConv?.id;
              return (
                <div
                  key={conv.id}
                  onClick={() => {
                    activeConversationRef.current = conv.id;
                    setGenerationLifecycle((prev) => {
                      const next = invalidateGeneration(prev);
                      generationLifecycleRef.current = next;
                      return next;
                    });
                    setActiveConversationId(conv.id);
                    if (conv.unread) markConversationRead(conv.id, false);
                    setAiDraftResult(null);
                    setComposerState(EMPTY_COMPOSER_STATE);
                    setMobileView('thread');
                  }}
                  className={`p-3.5 transition-colors cursor-pointer relative ${
                    isSelected ? 'bg-white shadow-xs' : 'hover:bg-white/80'
                  }`}
                >
                  {/* Left Active Line */}
                  {isSelected && (
                    <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#635BFF]" />
                  )}

                  <div className="flex items-start gap-3">
                    <div className="relative shrink-0">
                      <img
                        src={conv.customerAvatar}
                        alt={conv.customerName}
                        className="w-9 h-9 rounded-full object-cover border border-slate-200"
                      />
                      <div className="absolute -bottom-1 -right-1">
                        <ChannelBadge channel={conv.channel} showLabel={false} />
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className={`text-xs truncate ${conv.unread ? 'font-bold text-[#172033]' : 'font-semibold text-slate-800'}`}>
                          {conv.customerName}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0">{conv.lastMessageTimestamp}</span>
                      </div>

                      <p className={`text-[11px] truncate mt-0.5 ${conv.unread ? 'text-[#172033] font-medium' : 'text-[#667085]'}`}>
                        {conv.lastMessageText}
                      </p>

                      <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                        <IntentBadge intent={conv.intent} />
                        {conv.priority === 'high' && <PriorityBadge priority="high" />}
                        {conv.unread && (
                          <span className="w-2 h-2 rounded-full bg-[#635BFF] shrink-0" />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* COLUMN 2: Conversation Thread & AI Composer (Flex 1) */}
      <div 
        className={`flex-1 flex flex-col h-full bg-white min-w-0 ${
          mobileView === 'list' ? 'hidden md:flex' : 'flex'
        }`}
      >
        {activeConv ? (
          <>
            {/* Thread Header */}
            <div className="h-14 border-b border-[#E5E7EB] px-4 lg:px-5 flex items-center justify-between bg-white shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                {/* Mobile Back Button */}
                <button
                  onClick={() => setMobileView('list')}
                  className="md:hidden p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg cursor-pointer shrink-0"
                  aria-label="Back to conversation list"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <img
                  src={activeConv.customerAvatar}
                  alt={activeConv.customerName}
                  className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-xs font-bold text-[#172033] truncate">{activeConv.customerName}</h2>
                    <ChannelBadge channel={activeConv.channel} />
                    <IntentBadge intent={activeConv.intent} />
                  </div>
                  <p className="text-[10px] text-[#667085] truncate">
                    {activeConv.customerPhone || activeConv.customerEmail || 'Customer Profile'}
                  </p>
                </div>
              </div>

              {/* Thread Action Controls */}
              <div className="flex items-center gap-2">
                {/* Status Switcher */}
                <select
                  value={activeConv.status}
                  onChange={(e) => markConversationStatus(activeConv.id, e.target.value as ConversationStatus)}
                  className="text-xs font-medium border border-[#E5E7EB] rounded-lg px-2.5 py-1 bg-slate-50 text-slate-700 focus:outline-none"
                  aria-label="Conversation resolution status"
                >
                  <option value="open">Open</option>
                  <option value="needs_attention">Needs Attention</option>
                  <option value="ai_handled">AI Handled</option>
                  <option value="human_required">Human Required</option>
                  <option value="resolved">Resolved</option>
                </select>

                {/* Priority Toggle */}
                <button
                  onClick={() =>
                    toggleConversationPriority(
                      activeConv.id,
                      activeConv.priority === 'high' ? 'medium' : activeConv.priority === 'medium' ? 'low' : 'high'
                    )
                  }
                  className="cursor-pointer"
                  title="Toggle Priority"
                  aria-label="Toggle Conversation Priority"
                >
                  <PriorityBadge priority={activeConv.priority} />
                </button>

                {/* Toggle Right Panel */}
                <button
                  onClick={() => setShowRightPanel(!showRightPanel)}
                  className={`p-1.5 rounded-lg border text-xs flex items-center gap-1 transition-colors cursor-pointer ${
                    showRightPanel
                      ? 'bg-slate-100 text-[#172033] border-slate-300'
                      : 'bg-white text-slate-500 border-[#E5E7EB] hover:bg-slate-50'
                  }`}
                  title="Toggle Customer Intelligence Panel"
                  aria-label="Toggle Customer Intel Panel"
                >
                  <User className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline text-xs">Customer Intel</span>
                </button>
              </div>
            </div>

            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto p-4 lg:p-5 space-y-4 bg-[#F8FAFC]">
              {/* Channel Start Notice */}
              <div className="text-center my-2">
                <span className="text-[11px] text-slate-500 bg-white px-3 py-1 rounded-full border border-slate-200 shadow-2xs inline-flex items-center gap-1.5">
                  <ChannelBadge channel={activeConv.channel} showLabel={false} />
                  Encrypted conversation via {activeConv.channel.toUpperCase()}
                </span>
              </div>

              {activeConv.messages.map((msg) => {
                const isCustomer = msg.sender === 'customer';
                const isAI = msg.sender === 'ai';
                const isHuman = msg.sender === 'human';

                if (msg.isCallAudio) {
                  const isPlaying = playingAudioId === msg.id;

                  return (
                    <div key={msg.id} className="max-w-xl mx-auto p-4 rounded-xl border border-amber-200 bg-amber-50/70 shadow-2xs space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => toggleAudioPlay(msg.id)}
                            className="p-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white cursor-pointer transition-colors shadow-2xs flex items-center justify-center"
                            aria-label={isPlaying ? 'Pause call recording' : 'Play call recording'}
                          >
                            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          </button>
                          <div>
                            <span className="text-xs font-bold text-amber-900 block">Inbound Voice Call Audio Recording</span>
                            <span className="text-[10px] text-amber-700">Audio Telephony Stream (Demo)</span>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono text-amber-800 font-semibold bg-white/60 px-2 py-0.5 rounded border border-amber-200">
                          {msg.callDuration || '03:42'}
                        </span>
                      </div>

                      {/* Animated Audio Waveform Bar */}
                      <div className="flex items-center gap-1 px-3 py-1.5 bg-white/80 rounded-lg border border-amber-200">
                        <Volume2 className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <div className="flex-1 flex items-center gap-0.5 h-4">
                          {[40, 70, 30, 90, 60, 45, 80, 100, 35, 75, 50, 95, 60, 85, 40, 70, 50, 65, 30, 80].map((h, i) => (
                            <div
                              key={i}
                              style={{ height: `${isPlaying ? Math.max(20, Math.round(h * Math.random())) : h}%` }}
                              className={`flex-1 rounded-full transition-all duration-200 ${
                                isPlaying ? 'bg-amber-600 animate-pulse' : 'bg-amber-300'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <p className="text-xs text-amber-950 leading-relaxed font-normal bg-white/70 p-3 rounded-lg border border-amber-100">
                        {msg.text}
                      </p>
                      <div className="flex items-center justify-between text-[10px] text-amber-700 pt-1">
                        <span>Phase 5 Voice Transcriber Engine (Mock Simulation)</span>
                        <span>{msg.timestamp}</span>
                      </div>
                    </div>
                  );
                }

                if (msg.isInternal) {
                  return (
                    <div key={msg.id} className="max-w-xl mx-auto p-3 rounded-lg border border-slate-200 bg-white shadow-2xs text-xs text-slate-600 flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#635BFF] shrink-0" />
                      <span>{msg.text}</span>
                    </div>
                  );
                }

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isHuman ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-1.5 mb-1 px-1 text-[11px] text-slate-500">
                      {isAI && (
                        <span className="text-[#635BFF] font-semibold flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          NEXORA AI Brain
                        </span>
                      )}
                      {isCustomer && <span>{msg.senderName}</span>}
                      {isHuman && <span>{msg.senderName} (You)</span>}
                      <span>•</span>
                      <span>{msg.timestamp}</span>
                    </div>

                    <div
                      className={`max-w-lg rounded-2xl p-3.5 text-xs leading-relaxed shadow-2xs ${
                        isHuman
                          ? 'bg-[#635BFF] text-white rounded-tr-xs'
                          : isAI
                          ? 'bg-white border border-indigo-200 text-slate-800 rounded-tl-xs shadow-xs'
                          : 'bg-white border border-[#E5E7EB] text-[#172033] rounded-tl-xs'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Grounded Demo AI Draft Panel */}
            {isDraftValid && aiDraftResult && (
              <div className="p-4 border-t border-indigo-200 bg-gradient-to-b from-indigo-50/70 to-slate-50/40 flex flex-col gap-3 max-h-[38vh] overflow-y-auto animate-in fade-in duration-150">
                {/* Header: Identity, Intent & Controls */}
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#635BFF]">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Grounded AI Draft</span>
                      <span className="text-[10px] text-slate-500 font-normal">({aiDraftResult.requestedTone || replyTone})</span>
                    </div>

                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 text-[#635BFF] font-medium border border-indigo-200">
                      Grounded Demo Engine (Offline)
                    </span>

                    <IntentBadge intent={aiDraftResult.detectedIntent} />

                    <span className="text-[10px] text-slate-500 font-medium" title="Heuristic rule-matching confidence weight">
                      Intent confidence: {Math.round(aiDraftResult.intentConfidence * 100)}% (heuristic)
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleGenerateSuggestion(replyTone)}
                      disabled={isSuggesting}
                      className="text-[11px] text-[#667085] hover:text-[#635BFF] flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Regenerate draft with current context"
                    >
                      <RotateCcw className={`w-3 h-3 ${isSuggesting ? 'animate-spin' : ''}`} />
                      Regenerate
                    </button>
                    <button
                      onClick={() => setAiDraftResult(null)}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer transition-colors"
                      aria-label="Dismiss AI draft"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Human Handoff Warning (if required) */}
                {aiDraftResult.requiresHumanHandoff && (
                  <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <span className="font-semibold text-amber-800">Human Handoff Advised: </span>
                      <span className="text-amber-700">{aiDraftResult.handoffReason || 'High-priority or sensitive topic detected.'}</span>
                    </div>
                  </div>
                )}

                {/* Draft Content Box */}
                <div className="bg-white p-3 rounded-lg border border-indigo-100 shadow-2xs">
                  <p className="text-xs text-slate-800 leading-relaxed font-normal whitespace-pre-wrap">
                    {aiDraftResult.replyText}
                  </p>
                </div>

                {/* Grounding Transparency / Context Sources */}
                {(groundedProductBadges.length > 0 ||
                  aiDraftResult.groundedSources.matchedPolicySlugs.length > 0 ||
                  aiDraftResult.groundedSources.matchedFaqQuestions.length > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] pt-0.5">
                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mr-1">
                      Grounded Context:
                    </span>

                    {groundedProductBadges.map((badge) => (
                      <span
                        key={badge.productName}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-medium"
                      >
                        <Tag className="w-2.5 h-2.5" />
                        <span>Catalog Product: {badge.productName}</span>
                        {(badge.formattedPrice || badge.availabilityLabel) && (
                          <span className="text-emerald-800 font-semibold">
                            (
                            {badge.formattedPrice && badge.availabilityLabel
                              ? `${badge.formattedPrice} • ${badge.availabilityLabel}`
                              : badge.formattedPrice || badge.availabilityLabel}
                            )
                          </span>
                        )}
                      </span>
                    ))}

                    {aiDraftResult.groundedSources.matchedPolicySlugs.map((slug) => {
                      const catalogPolicy = policies.find((p) => p.slug === slug);
                      return (
                        <span
                          key={slug}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-medium"
                        >
                          <ShieldCheck className="w-2.5 h-2.5" />
                          <span>Policy: {catalogPolicy?.title || slug}</span>
                        </span>
                      );
                    })}

                    {aiDraftResult.groundedSources.matchedFaqQuestions.map((q, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 text-[10px] font-medium"
                      >
                        <FileText className="w-2.5 h-2.5" />
                        <span className="truncate max-w-[200px]" title={q}>Matched FAQ: {q}</span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Actionable Suggested Tasks */}
                {aiDraftResult.suggestedTasks.length > 0 && (
                  <div className="flex flex-col gap-1.5 pt-1 border-t border-indigo-100/70">
                    <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                      <Check className="w-3 h-3 text-[#635BFF]" />
                      <span>Suggested Follow-up Tasks ({aiDraftResult.suggestedTasks.length})</span>
                      <span className="text-[10px] text-slate-400 font-normal">Click to add to task board</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {aiDraftResult.suggestedTasks.map((st) => {
                        const taskKey = getSuggestedTaskKey(st);
                        const isAlreadyCreated = isTaskAlreadyCreated(st, taskKey);
                        const isCurrentlyCreating = taskKey !== null && creatingTaskKeys.has(taskKey);
                        return (
                          <div
                            key={taskKey ?? `${st.type}:${st.title}`}
                            className="flex items-center justify-between p-2 rounded-lg bg-white border border-slate-200 text-xs shadow-2xs gap-2"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-slate-800 truncate" title={st.title}>
                                {st.title}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate" title={st.rationale}>
                                {st.rationale}
                              </div>
                            </div>
                            <Button
                              size="sm"
                              variant={isAlreadyCreated ? 'subtle' : 'outline'}
                              disabled={isAlreadyCreated || isCurrentlyCreating}
                              loading={isCurrentlyCreating}
                              onClick={() => handleCreateSuggestedTask(st)}
                              icon={isAlreadyCreated ? <Check className="w-3 h-3 text-emerald-600" /> : <Plus className="w-3 h-3" />}
                              className="shrink-0 text-[11px] py-0.5 px-2"
                            >
                              {isAlreadyCreated ? 'Added' : isCurrentlyCreating ? 'Adding...' : 'Add Task'}
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Quarantined Customer Memory / Commitments Notice */}
                {aiDraftResult.stagedMemory?.quarantinedCommitments &&
                  aiDraftResult.stagedMemory.quarantinedCommitments.length > 0 && (
                    <div className="flex items-start gap-2 p-2 rounded bg-rose-50 border border-rose-200 text-[11px] text-rose-800">
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-rose-900">Quarantined Customer Claim: </span>
                        <span>
                          {aiDraftResult.stagedMemory.quarantinedCommitments
                            .map((qc) => `"${qc.claim}" (${qc.reason})`)
                            .join('; ')}{' '}
                          — not auto-saved to memory. Requires agent verification.
                        </span>
                      </div>
                    </div>
                  )}

                {/* Bottom Actions */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-indigo-100/60">
                  <span className="text-[10px] text-slate-400">
                    Draft will not be sent automatically. Review and edit before sending.
                  </span>
                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isSending}
                      onClick={handleInsertDraft}
                    >
                      Insert into Composer
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      loading={isSending}
                      disabled={isSending}
                      onClick={handleSendNow}
                    >
                      Send Now
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Reply Composer */}
            <div className="p-3.5 border-t border-[#E5E7EB] bg-white">
              {/* AI Assistant Quick Generator Bar */}
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="subtle"
                    loading={isSuggesting}
                    disabled={isSuggesting}
                    onClick={() => handleGenerateSuggestion(replyTone)}
                    icon={<Sparkles className="w-3 h-3" />}
                  >
                    Generate AI Suggestion
                  </Button>

                  {/* Tone selector */}
                  <div className="flex items-center p-0.5 rounded-md border border-slate-200 bg-slate-50 text-[10px]">
                    {(['professional', 'friendly', 'concise'] as const).map((tone) => (
                      <button
                        key={tone}
                        disabled={isSuggesting}
                        onClick={() => {
                          setReplyTone(tone);
                          if (aiDraftResult) handleGenerateSuggestion(tone);
                        }}
                        className={`px-2 py-0.5 rounded capitalize font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                          replyTone === tone
                            ? 'bg-white text-[#635BFF] shadow-2xs font-semibold'
                            : 'text-[#667085] hover:text-[#172033]'
                        }`}
                      >
                        {tone}
                      </button>
                    ))}
                  </div>
                </div>

                <span className="text-[10px] text-slate-500 hidden sm:inline">Press Enter to send (Shift+Enter for newline)</span>
              </div>

              <div className="flex items-end gap-2">
                <div className="flex-1 relative border border-[#E5E7EB] rounded-xl overflow-hidden focus-within:border-[#635BFF] transition-colors">
                  <textarea
                    rows={2}
                    value={replyText}
                    onChange={(e) =>
                      setComposerState(createBoundComposerState(e.target.value, activeConv.id))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder={`Reply to ${activeConv.customerName} via ${activeConv.channel.toUpperCase()}...`}
                    className="w-full p-2.5 text-xs text-[#172033] placeholder:text-slate-400 outline-none resize-none bg-white"
                  />
                  <div className="flex items-center justify-between px-2.5 py-1.5 bg-slate-50/50 border-t border-slate-100">
                    <div className="flex items-center gap-2 text-slate-400">
                      <button 
                        type="button" 
                        onClick={() => addToast({ title: 'Attachment (Demo)', description: 'Attachments will be enabled in Phase 2.', type: 'info' })}
                        className="hover:text-slate-600 cursor-pointer"
                        aria-label="Add attachment"
                      >
                        <Paperclip className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-[10px] text-slate-400">{replyText.length} chars</span>
                  </div>
                </div>

                <Button
                  size="md"
                  variant="primary"
                  loading={isSending}
                  onClick={handleSend}
                  disabled={!replyText.trim() || isSending}
                  icon={<Send className="w-3.5 h-3.5" />}
                  className="rounded-xl px-4 py-3"
                  aria-label="Send message"
                >
                  Send
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-center text-[#667085] text-xs">
            Select a conversation from the list to view thread.
          </div>
        )}
      </div>

      {/* COLUMN 3: Customer Intelligence Panel (320px) */}
      {showRightPanel && activeCustomer && (
        <div className="w-80 border-l border-[#E5E7EB] bg-white flex flex-col h-full overflow-y-auto shrink-0 fixed inset-y-0 right-0 z-40 shadow-xl xl:relative xl:shadow-none xl:z-auto">
          {/* Header */}
          <div className="p-4 border-b border-[#E5E7EB] flex items-center justify-between">
            <span className="text-xs font-bold text-[#172033]">Customer Intelligence</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setSelectedCustomerId(activeCustomer.id);
                  setActiveTab('customers');
                }}
                className="text-[11px] text-[#635BFF] hover:underline flex items-center gap-1 font-medium cursor-pointer"
              >
                <span>Full Profile</span>
                <ExternalLink className="w-3 h-3" />
              </button>
              <button
                onClick={() => setShowRightPanel(false)}
                className="xl:hidden p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                aria-label="Close intelligence panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-4 space-y-5">
            {/* Identity Card */}
            <div className="text-center pb-3 border-b border-slate-100">
              <img
                src={activeCustomer.avatar}
                alt={activeCustomer.name}
                className="w-14 h-14 rounded-full object-cover mx-auto mb-2 border border-slate-200"
              />
              <h3 className="text-sm font-bold text-[#172033]">{activeCustomer.name}</h3>
              <p className="text-xs text-[#667085]">{activeCustomer.company || 'Private Client'}</p>
              <div className="flex items-center justify-center gap-1.5 mt-2">
                <CustomerStatusBadge status={activeCustomer.status} />
                <ChannelBadge channel={activeCustomer.sourceChannel} />
              </div>
            </div>

            {/* Contact Details */}
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-[#667085]">Email</span>
                <span className="font-medium text-[#172033] truncate max-w-[170px]">{activeCustomer.email}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-[#667085]">Phone</span>
                <span className="font-medium text-[#172033]">{activeCustomer.phone}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-50">
                <span className="text-[#667085]">Lead Owner</span>
                <span className="font-medium text-[#172033]">{activeCustomer.assignedTo}</span>
              </div>
            </div>

            {/* Customer Memory Snapshot */}
            <div className="p-3 rounded-lg bg-indigo-50/50 border border-indigo-100 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#635BFF]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Customer Memory</span>
              </div>
              <p className="text-[11px] text-slate-700 leading-relaxed font-normal">
                {activeCustomer.memory.lastSummary}
              </p>
              {activeCustomer.memory.preferences.length > 0 && (
                <div className="pt-1">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Key Preferences</span>
                  <ul className="space-y-0.5">
                    {activeCustomer.memory.preferences.map((pref, i) => (
                      <li key={i} className="text-[11px] text-slate-600 flex items-start gap-1">
                        <span className="text-[#635BFF]">•</span>
                        <span>{pref}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Linked Tasks */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#172033]">Follow-ups & Tasks</span>
                <button
                  onClick={() =>
                    setQuickTaskState((prev) =>
                      setQuickTaskFormOpen(prev, !isAddingTask, panelContextKey)
                    )
                  }
                  className="text-[11px] text-[#635BFF] hover:underline flex items-center gap-0.5 cursor-pointer font-medium"
                >
                  <Plus className="w-3 h-3" /> New Task
                </button>
              </div>

              {isAddingTask && (
                <div className="p-2.5 border border-slate-200 rounded-lg bg-slate-50 space-y-2">
                  <input
                    type="text"
                    value={quickTaskTitle}
                    onChange={(e) =>
                      setQuickTaskState((prev) =>
                        setQuickTaskDraftTitle(prev, e.target.value, panelContextKey)
                      )
                    }
                    disabled={isSavingQuickTask}
                    placeholder="E.g. Send quotation by 4 PM"
                    className="w-full text-xs p-1.5 border border-[#E5E7EB] rounded bg-white outline-none disabled:opacity-60"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      onClick={() =>
                        setQuickTaskState((prev) =>
                          setQuickTaskFormOpen(prev, false, panelContextKey)
                        )
                      }
                      disabled={isSavingQuickTask}
                      className="px-2 py-0.5 text-[11px] text-slate-500 rounded cursor-pointer disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <Button
                      size="sm"
                      variant="primary"
                      loading={isSavingQuickTask}
                      disabled={isSavingQuickTask || !quickTaskTitle.trim()}
                      onClick={handleCreateQuickTask}
                    >
                      Save
                    </Button>
                  </div>
                </div>
              )}

              {/* Tasks for this customer */}
              <div className="space-y-1.5">
                {customerTasks.length === 0 ? (
                  <p className="text-[11px] text-[#667085] italic">No pending tasks for this client.</p>
                ) : (
                  customerTasks.map((t) => (
                    <div key={t.id} className="p-2 rounded-lg border border-slate-100 bg-slate-50 text-xs flex items-center justify-between">
                      <span className="truncate pr-2">{t.title}</span>
                      <PriorityBadge priority={t.priority} />
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Customer Internal Notes */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <span className="text-xs font-bold text-[#172033]">Internal Notes</span>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newNote}
                  onChange={(e) =>
                    setNoteState((prev) => setPanelNoteDraft(prev, e.target.value, panelContextKey))
                  }
                  onKeyDown={(e) => e.key === 'Enter' && !isNoteSubmitting && handleAddNote()}
                  disabled={isNoteSubmitting}
                  placeholder="Add private note..."
                  className="flex-1 text-xs px-2.5 py-1 rounded border border-[#E5E7EB] outline-none disabled:opacity-60"
                />
                <Button
                  size="sm"
                  variant="outline"
                  loading={isNoteSubmitting}
                  disabled={isNoteSubmitting || !newNote.trim()}
                  onClick={handleAddNote}
                >
                  Add
                </Button>
              </div>

              <div className="space-y-2 pt-1 max-h-48 overflow-y-auto">
                {activeCustomer.notes.map((note) => (
                  <div key={note.id} className="p-2 rounded bg-slate-50 border border-slate-100 text-[11px]">
                    <div className="flex justify-between text-slate-400 text-[10px] mb-0.5">
                      <span className="font-semibold text-slate-600">{note.author}</span>
                      <span>{note.createdAt}</span>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{note.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
