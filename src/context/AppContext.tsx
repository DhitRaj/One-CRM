import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { CANONICAL_DEMO_WORKSPACE_ID } from '../lib/env';
import type {
  ActiveNavTab,
  BusinessProfile,
  Customer,
  Conversation,
  Message,
  Task,
  Product,
  FAQ,
  Policy,
  DocumentItem,
  AIInstructionConfig,
  AutomationRule,
  ActivityItem,
  NotificationItem,
  PriorityLevel,
  ConversationStatus,
  TaskStatus
} from '../types';
import {
  initialBusinessProfile,
  initialCustomers,
  initialConversations,
  initialTasks,
  initialProducts,
  initialFAQs,
  initialPolicies,
  initialDocuments,
  initialAIInstructions,
  initialAutomations,
  initialActivities,
  initialNotifications,
  initialAnalytics
} from '../data/mockData';
import { useAuth } from './AuthContext';
import { customerService } from '../services/customer.service';
import { conversationService } from '../services/conversation.service';
import { taskService } from '../services/task.service';
import { businessBrainService } from '../services/business-brain.service';
import { workspaceService } from '../services/workspace.service';
import { syncService } from '../services/sync.service';
import type { GroundedKnowledgeContext, AIDraftRequest, AIDraftResponse } from '../types/ai-brain';
import { aiBrainService, LiveAIDraftError } from '../services/ai-brain.service';
import {
  appendOptimisticMessage,
  applyTaskPatch,
  beginTaskFieldMutations,
  beginWorkspaceHydrationRequest,
  createWorkspaceHydrationState,
  invalidateWorkspaceHydration,
  isWorkspaceHydrationAuthorized,
  persistDemoEntries,
  reconcileCreatedTask,
  reconcilePersistedMessage,
  resolveRemoteCollection,
  resolveRemoteSingleton,
  restoreDeletedTask,
  rollbackCreatedTask,
  rollbackFailedMessage,
  runWithLivePersistence,
  settleTaskFieldMutations,
  unwrapSettledResult,
  type DataOriginMode,
  type TaskFieldLedger,
  type WorkspaceHydrationState
} from './persistence-helpers';
import {
  EMPTY_LIVE_AI_INSTRUCTIONS,
  EMPTY_LIVE_BUSINESS_PROFILE,
  computeLiveAnalytics,
  resolveLiveOperatorName
} from './live-mode-helpers';

export interface Toast {
  id: string;
  title: string;
  description?: string;
  type: 'success' | 'info' | 'warning' | 'error';
}

interface AppContextType {
  // Navigation
  activeTab: ActiveNavTab;
  setActiveTab: (tab: ActiveNavTab) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean | ((prev: boolean) => boolean)) => void;

  // Search
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;

  // Sidekick Panel Visibility
  isSidekickOpen: boolean;
  setIsSidekickOpen: (open: boolean | ((prev: boolean) => boolean)) => void;

  // Auth & Backend Sync Status
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  isBackendSyncing: boolean;
  isSupabaseMode: boolean;
  importLocalDataToWorkspace: () => Promise<{
    importedCustomers: number;
    importedTasks: number;
    importedProducts: number;
    importedFAQs: number;
    error: Error | null;
  }>;

  // Profile & Workspace
  businessProfile: BusinessProfile;
  updateBusinessProfile: (profile: Partial<BusinessProfile>) => Promise<boolean>;

  // Customers
  customers: Customer[];
  selectedCustomerId: string | null;
  setSelectedCustomerId: (id: string | null) => void;
  addCustomer: (customer: Omit<Customer, 'id' | 'createdAt' | 'lastInteraction' | 'notes' | 'memory'>) => Promise<Customer | null>;
  updateCustomer: (id: string, customer: Partial<Customer>) => Promise<boolean>;
  deleteCustomer: (id: string) => Promise<boolean>;
  addCustomerNote: (customerId: string, noteText: string) => Promise<boolean>;

  // Conversations & Inbox
  conversations: Conversation[];
  activeConversationId: string;
  setActiveConversationId: (id: string) => void;
  sendMessage: (conversationId: string, text: string, sender?: 'human' | 'customer') => Promise<boolean>;
  generateAIReply: (conversationId: string, tone?: 'professional' | 'friendly' | 'concise') => Promise<string>;
  generateAIDraft: (conversationId: string, tone?: 'professional' | 'friendly' | 'concise') => Promise<AIDraftResponse | null>;
  markConversationStatus: (conversationId: string, status: ConversationStatus) => void;
  markConversationRead: (conversationId: string, unread: boolean) => void;
  toggleConversationPriority: (conversationId: string, priority: PriorityLevel) => void;

  // Tasks
  tasks: Task[];
  addTask: (task: Omit<Task, 'id' | 'createdAt'>) => Promise<Task | null>;
  updateTask: (id: string, updates: Partial<Task>) => Promise<boolean>;
  deleteTask: (id: string) => Promise<boolean>;
  toggleTaskStatus: (id: string) => Promise<boolean>;

  // Business Brain: Products
  products: Product[];
  addProduct: (product: Omit<Product, 'id'>) => Promise<Product | null>;
  updateProduct: (id: string, updates: Partial<Product>) => Promise<boolean>;
  deleteProduct: (id: string) => Promise<boolean>;

  // Business Brain: FAQs
  faqs: FAQ[];
  addFAQ: (faq: Omit<FAQ, 'id' | 'updatedAt'>) => Promise<FAQ | null>;
  updateFAQ: (id: string, updates: Partial<FAQ>) => Promise<boolean>;
  deleteFAQ: (id: string) => Promise<boolean>;

  // Business Brain: Policies
  policies: Policy[];
  updatePolicy: (id: string, content: string, summary: string) => Promise<boolean>;

  // Business Brain: Documents
  documents: DocumentItem[];
  addDocument: (name: string, size: string, type: string) => void;
  deleteDocument: (id: string) => void;

  // Business Brain: AI Instructions
  aiInstructions: AIInstructionConfig;
  updateAIInstructions: (instructions: Partial<AIInstructionConfig>) => Promise<boolean>;

  // Automations
  automations: AutomationRule[];
  toggleAutomation: (id: string) => Promise<boolean>;
  addAutomation: (rule: Omit<AutomationRule, 'id' | 'runsCount' | 'successRate' | 'recentLogs'>) => Promise<AutomationRule | null>;

  // Activity Feed & Notifications
  activities: ActivityItem[];
  notifications: NotificationItem[];
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;

  // AI Brief
  aiBrief: string;
  isGeneratingBrief: boolean;
  generateAIBrief: () => void;

  // Analytics
  analytics: typeof initialAnalytics;

  // Toasts
  toasts: Toast[];
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

function safeLoad<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch (err) {
    console.warn(`[YADAVA One Storage] Failed to load "${key}", using fallback:`, err);
    return fallback;
  }
}

