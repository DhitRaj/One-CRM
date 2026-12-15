import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { resolveLiveOperatorName } from '../../context/live-mode-helpers';
import { 
  CheckSquare, 
  Plus, 
  Search, 
  Calendar, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  Trash2, 
  Edit3, 
  User, 
  Phone, 
  FileText, 
  Sparkles
} from 'lucide-react';
import type { Task, TaskType } from '../../types';
import { PriorityBadge, TaskStatusBadge } from '../common/Badge';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

export const TaskListView: React.FC = () => {
  const { 
    tasks, 
    addTask, 
    updateTask, 
    deleteTask, 
    toggleTaskStatus, 
    customers, 
    setSelectedCustomerId, 
    setActiveTab,
    setActiveConversationId,
    conversations
  } = useApp();
  const { isDemoMode, user } = useAuth();
  const defaultAssignee = resolveLiveOperatorName({ isDemoMode, user });

  const [todayStr] = useState(() => new Date().toISOString().split('T')[0]);

  const [activeView, setActiveView] = useState<'all' | 'today' | 'upcoming' | 'overdue' | 'completed'>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  // Task creation/editing modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [taskType, setTaskType] = useState<TaskType>('follow_up');
  const [taskPriority, setTaskPriority] = useState<any>('high');
  const [taskDueDate, setTaskDueDate] = useState(todayStr);
  const [taskAssignee, setTaskAssignee] = useState(defaultAssignee);

  // Filtering
  const filteredTasks = tasks.filter((task) => {
    if (activeView === 'completed') {
      if (task.status !== 'completed') return false;
    } else {
      if (activeView === 'all' && task.status === 'completed') return true;
      if (activeView === 'today') {
        if (task.status === 'completed' || task.dueDate !== todayStr) return false;
      }
      if (activeView === 'overdue') {
        if (task.status === 'completed' || task.dueDate >= todayStr) return false;
      }
      if (activeView === 'upcoming') {
        if (task.status === 'completed' || task.dueDate <= todayStr) return false;
      }
    }

    if (typeFilter !== 'all' && task.type !== typeFilter) return false;
    if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        task.title.toLowerCase().includes(q) ||
        (task.customerName && task.customerName.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;

    const matchedCust = customers.find((c) => c.name === selectedCustomer || c.id === selectedCustomer);

    if (editingTaskId) {
      updateTask(editingTaskId, {
        title: taskTitle,
        customerName: matchedCust ? matchedCust.name : selectedCustomer || undefined,
        customerId: matchedCust ? matchedCust.id : undefined,
        type: taskType,
        priority: taskPriority,
        dueDate: taskDueDate,
        assignedUser: taskAssignee
      });
    } else {
      addTask({
        title: taskTitle,
        customerName: matchedCust ? matchedCust.name : selectedCustomer || undefined,
        customerId: matchedCust ? matchedCust.id : undefined,
        type: taskType,
        priority: taskPriority,
        dueDate: taskDueDate,
        status: 'pending',
        assignedUser: taskAssignee
      });
    }

    setIsModalOpen(false);
  };

  const openCreateModal = () => {
    setEditingTaskId(null);
    setTaskTitle('');
    setSelectedCustomer('');
    setTaskType('follow_up');
    setTaskPriority('high');
    setTaskDueDate(todayStr);
    setTaskAssignee(defaultAssignee);
    setIsModalOpen(true);
  };

  const openEditModal = (t: Task) => {
    setEditingTaskId(t.id);
    setTaskTitle(t.title);
    setSelectedCustomer(t.customerName || '');
    setTaskType(t.type);
    setTaskPriority(t.priority);
    setTaskDueDate(t.dueDate);
    setTaskAssignee(t.assignedUser);
    setIsModalOpen(true);
  };

  const typeLabels: Record<TaskType, { label: string; icon: React.ReactNode }> = {
    follow_up: { label: 'Follow-up', icon: <Clock className="w-3.5 h-3.5 text-indigo-600" /> },
    call_customer: { label: 'Call Customer', icon: <Phone className="w-3.5 h-3.5 text-amber-600" /> },
    send_quotation: { label: 'Send Quotation', icon: <FileText className="w-3.5 h-3.5 text-emerald-600" /> },
    resolve_complaint: { label: 'Resolve Issue', icon: <AlertTriangle className="w-3.5 h-3.5 text-rose-600" /> },
    confirm_booking: { label: 'Confirm Booking', icon: <CheckCircle2 className="w-3.5 h-3.5 text-sky-600" /> },
    review_customer: { label: 'Review Client', icon: <Sparkles className="w-3.5 h-3.5 text-purple-600" /> },
    custom: { label: 'General Task', icon: <CheckSquare className="w-3.5 h-3.5 text-slate-600" /> }
  };

  return (
    <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-[#172033] tracking-tight">Tasks & Operational Follow-ups</h1>
          <p className="text-xs lg:text-sm text-[#667085] mt-1">
            Track customer commitments, urgent escalations, scheduled callbacks, and quotes.
          </p>
        </div>

        <Button
          size="md"
          variant="primary"
          onClick={openCreateModal}
          icon={<Plus className="w-4 h-4" />}
        >
          Create Task
        </Button>
      </div>

      {/* Filter Views Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs">
        {/* View Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto text-xs no-scrollbar">
          {[
            { id: 'all', label: 'All Tasks', count: tasks.length },
            { id: 'today', label: 'Due Today', count: tasks.filter((t) => t.dueDate === todayStr && t.status !== 'completed').length },
            { id: 'upcoming', label: 'Upcoming', count: tasks.filter((t) => t.dueDate > todayStr && t.status !== 'completed').length },
            { id: 'overdue', label: 'Overdue', count: tasks.filter((t) => t.dueDate < todayStr && t.status !== 'completed').length },
            { id: 'completed', label: 'Completed', count: tasks.filter((t) => t.status === 'completed').length }
          ].map((v) => (
            <button
              key={v.id}
              onClick={() => setActiveView(v.id as any)}
              className={`px-3 py-1.5 rounded-lg font-medium transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeView === v.id
                  ? 'bg-[#172033] text-white shadow-2xs'
                  : 'text-[#667085] hover:text-[#172033] hover:bg-slate-100'
              }`}
            >
              <span>{v.label}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                activeView === v.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
              }`}>
                {v.count}
              </span>
            </button>
          ))}
        </div>

        {/* Right Search & Selects */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="w-full pl-8 pr-2.5 py-1 text-xs border border-[#E5E7EB] rounded-lg bg-slate-50 outline-none focus:bg-white"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="text-xs border border-[#E5E7EB] rounded-lg px-2.5 py-1 bg-slate-50 text-[#172033] outline-none"
          >
            <option value="all">All Types</option>
            <option value="follow_up">Follow-up</option>
            <option value="call_customer">Call Customer</option>
            <option value="send_quotation">Send Quotation</option>
            <option value="resolve_complaint">Resolve Issue</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="text-xs border border-[#E5E7EB] rounded-lg px-2.5 py-1 bg-slate-50 text-[#172033] outline-none"
          >
            <option value="all">All Priorities</option>
            <option value="high">High Priority</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {/* Task Cards & Table */}
      <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-2xs overflow-hidden">
        <div className="divide-y divide-[#E5E7EB]">
          {filteredTasks.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#667085]">
              No tasks found in this view.
            </div>
          ) : (
            filteredTasks.map((task) => {
              const isOverdue = task.dueDate < todayStr && task.status !== 'completed';
              const tInfo = typeLabels[task.type] || typeLabels.custom;
              const linkedConv = conversations.find((c) => c.id === task.conversationId || c.customerId === task.customerId);

              return (
                <div
                  key={task.id}
                  className={`p-4 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    task.status === 'completed' ? 'bg-slate-50/60 opacity-75' : 'hover:bg-slate-50/80'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {/* Completion Checkbox */}
                    <button
                      onClick={() => toggleTaskStatus(task.id)}
                      className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                        task.status === 'completed'
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-slate-300 hover:border-[#635BFF] bg-white'
                      }`}
                    >
                      {task.status === 'completed' && <CheckCircle2 className="w-4 h-4" />}
                    </button>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs font-semibold ${task.status === 'completed' ? 'line-through text-slate-500' : 'text-[#172033]'}`}>
                          {task.title}
                        </span>
                        <PriorityBadge priority={task.priority} />
                        <TaskStatusBadge status={task.status} />
                      </div>

                      <div className="flex items-center gap-3 mt-1.5 text-[11px] text-[#667085] flex-wrap">
                        {/* Task Type */}
                        <span className="flex items-center gap-1 font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                          {tInfo.icon}
                          <span>{tInfo.label}</span>
                        </span>

                        {/* Customer */}
                        {task.customerName && (
                          <span
                            onClick={() => {
                              if (task.customerId) {
                                setSelectedCustomerId(task.customerId);
                                setActiveTab('customers');
                              }
                            }}
                            className="text-[#635BFF] hover:underline font-medium cursor-pointer"
                          >
                            @{task.customerName}
                          </span>
                        )}

                        {/* Due Date */}
                        <span className={`flex items-center gap-1 ${isOverdue ? 'text-rose-600 font-semibold' : ''}`}>
                          <Calendar className="w-3 h-3" />
                          <span>{task.dueDate} {isOverdue ? '(Overdue)' : ''}</span>
                        </span>

                        {/* Assignee */}
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3 text-slate-400" />
                          <span>{task.assignedUser}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                    {linkedConv && (
                      <Button
                        size="sm"
                        variant="subtle"
                        onClick={() => {
                          setActiveConversationId(linkedConv.id);
                          setActiveTab('inbox');
                        }}
                      >
                        Open Inbox
                      </Button>
                    )}

                    <button
                      onClick={() => openEditModal(task)}
                      className="p-1.5 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                      title="Edit Task"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteTask(task.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                      title="Delete Task"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Task Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingTaskId ? 'Edit Task' : 'Create Follow-up Task'}
        subtitle="Schedule customer actions and assign to workspace operators"
        maxWidth="md"
      >
        <form onSubmit={handleSaveTask} className="space-y-4 text-xs">
          <div>
            <label className="text-[11px] font-semibold text-slate-600 block mb-1">Task Title / Commitment *</label>
            <input
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="E.g. Send revised Net-30 quote with 8% partner discount"
              className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none focus:border-[#635BFF]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Related Customer</label>
              <select
                value={selectedCustomer}
                onChange={(e) => setSelectedCustomer(e.target.value)}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none bg-white"
              >
                <option value="">-- None / General --</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name} ({c.company || 'Private'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Task Type</label>
              <select
                value={taskType}
                onChange={(e) => setTaskType(e.target.value as any)}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none bg-white"
              >
                <option value="follow_up">Follow-up</option>
                <option value="call_customer">Call Customer</option>
                <option value="send_quotation">Send Quotation</option>
                <option value="resolve_complaint">Resolve Issue</option>
                <option value="confirm_booking">Confirm Booking</option>
                <option value="review_customer">Review Client</option>
                <option value="custom">General Task</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Priority</label>
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as any)}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none bg-white"
              >
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Due Date</label>
              <input
                type="date"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
                className="w-full p-2 border border-[#E5E7EB] rounded-lg outline-none bg-white"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Assigned Person</label>
              <input
                type="text"
                value={taskAssignee}
                onChange={(e) => setTaskAssignee(e.target.value)}
                className="w-full p-2 border border-[#E5E7EB] rounded-lg outline-none bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#E5E7EB]">
            <Button type="button" size="sm" variant="ghost" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm" variant="primary">
              Save Task
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
