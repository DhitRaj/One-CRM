import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  Search, 
  MessageSquare, 
  ChevronRight, 
  UserPlus, 
  ArrowUpDown
} from 'lucide-react';
import { ChannelBadge, IntentBadge, CustomerStatusBadge } from '../common/Badge';
import { Button } from '../common/Button';
import { AddCustomerModal } from './AddCustomerModal';
import { CustomerDetailDrawer } from './CustomerDetailDrawer';

export const CustomerListView: React.FC = () => {
  const { 
    customers, 
    selectedCustomerId, 
    setSelectedCustomerId, 
    setActiveConversationId, 
    setActiveTab,
    conversations 
  } = useApp();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [intentFilter, setIntentFilter] = useState<string>('all');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'intent'>('recent');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);

  // Filter & sort logic
  const filteredCustomers = customers
    .filter((cust) => {
      if (statusFilter !== 'all' && cust.status !== statusFilter) return false;
      if (intentFilter !== 'all' && cust.intent !== intentFilter) return false;
      if (channelFilter !== 'all' && cust.sourceChannel !== channelFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          cust.name.toLowerCase().includes(q) ||
          cust.email.toLowerCase().includes(q) ||
          cust.phone.includes(q) ||
          (cust.company && cust.company.toLowerCase().includes(q))
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'intent') {
        const score: Record<string, number> = { high: 4, complaint: 3, medium: 2, support: 1, low: 0 };
        return (score[b.intent] || 0) - (score[a.intent] || 0);
      }
      return 0;
    });

  return (
    <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-[#172033] tracking-tight">Customers & Client Memory</h1>
          <p className="text-xs lg:text-sm text-[#667085] mt-1">
            Omnichannel customer identity, interaction history, preferences, and commitments.
          </p>
        </div>

        <Button
          size="md"
          variant="primary"
          onClick={() => setIsAddModalOpen(true)}
          icon={<UserPlus className="w-4 h-4" />}
        >
          Add Customer Record
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3.5 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, company, email, phone..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-slate-50 text-xs text-[#172033] placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#635BFF]"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs border border-[#E5E7EB] rounded-lg px-2.5 py-1.5 bg-slate-50 text-[#172033] outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="vip">VIP</option>
            <option value="active">Active</option>
            <option value="lead">Prospect Lead</option>
            <option value="churn_risk">Attention Risk</option>
          </select>

          {/* Intent Filter */}
          <select
            value={intentFilter}
            onChange={(e) => setIntentFilter(e.target.value)}
            className="text-xs border border-[#E5E7EB] rounded-lg px-2.5 py-1.5 bg-slate-50 text-[#172033] outline-none"
          >
            <option value="all">All Intents</option>
            <option value="high">High Intent</option>
            <option value="medium">Medium Intent</option>
            <option value="support">Support</option>
            <option value="complaint">Complaint</option>
          </select>

          {/* Channel Filter */}
          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="text-xs border border-[#E5E7EB] rounded-lg px-2.5 py-1.5 bg-slate-50 text-[#172033] outline-none"
            aria-label="Filter by channel"
          >
            <option value="all">All Channels</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="call">Phone Call</option>
            <option value="web">Web Chat</option>
            <option value="email">Email</option>
            <option value="instagram">Instagram</option>
            <option value="facebook">Facebook</option>
          </select>

          {/* Sort By Selector */}
          <div className="flex items-center gap-1.5 border border-[#E5E7EB] rounded-lg px-2 py-1 bg-slate-50 text-xs text-slate-600">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent text-xs text-[#172033] outline-none font-medium"
              aria-label="Sort customers"
            >
              <option value="recent">Sort: Most Recent</option>
              <option value="name">Sort: Name (A-Z)</option>
              <option value="intent">Sort: Highest Intent</option>
            </select>
          </div>
        </div>
      </div>

      {/* Customer Directory Table */}
      <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-[#667085] font-semibold select-none">
              <tr>
                <th className="py-3 px-4">Customer & Company</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Source Channel</th>
                <th className="py-3 px-4">Lifecycle Status</th>
                <th className="py-3 px-4">Intent</th>
                <th className="py-3 px-4">Last Activity</th>
                <th className="py-3 px-4">Lead Owner</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[#667085]">
                    No customers match the active filters.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((cust) => {
                  const linkedConv = conversations.find((c) => c.customerId === cust.id);

                  return (
                    <tr
                      key={cust.id}
                      onClick={() => setSelectedCustomerId(cust.id)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer group"
                    >
                      {/* Name & Avatar */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={cust.avatar}
                            alt={cust.name}
                            className="w-8 h-8 rounded-full object-cover border border-slate-200"
                          />
                          <div className="min-w-0">
                            <span className="font-bold text-[#172033] group-hover:text-[#635BFF] transition-colors block truncate">
                              {cust.name}
                            </span>
                            <span className="text-[11px] text-[#667085] block truncate">
                              {cust.company || 'Private Client'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="py-3 px-4 text-slate-700">
                        <div className="space-y-0.5">
                          <p className="text-[11px] truncate max-w-[150px]">{cust.email}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{cust.phone}</p>
                        </div>
                      </td>

                      {/* Channel */}
                      <td className="py-3 px-4">
                        <ChannelBadge channel={cust.sourceChannel} />
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        <CustomerStatusBadge status={cust.status} />
                      </td>

                      {/* Intent */}
                      <td className="py-3 px-4">
                        <IntentBadge intent={cust.intent} />
                      </td>

                      {/* Last Activity */}
                      <td className="py-3 px-4 text-[#667085] whitespace-nowrap">
                        {cust.lastInteraction}
                      </td>

                      {/* Owner */}
                      <td className="py-3 px-4 text-slate-700 font-medium">
                        {cust.assignedTo}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                          {linkedConv && (
                            <button
                              onClick={() => {
                                setActiveConversationId(linkedConv.id);
                                setActiveTab('inbox');
                              }}
                              className="p-1.5 text-slate-400 hover:text-[#635BFF] hover:bg-slate-100 rounded-lg cursor-pointer"
                              title="Open conversation in Inbox"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setSelectedCustomerId(cust.id)}
                            icon={<ChevronRight className="w-3.5 h-3.5" />}
                          >
                            Details
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer */}
        <div className="p-3.5 bg-[#F8FAFC] border-t border-[#E5E7EB] flex items-center justify-between text-xs text-[#667085]">
          <span>Showing {filteredCustomers.length} of {customers.length} customer records</span>
          <span className="text-[11px]">Click any row to open AI Customer Memory & Timeline</span>
        </div>
      </div>

      {/* Detail Drawer */}
      {selectedCustomer && (
        <CustomerDetailDrawer
          customer={selectedCustomer}
          onClose={() => setSelectedCustomerId(null)}
        />
      )}

      {/* Add Customer Modal */}
      <AddCustomerModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
      />
    </div>
  );
};
