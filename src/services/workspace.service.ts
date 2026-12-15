import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { BusinessProfile } from '../types';

export interface WorkspaceRecord {
  id: string;
  name: string;
  slug: string;
  role: 'owner' | 'admin' | 'agent' | 'viewer';
  created_at: string;
}

export interface WorkspaceMemberRecord {
  id: string;
  user_id: string;
  email: string;
  full_name: string;
  avatar_url: string;
  role: 'owner' | 'admin' | 'agent' | 'viewer';
  created_at: string;
}

export const workspaceService = {
  async getUserWorkspaces(): Promise<{ data: WorkspaceRecord[]; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { data: [], error: null };
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { data: [], error: new Error('User is not authenticated') };
      }

      // Query through workspace_members to enforce RLS
      const { data, error } = await supabase
        .from('workspace_members')
        .select(`
          role,
          workspaces (
            id,
            name,
            slug,
            created_at
          )
        `)
        .eq('user_id', user.id);

      if (error) throw error;

      const formatted: WorkspaceRecord[] = (data || []).map((item: any) => ({
        id: item.workspaces.id,
        name: item.workspaces.name,
        slug: item.workspaces.slug,
        role: item.role,
        created_at: item.workspaces.created_at
      }));

      return { data: formatted, error: null };
    } catch (err: any) {
      return { data: [], error: err };
    }
  },

  async createWorkspace(name: string, slug?: string): Promise<{ data: WorkspaceRecord | null; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { data: null, error: new Error('Supabase not configured') };
    }
    const trimmedName = name.trim();
    if (!trimmedName) {
      return { data: null, error: new Error('Workspace name is required.') };
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      const finalSlug = slug || `${trimmedName.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Math.random().toString(36).substring(2, 6)}`;

      // 1. Insert Workspace without .select() so the AFTER INSERT trigger ('on_workspace_created')
      // provisions workspace_members before SELECT RLS (is_workspace_member) is evaluated.
      const { error: insertError } = await supabase
        .from('workspaces')
        .insert({
          name: trimmedName,
          slug: finalSlug,
          created_by: user.id
        });

      if (insertError) throw insertError;

      // 2. Fetch the newly created workspace now that workspace_members exists
      const { data: ws, error: selectError } = await supabase
        .from('workspaces')
        .select('*')
        .eq('slug', finalSlug)
        .eq('created_by', user.id)
        .single();

      if (selectError) throw selectError;
      if (!ws) throw new Error('Workspace was created but could not be loaded.');

      return {
        data: {
          id: ws.id,
          name: ws.name,
          slug: ws.slug,
          role: 'owner',
          created_at: ws.created_at
        },
        error: null
      };
    } catch (err: any) {
      return { data: null, error: err };
    }
  },

  async getBusinessSettings(workspaceId: string): Promise<{ data: BusinessProfile | null; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { data: null, error: null };
    }

    try {
      const { data, error } = await supabase
        .from('business_settings')
        .select('*')
        .eq('workspace_id', workspaceId)
        .single();

      if (error) throw error;

      const profile: BusinessProfile = {
        name: data.name,
        tagline: data.tagline || '',
        description: data.description || '',
        industry: data.industry || '',
        hours: data.hours || '',
        email: data.email || '',
        phone: data.phone || '',
        address: data.address || '',
        website: data.website || '',
        timeZone: data.timezone || 'America/New_York'
      };

      return { data: profile, error: null };
    } catch (err: any) {
      return { data: null, error: err };
    }
  },

  async updateBusinessSettings(workspaceId: string, updates: Partial<BusinessProfile>): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { error: null };
    }

    try {
      const payload: any = {};
      if (updates.name !== undefined) payload.name = updates.name;
      if (updates.tagline !== undefined) payload.tagline = updates.tagline;
      if (updates.description !== undefined) payload.description = updates.description;
      if (updates.industry !== undefined) payload.industry = updates.industry;
      if (updates.hours !== undefined) payload.hours = updates.hours;
      if (updates.email !== undefined) payload.email = updates.email;
      if (updates.phone !== undefined) payload.phone = updates.phone;
      if (updates.address !== undefined) payload.address = updates.address;
      if (updates.website !== undefined) payload.website = updates.website;
      if (updates.timeZone !== undefined) payload.timezone = updates.timeZone;

      if (Object.keys(payload).length === 0) {
        return { error: new Error('No business settings fields provided to update.') };
      }

      const { data, error } = await supabase
        .from('business_settings')
        .update(payload)
        .eq('workspace_id', workspaceId)
        .select('id')
        .maybeSingle();

      if (error) return { error };
      if (!data) {
        return { error: new Error('Business settings record not found or permission denied.') };
      }

      return { error: null };
    } catch (err: any) {
      return { error: err };
    }
  }
};
