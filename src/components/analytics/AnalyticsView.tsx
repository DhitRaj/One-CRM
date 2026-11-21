import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  BarChart3, 
  TrendingUp, 
  Clock, 
  Users, 
  MessageSquare, 
  CheckCircle2, 
  AlertCircle, 
  PieChart, 
  Calendar, 
  Download,
  Flame,
  ArrowUpRight
} from 'lucide-react';
import { Button } from '../common/Button';

export const AnalyticsView: React.FC = () => {
  const { analytics, addToast } = useApp();

  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d'>('7d');

  const stats = [
    {
      title: 'Total Conversations',
      value: analytics.totalConversations,
      change: '+14% vs prev period',
      icon: <MessageSquare className="w-4 h-4 text-[#635BFF]" />,
      bg: 'bg-indigo-50'
    },
    {
      title: 'New Customers Acquired',
      value: analytics.newCustomers,
      change: '+22% growth',
      icon: <Users className="w-4 h-4 text-emerald-600" />,
      bg: 'bg-emerald-50'
    },
    {
      title: 'Average Response Time',
      value: analytics.avgResponseTime,
      change: '-45s faster with AI',
      icon: <Clock className="w-4 h-4 text-sky-600" />,
      bg: 'bg-sky-50'
    },
    {
      title: 'Lead Conversion Rate',
      value: analytics.conversionRate,
      change: '+3.8% conversion',
      icon: <TrendingUp className="w-4 h-4 text-amber-600" />,
      bg: 'bg-amber-50'
    },
    {
      title: 'Follow-ups Completed',
      value: analytics.completedFollowups,
      change: '92% on-time completion',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-600" />,
      bg: 'bg-emerald-50'
    },
    {
      title: 'Unresolved / Attention',
      value: analytics.unresolvedConversations,
      change: '2 pending manager review',
      icon: <AlertCircle className="w-4 h-4 text-rose-600" />,
      bg: 'bg-rose-50'
    }
  ];

  return (
    <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl lg:text-2xl font-bold text-[#172033] tracking-tight">Intelligence & Performance Analytics</h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
              Demo Metrics
            </span>
          </div>
          <p className="text-xs lg:text-sm text-[#667085] mt-1">
            Omnichannel volume trends, customer intent breakdown, and AI autonomous handling velocity.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Time Filter */}
          <div className="flex items-center p-0.5 rounded-lg border border-[#E5E7EB] bg-white text-xs shadow-2xs">
            {(['7d', '30d', '90d'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setTimeRange(r)}
                className={`px-3 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  timeRange === r ? 'bg-[#635BFF] text-white shadow-xs' : 'text-[#667085] hover:text-[#172033]'
                }`}
              >
                {r === '7d' ? 'Last 7 Days' : r === '30d' ? 'Last 30 Days' : 'Quarter'}
              </button>
            ))}
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={() => addToast({ title: 'Report Exported (Demo)', description: 'CSV summary generated.', type: 'info' })}
            icon={<Download className="w-3.5 h-3.5" />}
          >
            Export
          </Button>
        </div>
      </div>

      {/* 6 Key Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {stats.map((s, idx) => (
          <div key={idx} className="p-4 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#667085] leading-tight truncate">{s.title}</span>
              <div className={`p-1.5 rounded-lg ${s.bg}`}>
                {s.icon}
              </div>
            </div>
            <p className="text-xl font-bold text-[#172033] tracking-tight mt-1">{s.value}</p>
            <span className="text-[10px] font-medium text-emerald-600 block truncate">{s.change}</span>
          </div>
        ))}
      </div>

      {/* Main Charts: Conversation Activity & Intent Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Daily Conversation Trends */}
        <div className="lg:col-span-2 p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#172033]">Daily Conversation Distribution</h3>
              <p className="text-xs text-[#667085] mt-0.5">Ratio of AI auto-resolved messages vs human team escalations.</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#635BFF]" />
                <span className="text-slate-600">AI Autonomous</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-300" />
                <span className="text-slate-600">Human Handled</span>
              </div>
            </div>
          </div>

          {/* SVG Visual Bars */}
          <div className="pt-6 pb-2">
            <div className="grid grid-cols-7 gap-4 items-end h-48 border-b border-slate-100 pb-2">
              {analytics.activityByDay.map((d) => {
                const total = d.count;
                const aiPct = (d.aiHandled / total) * 100;

                return (
                  <div key={d.day} className="flex flex-col items-center gap-2 group h-full justify-end">
                    <span className="text-[10px] font-mono text-slate-400 group-hover:text-[#635BFF] font-semibold">
                      {total}
                    </span>
                    <div className="w-full max-w-[42px] bg-slate-100 rounded-t-lg overflow-hidden flex flex-col justify-end h-36 relative">
                      <div
                        style={{ height: `${100 - aiPct}%` }}
                        className="w-full bg-slate-300 transition-all duration-300"
                        title={`Human Handled: ${d.humanHandled}`}
                      />
                      <div
                        style={{ height: `${aiPct}%` }}
                        className="w-full bg-[#635BFF] hover:bg-[#5248E6] transition-all duration-300"
                        title={`AI Handled: ${d.aiHandled}`}
                      />
                    </div>
                    <span className="text-xs font-semibold text-slate-600 group-hover:text-[#172033]">
                      {d.day}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-[#667085] pt-2">
            <span>Peak Activity: Friday (42 inquiries)</span>
            <span className="font-semibold text-emerald-600">77.4% Overall AI Autonomy Rate</span>
          </div>
        </div>

        {/* Right 1 Col: Customer Intent Breakdown */}
        <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#172033]">Intent Classification</h3>
            <p className="text-xs text-[#667085] mt-0.5">Automated detection of customer purchase readiness.</p>
          </div>

          <div className="space-y-3 pt-2">
            {analytics.intentDistribution.map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#172033] flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                    {item.label}
                  </span>
                  <span className="text-slate-500 font-mono text-[11px]">{item.count} ({item.percentage}%)</span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${item.percentage}%`, backgroundColor: item.color }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-100 text-xs text-emerald-900 mt-4 leading-relaxed">
            <strong className="block font-semibold mb-0.5">AI Intent Insight:</strong>
            High-intent leads represent 37% of inbound traffic, with 68 enterprise-level product inquiries identified this week.
          </div>
        </div>
      </div>

      {/* Channel Volume Breakdown Bar */}
      <div className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#172033]">Omnichannel Traffic Share</h3>
            <p className="text-xs text-[#667085] mt-0.5">Conversation origin breakdown across integrated channels.</p>
          </div>
          <span className="text-xs font-semibold text-slate-700">6 Channels Active</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {analytics.channelDistribution.map((ch) => (
            <div key={ch.channel} className="p-3 rounded-lg border border-slate-100 bg-slate-50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">{ch.channel}</span>
                <span className="text-[11px] font-mono text-slate-500">{ch.percentage}%</span>
              </div>
              <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${ch.percentage}%`, backgroundColor: ch.color }}
                />
              </div>
              <span className="text-[10px] text-slate-400 block">{ch.count} total messages</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
