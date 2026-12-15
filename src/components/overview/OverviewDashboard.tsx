import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  Sparkles,
  RefreshCw,
  AlertTriangle,
  MessageSquare,
  Users,
  Flame,
  Clock,
  Calendar,
  ArrowRight,
  TrendingUp,
  HelpCircle,
  Phone,
  FileCheck
} from 'lucide-react';
import { Button } from '../common/Button';
import { PriorityBadge, IntentBadge, ChannelBadge } from '../common/Badge';

export const OverviewDashboard: React.FC = () => {
  const {
    customers,
    conversations,
    tasks,
    products,
    faqs,
    policies,
    activities,
    analytics,
    aiBrief,
    isGeneratingBrief,
    generateAIBrief,
    setActiveTab,
    setActiveConversationId,
    setSelectedCustomerId
  } = useApp();

  const {
    isDemoMode,
    authDisplay
  } = useAuth();

  const [timeRange, setTimeRange] = useState<'today' | '7d' | '30d'>('today');
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null);
  const [todayLabel] = useState(() =>
    new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  );

  const pendingTasks = tasks.filter((t) => t.status === 'pending');
  const completedTasksCount = tasks.filter((t) => t.status === 'completed').length;
  const highIntentCustomers = customers.filter((c) => c.intent === 'high');
  const unreadConversationsCount = conversations.filter((c) => c.unread).length;
  const priorityConversations = conversations
    .filter((c) => c.priority === 'high' || c.status === 'needs_attention' || c.status === 'human_required')
    .slice(0, 4);

  const kpis = [
    {
      id: 'conversations',
      title: 'Total Conversations',
      value: isDemoMode ? analytics.totalConversations : conversations.length,
      change: isDemoMode ? '+14% vs last week' : `${unreadConversationsCount} unread`,
      trend: 'up',
      icon: <MessageSquare className="w-4 h-4 text-[#635BFF]" />,
      bg: 'bg-indigo-50/70',
      tooltip: 'Total customer inquiries handled across all channels (WhatsApp, Web, Calls, Social, Email).'
    },
    {
      id: 'customers',
      title: 'New Customers',
      value: isDemoMode ? analytics.newCustomers : customers.length,
      change: isDemoMode ? '+22% this month' : `${customers.filter((c) => c.status === 'active').length} active`,
      trend: 'up',
      icon: <Users className="w-4 h-4 text-emerald-600" />,
      bg: 'bg-emerald-50/70',
      tooltip: 'New prospective client profiles recognized and created by the Business Brain.'
    },
    {
      id: 'followups',
      title: 'Pending Follow-ups',
      value: pendingTasks.length,
      change: isDemoMode ? '3 due today' : `${completedTasksCount} completed`,
      trend: 'neutral',
      icon: <Clock className="w-4 h-4 text-amber-600" />,
      bg: 'bg-amber-50/70',
      tooltip: 'Customer commitments, callbacks, and pending quotations that require team action.'
    },
    {
      id: 'highintent',
      title: 'High-Intent Leads',
      value: highIntentCustomers.length,
      change: isDemoMode ? '~$140k pipeline value' : `${customers.filter((c) => c.status === 'lead').length} open leads`,
      trend: 'up',
      icon: <Flame className="w-4 h-4 text-rose-600" />,
      bg: 'bg-rose-50/70',
      tooltip: 'Conversations where customers expressed immediate purchasing intent or approved budgets.'
    }
  ];

  return (
    <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl lg:text-2xl font-bold text-[#172033] tracking-tight">
              {isDemoMode
                ? 'Good morning, Alex'
                : authDisplay.isAuthenticated
                  ? `Welcome, ${authDisplay.displayName}`
                  : 'Workspace Overview'}
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {isDemoMode ? 'Demo Brain' : authDisplay.isLiveConnected ? 'Live Workspace' : authDisplay.statusBadgeLabel}
            </span>
          </div>
          <p className="text-xs lg:text-sm text-[#667085] mt-1">
            Here's what is happening with your business today across all connected channels.
          </p>
        </div>

        {/* Date & Time Range Filter */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white text-xs text-[#667085] shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-medium text-[#172033]">
              {todayLabel}
            </span>
          </div>

          <div className="flex items-center p-0.5 rounded-lg border border-[#E5E7EB] bg-white shadow-2xs text-xs">
            {(['today', '7d', '30d'] as const).map((range) => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={`px-2.5 py-1 rounded-md font-medium capitalize transition-colors cursor-pointer ${timeRange === range
                  ? 'bg-[#635BFF] text-white shadow-xs'
                  : 'text-[#667085] hover:text-[#172033]'
                  }`}
              >
                {range === 'today' ? 'Today' : range === '7d' ? 'Last 7 Days' : '30 Days'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Section */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.id}
            className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs hover:shadow-xs transition-shadow relative group"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-[#667085]">{kpi.title}</span>
                <button
                  onMouseEnter={() => setActiveTooltip(kpi.id)}
                  onMouseLeave={() => setActiveTooltip(null)}
                  className="text-slate-300 hover:text-slate-500 cursor-pointer"
                  aria-label="Info"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className={`p-2 rounded-lg ${kpi.bg}`}>
                {kpi.icon}
              </div>
            </div>

            <div className="mt-2.5 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-[#172033] tracking-tight">{kpi.value}</span>
              <span className="text-xs font-medium text-emerald-600 flex items-center gap-0.5">
                <TrendingUp className="w-3 h-3" />
                {kpi.change}
              </span>
            </div>

            {/* Tooltip Hover Bubble */}
            {activeTooltip === kpi.id && (
              <div className="absolute top-12 left-4 right-4 p-2.5 bg-slate-900 text-white text-[11px] rounded-lg shadow-xl z-20 leading-relaxed animate-in fade-in duration-150">
                {kpi.tooltip}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* AI Business Brief Panel */}
      <div className="p-5 rounded-xl border border-[#635BFF]/30 bg-gradient-to-br from-white via-indigo-50/20 to-indigo-50/40 shadow-xs relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-[#635BFF] flex items-center justify-center text-white shadow-2xs">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <h2 className="text-sm font-bold text-[#172033] tracking-tight">
              {isDemoMode ? 'AI Executive Business Brief' : 'Workspace Operational Summary'}
            </h2>
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-100/80 text-[#635BFF]">
              {isDemoMode ? 'Demo Synthesizer' : 'Live Workspace Data'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {isDemoMode && <span className="text-[11px] text-[#667085]">Generated 12m ago</span>}
            <Button
              size="sm"
              variant="outline"
              loading={isGeneratingBrief}
              onClick={generateAIBrief}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              {isDemoMode ? 'Refresh Brief' : 'Refresh Summary'}
            </Button>
          </div>
        </div>

        <p className="text-sm text-slate-800 leading-relaxed font-normal bg-white/80 p-3.5 rounded-lg border border-indigo-100/80">
          {aiBrief || 'No live operational summary yet. Add customers, conversations, or tasks and click Refresh Summary.'}
        </p>

        {/* Action Suggestions */}
        {isDemoMode && (
          <div className="mt-4 pt-3 border-t border-indigo-100/60 flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold text-slate-700">Recommended Next Steps:</span>
            <button
              onClick={() => {
                setActiveConversationId('conv-1');
                setActiveTab('inbox');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium bg-white text-[#635BFF] border border-indigo-200 hover:bg-indigo-50 shadow-2xs transition-colors cursor-pointer"
            >
              <span>Review Sarah Jenkins' WhatsApp Order</span>
              <ArrowRight className="w-3 h-3" />
            </button>
            <button
              onClick={() => {
                setActiveConversationId('conv-2');
                setActiveTab('inbox');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 shadow-2xs transition-colors cursor-pointer"
            >
              <span>Review Marcus Vance ($45k) Call Recording</span>
              <ArrowRight className="w-3 h-3" />
            </button>
            <button
              onClick={() => {
                setActiveConversationId('conv-3');
                setActiveTab('inbox');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium bg-white text-rose-700 border border-rose-200 hover:bg-rose-50 shadow-2xs transition-colors cursor-pointer"
            >
              <span>Address David Zhao Firmware Escalation</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* Main 2-Column Content: Today's Priorities + Activity Feed & Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Priorities & Action Center */}
        <div className="lg:col-span-2 space-y-6">
          {/* Today's Priorities */}
          <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-[#172033]">Today's High-Priority Queue</h3>
                <p className="text-xs text-[#667085] mt-0.5">High-intent leads, urgent complaints, and critical callbacks.</p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setActiveTab('tasks')}
                icon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                View all tasks
              </Button>
            </div>

            <div className="space-y-2.5">
              {!isDemoMode ? (
                priorityConversations.length > 0 ? (
                  priorityConversations.map((conv) => (
                    <div
                      key={conv.id}
                      className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-[#172033]">{conv.customerName}</span>
                          <ChannelBadge channel={conv.channel} />
                          <PriorityBadge priority={conv.priority} />
                        </div>
                        <p className="text-xs text-[#667085] mt-0.5 truncate">
                          {conv.lastMessageText || 'Conversation awaiting review.'}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          setActiveConversationId(conv.id);
                          setActiveTab('inbox');
                        }}
                      >
                        Open in Inbox
                      </Button>
                    </div>
                  ))
                ) : (
                  <div className="p-6 rounded-lg border border-dashed border-slate-200 text-center text-xs text-[#667085]">
                    No urgent or high-priority conversations in this workspace yet.
                  </div>
                )
              ) : (
                <>
                  {/* Item 1: High Intent Lead WhatsApp */}
                  <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600 shrink-0 mt-0.5">
                        <Flame className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-[#172033]">Sarah Jenkins (Meridian Law)</span>
                          <ChannelBadge channel="whatsapp" />
                          <PriorityBadge priority="high" />
                        </div>
                        <p className="text-xs text-[#667085] mt-0.5 truncate">
                          "Can we finalize the order today if you guarantee installation completion by next Friday?"
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          setActiveConversationId('conv-1');
                          setActiveTab('inbox');
                        }}
                      >
                        Reply in Inbox
                      </Button>
                    </div>
                  </div>

                  {/* Item 2: Phone Callback */}
                  <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="p-2 rounded-lg bg-amber-50 text-amber-600 shrink-0 mt-0.5">
                        <Phone className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-[#172033]">Marcus Vance (Elevate Capital)</span>
                          <ChannelBadge channel="call" />
                          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            $45k Sensor Array
                          </span>
                        </div>
                        <p className="text-xs text-[#667085] mt-0.5">
                          Callback scheduled for 3:30 PM today regarding trading floor environmental sensor package.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setActiveConversationId('conv-2');
                          setActiveTab('inbox');
                        }}
                      >
                        Open Call Log
                      </Button>
                    </div>
                  </div>

                  {/* Item 3: Urgent Complaint */}
                  <div className="p-3.5 rounded-lg border border-rose-200 bg-rose-50/30 hover:bg-rose-50/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="p-2 rounded-lg bg-rose-100 text-rose-700 shrink-0 mt-0.5">
                        <AlertTriangle className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-[#172033]">David Zhao (Quantum Systems)</span>
                          <ChannelBadge channel="email" />
                          <span className="text-[11px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded">
                            Critical Firmware Incident
                          </span>
                        </div>
                        <p className="text-xs text-[#667085] mt-0.5 truncate">
                          Zigbee mesh dropouts reported after v2.4 upgrade. Devin Cole assigned.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => {
                          setActiveConversationId('conv-3');
                          setActiveTab('inbox');
                        }}
                      >
                        Resolve Issue
                      </Button>
                    </div>
                  </div>

                  {/* Item 4: Web Chat Quote */}
                  <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="p-2 rounded-lg bg-indigo-50 text-[#635BFF] shrink-0 mt-0.5">
                        <FileCheck className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-[#172033]">Amara Okafor (SolarGreen)</span>
                          <ChannelBadge channel="web" />
                          <IntentBadge intent="high" />
                        </div>
                        <p className="text-xs text-[#667085] mt-0.5 truncate">
                          Requested formal proposal for 12,000 sq ft office energy optimizer retrofit ($72k).
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedCustomerId('cust-5');
                          setActiveTab('customers');
                        }}
                      >
                        View Lead Profile
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 7-Day Conversation Volume Chart (Realistic Bars) */}
          <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-[#172033]">7-Day Omnichannel Conversation Volume</h3>
                <p className="text-xs text-[#667085] mt-0.5">Breakdown of AI-autonomous responses vs human operator involvement.</p>
              </div>

              <div className="flex items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#635BFF]" />
                  <span className="text-[#667085]">AI Autonomously Handled</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-slate-300" />
                  <span className="text-[#667085]">Human Team Handled</span>
                </div>
              </div>
            </div>

            {/* Custom SVG Bar Chart */}
            {analytics.activityByDay.length > 0 ? (
              <div className="pt-4 pb-2">
                <div className="grid grid-cols-7 gap-3 items-end h-40 border-b border-slate-100 pb-2">
                  {analytics.activityByDay.map((item) => {
                    const maxVal = 45;
                    const aiHeight = (item.aiHandled / maxVal) * 100;
                    const humanHeight = (item.humanHandled / maxVal) * 100;

                    return (
                      <div key={item.day} className="flex flex-col items-center gap-2 group h-full justify-end">
                        {/* Tooltip on hover */}
                        <div className="text-[10px] text-slate-400 group-hover:text-[#635BFF] font-semibold transition-colors">
                          {item.count}
                        </div>

                        {/* Stacked bar */}
                        <div className="w-full max-w-[36px] bg-slate-100 rounded-t-md overflow-hidden flex flex-col justify-end h-28 relative">
                          <div
                            style={{ height: `${humanHeight}%` }}
                            className="w-full bg-slate-300 transition-all duration-300"
                            title={`Human Handled: ${item.humanHandled}`}
                          />
                          <div
                            style={{ height: `${aiHeight}%` }}
                            className="w-full bg-[#635BFF] hover:bg-[#5248E6] transition-all duration-300"
                            title={`AI Handled: ${item.aiHandled}`}
                          />
                        </div>

                        {/* Day Label */}
                        <span className="text-xs font-medium text-[#667085] group-hover:text-[#172033]">
                          {item.day}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#667085] pt-3">
                  <span>Avg 78% Autonomous Resolution Rate</span>
                  <span className="font-medium text-[#172033]">184 Inquiries Processed</span>
                </div>
              </div>
            ) : (
              <div className="p-8 rounded-lg border border-dashed border-slate-200 text-center text-xs text-[#667085]">
                No historical conversation volume data recorded yet for this workspace.
              </div>
            )}
          </div>
        </div>

        {/* Right 1 Col: Live Activity Stream */}
        <div className="space-y-6">
          <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-[#172033]">Recent Workspace Activity</h3>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            </div>

            {activities.length > 0 ? (
              <div className="space-y-4">
                {activities.slice(0, 6).map((act) => (
                  <div key={act.id} className="flex items-start gap-3 relative group">
                    <div className="w-7 h-7 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0 text-[#635BFF] mt-0.5 shadow-2xs">
                      {act.channel ? (
                        <ChannelBadge channel={act.channel} showLabel={false} />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-[#635BFF]" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#172033] leading-snug">{act.title}</p>
                      <p className="text-[11px] text-[#667085] mt-0.5 leading-relaxed line-clamp-2">
                        {act.description}
                      </p>
                      <span className="text-[10px] text-slate-400 mt-1 block">{act.timestamp}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#667085] py-4 text-center">No recent workspace activity.</p>
            )}

            <div className="mt-4 pt-3 border-t border-slate-100 text-center">
              <button
                onClick={() => setActiveTab('inbox')}
                className="text-xs text-[#635BFF] hover:underline font-medium cursor-pointer"
              >
                Go to Unified Inbox →
              </button>
            </div>
          </div>

          {/* Quick Knowledge Health Card */}
          <div className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-[#635BFF]" />
              <h4 className="text-xs font-bold text-[#172033]">Business Brain Status</h4>
            </div>
            <p className="text-xs text-[#667085] leading-relaxed mb-3">
              {products.length} catalog products, {faqs.length} verified FAQ entries, and {policies.length} operational policies are loaded.
            </p>
            <div className="flex items-center justify-between text-[11px] text-[#667085]">
              <span>Knowledge Items</span>
              <span className="font-semibold text-[#172033]">{products.length + faqs.length + policies.length}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
