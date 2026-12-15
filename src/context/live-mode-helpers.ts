import type { User } from '@supabase/supabase-js';
import type {
  AIInstructionConfig,
  AnalyticsSummary,
  BusinessProfile,
  Conversation,
  Customer,
  Task,
} from '../types';

export const EMPTY_LIVE_BUSINESS_PROFILE: BusinessProfile = {
  name: '',
  tagline: '',
  description: '',
  industry: '',
  hours: '',
  email: '',
  phone: '',
  address: '',
  website: '',
  timeZone: 'UTC',
};

export const EMPTY_LIVE_AI_INSTRUCTIONS: AIInstructionConfig = {
  identity: '',
  tone: 'professional',
  generalRules: [],
  allowedTopics: [],
  forbiddenTopics: [],
  escalationTriggers: [],
  autoReplyChannels: [],
  responseSpeedSeconds: 3,
};

export type LiveAnalyticsSummary = AnalyticsSummary;

export const EMPTY_LIVE_ANALYTICS: LiveAnalyticsSummary = {
  totalConversations: 0,
  newCustomers: 0,
  avgResponseTime: '—',
  conversionRate: '—',
  completedFollowups: 0,
  pendingFollowups: 0,
  highIntentLeads: 0,
  unresolvedConversations: 0,
  activityByDay: [],
  intentDistribution: [],
  channelDistribution: [],
};

/**
 * Resolves the default assignee/author name without ever leaking the Demo
 * operator identity ('Alex Morgan') into Live mode.
 */
export function resolveLiveOperatorName(params: {
  isDemoMode: boolean;
  user: Pick<User, 'email' | 'user_metadata'> | null | undefined;
}): string {
  if (params.isDemoMode) {
    return 'Alex Morgan';
  }
  const fullName =
    typeof params.user?.user_metadata?.full_name === 'string'
      ? params.user.user_metadata.full_name.trim()
      : '';
  return fullName || params.user?.email || '';
}

/**
 * Computes real Live-mode analytics strictly from actual workspace records.
 * Never invents counts, percentages, or fake historical bars.
 */
export function computeLiveAnalytics(params: {
  customers: Customer[];
  conversations: Conversation[];
  tasks: Task[];
}): LiveAnalyticsSummary {
  const { customers, conversations, tasks } = params;
  const totalConversations = conversations.length;
  const newCustomers = customers.length;
  const completedFollowups = tasks.filter((t) => t.status === 'completed').length;
  const pendingFollowups = tasks.filter((t) => t.status === 'pending').length;
  const highIntentLeads = customers.filter((c) => c.intent === 'high').length;
  const unresolvedConversations = conversations.filter(
    (c) => c.status === 'open' || c.status === 'needs_attention' || c.status === 'human_required'
  ).length;

  const intentMeta: Array<{
    key: Customer['intent'];
    label: string;
    color: string;
  }> = [
    { key: 'high', label: 'High Purchase Intent', color: '#10B981' },
    { key: 'medium', label: 'Medium / Discovery', color: '#635BFF' },
    { key: 'support', label: 'Technical Support', color: '#0EA5E9' },
    { key: 'complaint', label: 'Escalation / Complaint', color: '#F43F5E' },
    { key: 'low', label: 'Low / General', color: '#94A3B8' },
  ];

  const intentDistribution =
    customers.length === 0
      ? []
      : intentMeta
          .map((meta) => {
            const count = customers.filter((c) => c.intent === meta.key).length;
            return {
              label: meta.label,
              count,
              percentage: Math.round((count / customers.length) * 100),
              color: meta.color,
            };
          })
          .filter((item) => item.count > 0);

  const channelMeta: Array<{
    key: Conversation['channel'];
    label: string;
    color: string;
  }> = [
    { key: 'whatsapp', label: 'WhatsApp', color: '#22C55E' },
    { key: 'call', label: 'Phone Calls', color: '#F59E0B' },
    { key: 'web', label: 'Web Chat', color: '#635BFF' },
    { key: 'email', label: 'Email', color: '#0EA5E9' },
    { key: 'instagram', label: 'Instagram', color: '#EC4899' },
    { key: 'facebook', label: 'Facebook', color: '#2563EB' },
  ];

  const channelDistribution =
    totalConversations === 0
      ? []
      : channelMeta
          .map((meta) => {
            const count = conversations.filter((c) => c.channel === meta.key).length;
            return {
              channel: meta.label,
              count,
              percentage: Math.round((count / totalConversations) * 100),
              color: meta.color,
            };
          })
          .filter((item) => item.count > 0);

  return {
    totalConversations,
    newCustomers,
    avgResponseTime: '—',
    conversionRate: '—',
    completedFollowups,
    pendingFollowups,
    highIntentLeads,
    unresolvedConversations,
    activityByDay: [],
    intentDistribution,
    channelDistribution,
  };
}
