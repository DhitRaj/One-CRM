import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { Customer, CustomerNote } from '../types';

export const customerService = {
  async getCustomers(workspaceId: string): Promise<{ data: Customer[]; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { data: [], error: null };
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
      let notesMap: Record<string, CustomerNote[]> = {};
      if (customerIds.length > 0) {
        const { data: notesRows } = await supabase
          .from('customer_notes')
          .select('*')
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

      const formatted: Customer[] = (customerRows || []).map((c: any) => ({
        id: c.id,
        name: c.name,
        email: c.email || '',
        phone: c.phone || '',
        avatar: c.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
        company: c.company || '',
        sourceChannel: c.source_channel,
        status: c.status,
        intent: c.intent,
        assignedTo: c.assigned_to || 'Alex Morgan',
        createdAt: c.created_at,
        lastInteraction: c.last_interaction,
        tags: c.tags || [],
        notes: notesMap[c.id] || [],
        memory: c.memory || {
          preferences: [],
          productsInterested: [],
          previousQuestions: [],
          commitments: [],
          lastSummary: '',
          outstandingIssues: []
        }
      }));

      return { data: formatted, error: null };
    } catch (err: any) {
      return { data: [], error: err };
    }
  },

  async createCustomer(workspaceId: string, customer: Omit<Customer, 'id' | 'createdAt' | 'lastInteraction' | 'notes' | 'memory'>): Promise<{ data: Customer | null; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { data: null, error: new Error('Supabase not configured') };
    }

    try {
      const now = new Date().toISOString();
      const { data, error } = await supabase
        .from('customers')
        .insert({
          workspace_id: workspaceId,
          name: customer.name,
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

      const createdCustomer: Customer = {
        id: data.id,
        name: data.name,
        email: data.email || '',
        phone: data.phone || '',
        avatar: data.avatar,
        company: data.company,
        sourceChannel: data.source_channel,
        status: data.status,
        intent: data.intent,
        assignedTo: data.assigned_to,
        createdAt: data.created_at,
        lastInteraction: data.last_interaction,
        tags: data.tags || [],
        notes: [],
        memory: data.memory || {
          preferences: [],
          productsInterested: [],
          previousQuestions: [],
          commitments: [],
          lastSummary: '',
          outstandingIssues: []
        }
      };

      return { data: createdCustomer, error: null };
    } catch (err: any) {
      return { data: null, error: err };
    }
  },

  async updateCustomer(workspaceId: string, customerId: string, updates: Partial<Customer>): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { error: null };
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

      const { error } = await supabase
        .from('customers')
        .update(payload)
        .eq('id', customerId)
        .eq('workspace_id', workspaceId);

      return { error };
    } catch (err: any) {
      return { error: err };
    }
  },

  async deleteCustomer(workspaceId: string, customerId: string): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { error: null };
    }

    try {
      const { error } = await supabase
        .from('customers')
        .delete()
        .eq('id', customerId)
        .eq('workspace_id', workspaceId);

      return { error };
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
