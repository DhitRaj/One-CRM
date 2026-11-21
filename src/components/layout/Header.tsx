import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  Search, 
  Bell, 
  HelpCircle, 
  ChevronRight, 
  Sparkles, 
  Check, 
  ExternalLink,
  ShieldCheck,
  Zap,
  Menu
} from 'lucide-react';
import type { ActiveNavTab } from '../../types';

export const Header: React.FC = () => {
  const { 
    activeTab, 
    setActiveTab, 
    setIsSearchOpen, 
    notifications, 
    markNotificationAsRead, 
    markAllNotificationsAsRead,
    setSidebarCollapsed,
    setActiveConversationId,
    sidebarCollapsed
  } = useApp();

  const [notificationOpen, setNotificationOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const tabLabels: Record<ActiveNavTab, { title: string; subtitle: string }> = {
    overview: { title: 'Executive Overview', subtitle: 'Live business intelligence & operational brief' },
    inbox: { title: 'Unified Inbox', subtitle: 'Omnichannel customer communication hub' },
    customers: { title: 'Customers Directory', subtitle: 'Profiles, memory timeline & intent tracking' },
    brain: { title: 'Business Brain', subtitle: 'Core knowledge repository & AI behavioral rules' },
    tasks: { title: 'Tasks & Follow-ups', subtitle: 'Actionable customer commitments & scheduling' },
    automations: { title: 'Automations Center', subtitle: 'Intelligent event-driven business workflows' },
    analytics: { title: 'Analytics & Insights', subtitle: 'Conversion metrics, channels & response velocity' },
    settings: { title: 'Workspace Settings', subtitle: 'Business profile, channels & AI preferences' }
  };

  const currentTab = tabLabels[activeTab] || tabLabels.overview;

  return (
    <header className="h-14 border-b border-[#E5E7EB] bg-white px-4 lg:px-6 flex items-center justify-between sticky top-0 z-20">
      {/* Left: Mobile hamburger + Breadcrumbs */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
        >
          <Menu className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-[#667085] hover:text-[#172033] cursor-pointer" onClick={() => setActiveTab('overview')}>
            NEXORA
          </span>
          <ChevronRight className="w-3 h-3 text-slate-400" />
          <span className="font-semibold text-[#172033]">{currentTab.title}</span>
        </div>
      </div>

      {/* Right: Search, Notifications, Help & Profile */}
      <div className="flex items-center gap-2.5">
        {/* Global Search Button */}
        <button
          onClick={() => setIsSearchOpen(true)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] hover:bg-slate-100 text-[#667085] hover:text-[#172033] text-xs transition-colors cursor-pointer group shadow-2xs"
          title="Search anything (Ctrl+K)"
        >
          <Search className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600" />
          <span className="hidden sm:inline">Search brain, customers, tasks...</span>
          <kbd className="hidden sm:inline-block font-mono text-[10px] px-1.5 py-0.2 rounded bg-white text-slate-500 border border-slate-200">
            Ctrl K
          </kbd>
        </button>

        {/* AI Status Badge */}
        <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50/80 border border-indigo-100 text-[11px] font-medium text-[#635BFF]">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#635BFF] opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#635BFF]"></span>
          </span>
          <span className="text-xs font-semibold">Brain Active</span>
        </div>

        {/* Notifications Dropdown */}
        <div className="relative">
          <button
            onClick={() => {
              setNotificationOpen(!notificationOpen);
              setHelpOpen(false);
              setProfileOpen(false);
            }}
            className="relative p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
            )}
          </button>

          {notificationOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-xl border border-[#E5E7EB] py-2 z-50 animate-in fade-in zoom-in-95 duration-100">
              <div className="flex items-center justify-between px-4 py-2 border-b border-[#E5E7EB]">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#172033]">Notifications</span>
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllNotificationsAsRead}
                    className="text-[11px] text-[#635BFF] hover:underline font-medium cursor-pointer"
                  >
                    Mark all as read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notifications.map((notif) => (
                  <div
                    key={notif.id}
                    onClick={() => {
                      markNotificationAsRead(notif.id);
                      if (notif.targetTab === 'inbox' && notif.targetId) {
                        setActiveConversationId(notif.targetId);
                        setActiveTab('inbox');
                      } else if (notif.targetTab) {
                        setActiveTab(notif.targetTab as ActiveNavTab);
                      }
                      setNotificationOpen(false);
                    }}
                    className={`p-3.5 hover:bg-slate-50 cursor-pointer transition-colors flex items-start gap-3 ${
                      !notif.read ? 'bg-indigo-50/20' : ''
                    }`}
                  >
                    <div className="p-1.5 rounded-lg bg-slate-100 shrink-0 mt-0.5">
                      {notif.type === 'lead' ? (
                        <Sparkles className="w-3.5 h-3.5 text-[#635BFF]" />
                      ) : notif.type === 'urgent' ? (
                        <ShieldCheck className="w-3.5 h-3.5 text-rose-600" />
                      ) : (
                        <Zap className="w-3.5 h-3.5 text-amber-600" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <p className={`text-xs ${!notif.read ? 'font-semibold text-[#172033]' : 'font-medium text-slate-700'}`}>
                          {notif.title}
                        </p>
                        <span className="text-[10px] text-slate-400 whitespace-nowrap">{notif.timestamp}</span>
                      </div>
                      <p className="text-[11px] text-[#667085] mt-0.5 leading-relaxed">{notif.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Quick Help Modal Trigger */}
        <div className="relative">
          <button
            onClick={() => {
              setHelpOpen(!helpOpen);
              setNotificationOpen(false);
              setProfileOpen(false);
            }}
            className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            title="System Documentation"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          {helpOpen && (
            <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl border border-[#E5E7EB] p-4 z-50 text-xs">
              <h4 className="font-semibold text-[#172033] mb-1">NEXORA Phase 1 Master Guide</h4>
              <p className="text-[11px] text-[#667085] mb-3 leading-relaxed">
                You are running the Business Brain operating interface. All state updates (Products, FAQs, Customers, Tasks) persist in local browser storage.
              </p>
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <a
                  href="#brain"
                  onClick={(e) => { e.preventDefault(); setActiveTab('brain'); setHelpOpen(false); }}
                  className="flex items-center justify-between p-1.5 rounded hover:bg-slate-50 text-slate-700 font-medium"
                >
                  <span>Business Knowledge Center</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
                <a
                  href="#inbox"
                  onClick={(e) => { e.preventDefault(); setActiveTab('inbox'); setHelpOpen(false); }}
                  className="flex items-center justify-between p-1.5 rounded hover:bg-slate-50 text-slate-700 font-medium"
                >
                  <span>AI Reply Assistant</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
                <a
                  href="#automations"
                  onClick={(e) => { e.preventDefault(); setActiveTab('automations'); setHelpOpen(false); }}
                  className="flex items-center justify-between p-1.5 rounded hover:bg-slate-50 text-slate-700 font-medium"
                >
                  <span>Future n8n Workflows</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Quick Menu */}
        <div className="relative">
          <button
            onClick={() => {
              setProfileOpen(!profileOpen);
              setNotificationOpen(false);
              setHelpOpen(false);
            }}
            className="flex items-center gap-2 pl-1 pr-1.5 py-1 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <img
              src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"
              alt="Alex Morgan"
              className="w-7 h-7 rounded-full object-cover border border-slate-200"
            />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-[#E5E7EB] py-1.5 z-50 text-xs">
              <div className="px-3.5 py-2 border-b border-slate-100">
                <p className="font-semibold text-[#172033]">Alex Morgan</p>
                <p className="text-[11px] text-[#667085]">Lead Operator & Architect</p>
              </div>
              <div className="py-1">
                <button
                  onClick={() => { setActiveTab('settings'); setProfileOpen(false); }}
                  className="w-full text-left px-3.5 py-1.5 text-slate-700 hover:bg-slate-50 hover:text-[#635BFF] flex items-center justify-between"
                >
                  <span>Settings & Preferences</span>
                </button>
                <button
                  onClick={() => { setActiveTab('brain'); setProfileOpen(false); }}
                  className="w-full text-left px-3.5 py-1.5 text-slate-700 hover:bg-slate-50 hover:text-[#635BFF]"
                >
                  <span>Knowledge Base Rules</span>
                </button>
              </div>
              <div className="border-t border-slate-100 pt-1 px-3.5 py-1 text-[10px] text-slate-400 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>Phase 1 Architecture Active</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