function safeSave(key: string, data: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    console.warn(`[YADAVA One Storage] Failed to persist "${key}":`, err);
  }
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentWorkspace, user, session, isDemoMode, isConfigured } = useAuth();

  const [activeTab, setActiveTab] = useState<ActiveNavTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSidekickOpen, setIsSidekickOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isBackendSyncing, setIsBackendSyncing] = useState(false);

  // Load from localStorage safely ONLY in Demo Mode; Authenticated Mode starts clean (empty collections)
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>(() =>
    isDemoMode ? safeLoad('nexora_business_profile', initialBusinessProfile) : EMPTY_LIVE_BUSINESS_PROFILE
  );

  const [customers, setCustomers] = useState<Customer[]>(() =>
    isDemoMode ? safeLoad('nexora_customers', initialCustomers) : []
  );

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  const [conversations, setConversations] = useState<Conversation[]>(() =>
    isDemoMode ? safeLoad('nexora_conversations', initialConversations) : []
  );

  const [activeConversationId, setActiveConversationId] = useState<string>(() =>
    isDemoMode ? 'conv-1' : ''
  );

  const [tasks, setTasks] = useState<Task[]>(() =>
    isDemoMode ? safeLoad('nexora_tasks', initialTasks) : []
  );

  const [products, setProducts] = useState<Product[]>(() =>
    isDemoMode ? safeLoad('nexora_products', initialProducts) : []
  );

  const [faqs, setFaqs] = useState<FAQ[]>(() =>
    isDemoMode ? safeLoad('nexora_faqs', initialFAQs) : []
  );

  const [policies, setPolicies] = useState<Policy[]>(() =>
    isDemoMode ? safeLoad('nexora_policies', initialPolicies) : []
  );

  const [documents, setDocuments] = useState<DocumentItem[]>(() =>
    isDemoMode ? safeLoad('nexora_documents', initialDocuments) : []
  );

  const [aiInstructions, setAiInstructions] = useState<AIInstructionConfig>(() =>
    isDemoMode ? safeLoad('nexora_ai_instructions', initialAIInstructions) : EMPTY_LIVE_AI_INSTRUCTIONS
  );

  const [automations, setAutomations] = useState<AutomationRule[]>(() =>
    isDemoMode ? safeLoad('nexora_automations', initialAutomations) : []
  );

  const [activities, setActivities] = useState<ActivityItem[]>(() =>
    isDemoMode ? safeLoad('nexora_activities', initialActivities) : []
  );

  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    isDemoMode ? safeLoad('nexora_notifications', initialNotifications) : []
  );

  const [toasts, setToasts] = useState<Toast[]>([]);

  const [aiBrief, setAiBrief] = useState(() =>
    isDemoMode
      ? 'Your business received 24 enquiries today across WhatsApp, Phone, Web, and Social channels. 5 customers are showing strong buying intent. 3 follow-ups are overdue and 2 conversations need your urgent attention.'
      : ''
  );
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);
  const taskFieldLedgerRef = React.useRef<TaskFieldLedger>(new Map());
  const inFlightDeletePatchesRef = React.useRef<Map<string, Partial<Task>>>(new Map());
  const customerUpdateSeqRef = React.useRef<Map<string, number>>(new Map());
  const dataOriginModeRef = React.useRef<DataOriginMode>(isDemoMode ? 'demo' : 'authenticated');
  const prevIsDemoModeRef = React.useRef<boolean>(isDemoMode);
  const hydrationGuardRef = React.useRef<WorkspaceHydrationState>(
    createWorkspaceHydrationState(
      currentWorkspace?.id ?? null,
      Boolean(!isDemoMode && isConfigured && user)
    )
  );

  // Mode-transition guard: reset state on Auth <-> Demo transitions BEFORE demo persistence can run
  useEffect(() => {
    const prevIsDemo = prevIsDemoModeRef.current;
    if (prevIsDemo === isDemoMode) return;

    if (isDemoMode) {
      // Auth -> Demo: keep dataOriginMode='authenticated' until microtask restores clean demo state
      let cancelled = false;
      queueMicrotask(() => {
        if (cancelled) return;
        setBusinessProfile(safeLoad('nexora_business_profile', initialBusinessProfile));
        setCustomers(safeLoad('nexora_customers', initialCustomers));
        setSelectedCustomerId(null);
        setConversations(safeLoad('nexora_conversations', initialConversations));
        setActiveConversationId('conv-1');
        setTasks(safeLoad('nexora_tasks', initialTasks));
        setProducts(safeLoad('nexora_products', initialProducts));
        setFaqs(safeLoad('nexora_faqs', initialFAQs));
        setPolicies(safeLoad('nexora_policies', initialPolicies));
        setDocuments(safeLoad('nexora_documents', initialDocuments));
        setAiInstructions(safeLoad('nexora_ai_instructions', initialAIInstructions));
        setAutomations(safeLoad('nexora_automations', initialAutomations));
        setActivities(safeLoad('nexora_activities', initialActivities));
        setNotifications(safeLoad('nexora_notifications', initialNotifications));
        taskFieldLedgerRef.current.clear();
        inFlightDeletePatchesRef.current.clear();
        dataOriginModeRef.current = 'demo';
        prevIsDemoModeRef.current = true;
      });
      return () => {
        cancelled = true;
      };
    }

    // Demo -> Auth: immediately mark origin as 'authenticated' so demo localStorage is never overwritten
    dataOriginModeRef.current = 'authenticated';
    prevIsDemoModeRef.current = false;
    return undefined;
  }, [isDemoMode]);

  // Sync state to localStorage strictly in steady-state Demo Mode (never in Authenticated Mode or during Auth -> Demo transition)
  useEffect(() => {
    const isTransitioningToDemo = !prevIsDemoModeRef.current && isDemoMode;
    persistDemoEntries(
      {
        isDemoMode,
        previousIsDemoMode: prevIsDemoModeRef.current,
        isTransitioningToDemo,
        dataOriginMode: dataOriginModeRef.current
      },
      [
        ['nexora_business_profile', businessProfile],
        ['nexora_customers', customers],
        ['nexora_conversations', conversations],
        ['nexora_tasks', tasks],
        ['nexora_products', products],
        ['nexora_faqs', faqs],
        ['nexora_policies', policies],
        ['nexora_documents', documents],
        ['nexora_ai_instructions', aiInstructions],
        ['nexora_automations', automations]
      ],
      safeSave
    );
  }, [
    isDemoMode,
    businessProfile,
    customers,
    conversations,
    tasks,
    products,
    faqs,
    policies,
    documents,
    aiInstructions,
    automations
  ]);

  // Toast Helper
  const addToast = (toast: Omit<Toast, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const clearAuthenticatedWorkspaceState = useCallback(() => {
    setCustomers([]);
    setSelectedCustomerId(null);
    setConversations([]);
    setActiveConversationId('');
    setTasks([]);
    setProducts([]);
    setFaqs([]);
    setPolicies([]);
    setDocuments([]);
    setAutomations([]);
    setActivities([]);
    setNotifications([]);
    setAiBrief('');
    setAiInstructions(EMPTY_LIVE_AI_INSTRUCTIONS);
    setBusinessProfile(EMPTY_LIVE_BUSINESS_PROFILE);
    taskFieldLedgerRef.current.clear();
    inFlightDeletePatchesRef.current.clear();
    customerUpdateSeqRef.current.clear();
  }, []);

  // Remote Supabase Data Hydration when authenticated
  const loadRemoteDataForWorkspace = useCallback(async (wsId: string) => {
    const isAuthActive = Boolean(isConfigured && !isDemoMode && user);
    const requestId = beginWorkspaceHydrationRequest(hydrationGuardRef.current, wsId, isAuthActive);
    if (requestId === null) return;

    const isAuthorized = () =>
      isWorkspaceHydrationAuthorized(hydrationGuardRef.current, {
        requestId,
        workspaceId: wsId
      });

    setIsBackendSyncing(true);
    try {
      const settled = await Promise.allSettled([
        customerService.getCustomers(wsId),
        conversationService.getConversations(wsId),
        taskService.getTasks(wsId),
        businessBrainService.getProducts(wsId),
        businessBrainService.getFAQs(wsId),
        businessBrainService.getPolicies(wsId),
        businessBrainService.getDocuments(wsId),
        businessBrainService.getAIInstructions(wsId),
        workspaceService.getBusinessSettings(wsId),
        businessBrainService.getAutomations(wsId)
      ]);

      // Race protection: reject stale/invalidated responses before any state mutation or toast
      if (!isAuthorized()) return;

      const custRes = resolveRemoteCollection(unwrapSettledResult(settled[0]));
      const convRes = resolveRemoteCollection(unwrapSettledResult(settled[1]));
      const taskRes = resolveRemoteCollection(unwrapSettledResult(settled[2]));
      const prodRes = resolveRemoteCollection(unwrapSettledResult(settled[3]));
      const faqRes = resolveRemoteCollection(unwrapSettledResult(settled[4]));
      const polRes = resolveRemoteCollection(unwrapSettledResult(settled[5]));
      const docRes = resolveRemoteCollection(unwrapSettledResult(settled[6]));
      const aiRes = resolveRemoteSingleton(unwrapSettledResult(settled[7]));
      const profRes = resolveRemoteSingleton(unwrapSettledResult(settled[8]));
      const autoRes = resolveRemoteCollection(unwrapSettledResult(settled[9]));

      if (!isAuthorized()) return;

      if (custRes.ok && custRes.data !== null) setCustomers(custRes.data);
      if (convRes.ok && convRes.data !== null) {
        setConversations(convRes.data);
        setActiveConversationId(convRes.data[0]?.id || '');
      }
      if (taskRes.ok && taskRes.data !== null) setTasks(taskRes.data);
      if (prodRes.ok && prodRes.data !== null) setProducts(prodRes.data);
      if (faqRes.ok && faqRes.data !== null) setFaqs(faqRes.data);
      if (polRes.ok && polRes.data !== null) setPolicies(polRes.data);
      if (docRes.ok && docRes.data !== null) setDocuments(docRes.data);
      if (aiRes.ok && aiRes.data) setAiInstructions(aiRes.data);
      if (profRes.ok && profRes.data) setBusinessProfile(profRes.data);
      if (autoRes.ok && autoRes.data !== null) setAutomations(autoRes.data);

      const hasFailure =
        !custRes.ok || !convRes.ok || !taskRes.ok ||
        !prodRes.ok || !faqRes.ok || !polRes.ok ||
        !docRes.ok || !aiRes.ok || !profRes.ok || !autoRes.ok;

      if (hasFailure && isAuthorized()) {
        addToast({
          title: 'Workspace Sync Incomplete',
          description: 'Some workspace records could not be loaded. Please try refreshing.',
          type: 'error'
        });
      }
    } catch (err) {
      if (!isAuthorized()) return;
      console.warn('[YADAVA One Backend Sync] Error hydrating workspace records:', err);
      addToast({
        title: 'Workspace Sync Failed',
        description: 'Could not load workspace records from backend.',
        type: 'error'
      });
    } finally {
      if (isAuthorized()) {
        setIsBackendSyncing(false);
      }
    }
  }, [isConfigured, isDemoMode, user]);

  useEffect(() => {
    const isAuthActive = Boolean(currentWorkspace?.id && !isDemoMode && isConfigured && user);
    invalidateWorkspaceHydration(
      hydrationGuardRef.current,
      isAuthActive ? currentWorkspace!.id : null,
      isAuthActive
    );

    let isCancelled = false;
    if (isAuthActive && currentWorkspace?.id) {
      const targetWsId = currentWorkspace.id;
      queueMicrotask(async () => {
        if (!isCancelled) {
          clearAuthenticatedWorkspaceState();
          await loadRemoteDataForWorkspace(targetWsId);
        }
      });
    } else {
      queueMicrotask(() => {
        if (!isCancelled) {
          if (!isDemoMode) {
            clearAuthenticatedWorkspaceState();
          }
          setIsBackendSyncing(false);
        }
      });
    }
    return () => {
      isCancelled = true;
    };
  }, [currentWorkspace?.id, isDemoMode, isConfigured, user, clearAuthenticatedWorkspaceState, loadRemoteDataForWorkspace]);

  // Safe manual import of local records to active Supabase workspace
  const importLocalDataToWorkspace = async () => {
    if (!currentWorkspace?.id || isDemoMode || !isConfigured) {
      addToast({
        title: 'Import Not Available',
        description: 'Please sign in to a live workspace to import local records.',
        type: 'warning'
      });
      return {
        importedCustomers: 0,
        importedTasks: 0,
        importedProducts: 0,
        importedFAQs: 0,
        error: new Error('Workspace not authenticated')
      };
    }

    setIsBackendSyncing(true);
    const result = await syncService.importLocalDataToWorkspace(currentWorkspace.id);
    setIsBackendSyncing(false);

    if (result.error) {
      addToast({
        title: 'Import Failed',
        description: result.error.message,
        type: 'error'
      });
    } else {
      addToast({
        title: 'Local Records Synced',
        description: `Imported ${result.importedCustomers} customers, ${result.importedTasks} tasks, ${result.importedProducts} products.`,
        type: 'success'
      });
      await loadRemoteDataForWorkspace(currentWorkspace.id);
    }

    return result;
  };

  const updateBusinessProfile = async (updates: Partial<BusinessProfile>): Promise<boolean> => {
    if (isDemoMode) {
      setBusinessProfile((prev) => ({ ...prev, ...updates }));
      addToast({
        title: 'Profile Updated',
        description: 'Business brain identity has been updated.',
        type: 'success'
      });
      return true;
    }

    if (!isConfigured || !currentWorkspace?.id) {
      addToast({
        title: 'Profile Update Failed',
        description: 'Active authenticated workspace is required to save business settings.',
        type: 'error'
      });
      return false;
    }

    const { ok, result } = await runWithLivePersistence(true, () =>
      workspaceService.updateBusinessSettings(currentWorkspace.id, updates)
    );
    if (!ok) {
      addToast({
        title: 'Profile Update Failed',
        description: result?.error?.message || 'Could not save business settings to backend.',
        type: 'error'
      });
      return false;
    }

    setBusinessProfile((prev) => ({ ...prev, ...updates }));
    addToast({
      title: 'Profile Updated',
      description: 'Business brain identity has been updated.',
      type: 'success'
    });
    return true;
  };

  // Customer Actions
  const addCustomer = async (
    customerData: Omit<Customer, 'id' | 'createdAt' | 'lastInteraction' | 'notes' | 'memory'>
  ): Promise<Customer | null> => {
    if (isDemoMode) {
      const newCustomer: Customer = {
        ...customerData,
        id: `cust-${Date.now()}`,
        createdAt: new Date().toISOString().split('T')[0],
        lastInteraction: 'Just now',
        notes: [],
        memory: {
          preferences: ['Contact via ' + customerData.sourceChannel],
          productsInterested: [],
          previousQuestions: [],
          commitments: [],
          lastSummary: 'New customer record registered.',
          outstandingIssues: []
        }
      };
      setCustomers((prev) => [newCustomer, ...prev]);

      setActivities((prev) => [
        {
          id: `act-${Date.now()}`,
          type: 'enquiry',
          title: 'New Customer Added',
          description: `${newCustomer.name} was added to the workspace.`,
          timestamp: 'Just now',
          customerName: newCustomer.name,
          channel: newCustomer.sourceChannel
        },
        ...prev
      ]);

      addToast({
        title: 'Customer Created',
        description: `${newCustomer.name} added successfully.`,
        type: 'success'
      });

      return newCustomer;
    }

    const workspaceId = currentWorkspace?.id || '';
    if (!isConfigured || !session?.user || !workspaceId) {
      addToast({
        title: 'Authentication Required',
        description: 'Please sign in to an active workspace before creating customers.',
        type: 'error'
      });
      return null;
    }

    const { data: persistedCustomer, error } = await customerService.createCustomer(
      workspaceId,
      customerData
    );

    if (error || !persistedCustomer) {
      console.warn('Backend customer creation failed:', error?.message || 'Unknown error');
      addToast({
        title: 'Customer Creation Failed',
        description: 'Could not save customer to your workspace. Please try again.',
        type: 'error'
      });
      return null;
    }

    if (hydrationGuardRef.current.activeWorkspaceId !== workspaceId) {
      return null;
    }

    setCustomers((prev) => [persistedCustomer, ...prev]);
    setActivities((prev) => [
      {
        id: `act-${Date.now()}`,
        type: 'enquiry',
        title: 'New Customer Added',
        description: `${persistedCustomer.name} was added to the workspace.`,
        timestamp: 'Just now',
        customerName: persistedCustomer.name,
        channel: persistedCustomer.sourceChannel
      },
      ...prev
    ]);

    addToast({
      title: 'Customer Created',
      description: `${persistedCustomer.name} saved to workspace.`,
      type: 'success'
    });

    return persistedCustomer;
  };

  const updateCustomer = async (id: string, updates: Partial<Customer>): Promise<boolean> => {
    if (isDemoMode) {
      setCustomers((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...updates } : c))
      );

      addToast({
        title: 'Customer Updated',
        description: 'Customer record changes have been saved.',
        type: 'info'
      });
      return true;
    }

    const workspaceId = currentWorkspace?.id || '';
    if (!isConfigured || !session?.user || !workspaceId) {
      addToast({
        title: 'Authentication Required',
        description: 'Please sign in to an active workspace before updating customers.',
        type: 'error'
      });
      return false;
    }

    const nextSeq = (customerUpdateSeqRef.current.get(id) ?? 0) + 1;
    customerUpdateSeqRef.current.set(id, nextSeq);

    const { data: persistedCustomer, error } = await customerService.updateCustomer(
      workspaceId,
      id,
      updates
    );

    if (error || !persistedCustomer) {
      console.warn('Backend customer update failed:', error?.message || 'Unknown error');
      addToast({
        title: 'Customer Update Failed',
        description: 'Could not save customer changes. Existing record was preserved.',
        type: 'error'
      });
      return false;
    }

    if (
      hydrationGuardRef.current.activeWorkspaceId !== workspaceId ||
      customerUpdateSeqRef.current.get(id) !== nextSeq
    ) {
      return false;
    }

    setCustomers((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...persistedCustomer,
              notes: c.notes
            }
          : c
      )
    );

    addToast({
      title: 'Customer Updated',
      description: 'Customer record changes have been saved.',
      type: 'info'
    });
    return true;
  };

  const deleteCustomer = async (id: string): Promise<boolean> => {
    const target = customers.find((c) => c.id === id);

    if (isDemoMode) {
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      if (selectedCustomerId === id) {
        setSelectedCustomerId(null);
      }

      addToast({
        title: 'Customer Deleted',
        description: target ? `${target.name} was removed.` : 'Customer record deleted.',
        type: 'warning'
      });
      return true;
    }

    const workspaceId = currentWorkspace?.id || '';
    if (!isConfigured || !session?.user || !workspaceId) {
      addToast({
        title: 'Authentication Required',
        description: 'Please sign in to an active workspace before deleting customers.',
        type: 'error'
      });
      return false;
    }

    const { error } = await customerService.deleteCustomer(workspaceId, id);
    if (error) {
      console.warn('Backend customer delete failed:', error.message);
      addToast({
        title: 'Customer Delete Failed',
        description: 'Could not delete customer from workspace. Please try again.',
        type: 'error'
      });
      return false;
    }

    if (hydrationGuardRef.current.activeWorkspaceId !== workspaceId) {
      return false;
    }

    setCustomers((prev) => prev.filter((c) => c.id !== id));
    if (selectedCustomerId === id) {
      setSelectedCustomerId(null);
    }

    addToast({
      title: 'Customer Deleted',
      description: target ? `${target.name} was removed.` : 'Customer record deleted.',
      type: 'warning'
    });
    return true;
  };

  const addCustomerNote = async (customerId: string, noteText: string): Promise<boolean> => {
    const trimmed = noteText.trim();
    if (!trimmed) return false;

    const tempId = `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const operatorName = resolveLiveOperatorName({ isDemoMode, user }) || 'Team Member';
    const newNote = {
      id: tempId,
      author: operatorName,
      text: trimmed,
      createdAt: 'Just now'
    };

    setCustomers((prev) =>
      prev.map((c) =>
        c.id === customerId
          ? { ...c, notes: [newNote, ...c.notes] }
          : c
      )
    );

    const isLive = Boolean(!isDemoMode && isConfigured && currentWorkspace?.id);
    const workspaceId = currentWorkspace?.id || '';
    const { ok, result } = await runWithLivePersistence(isLive, () =>
      customerService.addCustomerNote(
        workspaceId,
        customerId,
        newNote.author,
        newNote.text
      )
    );

    if (!ok || (isLive && !result?.data)) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === customerId
            ? { ...c, notes: c.notes.filter((n) => n.id !== tempId) }
            : c
        )
      );
      addToast({
        title: 'Note Save Failed',
        description: 'Could not save customer note. Your draft is preserved—please try again.',
        type: 'error'
      });
      return false;
    }

    if (isLive && result?.data) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === customerId
            ? {
              ...c,
              notes: c.notes.map((n) => (n.id === tempId ? result.data! : n))
            }
            : c
        )
      );
    }

    addToast({
      title: 'Note Added',
      description: 'Internal customer note recorded.',
      type: 'success'
    });
    return true;
  };

  // Conversations & Messaging
  const sendMessage = async (
    conversationId: string,
    text: string,
    sender: 'human' | 'customer' = 'human'
  ): Promise<boolean> => {
    const trimmedText = text.trim();
    if (!trimmedText) return false;

    const targetConv = conversations.find((c) => c.id === conversationId);
    const previousConvMeta = targetConv
      ? {
        status: targetConv.status,
        unread: targetConv.unread,
        lastMessageText: targetConv.lastMessageText,
        lastMessageTimestamp: targetConv.lastMessageTimestamp
      }
      : undefined;

    const tempId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newMessage: Message = {
      id: tempId,
      conversationId,
      sender,
      senderName:
        sender === 'human'
          ? resolveLiveOperatorName({ isDemoMode, user }) || 'Team Member'
          : 'Customer',
      text: trimmedText,
      timestamp: 'Just now',
      channel: targetConv?.channel || 'web'
    };

    setConversations((prev) => appendOptimisticMessage(prev, conversationId, newMessage, sender));

    const isLive = Boolean(!isDemoMode && isConfigured && currentWorkspace?.id);
    const workspaceId = currentWorkspace?.id || '';
    const { ok, result } = await runWithLivePersistence(isLive, () =>
      conversationService.sendMessage(workspaceId, conversationId, {
        sender: newMessage.sender,
        senderName: newMessage.senderName,
        text: newMessage.text,
        timestamp: new Date().toISOString(),
        channel: newMessage.channel
      })
    );

    if (!ok || (isLive && !result?.data)) {
      setConversations((prev) => rollbackFailedMessage(prev, conversationId, tempId, previousConvMeta));
      addToast({
        title: 'Message Delivery Failed',
        description: 'Could not save message. Your draft is preserved—please try again.',
        type: 'error'
      });
      return false;
    }

    if (isLive && result?.data) {
      setConversations((prev) => reconcilePersistedMessage(prev, conversationId, tempId, result.data!));
    }

    // Add activity
    setActivities((prev) => [
      {
        id: `act-${Date.now()}`,
        type: 'message',
        title: sender === 'human' ? 'Message Sent' : 'Message Received',
        description: trimmedText.slice(0, 70) + (trimmedText.length > 70 ? '...' : ''),
        timestamp: 'Just now'

      },
      ...prev
    ]);

    return true;
  };

  const generateAIDraft = async (
    conversationId: string,
    tone: 'professional' | 'friendly' | 'concise' = 'professional'
  ): Promise<AIDraftResponse | null> => {
    const conv = conversations.find((c) => c.id === conversationId);
    if (!conv) return null;

    const cust = customers.find((c) => c.id === conv.customerId);
    const allMessages = conv.messages || [];
    const customerMsgs = allMessages.filter((m) => m.sender === 'customer');
    const triggerMsg = customerMsgs[customerMsgs.length - 1];
    const lastMsg = allMessages[allMessages.length - 1];

    // Priority 5: Accurately detect if human/agent already responded to the latest customer message
    const lastCustomerIndex = allMessages.map((m) => m.sender).lastIndexOf('customer');
    const isFollowUpToAgentReply = Boolean(
      customerMsgs.length > 0 &&
      lastCustomerIndex !== -1 &&
      lastCustomerIndex < allMessages.length - 1 &&
      (lastMsg?.sender === 'human' || lastMsg?.sender === 'ai')
    );

    const recentMessages = allMessages.slice(-10).map((m) => ({
      sender: m.sender,
      senderName: m.senderName,
      text: m.text,
      timestamp: m.timestamp
    }));

    const knowledgeContext: GroundedKnowledgeContext = {
      products,
      faqs,
      policies,
      businessProfile,
      aiInstructions
    };

    if (!isDemoMode) {
      if (!isConfigured || !session?.user || !currentWorkspace?.id) {
        addToast({
          title: 'Live AI Unavailable',
          description: 'Please sign in to an active workspace to generate Live AI drafts.',
          type: 'error'
        });
        return null;
      }

      try {
        return await aiBrainService.generateLiveDraft({
          workspaceId: currentWorkspace.id,
          conversationId: conv.id,
          requestedTone: tone,
          latestCustomerMessage: triggerMsg?.text || '',
          products,
          faqs,
          policies,
        });
      } catch (err) {
        const message =
          err instanceof LiveAIDraftError
            ? err.message
            : 'Unable to generate a live AI draft right now. Please try again.';
        addToast({
          title: 'Live AI Draft Failed',
          description: message,
          type: 'error'
        });
        return null;
      }
    }

    const activeWorkspaceId = CANONICAL_DEMO_WORKSPACE_ID;

    const draftRequest: AIDraftRequest = {
      workspaceId: activeWorkspaceId,
      conversationId: conv.id,
      customerId: cust?.id || conv.customerId,
      customerName: cust?.name || conv.customerName,
      triggerMessageId: triggerMsg?.id,
      channel: conv.channel,
      requestedTone: tone,
      recentMessages,
      customerMemory: cust?.memory,
      knowledgeContext,
      isFollowUpToAgentReply
    };

    try {
      const response = await aiBrainService.generateDraft(draftRequest);
      return response;
    } catch (err) {
      console.error('Failed to generate AI draft:', err);
      addToast({
        title: 'AI Draft Generation Failed',
        description: 'An unexpected error occurred while evaluating workspace context.',
        type: 'error'
      });
      return null;
    }
  };

  const generateAIReply = async (
    conversationId: string,
    tone: 'professional' | 'friendly' | 'concise' = 'professional'
  ): Promise<string> => {
    const result = await generateAIDraft(conversationId, tone);
    return result?.replyText || '';
  };

  const markConversationStatus = (conversationId: string, status: ConversationStatus) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, status } : c))
    );

    if (!isDemoMode && isConfigured && currentWorkspace?.id) {
      conversationService.updateConversationStatus(currentWorkspace.id, conversationId, status).catch(err => {
        console.warn('Backend conversation status update failed:', err);
      });
    }

    addToast({
      title: 'Status Updated',
      description: `Conversation marked as ${status.replace('_', ' ')}.`,
      type: 'info'
    });
  };

  const markConversationRead = (conversationId: string, unread: boolean) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, unread } : c))
    );

    if (!isDemoMode && isConfigured && currentWorkspace?.id) {
      conversationService.markConversationRead(currentWorkspace.id, conversationId, unread).catch(err => {
        console.warn('Backend mark read update failed:', err);
      });
    }
  };

  const toggleConversationPriority = (conversationId: string, priority: PriorityLevel) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, priority } : c))
    );

    if (!isDemoMode && isConfigured && currentWorkspace?.id) {
      conversationService.toggleConversationPriority(currentWorkspace.id, conversationId, priority).catch(err => {
        console.warn('Backend priority update failed:', err);
      });
    }

    addToast({
      title: 'Priority Changed',
      description: `Conversation marked as ${priority} priority.`,
      type: 'info'
    });
  };

  // Tasks CRUD
  const addTask = async (taskData: Omit<Task, 'id' | 'createdAt'>): Promise<Task | null> => {
    const tempId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newTask: Task = {
      ...taskData,
      id: tempId,
      createdAt: new Date().toISOString().split('T')[0]
    };
    setTasks((prev) => [newTask, ...prev]);

    const isLive = Boolean(!isDemoMode && isConfigured && currentWorkspace?.id);
    const workspaceId = currentWorkspace?.id || '';
    const { ok, result } = await runWithLivePersistence(isLive, () =>
      taskService.createTask(workspaceId, taskData)
    );

    if (!ok || (isLive && !result?.data)) {
      setTasks((prev) => rollbackCreatedTask(prev, tempId));
      addToast({
        title: 'Task Creation Failed',
        description: 'Could not save task to workspace. Please try again.',
        type: 'error'
      });
      return null;
    }

    const finalTask = isLive && result?.data ? result.data : newTask;
    if (isLive && result?.data) {
      setTasks((prev) => reconcileCreatedTask(prev, tempId, result.data!));
    }

    addToast({
      title: 'Task Created',
      description: `${finalTask.title} has been scheduled.`,
      type: 'success'
    });

    return finalTask;
  };

  const updateTask = async (id: string, updates: Partial<Task>): Promise<boolean> => {
    const existing = tasks.find((t) => t.id === id);
    const capturedVersions = beginTaskFieldMutations(
      taskFieldLedgerRef.current,
      id,
      existing,
      updates
    );
    setTasks((prev) => applyTaskPatch(prev, id, updates));

    const isLive = Boolean(!isDemoMode && isConfigured && currentWorkspace?.id);
    const workspaceId = currentWorkspace?.id || '';
    const { ok } = await runWithLivePersistence(isLive, () =>
      taskService.updateTask(workspaceId, id, updates)
    );

    const reconcilePatch = settleTaskFieldMutations(
      taskFieldLedgerRef.current,
      id,
      updates,
      capturedVersions,
      ok
    );
    if (existing && Object.keys(reconcilePatch).length > 0) {
      setTasks((prev) => applyTaskPatch(prev, id, reconcilePatch));
    }

    if (!ok) {
      addToast({
        title: 'Task Update Failed',
        description: 'Could not save task changes. Previous values restored.',
        type: 'error'
      });
      return false;
    }

    const inFlightDeletePatch = inFlightDeletePatchesRef.current.get(id);
    if (inFlightDeletePatch) {
      inFlightDeletePatchesRef.current.set(id, { ...inFlightDeletePatch, ...updates });
    }

    addToast({
      title: 'Task Updated',
      description: 'Task details updated.',
      type: 'info'
    });
    return true;
  };

  const deleteTask = async (id: string): Promise<boolean> => {
    const originalIndex = tasks.findIndex((t) => t.id === id);
    const deletedTask = originalIndex >= 0 ? tasks[originalIndex] : undefined;

    inFlightDeletePatchesRef.current.set(id, {});
    setTasks((prev) => prev.filter((t) => t.id !== id));

    const isLive = Boolean(!isDemoMode && isConfigured && currentWorkspace?.id);
    const workspaceId = currentWorkspace?.id || '';
    const { ok } = await runWithLivePersistence(isLive, () =>
      taskService.deleteTask(workspaceId, id)
    );

    const concurrentPatch = inFlightDeletePatchesRef.current.get(id);
    inFlightDeletePatchesRef.current.delete(id);

    if (!ok) {
      if (deletedTask) {
        setTasks((prev) => restoreDeletedTask(prev, deletedTask, originalIndex, concurrentPatch));
      }
      addToast({
        title: 'Task Deletion Failed',
        description: 'Could not remove task from workspace. Task restored.',
        type: 'error'
      });
      return false;
    }

    addToast({
      title: 'Task Removed',
      description: 'Task item removed from board.',
      type: 'warning'
    });
    return true;
  };

  const toggleTaskStatus = async (id: string): Promise<boolean> => {
    const existing = tasks.find((t) => t.id === id);
    if (!existing) return false;
    const nextStatus: TaskStatus = existing.status === 'completed' ? 'pending' : 'completed';
    const updates: Partial<Task> = { status: nextStatus };

    const capturedVersions = beginTaskFieldMutations(
      taskFieldLedgerRef.current,
      id,
      existing,
      updates
    );
    setTasks((prev) => applyTaskPatch(prev, id, updates));

    const isLive = Boolean(!isDemoMode && isConfigured && currentWorkspace?.id);
    const workspaceId = currentWorkspace?.id || '';
    const { ok } = await runWithLivePersistence(isLive, () =>
      taskService.updateTask(workspaceId, id, updates)
    );

    const reconcilePatch = settleTaskFieldMutations(
      taskFieldLedgerRef.current,
      id,
      updates,
      capturedVersions,
      ok
    );
    if (Object.keys(reconcilePatch).length > 0) {
      setTasks((prev) => applyTaskPatch(prev, id, reconcilePatch));
    }

    if (!ok) {
      addToast({
        title: 'Task Update Failed',
        description: 'Could not update task status. Previous status restored.',
        type: 'error'
      });
      return false;
    }

    const inFlightDeletePatch = inFlightDeletePatchesRef.current.get(id);
    if (inFlightDeletePatch) {
      inFlightDeletePatchesRef.current.set(id, { ...inFlightDeletePatch, status: nextStatus });
    }

    addToast({
      title: 'Task Status Updated',
      description: `Task marked as ${nextStatus}.`,
      type: 'success'
    });
    return true;
  };

  // Products CRUD
  const addProduct = async (prodData: Omit<Product, 'id'>): Promise<Product | null> => {
    if (isDemoMode) {
      const newProd: Product = {
        ...prodData,
        id: `prod-${Date.now()}`
      };
      setProducts((prev) => [newProd, ...prev]);
      addToast({
        title: 'Product Added',
        description: `${newProd.name} is now available in knowledge base.`,
        type: 'success'
      });
      return newProd;
    }

    if (!isConfigured || !currentWorkspace?.id) {
      addToast({
        title: 'Failed to Add Product',
        description: 'Active authenticated workspace is required to create a product.',
        type: 'error'
      });
      return null;
    }

    const { ok, result } = await runWithLivePersistence(true, () =>
      businessBrainService.createProduct(currentWorkspace.id, prodData)
    );
    if (!ok || !result?.data) {
      addToast({
        title: 'Failed to Add Product',
        description: result?.error?.message || 'Could not save product to backend.',
        type: 'error'
      });
      return null;
    }

    const persistedProd = result.data;
    setProducts((prev) => [persistedProd, ...prev]);
    addToast({
      title: 'Product Added',
      description: `${persistedProd.name} is now available in knowledge base.`,
      type: 'success'
    });
    return persistedProd;
  };

  const updateProduct = async (id: string, updates: Partial<Product>): Promise<boolean> => {
    if (isDemoMode) {
      setProducts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...updates } : p))
      );
      addToast({
        title: 'Product Updated',
        description: 'Product specifications updated.',
        type: 'info'
      });
      return true;
    }

    if (!isConfigured || !currentWorkspace?.id) {
      addToast({
        title: 'Failed to Update Product',
        description: 'Active authenticated workspace is required to update a product.',
        type: 'error'
      });
      return false;
    }

    const { ok, result } = await runWithLivePersistence(true, () =>
      businessBrainService.updateProduct(currentWorkspace.id, id, updates)
    );
    if (!ok) {
      addToast({
        title: 'Failed to Update Product',
        description: result?.error?.message || 'Could not update product in backend.',
        type: 'error'
      });
      return false;
    }

    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...updates } : p))
    );
    addToast({
      title: 'Product Updated',
      description: 'Product specifications updated.',
      type: 'info'
    });
    return true;
  };

  const deleteProduct = async (id: string): Promise<boolean> => {
    if (isDemoMode) {
      setProducts((prev) => prev.filter((p) => p.id !== id));
      addToast({
        title: 'Product Removed',
        description: 'Item removed from catalog.',
        type: 'warning'
      });
      return true;
    }

    if (!isConfigured || !currentWorkspace?.id) {
      addToast({
        title: 'Failed to Delete Product',
        description: 'Active authenticated workspace is required to delete a product.',
        type: 'error'
      });
      return false;
    }

    const { ok, result } = await runWithLivePersistence(true, () =>
      businessBrainService.deleteProduct(currentWorkspace.id, id)
    );
    if (!ok) {
      addToast({
        title: 'Failed to Delete Product',
        description: result?.error?.message || 'Could not delete product from backend.',
        type: 'error'
      });
      return false;
    }

    setProducts((prev) => prev.filter((p) => p.id !== id));
    addToast({
      title: 'Product Removed',
      description: 'Item removed from catalog.',
      type: 'warning'
    });
    return true;
  };

  // FAQs CRUD
  const addFAQ = async (faqData: Omit<FAQ, 'id' | 'updatedAt'>): Promise<FAQ | null> => {
    if (isDemoMode) {
      const newFAQ: FAQ = {
        ...faqData,
        id: `faq-${Date.now()}`,
        updatedAt: new Date().toISOString().split('T')[0]
      };
      setFaqs((prev) => [newFAQ, ...prev]);
      addToast({
        title: 'FAQ Added',
        description: 'Knowledge base answer indexed.',
        type: 'success'
      });
      return newFAQ;
    }

    if (!isConfigured || !currentWorkspace?.id) {
      addToast({
        title: 'Failed to Add FAQ',
        description: 'Active authenticated workspace is required to create an FAQ.',
        type: 'error'
      });
      return null;
    }

    const { ok, result } = await runWithLivePersistence(true, () =>
      businessBrainService.createFAQ(currentWorkspace.id, faqData)
    );
    if (!ok || !result?.data) {
      addToast({
        title: 'Failed to Add FAQ',
        description: result?.error?.message || 'Could not save FAQ to backend.',
        type: 'error'
      });
      return null;
    }

    const persistedFAQ = result.data;
    setFaqs((prev) => [persistedFAQ, ...prev]);
    addToast({
      title: 'FAQ Added',
      description: 'Knowledge base answer indexed.',
      type: 'success'
    });
    return persistedFAQ;
  };

  const updateFAQ = async (id: string, updates: Partial<FAQ>): Promise<boolean> => {
    if (isDemoMode) {
      setFaqs((prev) =>
        prev.map((f) =>
          f.id === id
            ? { ...f, ...updates, updatedAt: new Date().toISOString().split('T')[0] }
            : f
        )
      );
      addToast({
        title: 'FAQ Updated',
        description: 'Knowledge base answer updated.',
        type: 'info'
      });
      return true;
    }

    if (!isConfigured || !currentWorkspace?.id) {
      addToast({
        title: 'Failed to Update FAQ',
        description: 'Active authenticated workspace is required to update an FAQ.',
        type: 'error'
      });
      return false;
    }

    const { ok, result } = await runWithLivePersistence(true, () =>
      businessBrainService.updateFAQ(currentWorkspace.id, id, updates)
    );
    if (!ok) {
      addToast({
        title: 'Failed to Update FAQ',
        description: result?.error?.message || 'Could not update FAQ in backend.',
        type: 'error'
      });
      return false;
    }

    setFaqs((prev) =>
      prev.map((f) =>
        f.id === id
          ? { ...f, ...updates, updatedAt: new Date().toISOString().split('T')[0] }
          : f
      )
    );
    addToast({
      title: 'FAQ Updated',
      description: 'Knowledge base answer updated.',
      type: 'info'
    });
    return true;
  };

  const deleteFAQ = async (id: string): Promise<boolean> => {
    if (isDemoMode) {
      setFaqs((prev) => prev.filter((f) => f.id !== id));
      addToast({
        title: 'FAQ Deleted',
        description: 'Knowledge base entry removed.',
        type: 'warning'
      });
      return true;
    }

    if (!isConfigured || !currentWorkspace?.id) {
      addToast({
        title: 'Failed to Delete FAQ',
        description: 'Active authenticated workspace is required to delete an FAQ.',
        type: 'error'
      });
      return false;
    }

    const { ok, result } = await runWithLivePersistence(true, () =>
      businessBrainService.deleteFAQ(currentWorkspace.id, id)
    );
    if (!ok) {
      addToast({
        title: 'Failed to Delete FAQ',
        description: result?.error?.message || 'Could not delete FAQ from backend.',
        type: 'error'
      });
      return false;
    }

    setFaqs((prev) => prev.filter((f) => f.id !== id));
    addToast({
      title: 'FAQ Deleted',
      description: 'Knowledge base entry removed.',
      type: 'warning'
    });
    return true;
  };

  // Policies
  const updatePolicy = async (id: string, content: string, summary: string): Promise<boolean> => {
    if (isDemoMode) {
      setPolicies((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
              ...p,
              content,
              summary,
              lastUpdated: new Date().toISOString().split('T')[0]
            }
            : p
        )
      );
      addToast({
        title: 'Policy Updated',
        description: 'Business policy guidelines saved.',
        type: 'success'
      });
      return true;
    }

    if (!isConfigured || !currentWorkspace?.id) {
      addToast({
        title: 'Failed to Update Policy',
        description: 'Active authenticated workspace is required to update a policy.',
        type: 'error'
      });
      return false;
    }

    const { ok, result } = await runWithLivePersistence(true, () =>
      businessBrainService.updatePolicy(currentWorkspace.id, id, content, summary)
    );
    if (!ok) {
      addToast({
        title: 'Failed to Update Policy',
        description: result?.error?.message || 'Could not save policy to backend.',
        type: 'error'
      });
      return false;
    }

    setPolicies((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
            ...p,
            content,
            summary,
            lastUpdated: new Date().toISOString().split('T')[0]
          }
          : p
      )
    );
    addToast({
      title: 'Policy Updated',
      description: 'Business policy guidelines saved.',
      type: 'success'
    });
    return true;
  };

  // Documents
  const addDocument = (name: string, size: string, type: string) => {
    if (!isDemoMode) {
      addToast({
        title: 'Document Upload Not Enabled',
        description: 'Live file storage and vector indexing are not yet configured for this workspace.',
        type: 'info'
      });
      return;
    }

    const newDoc: DocumentItem = {
      id: `doc-${Date.now()}`,
      name,
      size,
      type,
      uploadDate: new Date().toISOString().split('T')[0],
      status: 'processed',
      vectorChunks: Math.floor(Math.random() * 20) + 12
    };
    setDocuments((prev) => [newDoc, ...prev]);

    addToast({
      title: 'Document Processed',
      description: `${name} indexed into Business Brain vector store.`,
      type: 'success'
    });
  };

  const deleteDocument = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));

    if (!isDemoMode && isConfigured && currentWorkspace?.id) {
      businessBrainService.deleteDocument(currentWorkspace.id, id).catch(err => {
        console.warn('Backend document delete failed:', err);
      });
    }

    addToast({
      title: 'Document Removed',
      description: 'File detached from knowledge core.',
      type: 'warning'
    });
  };

  // AI Instructions
  const updateAIInstructions = async (instructions: Partial<AIInstructionConfig>): Promise<boolean> => {
    if (isDemoMode) {
      setAiInstructions((prev) => ({ ...prev, ...instructions }));
      addToast({
        title: 'AI Rules Saved',
        description: 'System prompt instructions updated.',
        type: 'success'
      });
      return true;
    }

    if (!isConfigured || !currentWorkspace?.id) {
      addToast({
        title: 'Failed to Save AI Rules',
        description: 'Active authenticated workspace is required to save AI instructions.',
        type: 'error'
      });
      return false;
    }

    const { ok, result } = await runWithLivePersistence(true, () =>
      businessBrainService.updateAIInstructions(currentWorkspace.id, instructions)
    );
    if (!ok) {
      addToast({
        title: 'Failed to Save AI Rules',
        description: result?.error?.message || 'Could not save AI instructions to backend.',
        type: 'error'
      });
      return false;
    }

    setAiInstructions((prev) => ({ ...prev, ...instructions }));
    addToast({
      title: 'AI Rules Saved',
      description: 'System prompt instructions updated.',
      type: 'success'
    });
    return true;
  };

  // Automations
  const toggleAutomation = async (id: string): Promise<boolean> => {
    const target = automations.find((a) => a.id === id);
    if (!target) return false;
    const nextStatus: 'active' | 'paused' = target.status === 'active' ? 'paused' : 'active';

    if (isDemoMode) {
      setAutomations((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status: nextStatus } : a))
      );
      addToast({
        title: 'Automation Updated',
        description: `Workflow status set to ${nextStatus}.`,
        type: 'info'
      });
      return true;
    }

    if (!isConfigured || !currentWorkspace?.id) {
      addToast({
        title: 'Automation Update Failed',
        description: 'Active authenticated workspace is required to update automations.',
        type: 'error'
      });
      return false;
    }

    const { ok, result } = await runWithLivePersistence(true, () =>
      businessBrainService.toggleAutomation(currentWorkspace.id, id, nextStatus)
    );
    if (!ok) {
      addToast({
        title: 'Automation Update Failed',
        description: result?.error?.message || 'Could not update automation status in backend.',
        type: 'error'
      });
      return false;
    }

    setAutomations((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: nextStatus } : a))
    );
    addToast({
      title: 'Automation Updated',
      description: `Workflow status set to ${nextStatus}.`,
      type: 'info'
    });
    return true;
  };

  const addAutomation = async (
    ruleData: Omit<AutomationRule, 'id' | 'runsCount' | 'successRate' | 'recentLogs'>
  ): Promise<AutomationRule | null> => {
    if (!isDemoMode) {
      addToast({
        title: 'Automation Creation Unavailable',
        description: 'Creating new automation rules in Live mode is not yet supported.',
        type: 'info'
      });
      return null;
    }

    const newRule: AutomationRule = {
      ...ruleData,
      id: `auto-${Date.now()}`,
      runsCount: 0,
      successRate: 100,
      recentLogs: []
    };
    setAutomations((prev) => [newRule, ...prev]);
    addToast({
      title: 'Automation Created',
      description: `${newRule.name} is now active.`,
      type: 'success'
    });
    return newRule;
  };

  // Notifications
  const markNotificationAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const markAllNotificationsAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    addToast({
      title: 'Notifications Cleared',
      description: 'All items marked as read.',
      type: 'info'
    });
  };

  // AI Brief
  const generateAIBrief = () => {
    const activeCusts = customers.filter((c) => c.status === 'active').length;
    const highIntent = customers.filter((c) => c.intent === 'high').length;
    const pendingFollowups = tasks.filter((t) => t.status === 'pending').length;
    const unreadConvs = conversations.filter((c) => c.unread).length;

    if (!isDemoMode) {
      if (customers.length === 0 && conversations.length === 0 && tasks.length === 0) {
        setAiBrief('');
        addToast({
          title: 'No Workspace Activity Yet',
          description: 'Add customers, conversations, or tasks to generate a live operational summary.',
          type: 'info'
        });
        return;
      }

      setAiBrief(
        `Live workspace summary: ${activeCusts} active clients, ${highIntent} high-intent leads, ${pendingFollowups} pending follow-ups, and ${unreadConvs} unread conversations.`
      );
      addToast({
        title: 'Summary Updated',
        description: 'Workspace metrics refreshed from current records.',
        type: 'success'
      });
      return;
    }

    setIsGeneratingBrief(true);
    setTimeout(() => {
      const dynamicBrief = `Your business has ${activeCusts} active clients and ${highIntent} high-intent prospective buyers. There are ${pendingFollowups} pending commitments awaiting team review, and ${unreadConvs} unread customer inquiries across channels.`;

      setAiBrief(dynamicBrief);
      setIsGeneratingBrief(false);
      addToast({
        title: 'Executive Brief Refreshed',
        description: 'AI synthesized the latest business operational status.',
        type: 'success'
      });
    }, 1200);
  };

  return (
    <AppContext.Provider
      value={{
        activeTab,
        setActiveTab,
        sidebarCollapsed,
        setSidebarCollapsed,
        searchQuery,
        setSearchQuery,
        isSearchOpen,
        setIsSearchOpen,
        isSidekickOpen,
        setIsSidekickOpen,
        isAuthModalOpen,
        setIsAuthModalOpen,
        isBackendSyncing,
        isSupabaseMode: Boolean(!isDemoMode && isConfigured && session?.user && currentWorkspace?.id),
        importLocalDataToWorkspace,
        businessProfile,
        updateBusinessProfile,
        customers,
        selectedCustomerId,
        setSelectedCustomerId,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        addCustomerNote,
        conversations,
        activeConversationId,
        setActiveConversationId,
        sendMessage,
        generateAIReply,
        generateAIDraft,
        markConversationStatus,
        markConversationRead,
        toggleConversationPriority,
        tasks,
        addTask,
        updateTask,
        deleteTask,
        toggleTaskStatus,
        products,
        addProduct,
        updateProduct,
        deleteProduct,
        faqs,
        addFAQ,
        updateFAQ,
        deleteFAQ,
        policies,
        updatePolicy,
        documents,
        addDocument,
        deleteDocument,
        aiInstructions,
        updateAIInstructions,
        automations,
        toggleAutomation,
        addAutomation,
        activities,
        notifications,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        aiBrief,
        isGeneratingBrief,
        generateAIBrief,
        analytics: isDemoMode
          ? initialAnalytics
          : computeLiveAnalytics({ customers, conversations, tasks }),
        toasts,
        addToast,
        removeToast
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
