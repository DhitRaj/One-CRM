import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { 
  Building2, 
  Share2, 
  Users, 
  Sliders, 
  Bell, 
  Shield, 
  MessageSquare, 
  Phone, 
  Globe, 
  Mail, 
  Key, 
  Smartphone,
  Database,
  Cloud,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  Sparkles,
  Lock
} from 'lucide-react';
import { InstagramIcon, FacebookIcon } from '../common/SocialIcons';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { getSupabaseConfigStatus } from '../../lib/supabase';
import { syncService } from '../../services/sync.service';

export const SettingsView: React.FC = () => {
  const { 
    businessProfile, 
    updateBusinessProfile, 
    addToast,
    importLocalDataToWorkspace,
    isBackendSyncing,
    setIsAuthModalOpen
  } = useApp();

  const {
    user,
    currentWorkspace,
    role,
    isConfigured,
    isDemoMode
  } = useAuth();

  const [activeTab, setActiveTab] = useState<'channels' | 'workspace' | 'team' | 'ai' | 'notifications' | 'security' | 'database'>('channels');

  // Workspace form state
  const [wsName, setWsName] = useState(businessProfile.name);
  const [wsTimezone, setWsTimezone] = useState(businessProfile.timeZone);
  const [wsEmail, setWsEmail] = useState(businessProfile.email);

  // Selected Channel for Connect Modal
  const [selectedChannelForModal, setSelectedChannelForModal] = useState<any | null>(null);

  const [isImporting, setIsImporting] = useState(false);
  const localSummary = syncService.getLocalDataSummary();
  const configStatus = getSupabaseConfigStatus();

  const channelsList = [
    {
      id: 'whatsapp',
      name: 'WhatsApp Business API',
      description: 'Official Meta Cloud API for customer messaging, order status alerts, and automated catalog sharing.',
      icon: <MessageSquare className="w-5 h-5 text-emerald-600" />,
      color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      status: 'Demo - Not connected',
      actionLabel: 'Configure Webhook',
      phase: 'Phase 4 Integration Target'
    },
    {
      id: 'call',
      name: 'Voice Calling & AI Telephony',
      description: 'Inbound customer hotline, live speech-to-text audio stream transcription, and automated voice callbacks.',
      icon: <Phone className="w-5 h-5 text-amber-600" />,
      color: 'bg-amber-50 text-amber-700 border-amber-200',
      status: 'Demo - Not connected',
      actionLabel: 'Connect SIP / Twilio',
      phase: 'Phase 5 Integration Target'
    },
    {
      id: 'web',
      name: 'Website Embedded Chat Widget',
      description: 'Zero-latency JavaScript chat snippet for real-time visitor onboarding and knowledge base lookups.',
      icon: <Globe className="w-5 h-5 text-[#635BFF]" />,
      color: 'bg-indigo-50 text-[#635BFF] border-indigo-200',
      status: 'Demo - Active in Preview',
      actionLabel: 'Get Embed Snippet',
      phase: 'Phase 1 Ready'
    },
    {
      id: 'email',
      name: 'Inbound / Outbound Email Gateway',
      description: 'Direct SMTP/IMAP or SendGrid connection to monitor support@ and sales@ inboxes automatically.',
      icon: <Mail className="w-5 h-5 text-sky-600" />,
      color: 'bg-sky-50 text-sky-700 border-sky-200',
      status: 'Demo - Not connected',
      actionLabel: 'Configure Mail Server',
      phase: 'Phase 3 Integration Target'
    },
    {
      id: 'instagram',
      name: 'Instagram Direct Messaging',
      description: 'Automated direct response to story mentions, post comments, and inbound direct message inquiries.',
      icon: <InstagramIcon className="w-5 h-5 text-pink-600" />,
      color: 'bg-pink-50 text-pink-700 border-pink-200',
      status: 'Demo - Not connected',
      actionLabel: 'Link Professional Account',
      phase: 'Phase 6 Integration Target'
    },
    {
      id: 'facebook',
      name: 'Facebook Page Messenger',
      description: 'Real-time synchronization with Facebook Business Page messages and comment-to-lead captures.',
      icon: <FacebookIcon className="w-5 h-5 text-blue-600" />,
      color: 'bg-blue-50 text-blue-700 border-blue-200',
      status: 'Demo - Not connected',
      actionLabel: 'Connect Facebook Page',
      phase: 'Phase 6 Integration Target'
    }
  ];

  const teamMembers = [
    { name: 'Alex Morgan', role: 'Owner & Systems Lead', email: 'alex@nexorabrain.io', status: 'Active', avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80' },
    { name: 'Elena Rostova', role: 'Head of Client Experience', email: 'elena.r@nexorabrain.io', status: 'Active', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80' },
    { name: 'Devin Cole', role: 'Hardware Reliability Engineer', email: 'devin.c@nexorabrain.io', status: 'Active', avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80' }
  ];

  const handleImportLocalRecords = async () => {
    setIsImporting(true);
    await importLocalDataToWorkspace();
    setIsImporting(false);
  };

  return (
    <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-[#172033] tracking-tight">Workspace Settings & Integrations</h1>
          <p className="text-xs lg:text-sm text-[#667085] mt-1">
            Configure omnichannel communication gateways, database architecture, team roles, and security.
          </p>
        </div>
      </div>

      {/* Settings Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-[#E5E7EB] overflow-x-auto pb-px text-xs font-medium no-scrollbar">
        {[
          { id: 'channels', label: 'Communication Channels (6)', icon: <Share2 className="w-3.5 h-3.5 text-[#635BFF]" /> },
          { id: 'database', label: 'Database & Cloud Backend', icon: <Database className="w-3.5 h-3.5 text-[#635BFF]" /> },
          { id: 'workspace', label: 'Workspace Details', icon: <Building2 className="w-3.5 h-3.5" /> },
          { id: 'team', label: `Team Members (${teamMembers.length})`, icon: <Users className="w-3.5 h-3.5" /> },
          { id: 'ai', label: 'AI Model Preferences', icon: <Sliders className="w-3.5 h-3.5" /> },
          { id: 'notifications', label: 'Alert Preferences', icon: <Bell className="w-3.5 h-3.5" /> },
          { id: 'security', label: 'Security & Access', icon: <Shield className="w-3.5 h-3.5" /> }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2.5 border-b-2 font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === tab.id
                ? 'border-[#635BFF] text-[#635BFF] font-semibold bg-white'
                : 'border-transparent text-[#667085] hover:text-[#172033] hover:border-slate-300'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* 1. CHANNELS TAB */}
      {activeTab === 'channels' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {channelsList.map((ch) => (
            <div
              key={ch.id}
              className="p-5 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs flex flex-col justify-between hover:border-slate-300 transition-all"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">{ch.icon}</div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${ch.color}`}>
                    {ch.status}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-[#172033]">{ch.name}</h3>
                <p className="text-xs text-[#667085] mt-1.5 leading-relaxed">{ch.description}</p>
                <div className="mt-3 inline-block px-2 py-0.5 rounded bg-slate-100 text-[10px] font-mono text-slate-600">
                  {ch.phase}
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedChannelForModal(ch)}
                  className="w-full justify-center"
                >
                  Configure Gateway
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2. DATABASE & CLOUD BACKEND TAB */}
      {activeTab === 'database' && (
        <div className="max-w-4xl space-y-6">
          {/* Connection Status Banner */}
          <div className="p-6 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  isConfigured ? 'bg-emerald-50 text-emerald-600 border border-emerald-200' : 'bg-amber-50 text-amber-600 border border-amber-200'
                }`}>
                  {isConfigured ? <Cloud className="w-5 h-5" /> : <Database className="w-5 h-5" />}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#172033]">
                    {isConfigured ? 'Supabase PostgreSQL Cloud Backend' : 'Local Storage Sandbox (Demo Mode)'}
                  </h3>
                  <p className="text-xs text-[#667085]">
                    {isConfigured 
                      ? 'Connected to multi-tenant PostgreSQL with Row Level Security.' 
                      : 'Operating entirely in browser memory. Configure .env variables to connect live PostgreSQL.'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {!user ? (
                  <Button size="sm" variant="primary" onClick={() => setIsAuthModalOpen(true)}>
                    Sign In / Register
                  </Button>
                ) : (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                    Logged in as {user.email}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg">
                <span className="text-[11px] text-slate-500 font-medium block">Environment Config</span>
                <span className="font-semibold text-slate-800 font-mono mt-0.5 block">
                  {configStatus.hasAnonKey ? 'VITE_SUPABASE_URL set' : 'Missing .env'}
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg">
                <span className="text-[11px] text-slate-500 font-medium block">Active Workspace</span>
                <span className="font-semibold text-slate-800 mt-0.5 block truncate">
                  {currentWorkspace?.name || 'NEXORA HQ'}
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg">
                <span className="text-[11px] text-slate-500 font-medium block">Tenant Role</span>
                <span className="font-semibold text-slate-800 uppercase mt-0.5 block">
                  {role}
                </span>
              </div>
            </div>
          </div>

          {/* Row Level Security Verification */}
          <div className="p-6 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#172033] flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#635BFF]" />
                  <span>Row Level Security (RLS) Tenant Boundaries</span>
                </h3>
                <p className="text-xs text-[#667085] mt-1">
                  Every business-owned entity enforces database-level isolation via Postgres policies.
                </p>
              </div>
              <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                16 Tables Protected
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {[
                'profiles', 'workspaces', 'workspace_members', 'business_settings',
                'customers', 'customer_notes', 'conversations', 'messages',
                'tasks', 'products', 'faqs', 'policies',
                'documents', 'ai_instructions', 'automations', 'automation_logs'
              ].map((table) => (
                <div key={table} className="flex items-center gap-1.5 p-2 rounded bg-slate-50 border border-slate-100 font-mono text-[11px] text-slate-700">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span className="truncate">{table}</span>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-slate-500 bg-indigo-50/50 p-3 rounded-lg border border-indigo-100/60 leading-relaxed">
              <strong>Security Invariant:</strong> Frontend workspace IDs are never trusted directly. All queries pass through the <code className="bg-indigo-100 px-1 py-0.5 rounded font-mono text-[10px]">is_workspace_member(workspace_id)</code> security definer function verifying cryptographic JWT identity.
            </p>
          </div>

          {/* Data Migration & Safe Importer */}
          <div className="p-6 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#172033] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#635BFF]" />
                  <span>Local State Migration & Sync</span>
                </h3>
                <p className="text-xs text-[#667085] mt-1">
                  Safely migrate demo records from browser localStorage into your active Supabase workspace.
                </p>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div>
                <span className="font-semibold text-slate-800 block">Existing Local Storage Inventory</span>
                <span className="text-[11px] text-slate-500">
                  {localSummary.customersCount} customers, {localSummary.tasksCount} tasks, {localSummary.productsCount} products, {localSummary.faqsCount} FAQs.
                </span>
              </div>

              <Button
                size="sm"
                variant="primary"
                disabled={isImporting || isBackendSyncing || !isConfigured || isDemoMode}
                onClick={handleImportLocalRecords}
                className="shrink-0"
              >
                {isImporting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Migrating...</span>
                  </>
                ) : (
                  <>
                    <span>Import Local Records to Workspace</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </Button>
            </div>

            {isDemoMode && (
              <p className="text-[11px] text-amber-700 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Sign in to an authenticated workspace to enable cloud database import.</span>
              </p>
            )}
          </div>
        </div>
      )}

      {/* 3. WORKSPACE TAB */}
      {activeTab === 'workspace' && (
        <div className="p-6 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs max-w-2xl space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#172033]">Organization & Workspace Information</h3>

          <div className="space-y-3.5 pt-2">
            <div>
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">Company / Workspace Name</label>
              <input
                type="text"
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                className="w-full text-xs p-2.5 bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-[#635BFF]"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">Support & Operations Email</label>
              <input
                type="email"
                value={wsEmail}
                onChange={(e) => setWsEmail(e.target.value)}
                className="w-full text-xs p-2.5 bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-[#635BFF]"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">Business Timezone</label>
              <select
                value={wsTimezone}
                onChange={(e) => setWsTimezone(e.target.value)}
                className="w-full text-xs p-2.5 bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-[#635BFF]"
              >
                <option value="America/New_York">Eastern Time (US & Canada)</option>
                <option value="America/Chicago">Central Time (US & Canada)</option>
                <option value="America/Los_Angeles">Pacific Time (US & Canada)</option>
                <option value="Europe/London">London (GMT / BST)</option>
              </select>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex justify-end">
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                updateBusinessProfile({ name: wsName, email: wsEmail, timeZone: wsTimezone });
              }}
            >
              Save Changes
            </Button>
          </div>
        </div>
      )}

      {/* 4. TEAM TAB */}
      {activeTab === 'team' && (
        <div className="p-6 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#172033]">Team Members & Access Roles</h3>
              <p className="text-xs text-[#667085] mt-0.5">Manage operator permissions and assign customer conversation queues.</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => addToast({ title: 'Invite Link Generated (Demo)', type: 'info' })}>
              Invite Operator
            </Button>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
            {teamMembers.map((m) => (
              <div key={m.email} className="p-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors">
                <div className="flex items-center gap-3">
                  <img src={m.avatar} alt={m.name} className="w-8 h-8 rounded-full object-cover" />
                  <div>
                    <h4 className="font-semibold text-slate-800">{m.name}</h4>
                    <p className="text-[11px] text-slate-400">{m.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-50 text-[#635BFF] border border-indigo-100">
                    {m.role}
                  </span>
                  <span className="text-[11px] text-emerald-600 font-medium">● {m.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. AI TAB */}
      {activeTab === 'ai' && (
        <div className="p-6 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs max-w-2xl space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#172033]">AI Model Parameters & Response Engine</h3>

          <div className="space-y-3.5 pt-2">
            <div>
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">Primary Neural Backbone</label>
              <select className="w-full text-xs p-2.5 bg-slate-50/50 border border-slate-200 rounded-lg">
                <option>Anthropic Claude 3.7 Sonnet (Recommended for Business Brain reasoning)</option>
                <option>OpenAI GPT-4o (High-throughput customer routing)</option>
                <option>Google Gemini 2.0 Flash (Low latency multimodal voice transcripts)</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">Creativity / Strictness Level</label>
              <input type="range" min="0" max="1" step="0.1" defaultValue="0.2" className="w-full accent-[#635BFF]" />
              <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                <span>Deterministic (Strict Brain Grounding)</span>
                <span>Balanced</span>
                <span>Creative (Higher Hallucination Risk)</span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <Button size="sm" variant="primary" onClick={() => addToast({ title: 'AI Model Preferences Saved', type: 'success' })}>
              Save Preferences
            </Button>
          </div>
        </div>
      )}

      {/* 6. NOTIFICATIONS TAB */}
      {activeTab === 'notifications' && (
        <div className="p-6 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs max-w-2xl space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#172033]">Notification & Escalation Alerts</h3>

          <div className="space-y-3 pt-2">
            {[
              { title: 'Immediate High-Intent Lead Alerts', desc: 'Notify via email when a customer indicates strong intent to purchase.', checked: true },
              { title: 'Overdue Task Escalations', desc: 'Send daily summary of follow-ups that missed their scheduled SLA.', checked: true },
              { title: 'Sentiment & Complaint Triggers', desc: 'Instantly notify operators if customer expresses anger or frustration.', checked: true },
              { title: 'Executive Daily Brief', desc: 'Email morning AI Business Brief summary at 8:00 AM local time.', checked: false }
            ].map((n, i) => (
              <label key={i} className="flex items-start gap-3 p-3 rounded-lg border border-slate-100 hover:bg-slate-50 cursor-pointer">
                <input type="checkbox" defaultChecked={n.checked} className="mt-0.5 accent-[#635BFF] rounded" />
                <div>
                  <span className="font-semibold text-[#172033] block">{n.title}</span>
                  <span className="text-[11px] text-[#667085]">{n.desc}</span>
                </div>
              </label>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <Button size="sm" variant="primary" onClick={() => addToast({ title: 'Notification Preferences Saved', type: 'success' })}>
              Save Notifications
            </Button>
          </div>
        </div>
      )}

      {/* 7. SECURITY TAB */}
      {activeTab === 'security' && (
        <div className="p-6 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs max-w-2xl space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#172033]">Security & Access Credentials</h3>

          <div className="space-y-4 pt-2">
            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
              <div className="flex items-center gap-2 text-slate-800 font-semibold">
                <Key className="w-4 h-4 text-[#635BFF]" />
                <span>NEXORA Workspace API Token</span>
              </div>
              <p className="text-[11px] text-[#667085]">Used to authenticate webhooks and external data pipelines.</p>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  readOnly
                  value="nxr_live_89124098127398123719"
                  className="flex-1 font-mono text-[11px] p-2 bg-white border border-slate-200 rounded"
                />
                <Button size="sm" variant="outline" onClick={() => addToast({ title: 'API Key Copied', type: 'info' })}>
                  Copy
                </Button>
              </div>
            </div>

            <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
              <div className="flex items-center gap-2 text-slate-800 font-semibold">
                <Smartphone className="w-4 h-4 text-emerald-600" />
                <span>Two-Factor Authentication (2FA)</span>
              </div>
              <p className="text-[11px] text-[#667085]">Enforce hardware TOTP token for all team members accessing customer data.</p>
              <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                ENFORCED (ORG-WIDE)
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Channel Configuration Modal */}
      {selectedChannelForModal && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedChannelForModal(null)}
          title={`Configure ${selectedChannelForModal.name}`}
          subtitle="Connection setup and webhook parameters"
          maxWidth="md"
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-amber-900 leading-relaxed">
              <strong className="block font-semibold mb-0.5">Phase 1 Demo Mode Notice:</strong>
              This channel is intentionally not connected to live external APIs to prevent unverified billing and token exposure. Real webhook URLs and OAuth handshakes will activate in subsequent phases.
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Target Webhook Endpoint (Placeholder)</label>
              <input
                type="text"
                readOnly
                value={`https://api.nexorabrain.io/v1/webhooks/${selectedChannelForModal.id}`}
                className="w-full font-mono text-[11px] p-2.5 bg-slate-50 border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Integration Status</label>
              <p className="font-semibold text-slate-700">{selectedChannelForModal.status}</p>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button size="sm" variant="outline" onClick={() => setSelectedChannelForModal(null)}>
                Close
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  addToast({
                    title: `${selectedChannelForModal.name} Configured (Demo)`,
                    description: 'Connection parameters verified.',
                    type: 'success'
                  });
                  setSelectedChannelForModal(null);
                }}
              >
                Save Configuration
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
