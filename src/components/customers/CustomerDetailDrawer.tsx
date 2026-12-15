import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import type { Customer, CustomerStatus, CustomerIntent } from '../../types';
import { 
  X, 
  Sparkles, 
  Plus, 
  Trash2, 
  Edit3,
  Clock,
  AlertCircle
} from 'lucide-react';
import { ChannelBadge, IntentBadge, CustomerStatusBadge, PriorityBadge } from '../common/Badge';
import { Button } from '../common/Button';

export const CustomerDetailDrawer: React.FC<{ customer: Customer; onClose: () => void }> = ({ customer, onClose }) => {
  const { 
    updateCustomer, 
    deleteCustomer, 
    addCustomerNote, 
    tasks, 
    addTask, 
    conversations, 
    setActiveConversationId, 
    setActiveTab
  } = useApp();

  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'memory' | 'timeline' | 'tasks'>('overview');
  const [noteInput, setNoteInput] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editName, setEditName] = useState(customer.name);
  const [editCompany, setEditCompany] = useState(customer.company || '');
  const [editStatus, setEditStatus] = useState<CustomerStatus>(customer.status);
  const [editIntent, setEditIntent] = useState<CustomerIntent>(customer.intent);

  // New task input
  const [taskTitle, setTaskTitle] = useState('');
  const [showTaskForm, setShowTaskForm] = useState(false);

  const customerTasks = tasks.filter((t) => t.customerId === customer.id);
  const customerConversations = conversations.filter((c) => c.customerId === customer.id);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSaveEdit = async () => {
    if (isSavingEdit) return;
    setIsSavingEdit(true);
    try {
      const ok = await updateCustomer(customer.id, {
        name: editName,
        company: editCompany,
        status: editStatus,
        intent: editIntent
      });
      if (ok) {
        setIsEditing(false);
      }
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleAddNote = () => {
    if (!noteInput.trim()) return;
    addCustomerNote(customer.id, noteInput);
    setNoteInput('');
  };

  const handleCreateTask = () => {
    if (!taskTitle.trim()) return;
    addTask({
      title: taskTitle,
      customerId: customer.id,
      customerName: customer.name,
      type: 'follow_up',
      priority: 'high',
      dueDate: new Date().toISOString().split('T')[0],
      status: 'pending',
      assignedUser: customer.assignedTo
    });
    setTaskTitle('');
    setShowTaskForm(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Customer details for ${customer.name}`}>
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-2xs transition-opacity animate-in fade-in duration-150"
        onClick={onClose}
      />

      <div className="relative w-full max-w-xl bg-white shadow-2xl border-l border-[#E5E7EB] flex flex-col h-full z-10 animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="p-5 border-b border-[#E5E7EB] flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-3">
            <img
              src={customer.avatar}
              alt={customer.name}
              className="w-10 h-10 rounded-full object-cover border border-slate-200"
            />
            <div>
              <h2 className="text-sm font-bold text-[#172033] flex items-center gap-2">
                {customer.name}
                <CustomerStatusBadge status={customer.status} />
              </h2>
              <p className="text-xs text-[#667085]">{customer.company || 'Private Client'} • Channel: {customer.sourceChannel.toUpperCase()}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsEditing(!isEditing)}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              title="Edit Customer"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              title="Close Drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-tab Navigation */}
        <div className="flex items-center px-5 border-b border-[#E5E7EB] bg-[#F8FAFC] text-xs font-medium gap-4">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'memory', label: 'AI Memory Core' },
              { id: 'tasks', label: `Tasks (${customerTasks.length})` },
              { id: 'timeline', label: 'Notes & Timeline' }
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              className={`py-2.5 border-b-2 font-medium transition-colors cursor-pointer ${
                activeSubTab === tab.id
                  ? 'border-[#635BFF] text-[#635BFF] font-semibold'
                  : 'border-transparent text-[#667085] hover:text-[#172033]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Drawer Body Scroll */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Edit form modal mode */}
          {isEditing && (
            <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/30 space-y-3">
              <h4 className="text-xs font-bold text-[#172033]">Edit Customer Details</h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">Full Name</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">Company</label>
                  <input
                    type="text"
                    value={editCompany}
                    onChange={(e) => setEditCompany(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as CustomerStatus)}
                    className="w-full p-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="vip">VIP Client</option>
                    <option value="active">Active</option>
                    <option value="lead">Prospect Lead</option>
                    <option value="churn_risk">Churn / Attention Risk</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600 block mb-1">Intent</label>
                  <select
                    value={editIntent}
                    onChange={(e) => setEditIntent(e.target.value as CustomerIntent)}
                    className="w-full p-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="high">High Intent</option>
                    <option value="medium">Medium Intent</option>
                    <option value="support">Customer Support</option>
                    <option value="complaint">Complaint</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button size="sm" variant="ghost" onClick={() => setIsEditing(false)}>Cancel</Button>
                <Button size="sm" variant="primary" onClick={handleSaveEdit}>Save Changes</Button>
              </div>
            </div>
          )}

          {activeSubTab === 'overview' && (
            <div className="space-y-6">
              {/* Quick Info Grid */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-[#E5E7EB] bg-slate-50/50">
                  <span className="text-[11px] text-[#667085] block">Direct Email</span>
                  <span className="font-semibold text-[#172033] mt-0.5 block truncate">{customer.email}</span>
                </div>
                <div className="p-3 rounded-lg border border-[#E5E7EB] bg-slate-50/50">
                  <span className="text-[11px] text-[#667085] block">Phone / Mobile</span>
                  <span className="font-semibold text-[#172033] mt-0.5 block">{customer.phone}</span>
                </div>
                <div className="p-3 rounded-lg border border-[#E5E7EB] bg-slate-50/50">
                  <span className="text-[11px] text-[#667085] block">Assigned Operator</span>
                  <span className="font-semibold text-[#172033] mt-0.5 block">{customer.assignedTo}</span>
                </div>
                <div className="p-3 rounded-lg border border-[#E5E7EB] bg-slate-50/50">
                  <span className="text-[11px] text-[#667085] block">Channel & Intent</span>
                  <div className="flex items-center gap-1.5 mt-1">
                    <ChannelBadge channel={customer.sourceChannel} />
                    <IntentBadge intent={customer.intent} />
                  </div>
                </div>
              </div>

              {/* Tags */}
              <div>
                <span className="text-xs font-bold text-[#172033] block mb-2">Customer Tags</span>
                <div className="flex flex-wrap gap-1.5">
                  {customer.tags.map((tag, idx) => (
                    <span key={idx} className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Associated Conversations */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[#172033]">Active Conversations</span>
                </div>
                {customerConversations.length > 0 ? (
                  <div className="space-y-2">
                    {customerConversations.map((conv) => (
                      <div
                        key={conv.id}
                        onClick={() => {
                          setActiveConversationId(conv.id);
                          setActiveTab('inbox');
                          onClose();
                        }}
                        className="p-3 rounded-lg border border-[#E5E7EB] hover:bg-slate-50 cursor-pointer transition-colors flex items-center justify-between"
                      >
                        <div className="min-w-0 pr-3">
                          <div className="flex items-center gap-2 mb-0.5">
                            <ChannelBadge channel={conv.channel} />
                            <span className="text-xs font-semibold text-[#172033]">Thread #{conv.id}</span>
                          </div>
                          <p className="text-xs text-[#667085] truncate">{conv.lastMessageText}</p>
                        </div>
                        <Button size="sm" variant="ghost">Open</Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#667085] italic">No active conversations found.</p>
                )}
              </div>
            </div>
          )}

          {activeSubTab === 'memory' && (
            <div className="space-y-5">
              {/* AI Memory Core Card */}
              <div className="p-4 rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/40 to-white space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#635BFF]" />
                    <h3 className="text-xs font-bold text-[#172033]">Synthesized Intelligence Memory</h3>
                  </div>
                  <span className="text-[10px] font-semibold text-[#635BFF] bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    Customer Memory
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">Executive Summary</span>
                  <p className="text-xs text-slate-800 leading-relaxed bg-white p-3 rounded-lg border border-indigo-100">
                    {customer.memory.lastSummary}
                  </p>
                </div>

                {/* Preferences */}
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1.5">Customer Preferences</span>
                  <div className="space-y-1">
                    {customer.memory.preferences.map((p, i) => (
                      <div key={i} className="text-xs text-slate-700 flex items-start gap-2 bg-white/80 p-2 rounded border border-slate-100">
                        <span className="text-[#635BFF] font-bold">✓</span>
                        <span>{p}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Products Interested */}
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1.5">Products / Services Discussed</span>
                  <div className="flex flex-wrap gap-1.5">
                    {customer.memory.productsInterested.map((prod, i) => (
                      <span key={i} className="px-2 py-0.5 rounded text-xs bg-white text-slate-800 border border-slate-200 font-medium">
                        {prod}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Commitments Made by Company */}
                <div>
                  <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1.5">Important Commitments Made</span>
                  <div className="space-y-1">
                    {customer.memory.commitments.map((com, i) => (
                      <div key={i} className="text-xs text-emerald-800 bg-emerald-50/70 border border-emerald-200 p-2 rounded flex items-start gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{com}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Outstanding Issues */}
                {customer.memory.outstandingIssues.length > 0 && (
                  <div>
                    <span className="text-[11px] font-semibold text-rose-600 uppercase tracking-wider block mb-1.5">Outstanding Open Issues</span>
                    <div className="space-y-1">
                      {customer.memory.outstandingIssues.map((iss, i) => (
                        <div key={i} className="text-xs text-rose-800 bg-rose-50 border border-rose-200 p-2 rounded flex items-start gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                          <span>{iss}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeSubTab === 'tasks' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#172033]">Follow-up Tasks</span>
                <Button size="sm" variant="subtle" onClick={() => setShowTaskForm(!showTaskForm)} icon={<Plus className="w-3 h-3" />}>
                  Add Task
                </Button>
              </div>

              {showTaskForm && (
                <div className="p-3 border border-slate-200 rounded-lg bg-slate-50 space-y-2">
                  <input
                    type="text"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="E.g. Send updated pricing proposal"
                    className="w-full text-xs p-2 border border-slate-300 rounded bg-white outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setShowTaskForm(false)}>Cancel</Button>
                    <Button size="sm" variant="primary" onClick={handleCreateTask}>Create Task</Button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {customerTasks.length > 0 ? (
                  customerTasks.map((t) => (
                    <div key={t.id} className="p-3 rounded-lg border border-[#E5E7EB] bg-white flex items-center justify-between">
                      <div>
                        <p className="text-xs font-semibold text-[#172033]">{t.title}</p>
                        <p className="text-[11px] text-[#667085] mt-0.5">Due: {t.dueDate} • Assigned: {t.assignedUser}</p>
                      </div>
                      <PriorityBadge priority={t.priority} />
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[#667085] italic">No active tasks created for this customer.</p>
                )}
              </div>
            </div>
          )}

          {activeSubTab === 'timeline' && (
            <div className="space-y-4">
              {/* Add Note Input */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-[#172033]">Add Note</span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddNote()}
                    placeholder="Enter customer note..."
                    className="flex-1 text-xs px-3 py-2 rounded-lg border border-[#E5E7EB] outline-none focus:border-[#635BFF]"
                  />
                  <Button size="sm" variant="primary" onClick={handleAddNote}>Save</Button>
                </div>
              </div>

              {/* Notes List */}
              <div className="space-y-2.5 pt-2">
                {customer.notes.map((n) => (
                  <div key={n.id} className="p-3 rounded-lg border border-[#E5E7EB] bg-slate-50 text-xs">
                    <div className="flex justify-between items-center text-slate-400 text-[10px] mb-1">
                      <span className="font-semibold text-slate-700">{n.author}</span>
                      <span>{n.createdAt}</span>
                    </div>
                    <p className="text-slate-800 leading-relaxed">{n.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        <div className="p-4 border-t border-[#E5E7EB] bg-slate-50 flex items-center justify-between">
          <Button
            size="sm"
            variant="ghost"
            disabled={isDeleting}
            onClick={async () => {
              if (isDeleting) return;
              if (confirm(`Are you sure you want to delete ${customer.name}?`)) {
                setIsDeleting(true);
                try {
                  const ok = await deleteCustomer(customer.id);
                  if (ok) {
                    onClose();
                  }
                } finally {
                  setIsDeleting(false);
                }
              }
            }}
            className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
            icon={<Trash2 className="w-3.5 h-3.5" />}
          >
            {isDeleting ? 'Deleting...' : 'Delete Customer'}
          </Button>

          <Button size="sm" variant="outline" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
};
