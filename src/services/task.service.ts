import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { Task } from '../types';

export const taskService = {
  async getTasks(workspaceId: string): Promise<{ data: Task[]; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { data: [], error: null };
    }

    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('due_date', { ascending: true });

      if (error) throw error;

      const formatted: Task[] = (data || []).map((t: any) => ({
        id: t.id,
        title: t.title,
        customerId: t.customer_id,
        customerName: t.customer_name,
        type: t.type,
        priority: t.priority,
        dueDate: t.due_date,
        status: t.status,
        assignedUser: t.assigned_user,
        createdAt: t.created_at,
        conversationId: t.conversation_id
      }));

      return { data: formatted, error: null };
    } catch (err: any) {
      return { data: [], error: err };
    }
  },

  async createTask(workspaceId: string, task: Omit<Task, 'id' | 'createdAt'>): Promise<{ data: Task | null; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { data: null, error: new Error('Supabase not configured') };
    }

    try {
      const { data, error } = await supabase
        .from('tasks')
        .insert({
          workspace_id: workspaceId,
          title: task.title,
          customer_id: task.customerId || null,
          customer_name: task.customerName || null,
          type: task.type,
          priority: task.priority,
          due_date: task.dueDate,
          status: task.status,
          assigned_user: task.assignedUser,
          conversation_id: task.conversationId || null
        })
        .select()
        .single();

      if (error) throw error;

      const created: Task = {
        id: data.id,
        title: data.title,
        customerId: data.customer_id,
        customerName: data.customer_name,
        type: data.type,
        priority: data.priority,
        dueDate: data.due_date,
        status: data.status,
        assignedUser: data.assigned_user,
        createdAt: data.created_at,
        conversationId: data.conversation_id
      };

      return { data: created, error: null };
    } catch (err: any) {
      return { data: null, error: err };
    }
  },

  async updateTask(workspaceId: string, taskId: string, updates: Partial<Task>): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { error: null };
    }

    try {
      const payload: any = {};
      if (updates.title !== undefined) payload.title = updates.title;
      if (updates.customerId !== undefined) payload.customer_id = updates.customerId;
      if (updates.customerName !== undefined) payload.customer_name = updates.customerName;
      if (updates.type !== undefined) payload.type = updates.type;
      if (updates.priority !== undefined) payload.priority = updates.priority;
      if (updates.dueDate !== undefined) payload.due_date = updates.dueDate;
      if (updates.status !== undefined) payload.status = updates.status;
      if (updates.assignedUser !== undefined) payload.assigned_user = updates.assignedUser;
      if (updates.conversationId !== undefined) payload.conversation_id = updates.conversationId;

      const { error } = await supabase
        .from('tasks')
        .update(payload)
        .eq('id', taskId)
        .eq('workspace_id', workspaceId);

      return { error };
    } catch (err: any) {
      return { error: err };
    }
  },

  async deleteTask(workspaceId: string, taskId: string): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { error: null };
    }

    try {
      const { error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', taskId)
        .eq('workspace_id', workspaceId);

      return { error };
    } catch (err: any) {
      return { error: err };
    }
  }
};
