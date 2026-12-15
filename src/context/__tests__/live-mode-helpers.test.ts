import { describe, expect, it } from 'vitest';
import {
  EMPTY_LIVE_AI_INSTRUCTIONS,
  EMPTY_LIVE_ANALYTICS,
  EMPTY_LIVE_BUSINESS_PROFILE,
  computeLiveAnalytics,
  resolveLiveOperatorName,
} from '../live-mode-helpers';
import {
  beginWorkspaceHydrationRequest,
  createWorkspaceHydrationState,
  invalidateWorkspaceHydration,
  isWorkspaceHydrationAuthorized,
} from '../persistence-helpers';

describe('Live Mode Fake-Data Elimination (Phase 1D.12.5)', () => {
  it('provides neutral empty Live defaults with zero fake company or AI identity', () => {
    expect(EMPTY_LIVE_BUSINESS_PROFILE.name).toBe('');
    expect(EMPTY_LIVE_BUSINESS_PROFILE.email).toBe('');
    expect(EMPTY_LIVE_BUSINESS_PROFILE.website).toBe('');
    expect(EMPTY_LIVE_AI_INSTRUCTIONS.identity).toBe('');
    expect(EMPTY_LIVE_AI_INSTRUCTIONS.generalRules).toEqual([]);
    expect(EMPTY_LIVE_ANALYTICS.totalConversations).toBe(0);
    expect(EMPTY_LIVE_ANALYTICS.activityByDay).toEqual([]);
  });

  it('computes Live analytics strictly from real records and never invents metrics', () => {
    const empty = computeLiveAnalytics({ customers: [], conversations: [], tasks: [] });
    expect(empty.totalConversations).toBe(0);
    expect(empty.newCustomers).toBe(0);
    expect(empty.completedFollowups).toBe(0);
    expect(empty.unresolvedConversations).toBe(0);
    expect(empty.avgResponseTime).toBe('—');
    expect(empty.conversionRate).toBe('—');
    expect(empty.intentDistribution).toEqual([]);
    expect(empty.channelDistribution).toEqual([]);

    const populated = computeLiveAnalytics({
      customers: [
        {
          id: 'c1',
          name: 'Real Customer',
          email: 'real@example.com',
          phone: '',
          avatar: '',
          sourceChannel: 'whatsapp',
          status: 'active',
          intent: 'high',
          assignedTo: 'owner@example.com',
          createdAt: '2026-12-01',
          lastInteraction: '2026-12-01',
          tags: [],
          notes: [],
          memory: {
            preferences: [],
            productsInterested: [],
            previousQuestions: [],
            commitments: [],
            lastSummary: '',
            outstandingIssues: [],
          },
        },
      ],
      conversations: [
        {
          id: 'conv1',
          customerId: 'c1',
          customerName: 'Real Customer',
          customerAvatar: '',
          channel: 'whatsapp',
          status: 'open',
          priority: 'high',
          lastMessageText: 'Hello',
          lastMessageTimestamp: '2026-12-01',
          unread: true,
          intent: 'high',
          messages: [],
        },
      ],
      tasks: [
        {
          id: 't1',
          title: 'Follow up',
          customerId: 'c1',
          customerName: 'Real Customer',
          type: 'follow_up',
          priority: 'medium',
          dueDate: '2026-12-02',
          status: 'completed',
          assignedUser: 'owner@example.com',
          createdAt: '2026-12-01',
        },
      ],
    });

    expect(populated.totalConversations).toBe(1);
    expect(populated.newCustomers).toBe(1);
    expect(populated.completedFollowups).toBe(1);
    expect(populated.unresolvedConversations).toBe(1);
    expect(populated.intentDistribution).toEqual([
      { label: 'High Purchase Intent', count: 1, percentage: 100, color: '#10B981' },
    ]);
    expect(populated.channelDistribution).toEqual([
      { channel: 'WhatsApp', count: 1, percentage: 100, color: '#22C55E' },
    ]);
  });

  it('never leaks Alex Morgan into Live mode while preserving Demo mode operator identity', () => {
    expect(resolveLiveOperatorName({ isDemoMode: false, user: null })).toBe('');
    expect(
      resolveLiveOperatorName({
        isDemoMode: false,
        user: { email: 'operator@company.com', user_metadata: {} },
      })
    ).toBe('operator@company.com');
    expect(
      resolveLiveOperatorName({
        isDemoMode: false,
        user: { email: 'operator@company.com', user_metadata: { full_name: 'Priya Sharma' } },
      })
    ).toBe('Priya Sharma');
    expect(resolveLiveOperatorName({ isDemoMode: true, user: null })).toBe('Alex Morgan');
  });

  it('protects workspace switching against stale async hydration responses', () => {
    const guard = createWorkspaceHydrationState('ws-A', true);
    const reqA = beginWorkspaceHydrationRequest(guard, 'ws-A', true);
    expect(reqA).not.toBeNull();

    // User switches to ws-B before ws-A finishes loading
    invalidateWorkspaceHydration(guard, 'ws-B', true);
    expect(
      isWorkspaceHydrationAuthorized(guard, { requestId: reqA!, workspaceId: 'ws-A' })
    ).toBe(false);

    const reqB = beginWorkspaceHydrationRequest(guard, 'ws-B', true);
    expect(
      isWorkspaceHydrationAuthorized(guard, { requestId: reqB!, workspaceId: 'ws-B' })
    ).toBe(true);
  });
});
