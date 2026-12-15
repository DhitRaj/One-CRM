import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { resolveLiveOperatorName } from '../../context/live-mode-helpers';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import type { Channel, CustomerIntent, CustomerStatus } from '../../types';

interface AddCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AddCustomerModal: React.FC<AddCustomerModalProps> = ({ isOpen, onClose }) => {
  const { addCustomer } = useApp();
  const { isDemoMode, user } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');
  const [channel, setChannel] = useState<Channel>('whatsapp');
  const [status, setStatus] = useState<CustomerStatus>('lead');
  const [intent, setIntent] = useState<CustomerIntent>('high');
  const [tagInput, setTagInput] = useState('New Inquiry, Priority');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const created = await addCustomer({
        name,
        email: email || `${name.toLowerCase().replace(/\s+/g, '.')}@client.com`,
        phone: phone || '+1 (555) 000-0000',
        avatar: isDemoMode
          ? `https://images.unsplash.com/photo-${1500000000000 + Math.floor(Math.random() * 90000000)}?w=150&auto=format&fit=crop&q=80`
          : '',
        company: company || undefined,
        sourceChannel: channel,
        status,
        intent,
        assignedTo: resolveLiveOperatorName({ isDemoMode, user }),
        tags: tagInput.split(',').map((t) => t.trim()).filter(Boolean)
      });

      if (created) {
        setName('');
        setEmail('');
        setPhone('');
        setCompany('');
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Customer Record"
      subtitle="Add customer to the YADAVA One workspace"
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div>
          <label className="text-[11px] font-semibold text-slate-700 block mb-1">Customer / Contact Name *</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="E.g. Jonathan Drake"
            className="w-full p-2.5 rounded-lg border border-[#E5E7EB] outline-none focus:border-[#635BFF]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-semibold text-slate-700 block mb-1">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full p-2.5 rounded-lg border border-[#E5E7EB] outline-none focus:border-[#635BFF]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-700 block mb-1">Phone Number</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 (555) 000-0000"
              className="w-full p-2.5 rounded-lg border border-[#E5E7EB] outline-none focus:border-[#635BFF]"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-slate-700 block mb-1">Company / Organization</label>
          <input
            type="text"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="E.g. Drake Capital Group"
            className="w-full p-2.5 rounded-lg border border-[#E5E7EB] outline-none focus:border-[#635BFF]"
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-[11px] font-semibold text-slate-700 block mb-1">Inbound Channel</label>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as Channel)}
              className="w-full p-2.5 rounded-lg border border-[#E5E7EB] bg-white outline-none"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="call">Phone Call</option>
              <option value="instagram">Instagram</option>
              <option value="facebook">Facebook</option>
              <option value="web">Web Chat</option>
              <option value="email">Email</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-700 block mb-1">Lifecycle Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as CustomerStatus)}
              className="w-full p-2.5 rounded-lg border border-[#E5E7EB] bg-white outline-none"
            >
              <option value="lead">Prospect Lead</option>
              <option value="active">Active Client</option>
              <option value="vip">VIP Client</option>
              <option value="churn_risk">Attention Risk</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-700 block mb-1">Intent Level</label>
            <select
              value={intent}
              onChange={(e) => setIntent(e.target.value as CustomerIntent)}
              className="w-full p-2.5 rounded-lg border border-[#E5E7EB] bg-white outline-none"
            >
              <option value="high">High Intent</option>
              <option value="medium">Medium Intent</option>
              <option value="support">Support</option>
              <option value="complaint">Complaint</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-slate-700 block mb-1">Tags (Comma-separated)</label>
          <input
            type="text"
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            placeholder="Enterprise, Fast Close, Urgent"
            className="w-full p-2.5 rounded-lg border border-[#E5E7EB] outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E5E7EB]">
          <Button type="button" size="sm" variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" size="sm" variant="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Creating...' : 'Create Customer'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
