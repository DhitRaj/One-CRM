import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import type { ActiveNavTab } from '../../types';
import {
  LayoutDashboard,
  Inbox,
  Users,
  BrainCircuit,
  CheckSquare,
  Zap,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Building2,
  Check,
  ChevronDown
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const { 
    activeTab, 
    setActiveTab, 
    sidebarCollapsed, 
    setSidebarCollapsed,
    conversations,
    tasks,
    customers,
    businessProfile
  } = useApp();

  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [activeWorkspace, setActiveWorkspace] = useState('NEXORA HQ — Main Operations');

  const workspaces = [
    'NEXORA HQ — Main Operations',
    'Lexington Flagship Showroom',
    'Commercial Retrofit Division'
  ];

  const unreadConversations = conversations.filter((c) => c.unread).length;
  const pendingTasks = tasks.filter((t) => t.status === 'pending').length;

  const navItems: { id: ActiveNavTab; label: string; icon: React.ReactNode; badge?: number | string; badgeColor?: string }[] = [
    { 
      id: 'overview', 
      label: 'Overview', 
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> 
    },
    { 
      id: 'inbox', 
      label: 'Inbox', 
      icon: <Inbox className="w-4 h-4 shrink-0" />,
      badge: unreadConversations > 0 ? unreadConversations : undefined,
      badgeColor: 'bg-[#635BFF] text-white'
    },
    { 
      id: 'customers', 
      label: 'Customers', 
      icon: <Users className="w-4 h-4 shrink-0" />,
      badge: customers.length
    },
    { 
      id: 'brain', 
      label: 'Business Brain', 
      icon: <BrainCircuit className="w-4 h-4 shrink-0 text-[#635BFF]" />,
      badge: 'Core',
      badgeColor: 'bg-indigo-50 text-[#635BFF] border border-indigo-200'
    },
    { 
      id: 'tasks', 
      label: 'Tasks & Follow-ups', 
      icon: <CheckSquare className="w-4 h-4 shrink-0" />,
      badge: pendingTasks > 0 ? pendingTasks : undefined,
      badgeColor: 'bg-amber-100 text-amber-800'
    },
    { 
      id: 'automations', 
      label: 'Automations', 
      icon: <Zap className="w-4 h-4 shrink-0" /> 
    },
    { 
      id: 'analytics', 
      label: 'Analytics', 
      icon: <BarChart3 className="w-4 h-4 shrink-0" /> 
    },
    { 
      id: 'settings', 
      label: 'Settings', 
      icon: <Settings className="w-4 h-4 shrink-0" /> 
    }
  ];

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {!sidebarCollapsed && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-2xs z-40 lg:hidden animate-in fade-in duration-150"
          onClick={() => setSidebarCollapsed(true)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 lg:static flex flex-col h-screen border-r border-[#E5E7EB] bg-white transition-all duration-200 select-none ${
          sidebarCollapsed
            ? '-translate-x-full lg:translate-x-0 lg:w-[68px]'
            : 'translate-x-0 w-[260px]'
        }`}
      >
        {/* Brand Header */}
        <div className="h-14 border-b border-[#E5E7EB] px-3.5 flex items-center justify-between">
          {!sidebarCollapsed ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#635BFF] flex items-center justify-center text-white shadow-xs shrink-0">
                <BrainCircuit className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm tracking-tight text-[#172033]">NEXORA</span>
                  <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-[#635BFF]/10 text-[#635BFF] border border-[#635BFF]/20 uppercase">
                    BRAIN
                  </span>
                </div>
                <p className="text-[10px] text-[#667085] truncate font-medium">Business Intelligence OS</p>
              </div>
            </div>
          ) : (
            <div className="mx-auto w-8 h-8 rounded-lg bg-[#635BFF] flex items-center justify-center text-white shadow-xs">
              <BrainCircuit className="w-4.5 h-4.5" />
            </div>
          )}

          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
            title="Collapse Sidebar"
            aria-label="Toggle Sidebar"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

      {/* Workspace Switcher */}
      {!sidebarCollapsed && (
        <div className="px-3 pt-3 pb-1 relative">
          <button
            onClick={() => setWorkspaceMenuOpen(!workspaceMenuOpen)}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border border-[#E5E7EB] bg-slate-50/80 hover:bg-slate-100 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="text-xs font-medium text-[#172033] truncate">{activeWorkspace}</span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
          </button>

          {/* Workspace Dropdown */}
          {workspaceMenuOpen && (
            <div className="absolute top-12 left-3 right-3 bg-white rounded-lg border border-[#E5E7EB] shadow-lg py-1 z-50">
              <p className="px-3 py-1 text-[10px] uppercase font-semibold text-slate-400 tracking-wider">
                Workspaces
              </p>
              {workspaces.map((ws) => (
                <div
                  key={ws}
                  onClick={() => {
                    setActiveWorkspace(ws);
                    setWorkspaceMenuOpen(false);
                  }}
                  className="flex items-center justify-between px-3 py-1.5 text-xs text-[#172033] hover:bg-slate-50 cursor-pointer"
                >
                  <span className="truncate">{ws}</span>
                  {activeWorkspace === ws && <Check className="w-3.5 h-3.5 text-[#635BFF]" />}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Navigation Items */}
      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-1">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setActiveTab(item.id);
                if (window.innerWidth < 1024) {
                  setSidebarCollapsed(true);
                }
              }}
              title={sidebarCollapsed ? item.label : undefined}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer group relative ${
                isActive
                  ? 'bg-[#635BFF]/10 text-[#635BFF] font-semibold'
                  : 'text-[#667085] hover:text-[#172033] hover:bg-slate-50'
              } ${sidebarCollapsed ? 'justify-center px-0' : ''}`}
            >
              <span className={isActive ? 'text-[#635BFF]' : 'text-slate-400 group-hover:text-slate-600'}>
                {item.icon}
              </span>

              {!sidebarCollapsed && (
                <>
                  <span className="flex-1 text-left truncate">{item.label}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                        item.badgeColor || 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              )}

              {/* Active indicator dot when collapsed */}
              {sidebarCollapsed && isActive && (
                <span className="absolute right-1 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#635BFF]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Expand Button for Collapsed View */}
      {sidebarCollapsed && (
        <div className="p-2 border-t border-[#E5E7EB] flex justify-center">
          <button
            onClick={() => setSidebarCollapsed(false)}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
            title="Expand Sidebar"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Bottom User & Utility Section */}
      <div className="border-t border-[#E5E7EB] p-2 space-y-1 bg-white">
        {/* Help & Support */}
        <button
          onClick={() => setActiveTab('settings')}
          className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-[#667085] hover:text-[#172033] hover:bg-slate-50 transition-colors cursor-pointer ${
            sidebarCollapsed ? 'justify-center px-0' : ''
          }`}
          title="Help & Knowledge Base"
        >
          <HelpCircle className="w-4 h-4 text-slate-400 shrink-0" />
          {!sidebarCollapsed && <span>Help & Docs</span>}
        </button>

        {/* User Profile Card */}
        <div
          onClick={() => setActiveTab('settings')}
          className={`flex items-center gap-2.5 p-2 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer ${
            sidebarCollapsed ? 'justify-center p-1.5' : ''
          }`}
          title="Account: Alex Morgan"
        >
          <div className="relative shrink-0">
            <img
              src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"
              alt="Alex Morgan"
              className="w-7 h-7 rounded-full object-cover border border-slate-200"
            />
            <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" />
          </div>

          {!sidebarCollapsed && (
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#172033] truncate">Alex Morgan</p>
              <p className="text-[10px] text-[#667085] truncate">{businessProfile.email}</p>
            </div>
          )}
        </div>
      </div>
    </aside>
  </>
  );
};
