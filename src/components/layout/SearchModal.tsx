import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Search, User, MessageSquare, BookOpen, CheckSquare, ArrowRight, X } from 'lucide-react';
import { ChannelBadge, IntentBadge } from '../common/Badge';

export const SearchModal: React.FC = () => {
  const { 
    isSearchOpen, 
    setIsSearchOpen, 
    customers, 
    conversations, 
    faqs, 
    products, 
    tasks,
    setActiveTab,
    setSelectedCustomerId,
    setActiveConversationId 
  } = useApp();

  const [term, setTerm] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(!isSearchOpen);
      }
      if (e.key === 'Escape') {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchOpen, setIsSearchOpen]);

  if (!isSearchOpen) return null;

  const query = term.toLowerCase().trim();

  const matchingCustomers = query
    ? customers.filter((c) => c.name.toLowerCase().includes(query) || c.email.toLowerCase().includes(query) || c.phone.includes(query))
    : customers.slice(0, 3);

  const matchingConversations = query
    ? conversations.filter((c) => c.customerName.toLowerCase().includes(query) || c.lastMessageText.toLowerCase().includes(query))
    : conversations.slice(0, 3);

  const matchingProducts = query
    ? products.filter((p) => p.name.toLowerCase().includes(query) || p.description.toLowerCase().includes(query))
    : products.slice(0, 2);

  const matchingFAQs = query
    ? faqs.filter((f) => f.question.toLowerCase().includes(query) || f.answer.toLowerCase().includes(query))
    : faqs.slice(0, 2);

  const matchingTasks = query
    ? tasks.filter((t) => t.title.toLowerCase().includes(query))
    : tasks.slice(0, 2);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity animate-in fade-in duration-150"
        onClick={() => setIsSearchOpen(false)}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global search"
        className="relative w-full max-w-2xl bg-white rounded-xl shadow-2xl border border-[#E5E7EB] overflow-hidden z-10 animate-in zoom-in-95 duration-150"
      >
        {/* Search Input Bar */}
        <div className="flex items-center px-4 py-3.5 border-b border-[#E5E7EB] bg-white gap-3">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search customers, conversations, products, FAQs, tasks... (Press ESC to close)"
            className="flex-1 text-sm bg-transparent border-0 outline-none placeholder:text-slate-400 text-[#172033]"
          />
          {term && (
            <button onClick={() => setTerm('')} className="p-1 text-slate-400 hover:text-slate-600 rounded" aria-label="Clear search">
              <X className="w-4 h-4" />
            </button>
          )}
          <span className="hidden sm:inline-block text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200">
            ESC
          </span>
        </div>

        {/* Results List */}
        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {/* Customers */}
          {matchingCustomers.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-[#667085] uppercase tracking-wider px-2 mb-1.5 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" /> Customers
              </p>
              <div className="space-y-1">
                {matchingCustomers.map((cust) => (
                  <div
                    key={cust.id}
                    onClick={() => {
                      setSelectedCustomerId(cust.id);
                      setActiveTab('customers');
                      setIsSearchOpen(false);
                    }}
                    className="flex items-center justify-between p-2 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors group"
                  >
                    <div className="flex items-center gap-2.5">
                      <img src={cust.avatar} alt={cust.name} className="w-7 h-7 rounded-full object-cover" />
                      <div>
                        <p className="text-xs font-semibold text-[#172033] group-hover:text-[#635BFF] transition-colors">{cust.name}</p>
                        <p className="text-[11px] text-[#667085]">{cust.company || cust.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <ChannelBadge channel={cust.sourceChannel} showLabel={false} />
                      <IntentBadge intent={cust.intent} />
                      <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#635BFF] transition-colors" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Conversations */}
          {matchingConversations.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-[#667085] uppercase tracking-wider px-2 mb-1.5 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" /> Conversations
              </p>
              <div className="space-y-1">
                {matchingConversations.map((conv) => (
                  <div
                    key={conv.id}
                    onClick={() => {
                      setActiveConversationId(conv.id);
                      setActiveTab('inbox');
                      setIsSearchOpen(false);
                    }}
                    className="flex items-center justify-between p-2 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors group"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="text-xs font-semibold text-[#172033] flex items-center gap-1.5">
                        {conv.customerName}
                        <ChannelBadge channel={conv.channel} showLabel={false} />
                      </p>
                      <p className="text-[11px] text-[#667085] truncate">{conv.lastMessageText}</p>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#635BFF] shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Business Brain Products */}
          {matchingProducts.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-[#667085] uppercase tracking-wider px-2 mb-1.5 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" /> Business Brain Catalog
              </p>
              <div className="space-y-1">
                {matchingProducts.map((prod) => (
                  <div
                    key={prod.id}
                    onClick={() => {
                      setActiveTab('brain');
                      setIsSearchOpen(false);
                    }}
                    className="flex items-center justify-between p-2 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors group"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#172033] group-hover:text-[#635BFF]">{prod.name}</p>
                      <p className="text-[11px] text-[#667085]">${prod.price.toLocaleString()} • {prod.category}</p>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#635BFF]" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Business Brain FAQs */}
          {matchingFAQs.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-[#667085] uppercase tracking-wider px-2 mb-1.5 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-[#635BFF]" /> Knowledge Base FAQs
              </p>
              <div className="space-y-1">
                {matchingFAQs.map((faq) => (
                  <div
                    key={faq.id}
                    onClick={() => {
                      setActiveTab('brain');
                      setIsSearchOpen(false);
                    }}
                    className="flex items-center justify-between p-2 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors group"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-semibold text-[#172033] group-hover:text-[#635BFF] truncate">{faq.question}</p>
                      <p className="text-[11px] text-[#667085] truncate">{faq.answer}</p>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#635BFF] shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tasks */}
          {matchingTasks.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-[#667085] uppercase tracking-wider px-2 mb-1.5 flex items-center gap-1.5">
                <CheckSquare className="w-3.5 h-3.5" /> Action Tasks
              </p>
              <div className="space-y-1">
                {matchingTasks.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => {
                      setActiveTab('tasks');
                      setIsSearchOpen(false);
                    }}
                    className="flex items-center justify-between p-2 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors group"
                  >
                    <p className="text-xs text-[#172033] truncate group-hover:text-[#635BFF]">{t.title}</p>
                    <span className="text-[11px] text-[#667085] shrink-0">Due {t.dueDate}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2 bg-slate-50 border-t border-[#E5E7EB] text-[11px] text-[#667085] flex items-center justify-between">
          <span>Use <kbd className="px-1 py-0.5 bg-white border border-slate-200 rounded font-mono">↑</kbd> <kbd className="px-1 py-0.5 bg-white border border-slate-200 rounded font-mono">↓</kbd> to navigate</span>
          <span>YADAVA One</span>
        </div>
      </div>
    </div>
  );
};
