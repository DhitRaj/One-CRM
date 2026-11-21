import React from 'react';
import type { Channel, CustomerIntent, CustomerStatus, PriorityLevel, TaskStatus } from '../../types';
import { 
  MessageSquare, 
  Phone, 
  Globe, 
  Mail, 
  Flame, 
  AlertCircle, 
  HelpCircle, 
  Sparkles, 
  CheckCircle2, 
  Clock 
} from 'lucide-react';
import { InstagramIcon, FacebookIcon } from './SocialIcons';

export const ChannelBadge: React.FC<{ channel: Channel; showLabel?: boolean; className?: string }> = ({ 
  channel, 
  showLabel = true,
  className = ''
}) => {
  const configs: Record<Channel, { label: string; icon: React.ReactNode; bg: string; text: string; border: string }> = {
    whatsapp: {
      label: 'WhatsApp',
      icon: <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />,
      bg: 'bg-emerald-50',
      text: 'text-emerald-700',
      border: 'border-emerald-200'
    },
    call: {
      label: 'Phone Call',
      icon: <Phone className="w-3.5 h-3.5 text-amber-600" />,
      bg: 'bg-amber-50',
      text: 'text-amber-800',
      border: 'border-amber-200'
    },
    instagram: {
      label: 'Instagram',
      icon: <InstagramIcon className="w-3.5 h-3.5 text-pink-600" />,
      bg: 'bg-pink-50',
      text: 'text-pink-700',
      border: 'border-pink-200'
    },
    facebook: {
      label: 'Facebook',
      icon: <FacebookIcon className="w-3.5 h-3.5 text-blue-600" />,
      bg: 'bg-blue-50',
      text: 'text-blue-700',
      border: 'border-blue-200'
    },
    web: {
      label: 'Web Chat',
      icon: <Globe className="w-3.5 h-3.5 text-[#635BFF]" />,
      bg: 'bg-[#635BFF]/10',
      text: 'text-[#635BFF]',
      border: 'border-[#635BFF]/20'
    },
    email: {
      label: 'Email',
      icon: <Mail className="w-3.5 h-3.5 text-sky-600" />,
      bg: 'bg-sky-50',
      text: 'text-sky-700',
      border: 'border-sky-200'
    }
  };

  const c = configs[channel] || configs.web;

  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium border ${c.bg} ${c.text} ${c.border} ${className}`}>
      {c.icon}
      {showLabel && <span>{c.label}</span>}
    </span>
  );
};

export const IntentBadge: React.FC<{ intent: CustomerIntent; className?: string }> = ({ intent, className = '' }) => {
  switch (intent) {
    case 'high':
      return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 ${className}`}>
          <Flame className="w-3 h-3 text-emerald-600" />
          High Intent
        </span>
      );
    case 'complaint':
      return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200 ${className}`}>
          <AlertCircle className="w-3 h-3 text-rose-600" />
          Complaint / Issue
        </span>
      );
    case 'support':
      return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200 ${className}`}>
          <HelpCircle className="w-3 h-3 text-amber-600" />
          Support
        </span>
      );
    case 'medium':
      return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 ${className}`}>
          <Sparkles className="w-3 h-3 text-indigo-600" />
          Medium Intent
        </span>
      );
    default:
      return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200 ${className}`}>
          Low / General
        </span>
      );
  }
};

export const PriorityBadge: React.FC<{ priority: PriorityLevel; className?: string }> = ({ priority, className = '' }) => {
  if (priority === 'high') {
    return (
      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
        HIGH
      </span>
    );
  }
  if (priority === 'medium') {
    return (
      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 ${className}`}>
        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
        MED
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 ${className}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
      LOW
    </span>
  );
};

export const CustomerStatusBadge: React.FC<{ status: CustomerStatus; className?: string }> = ({ status, className = '' }) => {
  const map: Record<CustomerStatus, { label: string; bg: string; text: string; border: string }> = {
    vip: { label: 'VIP Client', bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
    active: { label: 'Active', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
    lead: { label: 'Prospect Lead', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
    churn_risk: { label: 'Attention Risk', bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
    inactive: { label: 'Inactive', bg: 'bg-slate-100', text: 'text-slate-600', border: 'border-slate-200' }
  };
  const c = map[status] || map.active;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${c.bg} ${c.text} ${c.border} ${className}`}>
      {c.label}
    </span>
  );
};

export const TaskStatusBadge: React.FC<{ status: TaskStatus; className?: string }> = ({ status, className = '' }) => {
  if (status === 'completed') {
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 ${className}`}>
        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
        Completed
      </span>
    );
  }
  if (status === 'in_progress') {
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200 ${className}`}>
        <Clock className="w-3 h-3 text-sky-600 animate-spin" />
        In Progress
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200 ${className}`}>
      <Clock className="w-3 h-3 text-amber-600" />
      Pending
    </span>
  );
};
