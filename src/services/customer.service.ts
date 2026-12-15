import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { DEFAULT_AVATAR_URL } from '../lib/env';
import type { Customer, CustomerNote } from '../types';

function isValidId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.trim() === value;
}

function mapCustomerRow(c: any, notes: CustomerNote[] = []): Customer {
  return {
    id: c.id,
    name: c.name,
    email: c.email || '',
    phone: c.phone || '',
    avatar: c.avatar || DEFAULT_AVATAR_URL,
    company: c.company || '',
    sourceChannel: c.source_channel,
    status: c.status,
    intent: c.intent,
    assignedTo: c.assigned_to || '',
    createdAt: c.created_at,
    lastInteraction: c.last_interaction,
    tags: c.tags || [],
    notes,
    memory: c.memory || {
      preferences: [],
      productsInterested: [],
      previousQuestions: [],
      commitments: [],
      lastSummary: '',
      outstandingIssues: []
    }
  };
}

export const customerService = {
  async getCustomers(workspaceId: string): Promise<{ data: Customer[]; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { data: [], error: null };
    }
    if (!isValidId(workspaceId)) {
      return { data: [], error: new Error('Invalid workspace ID.') };
    }

    try {
      const { data: customerRows, error: custError } = await supabase
        .from('customers')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('last_interaction', { ascending: false });

      if (custError) throw custError;

      const customerIds = (customerRows || []).map((c: any) => c.id);

      // Fetch notes for these customers
      const notesMap: Record<string, CustomerNote[]> = {};
      if (customerIds.length > 0) {
        const { data: notesRows } = await supabase
          .from('customer_notes')
          .select('*')
          .eq('workspace_id', workspaceId)
          .in('customer_id', customerIds)
          .order('created_at', { ascending: false });

        if (notesRows) {
          notesRows.forEach((n: any) => {
            if (!notesMap[n.customer_id]) notesMap[n.customer_id] = [];
            notesMap[n.customer_id].push({
              id: n.id,
              author: n.author,
              text: n.text,
              createdAt: n.created_at
            });
          });
        }
      }

      const formatted: Customer[] = (customerRows || []).map((c: any) =>
        mapCustomerRow(c, notesMap[c.id] || [])
      );

      return { data: formatted, error: null };
    } catch (err: any) {
      return { data: [], error: err };
    }
  },

  async createCustomer(
    workspaceId: string,
    customer: Omit<Customer, 'id' | 'createdAt' | 'lastInteraction' | 'notes' | 'memory'>
  ): Promise<{ data: Customer | null; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { data: null, error: new Error('Supabase not configured') };
    }
    if (!isValidId(workspaceId)) {
      return { data: null, error: new Error('Active workspace is required to create a customer.') };
    }
    if (!customer.name || !customer.name.trim()) {
      return { data: null, error: new Error('Customer name is required.') };
    }

    try {
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from('customers')
        .insert({
          workspace_id: workspaceId,
          name: customer.name.trim(),
          email: customer.email,
          phone: customer.phone,
          avatar: customer.avatar,
          company: customer.company,
          source_channel: customer.sourceChannel,
          status: customer.status,
          intent: customer.intent,
          assigned_to: customer.assignedTo,
          tags: customer.tags,
          created_at: now,
          last_interaction: now
        })
        .select()
        .single();

      if (error) throw error;
      if (!data) {
        return { data: null, error: new Error('Customer creation did not return a persisted record.') };
      }

      return { data: mapCustomerRow(data, []), error: null };
    } catch (err: any) {
      return { data: null, error: err };
    }
  },

  async updateCustomer(
    workspaceId: string,
    customerId: string,
    updates: Partial<Customer>
  ): Promise<{ data: Customer | null; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { data: null, error: new Error('Supabase not configured') };
    }
    if (!isValidId(workspaceId) || !isValidId(customerId)) {
      return { data: null, error: new Error('Valid workspace and customer IDs are required.') };
    }

    try {
      const payload: any = {};
      if (updates.name !== undefined) payload.name = updates.name;
      if (updates.email !== undefined) payload.email = updates.email;
      if (updates.phone !== undefined) payload.phone = updates.phone;
      if (updates.avatar !== undefined) payload.avatar = updates.avatar;
      if (updates.company !== undefined) payload.company = updates.company;
      if (updates.sourceChannel !== undefined) payload.source_channel = updates.sourceChannel;
      if (updates.status !== undefined) payload.status = updates.status;
      if (updates.intent !== undefined) payload.intent = updates.intent;
      if (updates.assignedTo !== undefined) payload.assigned_to = updates.assignedTo;
      if (updates.tags !== undefined) payload.tags = updates.tags;
      if (updates.memory !== undefined) payload.memory = updates.memory;
      if (updates.lastInteraction !== undefined) payload.last_interaction = updates.lastInteraction;

      if (Object.keys(payload).length === 0) {
        return { data: null, error: new Error('No customer fields provided to update.') };
      }

      const { data, error } = await supabase
        .from('customers')
        .update(payload)
        .eq('id', customerId)
        .eq('workspace_id', workspaceId)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        return { data: null, error: new Error('Customer record not found or permission denied.') };
      }

      return { data: mapCustomerRow(data, []), error: null };
    } catch (err: any) {
      return { data: null, error: err };
    }
  },

  async deleteCustomer(workspaceId: string, customerId: string): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { error: new Error('Supabase not configured') };
    }
    if (!isValidId(workspaceId) || !isValidId(customerId)) {
      return { error: new Error('Valid workspace and customer IDs are required.') };
    }

    try {
      const { data, error } = await supabase
        .from('customers')
        .delete()
        .eq('id', customerId)
        .eq('workspace_id', workspaceId)
        .select('id')
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        return { error: new Error('Customer record not found or permission denied.') };
      }

      return { error: null };
    } catch (err: any) {
      return { error: err };
    }
  },

  async addCustomerNote(workspaceId: string, customerId: string, author: string, text: string): Promise<{ data: CustomerNote | null; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { data: null, error: null };
    }

    try {
      const { data, error } = await supabase
        .from('customer_notes')
        .insert({
          workspace_id: workspaceId,
          customer_id: customerId,
          author,
          text
        })
        .select()
        .single();

      if (error) throw error;

      return {
        data: {
          id: data.id,
          author: data.author,
          text: data.text,
          createdAt: data.created_at
        },
        error: null
      };
    } catch (err: any) {
      return { data: null, error: err };
    }
  }
};
