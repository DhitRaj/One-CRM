import React, { createContext, useContext, useState, useEffect } from 'react';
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
  CustomerStatus,
  TaskStatus,
  Channel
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

  // Profile & Workspace
  businessProfile: BusinessProfile;
  updateBusinessProfile: (profile: Partial<BusinessProfile>) => void;

  // Customers
  customers: Customer[];
  selectedCustomerId: string | null;
  setSelectedCustomerId: (id: string | null) => void;
  addCustomer: (customer: Omit<Customer, 'id' | 'createdAt' | 'lastInteraction' | 'notes' | 'memory'>) => Customer;
  updateCustomer: (id: string, customer: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;
  addCustomerNote: (customerId: string, noteText: string) => void;

  // Conversations & Inbox
  conversations: Conversation[];
  activeConversationId: string;
  setActiveConversationId: (id: string) => void;
  sendMessage: (conversationId: string, text: string, sender?: 'human' | 'customer') => void;
  generateAIReply: (conversationId: string, tone?: 'professional' | 'friendly' | 'concise') => Promise<string>;
  markConversationStatus: (conversationId: string, status: ConversationStatus) => void;
  markConversationRead: (conversationId: string, unread: boolean) => void;
  toggleConversationPriority: (conversationId: string, priority: PriorityLevel) => void;

  // Tasks
  tasks: Task[];
  addTask: (task: Omit<Task, 'id' | 'createdAt'>) => Task;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  toggleTaskStatus: (id: string) => void;

  // Business Brain: Products
  products: Product[];
  addProduct: (product: Omit<Product, 'id'>) => void;
  updateProduct: (id: string, updates: Partial<Product>) => void;
  deleteProduct: (id: string) => void;

  // Business Brain: FAQs
  faqs: FAQ[];
  addFAQ: (faq: Omit<FAQ, 'id' | 'updatedAt'>) => void;
  updateFAQ: (id: string, updates: Partial<FAQ>) => void;
  deleteFAQ: (id: string) => void;

  // Business Brain: Policies
  policies: Policy[];
  updatePolicy: (id: string, content: string, summary: string) => void;

  // Business Brain: Documents
  documents: DocumentItem[];
  addDocument: (name: string, size: string, type: string) => void;
  deleteDocument: (id: string) => void;

  // Business Brain: AI Instructions
  aiInstructions: AIInstructionConfig;
  updateAIInstructions: (instructions: Partial<AIInstructionConfig>) => void;

  // Automations
  automations: AutomationRule[];
  toggleAutomation: (id: string) => void;
  addAutomation: (rule: Omit<AutomationRule, 'id' | 'runsCount' | 'successRate' | 'recentLogs'>) => void;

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

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTab, setActiveTab] = useState<ActiveNavTab>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Load from localStorage or defaults
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>(() => {
    const saved = localStorage.getItem('nexora_business_profile');
    return saved ? JSON.parse(saved) : initialBusinessProfile;
  });

  const [customers, setCustomers] = useState<Customer[]>(() => {
    const saved = localStorage.getItem('nexora_customers');
    return saved ? JSON.parse(saved) : initialCustomers;
  });

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const saved = localStorage.getItem('nexora_conversations');
    return saved ? JSON.parse(saved) : initialConversations;
  });

  const [activeConversationId, setActiveConversationId] = useState<string>('conv-1');

  const [tasks, setTasks] = useState<Task[]>(() => {
    const saved = localStorage.getItem('nexora_tasks');
    return saved ? JSON.parse(saved) : initialTasks;
  });

  const [products, setProducts] = useState<Product[]>(() => {
    const saved = localStorage.getItem('nexora_products');
    return saved ? JSON.parse(saved) : initialProducts;
  });

  const [faqs, setFaqs] = useState<FAQ[]>(() => {
    const saved = localStorage.getItem('nexora_faqs');
    return saved ? JSON.parse(saved) : initialFAQs;
  });

  const [policies, setPolicies] = useState<Policy[]>(() => {
    const saved = localStorage.getItem('nexora_policies');
    return saved ? JSON.parse(saved) : initialPolicies;
  });

  const [documents, setDocuments] = useState<DocumentItem[]>(() => {
    const saved = localStorage.getItem('nexora_documents');
    return saved ? JSON.parse(saved) : initialDocuments;
  });

  const [aiInstructions, setAiInstructions] = useState<AIInstructionConfig>(() => {
    const saved = localStorage.getItem('nexora_ai_instructions');
    return saved ? JSON.parse(saved) : initialAIInstructions;
  });

  const [automations, setAutomations] = useState<AutomationRule[]>(() => {
    const saved = localStorage.getItem('nexora_automations');
    return saved ? JSON.parse(saved) : initialAutomations;
  });

  const [activities, setActivities] = useState<ActivityItem[]>(() => {
    const saved = localStorage.getItem('nexora_activities');
    return saved ? JSON.parse(saved) : initialActivities;
  });

  const [notifications, setNotifications] = useState<NotificationItem[]>(() => {
    const saved = localStorage.getItem('nexora_notifications');
    return saved ? JSON.parse(saved) : initialNotifications;
  });

  const [toasts, setToasts] = useState<Toast[]>([]);

  const [aiBrief, setAiBrief] = useState(
    'Your business received 24 enquiries today across WhatsApp, Phone, Web, and Social channels. 5 customers are showing strong buying intent. 3 follow-ups are overdue and 2 conversations need your urgent attention.'
  );
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);

  // Sync state to localStorage
  useEffect(() => {
    localStorage.setItem('nexora_business_profile', JSON.stringify(businessProfile));
  }, [businessProfile]);

  useEffect(() => {
    localStorage.setItem('nexora_customers', JSON.stringify(customers));
  }, [customers]);

  useEffect(() => {
    localStorage.setItem('nexora_conversations', JSON.stringify(conversations));
  }, [conversations]);

  useEffect(() => {
    localStorage.setItem('nexora_tasks', JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem('nexora_products', JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem('nexora_faqs', JSON.stringify(faqs));
  }, [faqs]);

  useEffect(() => {
    localStorage.setItem('nexora_policies', JSON.stringify(policies));
  }, [policies]);

  useEffect(() => {
    localStorage.setItem('nexora_documents', JSON.stringify(documents));
  }, [documents]);

  useEffect(() => {
    localStorage.setItem('nexora_ai_instructions', JSON.stringify(aiInstructions));
  }, [aiInstructions]);

  useEffect(() => {
    localStorage.setItem('nexora_automations', JSON.stringify(automations));
  }, [automations]);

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

  const updateBusinessProfile = (updates: Partial<BusinessProfile>) => {
    setBusinessProfile((prev) => ({ ...prev, ...updates }));
    addToast({
      title: 'Profile Updated',
      description: 'Business brain identity has been updated.',
      type: 'success'
    });
  };

  // Customer Actions
  const addCustomer = (customerData: Omit<Customer, 'id' | 'createdAt' | 'lastInteraction' | 'notes' | 'memory'>) => {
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
    
    // Add activity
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
  };

  const updateCustomer = (id: string, updates: Partial<Customer>) => {
    setCustomers((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updates } : c))
    );
    addToast({
      title: 'Customer Updated',
      description: 'Customer record changes have been saved.',
      type: 'info'
    });
  };

  const deleteCustomer = (id: string) => {
    const target = customers.find((c) => c.id === id);
    setCustomers((prev) => prev.filter((c) => c.id !== id));
    if (selectedCustomerId === id) setSelectedCustomerId(null);
    addToast({
      title: 'Customer Deleted',
      description: target ? `${target.name} was removed.` : 'Customer removed.',
      type: 'warning'
    });
  };

  const addCustomerNote = (customerId: string, noteText: string) => {
    const newNote = {
      id: `note-${Date.now()}`,
      author: 'Alex Morgan',
      text: noteText,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    setCustomers((prev) =>
      prev.map((c) =>
        c.id === customerId ? { ...c, notes: [newNote, ...c.notes] } : c
      )
    );
    addToast({
      title: 'Note Added',
      description: 'Customer note saved to timeline.',
      type: 'success'
    });
  };

  // Conversation Actions
  const sendMessage = (conversationId: string, text: string, sender: 'human' | 'customer' = 'human') => {
    const newMessage: Message = {
      id: `msg-${Date.now()}`,
      conversationId,
      sender,
      senderName: sender === 'human' ? 'Alex Morgan' : 'Customer',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      channel: conversations.find((c) => c.id === conversationId)?.channel || 'web'
    };

    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id === conversationId) {
          return {
            ...conv,
            messages: [...conv.messages, newMessage],
            lastMessageText: text,
            lastMessageTimestamp: 'Just now',
            status: sender === 'human' ? 'open' : 'needs_attention',
            unread: false
          };
        }
        return conv;
      })
    );

    // Add activity
    setActivities((prev) => [
      {
        id: `act-${Date.now()}`,
        type: 'message',
        title: sender === 'human' ? 'Agent replied in thread' : 'Customer message received',
        description: text.substring(0, 70) + (text.length > 70 ? '...' : ''),
        timestamp: 'Just now',
        customerName: conversations.find((c) => c.id === conversationId)?.customerName
      },
      ...prev
    ]);
  };

  const generateAIReply = async (conversationId: string, tone: 'professional' | 'friendly' | 'concise' = 'professional'): Promise<string> => {
    const conv = conversations.find((c) => c.id === conversationId);
    if (!conv) return '';

    // Simulate smart business brain reasoning based on customer data & business knowledge
    await new Promise((res) => setTimeout(res, 800));

    let reply = '';
    if (conv.intent === 'high') {
      if (tone === 'concise') {
        reply = `Hi ${conv.customerName.split(' ')[0]}, absolutely! We can guarantee dispatch and installation by next Friday. I have reserved your units and will send the official agreement for signature right now.`;
      } else if (tone === 'friendly') {
        reply = `Hi ${conv.customerName.split(' ')[0]}! We'd love to make that happen for you! 🚀 Our installation team has locked in next Friday on the calendar. Let's get the paperwork finalized today so we can begin staging your equipment immediately.`;
      } else {
        reply = `Hello ${conv.customerName.split(' ')[0]}, thank you for confirming. We can certainly guarantee completion of installation by next Friday provided the proposal is signed today. Our certified white-glove technicians have been scheduled. I will send over the Net-30 invoice with the 8% corporate discount right away.`;
      }
    } else if (conv.intent === 'complaint') {
      if (tone === 'concise') {
        reply = `Hi ${conv.customerName.split(' ')[0]}, we take this issue very seriously. Firmware patch v2.3.9 is ready for rollback and our senior engineer Devin will connect directly within 30 minutes.`;
      } else {
        reply = `Hello ${conv.customerName.split(' ')[0]}, thank you for alerting us. Our hardware engineering lead Devin Cole is investigating the Zigbee frequency hopping telemetry right now. We have prepared an automated rollback package to restore stable operations immediately.`;
      }
    } else {
      if (tone === 'friendly') {
        reply = `Hey ${conv.customerName.split(' ')[0]}! Thanks for checking in. Here are the full specifications from our knowledge base. Feel free to ask if you'd like a quick demo call scheduled!`;
      } else {
        reply = `Hello ${conv.customerName.split(' ')[0]}, thank you for your inquiry. According to our product specifications, our smart controllers natively support BACnet, Modbus, and MQTT protocols with 99.98% uptime SLA.`;
      }
    }

    return reply;
  };

  const markConversationStatus = (conversationId: string, status: ConversationStatus) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, status } : c))
    );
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
  };

  const toggleConversationPriority = (conversationId: string, priority: PriorityLevel) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, priority } : c))
    );
    addToast({
      title: 'Priority Changed',
      description: `Priority updated to ${priority.toUpperCase()}.`,
      type: 'info'
    });
  };

  // Task Actions
  const addTask = (taskData: Omit<Task, 'id' | 'createdAt'>) => {
    const newTask: Task = {
      ...taskData,
      id: `task-${Date.now()}`,
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setTasks((prev) => [newTask, ...prev]);

    setActivities((prev) => [
      {
        id: `act-${Date.now()}`,
        type: 'task_created',
        title: 'New Task Created',
        description: newTask.title,
        timestamp: 'Just now',
        customerName: newTask.customerName
      },
      ...prev
    ]);

    addToast({
      title: 'Task Created',
      description: `Task scheduled for ${newTask.dueDate}.`,
      type: 'success'
    });

    return newTask;
  };

  const updateTask = (id: string, updates: Partial<Task>) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
    );
    addToast({
      title: 'Task Updated',
      description: 'Changes to task saved.',
      type: 'info'
    });
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    addToast({
      title: 'Task Removed',
      description: 'Task was deleted.',
      type: 'warning'
    });
  };

  const toggleTaskStatus = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === id) {
          const nextStatus: TaskStatus = t.status === 'completed' ? 'pending' : 'completed';
          if (nextStatus === 'completed') {
            setActivities((acts) => [
              {
                id: `act-${Date.now()}`,
                type: 'task_completed',
                title: 'Task Completed',
                description: t.title,
                timestamp: 'Just now',
                customerName: t.customerName
              },
              ...acts
            ]);
            addToast({
              title: 'Task Completed',
              description: `"${t.title.substring(0, 35)}..." marked complete.`,
              type: 'success'
            });
          }
          return { ...t, status: nextStatus };
        }
        return t;
      })
    );
  };

  // Products CRUD
  const addProduct = (prodData: Omit<Product, 'id'>) => {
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
  };

  const updateProduct = (id: string, updates: Partial<Product>) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...updates } : p))
    );
    addToast({
      title: 'Product Updated',
      description: 'Product specifications updated.',
      type: 'info'
    });
  };

  const deleteProduct = (id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    addToast({
      title: 'Product Removed',
      description: 'Item removed from catalog.',
      type: 'warning'
    });
  };

  // FAQs CRUD
  const addFAQ = (faqData: Omit<FAQ, 'id' | 'updatedAt'>) => {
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
  };

  const updateFAQ = (id: string, updates: Partial<FAQ>) => {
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
  };

  const deleteFAQ = (id: string) => {
    setFaqs((prev) => prev.filter((f) => f.id !== id));
    addToast({
      title: 'FAQ Deleted',
      description: 'Knowledge base entry removed.',
      type: 'warning'
    });
  };

  // Policies
  const updatePolicy = (id: string, content: string, summary: string) => {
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
  };

  // Documents
  const addDocument = (name: string, size: string, type: string) => {
    const newDoc: DocumentItem = {
      id: `doc-${Date.now()}`,
      name,
      size,
      type,
      uploadDate: new Date().toISOString().split('T')[0],
      status: 'processed',
      vectorChunks: Math.floor(Math.random() * 80) + 20
    };
    setDocuments((prev) => [newDoc, ...prev]);
    addToast({
      title: 'Document Uploaded (Demo)',
      description: `${name} uploaded and indexed with ${newDoc.vectorChunks} vector chunks.`,
      type: 'success'
    });
  };

  const deleteDocument = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
    addToast({
      title: 'Document Removed',
      description: 'File and its vector embeddings deleted.',
      type: 'warning'
    });
  };

  // AI Instructions
  const updateAIInstructions = (updates: Partial<AIInstructionConfig>) => {
    setAiInstructions((prev) => ({ ...prev, ...updates }));
    addToast({
      title: 'AI Instructions Saved',
      description: 'Business Brain behavioral rules updated.',
      type: 'success'
    });
  };

  // Automations
  const toggleAutomation = (id: string) => {
    setAutomations((prev) =>
      prev.map((a) =>
        a.id === id
          ? { ...a, status: a.status === 'active' ? 'paused' : 'active' }
          : a
      )
    );
    const rule = automations.find((a) => a.id === id);
    addToast({
      title: 'Automation Toggled',
      description: `Rule "${rule?.name.substring(0, 30)}..." is now ${rule?.status === 'active' ? 'Paused' : 'Active'}.`,
      type: 'info'
    });
  };

  const addAutomation = (ruleData: Omit<AutomationRule, 'id' | 'runsCount' | 'successRate' | 'recentLogs'>) => {
    const newRule: AutomationRule = {
      ...ruleData,
      id: `auto-${Date.now()}`,
      runsCount: 0,
      successRate: 100,
      recentLogs: []
    };
    setAutomations((prev) => [newRule, ...prev]);
    addToast({
      title: 'Automation Rule Created',
      description: `${newRule.name} added to engine.`,
      type: 'success'
    });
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
      description: 'All notifications marked as read.',
      type: 'info'
    });
  };

  // AI Brief Generator
  const generateAIBrief = () => {
    setIsGeneratingBrief(true);
    setTimeout(() => {
      const pendingCount = tasks.filter((t) => t.status === 'pending').length;
      const highIntentCount = customers.filter((c) => c.intent === 'high').length;
      const attentionConvCount = conversations.filter((c) => c.status === 'needs_attention' || c.status === 'human_required').length;
      
      setAiBrief(
        `AI Intelligence Brief [Updated ${new Date().toLocaleTimeString()}]: Your workspace has recorded 28 active customer interactions today. ${highIntentCount} customers have verified purchase intent (representing ~$140k pipeline). ${pendingCount} operational follow-ups are pending, with ${attentionConvCount} conversations flagged for human oversight.`
      );
      setIsGeneratingBrief(false);
      addToast({
        title: 'Business Brief Refreshed',
        description: 'AI synthesized recent operational data.',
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
        analytics: initialAnalytics,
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
