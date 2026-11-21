import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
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
  Smartphone
} from 'lucide-react';
import { InstagramIcon, FacebookIcon } from '../common/SocialIcons';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

export const SettingsView: React.FC = () => {
  const { businessProfile, updateBusinessProfile, addToast } = useApp();

  const [activeTab, setActiveTab] = useState<'channels' | 'workspace' | 'team' | 'ai' | 'notifications' | 'security'>('channels');

  // Workspace form state
  const [wsName, setWsName] = useState(businessProfile.name);
  const [wsTimezone, setWsTimezone] = useState(businessProfile.timeZone);
  const [wsEmail, setWsEmail] = useState(businessProfile.email);

  // Selected Channel for Connect Modal
  const [selectedChannelForModal, setSelectedChannelForModal] = useState<any | null>(null);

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
      actionLabel: 'Configure IMAP / SMTP',
      phase: 'Phase 2 Persistence'
    },
    {
      id: 'instagram',
      name: 'Instagram Direct Messenger',
      description: 'Automate story mentions, comment replies, and direct messages via Instagram Graph API.',
      icon: <InstagramIcon className="w-5 h-5 text-pink-600" />,
      color: 'bg-pink-50 text-pink-700 border-pink-200',
      status: 'Demo - Not connected',
      actionLabel: 'Connect Instagram',
      phase: 'Phase 6 Integration Target'
    },
    {
      id: 'facebook',
      name: 'Facebook Page Messenger',
      description: 'Connect official Facebook Page inbox to receive queries, book visits, and respond instantly.',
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

  return (
    <div className="p-4 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <h1 className="text-xl lg:text-2xl font-bold text-[#172033] tracking-tight">Workspace Settings & Integrations</h1>
          <p className="text-xs lg:text-sm text-[#667085] mt-1">
            Configure omnichannel communication gateways, team roles, AI preferences, and security.
          </p>
        </div>
      </div>

      {/* Settings Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-[#E5E7EB] overflow-x-auto pb-px text-xs font-medium no-scrollbar">
        {[
          { id: 'channels', label: 'Communication Channels (6)', icon: <Share2 className="w-3.5 h-3.5 text-[#635BFF]" /> },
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
                : 'border-transparent text-[#667085] hover:text-[#172033] hover:bg-slate-50'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* 1. CHANNELS TAB */}
      {activeTab === 'channels' && (
        <div className="space-y-5">
          <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/30 flex items-center justify-between text-xs">
            <div>
              <h3 className="font-bold text-[#172033]">Phase 1 Channel Integrations Architecture</h3>
              <p className="text-[#667085] mt-0.5">
                All external communication channels below are pre-architected. In Phase 1, integrations are demonstrated in local simulated mode.
              </p>
            </div>
            <span className="text-[11px] font-semibold text-[#635BFF] bg-white px-3 py-1 rounded-lg border border-indigo-200 shrink-0">
              Zero Fake Connections
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {channelsList.map((ch) => (
              <div
                key={ch.id}
                className="p-5 rounded-xl border border-[#E5E7EB] bg-white shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      {ch.icon}
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                      {ch.status}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-[#172033]">{ch.name}</h3>
                  <p className="text-xs text-[#667085] mt-1 leading-relaxed">{ch.description}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-medium">{ch.phase}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSelectedChannelForModal(ch)}
                  >
                    {ch.actionLabel}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. WORKSPACE TAB */}
      {activeTab === 'workspace' && (
        <div className="p-6 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs max-w-2xl space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#172033]">Workspace Identity</h3>
          <div className="space-y-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Organization Title</label>
              <input
                type="text"
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none focus:border-[#635BFF]"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Default Operating Timezone</label>
              <input
                type="text"
                value={wsTimezone}
                onChange={(e) => setWsTimezone(e.target.value)}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none focus:border-[#635BFF]"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Contact Concierge Email</label>
              <input
                type="email"
                value={wsEmail}
                onChange={(e) => setWsEmail(e.target.value)}
                className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none focus:border-[#635BFF]"
              />
            </div>
          </div>
          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                updateBusinessProfile({
                  name: wsName,
                  timeZone: wsTimezone,
                  email: wsEmail
                });
              }}
            >
              Save Workspace
            </Button>
          </div>
        </div>
      )}

      {/* 3. TEAM TAB */}
      {activeTab === 'team' && (
        <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-[#E5E7EB] flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#172033]">Team Members & Access Roles</h3>
            <Button size="sm" variant="primary" onClick={() => addToast({ title: 'Invite Sent (Demo)', description: 'Invitation link copied.', type: 'info' })}>
              Invite Member
            </Button>
          </div>

          <div className="divide-y divide-[#E5E7EB] text-xs">
            {teamMembers.map((m, i) => (
              <div key={i} className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img src={m.avatar} alt={m.name} className="w-9 h-9 rounded-full object-cover border border-slate-200" />
                  <div>
                    <h4 className="font-bold text-[#172033]">{m.name}</h4>
                    <p className="text-[11px] text-[#667085]">{m.email} • {m.role}</p>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {m.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. AI PREFERENCES TAB */}
      {activeTab === 'ai' && (
        <div className="p-6 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs max-w-2xl space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#172033]">AI Model & Execution Engine</h3>
          <p className="text-[#667085]">Control model temperature, reasoning depth, and retrieval latency.</p>

          <div className="space-y-4 pt-2">
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Inference Engine Target</label>
              <select className="w-full p-2.5 border border-[#E5E7EB] rounded-lg outline-none bg-white">
                <option value="gemini">Google Gemini 2.5 Flash / Pro (Recommended for High Concurrency)</option>
                <option value="claude">Anthropic Claude 3.5 Sonnet</option>
                <option value="gpt4">OpenAI GPT-4o</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Response Confidence Gate</label>
              <p className="text-[11px] text-[#667085] mb-2">If confidence score falls below 82%, automatically route conversation to human.</p>
              <input type="range" min="60" max="98" defaultValue="82" className="w-full accent-[#635BFF]" />
              <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                <span>Relaxed (60%)</span>
                <span className="font-bold text-[#635BFF]">Strict (82%)</span>
                <span>Maximum (98%)</span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <Button size="sm" variant="primary" onClick={() => addToast({ title: 'AI Engine Settings Saved', type: 'success' })}>
              Save Engine Preferences
            </Button>
          </div>
        </div>
      )}

      {/* 5. NOTIFICATIONS TAB */}
      {activeTab === 'notifications' && (
        <div className="p-6 bg-white rounded-xl border border-[#E5E7EB] shadow-2xs max-w-2xl space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[#172033]">Workspace Notification Triggers</h3>

          <div className="space-y-3 pt-2">
            {[
              { title: 'High-Intent Purchase Leads', desc: 'Instant push alert when customer expresses intent > 80%', checked: true },
              { title: 'Hardware Regression / Complaints', desc: 'Critical escalation when complaint sentiment is detected', checked: true },
              { title: 'Daily Morning Executive Brief', desc: 'Summary of daily tasks, callbacks, and revenue pipeline at 08:30 AM', checked: true },
              { title: 'Overdue Follow-up Commitments', desc: 'Alert when customer promise deadline passes without resolution', checked: true }
            ].map((n, i) => (
              <label key={i} className="flex items-start gap-3 p-3 rounded-lg border border-slate-100 bg-slate-50 cursor-pointer">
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

      {/* 6. SECURITY TAB */}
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
