export type Channel = 'whatsapp' | 'call' | 'instagram' | 'facebook' | 'web' | 'email';

export type CustomerStatus = 'lead' | 'active' | 'churn_risk' | 'vip' | 'inactive';

export type CustomerIntent = 'high' | 'medium' | 'low' | 'support' | 'complaint';

export interface CustomerNote {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface CustomerMemory {
  preferences: string[];
  productsInterested: string[];
  previousQuestions: string[];
  commitments: string[];
  lastSummary: string;
  outstandingIssues: string[];
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  company?: string;
  sourceChannel: Channel;
  status: CustomerStatus;
  intent: CustomerIntent;
  assignedTo: string;
  createdAt: string;
  lastInteraction: string;
  tags: string[];
  notes: CustomerNote[];
  memory: CustomerMemory;
}

export type SenderType = 'customer' | 'ai' | 'human';

export interface Message {
  id: string;
  conversationId: string;
  sender: SenderType;
  senderName: string;
  text: string;
  timestamp: string;
  channel: Channel;
  tone?: 'professional' | 'friendly' | 'concise';
  isInternal?: boolean;
  isCallAudio?: boolean;
  callDuration?: string;
}

export type ConversationStatus = 'open' | 'needs_attention' | 'resolved' | 'ai_handled' | 'human_required';
export type PriorityLevel = 'high' | 'medium' | 'low';

export interface Conversation {
  id: string;
  customerId: string;
  customerName: string;
  customerAvatar: string;
  customerPhone?: string;
  customerEmail?: string;
  channel: Channel;
  status: ConversationStatus;
  priority: PriorityLevel;
  lastMessageText: string;
  lastMessageTimestamp: string;
  unread: boolean;
  intent: CustomerIntent;
  messages: Message[];
}

export type TaskType = 
  | 'follow_up' 
  | 'call_customer' 
  | 'send_quotation' 
  | 'resolve_complaint' 
  | 'confirm_booking' 
  | 'review_customer' 
  | 'custom';

export type TaskStatus = 'pending' | 'in_progress' | 'completed';

export interface Task {
  id: string;
  title: string;
  customerId?: string;
  customerName?: string;
  type: TaskType;
  priority: PriorityLevel;
  dueDate: string;
  status: TaskStatus;
  assignedUser: string;
  createdAt: string;
  conversationId?: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  description: string;
  price: number;
  category: string;
  availability: 'in_stock' | 'low_stock' | 'out_of_stock' | 'preorder';
  features: string[];
}

export interface FAQ {
  id: string;
  question: string;
  answer: string;
  category: string;
  updatedAt: string;
  tags: string[];
}

export interface Policy {
  id: string;
  title: string;
  slug: 'refund' | 'cancellation' | 'delivery' | 'warranty' | 'booking';
  summary: string;
  content: string;
  lastUpdated: string;
}

export interface DocumentItem {
  id: string;
  name: string;
  size: string;
  type: string;
  uploadDate: string;
  status: 'processed' | 'processing' | 'indexing_pending' | 'error';
  vectorChunks: number;
}

export interface AIInstructionConfig {
  identity: string;
  tone: 'professional' | 'warm_approachable' | 'direct_concise' | 'technical';
  generalRules: string[];
  allowedTopics: string[];
  forbiddenTopics: string[];
  escalationTriggers: string[];
  autoReplyChannels: Channel[];
  responseSpeedSeconds: number;
}

export interface AutomationLog {
  id: string;
  timestamp: string;
  status: 'success' | 'failed';
  details: string;
}

export interface AutomationRule {
  id: string;
  name: string;
  description: string;
  trigger: string;
  action: string;
  status: 'active' | 'paused';
  lastRun: string;
  runsCount: number;
  successRate: number;
  recentLogs: AutomationLog[];
}

export interface ActivityItem {
  id: string;
  type: 'enquiry' | 'message' | 'ai_reply' | 'task_created' | 'task_completed' | 'status_change';
  title: string;
  description: string;
  timestamp: string;
  channel?: Channel;
  customerName?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  read: boolean;
  type: 'urgent' | 'info' | 'task' | 'lead';
  targetTab?: string;
  targetId?: string;
}

export interface BusinessProfile {
  name: string;
  tagline: string;
  description: string;
  industry: string;
  hours: string;
  email: string;
  phone: string;
  address: string;
  website: string;
  timeZone: string;
}

export type ActiveNavTab = 
  | 'overview' 
  | 'inbox' 
  | 'customers' 
  | 'brain' 
  | 'tasks' 
  | 'automations' 
  | 'analytics' 
  | 'settings';

export interface AnalyticsDayActivity {
  day: string;
  count: number;
  aiHandled: number;
  humanHandled: number;
}

export interface AnalyticsChannelDistributionItem {
  channel: string;
  percentage: number;
  count: number;
  color: string;
}

export interface AnalyticsIntentDistributionItem {
  label: string;
  count: number;
  percentage: number;
  color: string;
}

export interface AnalyticsSummary {
  totalConversations: number;
  newCustomers: number;
  pendingFollowups: number;
  highIntentLeads: number;
  avgResponseTime: string;
  unresolvedConversations: number;
  completedFollowups: number;
  conversionRate: string;
  activityByDay: AnalyticsDayActivity[];
  channelDistribution: AnalyticsChannelDistributionItem[];
  intentDistribution: AnalyticsIntentDistributionItem[];
}
