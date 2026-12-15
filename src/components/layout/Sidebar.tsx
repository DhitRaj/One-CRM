import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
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
  ChevronDown,
  Building2,
  Check,
  Plus,
  HelpCircle
} from 'lucide-react';
import type { ActiveNavTab } from '../../types';

export const Sidebar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    sidebarCollapsed,
    setSidebarCollapsed,
    conversations,
    tasks,
    customers,
    businessProfile,
    setIsAuthModalOpen,
    addToast
  } = useApp();

  const {
    workspaces,
    currentWorkspace,
    switchWorkspace,
    createWorkspace,
    isDemoMode,
    authDisplay
  } = useAuth();

  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);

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

  const handleCreateWorkspacePrompt = async () => {
    if (isDemoMode) {
      addToast({
        title: 'Workspace Creation Unavailable',
        description: 'Sign in to an authenticated Supabase account to create a new workspace.',
        type: 'info'
      });
      setWorkspaceMenuOpen(false);
      return;
    }

    const wsName = window.prompt('Enter new business workspace name:');
    if (wsName && wsName.trim()) {
      const result = await createWorkspace(wsName.trim());
      if (result.error) {
        addToast({
          title: 'Failed to Create Workspace',
          description: result.error.message || 'Could not create workspace.',
          type: 'error'
        });
      } else if (result.data) {
        addToast({
          title: 'Workspace Created',
          description: `${result.data.name} is now active.`,
          type: 'success'
        });
      }
      setWorkspaceMenuOpen(false);
    }
  };

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {!sidebarCollapsed && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-2xs z-40 lg:hidden animate-in fade-in duration-150"
          onClick={() => setSidebarCollapsed(true)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 lg:static flex flex-col h-screen border-r border-[#E5E7EB] bg-white transition-all duration-200 select-none ${sidebarCollapsed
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
                  <span className="font-bold text-sm tracking-tight text-[#172033]">YADAVA</span>
                  <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-[#635BFF]/10 text-[#635BFF] border border-[#635BFF]/20 uppercase">
                    One
                  </span>
                </div>
                <p className="text-[10px] text-[#667085] truncate font-medium">AI CRM & Business Platform</p>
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
                <span className="text-xs font-medium text-[#172033] truncate">
                  {authDisplay.workspaceName}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
            </button>

            {/* Workspace Dropdown */}
            {workspaceMenuOpen && (
              <div className="absolute top-12 left-3 right-3 bg-white rounded-lg border border-[#E5E7EB] shadow-lg py-1 z-50 animate-in fade-in zoom-in-95 duration-100">
                <p className="px-3 py-1 text-[10px] uppercase font-semibold text-slate-400 tracking-wider">
                  Workspaces
                </p>
                {workspaces.map((ws) => (
                  <div
                    key={ws.id}
                    onClick={() => {
                      switchWorkspace(ws.id);
                      setWorkspaceMenuOpen(false);
                    }}
                    className="flex items-center justify-between px-3 py-1.5 text-xs text-[#172033] hover:bg-slate-50 cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="truncate">{ws.name}</span>
                      <span className="text-[9px] uppercase px-1 py-0.2 rounded bg-slate-100 text-slate-500 font-semibold">
                        {ws.role}
                      </span>
                    </div>
                    {currentWorkspace?.id === ws.id && <Check className="w-3.5 h-3.5 text-[#635BFF] shrink-0" />}
                  </div>
                ))}
                <div className="border-t border-[#E5E7EB] mt-1 pt-1">
                  <button
                    onClick={handleCreateWorkspacePrompt}
                    className="w-full flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#635BFF] hover:bg-indigo-50 font-medium cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Workspace</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Navigation Items */}
        <nav className="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  // On mobile, collapse sidebar when a route is clicked
                  if (window.innerWidth < 1024) {
                    setSidebarCollapsed(true);
                  }
                }}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer relative group ${isActive
                  ? 'bg-indigo-50/70 text-[#635BFF] font-semibold'
                  : 'text-[#667085] hover:text-[#172033] hover:bg-slate-50'
                  }`}
              >
                <div
                  className={`transition-colors shrink-0 ${isActive ? 'text-[#635BFF]' : 'text-slate-400 group-hover:text-slate-600'
                    }`}
                >
                  {item.icon}
                </div>

                {!sidebarCollapsed && (
                  <div className="flex-1 flex items-center justify-between min-w-0">
                    <span className="truncate">{item.label}</span>
                    {item.badge !== undefined && (
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.2 rounded-full shrink-0 ${item.badgeColor || 'bg-slate-100 text-slate-600'
                          }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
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
            className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs text-[#667085] hover:text-[#172033] hover:bg-slate-50 transition-colors cursor-pointer ${sidebarCollapsed ? 'justify-center px-0' : ''
              }`}
            title="Help & Knowledge Base"
          >
            <HelpCircle className="w-4 h-4 text-slate-400 shrink-0" />
            {!sidebarCollapsed && <span>Help & Docs</span>}
          </button>

          {/* User Profile Card */}
          <div
            onClick={() => {
              if (isDemoMode || !authDisplay.isAuthenticated) {
                setIsAuthModalOpen(true);
              } else {
                setActiveTab('settings');
              }
            }}
            className={`flex items-center gap-2.5 p-2 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer ${sidebarCollapsed ? 'justify-center p-1.5' : ''
              }`}
            title={
              authDisplay.isAuthenticated
                ? `User: ${authDisplay.displayEmail}`
                : `${authDisplay.statusBadgeLabel} (Click to sign in)`
            }
          >
            <div className="relative shrink-0">
              <img
                src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"
                alt={authDisplay.displayName}
                className="w-7 h-7 rounded-full object-cover border border-slate-200"
              />
              <span className={`absolute bottom-0 right-0 w-2 h-2 rounded-full ring-2 ring-white ${authDisplay.isLiveConnected ? 'bg-emerald-500' : 'bg-amber-400'
                }`} />
            </div>

            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#172033] truncate">
                    {authDisplay.displayName}
                  </p>
                  {isDemoMode && (
                    <span className="text-[9px] bg-amber-100 text-amber-800 px-1 py-0.2 rounded font-medium">
                      Demo
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-[#667085] truncate">
                  {isDemoMode ? businessProfile.email : authDisplay.displayEmail}
                </p>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
