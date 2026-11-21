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

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      const finalSlug = slug || `${name.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${Math.random().toString(36).substring(2, 6)}`;

      // 1. Insert Workspace
      const { data: ws, error: wsError } = await supabase
        .from('workspaces')
        .insert({
          name,
          slug: finalSlug,
          created_by: user.id
        })
        .select()
        .single();

      if (wsError) throw wsError;

      // 2. Add as Owner
      const { error: memberError } = await supabase
        .from('workspace_members')
        .insert({
          workspace_id: ws.id,
          user_id: user.id,
          role: 'owner'
        });

      if (memberError) throw memberError;

      // 3. Initialize default business settings
      await supabase.from('business_settings').insert({
        workspace_id: ws.id,
        name: ws.name,
        email: user.email || ''
      });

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

      const { error } = await supabase
        .from('business_settings')
        .update(payload)
        .eq('workspace_id', workspaceId);

      return { error };
    } catch (err: any) {
      return { error: err };
    }
  }
};
