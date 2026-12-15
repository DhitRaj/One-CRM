import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { 
  Zap, 
  CheckCircle2, 
  Plus, 
  History, 
  ToggleLeft, 
  ToggleRight
} from 'lucide-react';
import type { AutomationRule } from '../../types';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

export const AutomationsView: React.FC = () => {
  const { automations, toggleAutomation, addAutomation } = useApp();
  const { isDemoMode } = useAuth();

  const [filter, setFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [selectedRule, setSelectedRule] = useState<AutomationRule | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  // New automation form
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [trigger, setTrigger] = useState('New incoming lead detected');
  const [action, setAction] = useState('Notify Workspace Owner + Create CRM Record');

  const activeWorkflowsCount = automations.filter((rule) => rule.status === 'active').length;

  const filtered = automations.filter((rule) => {
    if (filter === 'active') return rule.status === 'active';
    if (filter === 'paused') return rule.status === 'paused';
    return true;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const created = await addAutomation({
      name,
      description,
      trigger,
      action,
      status: 'active',
      lastRun: 'Never'
    });
    if (created) {
      setName('');
      setDescription('');
      setIsCreateOpen(false);
    }
  };

  return (
    <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl lg:text-2xl font-bold text-[#172033] tracking-tight">Automations Center</h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              Workflow Rules
            </span>
          </div>
          <p className="text-xs lg:text-sm text-[#667085] mt-1">
            Event-driven business rules connecting customer intents, escalations, reminders, and follow-ups.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="md"
            variant="primary"
            disabled={!isDemoMode}
            onClick={() => setIsCreateOpen(true)}
            icon={<Plus className="w-4 h-4" />}
            title={!isDemoMode ? 'Automation rule creation is not yet enabled in Live mode.' : undefined}
          >
            {isDemoMode ? 'Create Automation' : 'Create Automation (Unavailable)'}
          </Button>
        </div>
      </div>

      {/* Integration Notice Banner */}
      <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/30 flex items-start sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-indigo-100 text-[#635BFF]">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <span className="font-bold text-[#172033]">
              {isDemoMode ? 'Workflow Automation Rules' : 'Workflow Creation Not Yet Connected'}
            </span>
            <p className="text-[#667085] text-[11px] mt-0.5">
              {isDemoMode
                ? 'UI contracts, triggers, and execution logs are pre-structured for seamless bidirectional webhook integration with n8n.'
                : 'Existing workspace automations can be toggled on or paused. Creating new automation rules and executing webhooks require backend workflow integration.'}
            </p>
          </div>
        </div>
        <span className="text-[11px] font-mono font-semibold text-slate-500 bg-white px-2.5 py-1 rounded border border-slate-200 shrink-0">
          {activeWorkflowsCount} Workflow{activeWorkflowsCount === 1 ? '' : 's'} Active
        </span>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        {(['all', 'active', 'paused'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
              filter === tab
                ? 'bg-[#172033] text-white'
                : 'bg-white border border-[#E5E7EB] text-[#667085] hover:text-[#172033]'
            }`}
          >
            {tab === 'all' ? `All (${automations.length})` : tab}
          </button>
        ))}
      </div>

      {/* Automation Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((auto) => {
          const isActive = auto.status === 'active';

          return (
            <div
              key={auto.id}
              className={`p-5 rounded-xl border transition-all bg-white shadow-2xs hover:shadow-xs flex flex-col justify-between ${
                isActive ? 'border-[#E5E7EB]' : 'border-slate-200 bg-slate-50/50 opacity-80'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    <div className={`p-2 rounded-lg ${isActive ? 'bg-indigo-50 text-[#635BFF]' : 'bg-slate-100 text-slate-400'}`}>
                      <Zap className="w-4 h-4" />
                    </div>
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {auto.status.toUpperCase()}
                    </span>
                  </div>

                  {/* Toggle button */}
                  <button
                    onClick={() => toggleAutomation(auto.id)}
                    className="cursor-pointer"
                    title={isActive ? 'Pause rule' : 'Activate rule'}
                  >
                    {isActive ? (
                      <ToggleRight className="w-6 h-6 text-[#635BFF]" />
                    ) : (
                      <ToggleLeft className="w-6 h-6 text-slate-400" />
                    )}
                  </button>
                </div>

                <h3 className="text-sm font-bold text-[#172033] leading-snug">{auto.name}</h3>
                <p className="text-xs text-[#667085] mt-1.5 leading-relaxed">{auto.description}</p>

                {/* Workflow Trigger -> Action Diagram */}
                <div className="mt-4 p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs space-y-2">
                  <div className="flex items-start gap-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mt-0.5">WHEN</span>
                    <span className="text-slate-700 font-medium">{auto.trigger}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="text-[10px] font-bold text-[#635BFF] uppercase tracking-wider shrink-0 mt-0.5">THEN</span>
                    <span className="text-[#635BFF] font-medium">{auto.action}</span>
                  </div>
                </div>
              </div>

              {/* Stats Footer */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#667085]">
                <div className="flex items-center gap-3">
                  <span>Last run: <strong className="text-[#172033]">{auto.lastRun}</strong></span>
                  <span>Runs: <strong className="text-[#172033]">{auto.runsCount}</strong></span>
                </div>

                <button
                  onClick={() => setSelectedRule(auto)}
                  className="text-[#635BFF] hover:underline font-medium flex items-center gap-1 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Execution Logs</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Execution Logs Modal */}
      {selectedRule && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedRule(null)}
          title={`Execution History: ${selectedRule.name}`}
          subtitle="Detailed audit trail of automated triggers and task executions"
          maxWidth="lg"
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between">
              <div>
                <span className="text-[11px] text-slate-500 block">Overall Success Rate</span>
                <span className="text-sm font-bold text-emerald-600">{selectedRule.successRate}%</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-500 block">Total Executions</span>
                <span className="text-sm font-bold text-[#172033]">{selectedRule.runsCount}</span>
              </div>
              <div>
                <span className="text-[11px] text-slate-500 block">Status</span>
                <span className="text-xs font-bold capitalize text-[#635BFF]">{selectedRule.status}</span>
              </div>
            </div>

            <div>
              <span className="text-xs font-bold text-[#172033] block mb-2">Recent Execution Events</span>
              <div className="space-y-2">
                {selectedRule.recentLogs.length > 0 ? (
                  selectedRule.recentLogs.map((log) => (
                    <div key={log.id} className="p-3 rounded-lg border border-slate-100 bg-white flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <div className="flex justify-between items-center text-[10px] text-slate-400">
                          <span className="font-semibold text-emerald-700">STATUS: {log.status.toUpperCase()}</span>
                          <span>{log.timestamp}</span>
                        </div>
                        <p className="text-xs text-slate-700 mt-0.5">{log.details}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 italic">No recent execution logs recorded for this rule.</p>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <Button size="sm" variant="outline" onClick={() => setSelectedRule(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Create Automation Modal */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Create Automation Rule"
        subtitle="Configure event triggers and automated actions"
        maxWidth="md"
      >
        <form onSubmit={handleCreate} className="space-y-4 text-xs">
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">Automation Title *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="E.g. VIP Customer Inquiry Escalation"
              className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none focus:border-[#635BFF]"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does this rule achieve?"
              className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">Trigger Event (WHEN)</label>
            <select
              value={trigger}
              onChange={(e) => setTrigger(e.target.value)}
              className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none bg-white"
            >
              <option value="New incoming lead detected">New incoming lead detected across any channel</option>
              <option value="Customer sentiment score is negative">Customer sentiment score is negative (Complaint)</option>
              <option value="Unanswered message exceeds 15 minutes">Unanswered message exceeds 15 minutes</option>
              <option value="High purchase intent detected (>80%)">High purchase intent detected (&gt;80%)</option>
              <option value="Follow-up task becomes overdue">Follow-up task becomes overdue</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">Target Action (THEN)</label>
            <select
              value={action}
              onChange={(e) => setAction(e.target.value)}
              className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none bg-white"
            >
              <option value="Notify Workspace Owner + Create CRM Record">Notify Workspace Owner + Create CRM Record</option>
              <option value="Set Priority = Urgent & Alert Duty Engineer">Set Priority = Urgent &amp; Alert Duty Engineer</option>
              <option value="Generate Scheduled Callback Task">Generate Scheduled Callback Task</option>
              <option value="Dispatch Telegram / Slack Notification">Dispatch Telegram / Slack Notification</option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
            <Button type="button" size="sm" variant="ghost" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" variant="primary">
              Create Rule
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
