import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { User, Session, AuthChangeEvent } from '@supabase/supabase-js';

export interface AuthResponse<T = unknown> {
  data: T | null;
  error: Error | null;
}

export const authService = {
  isConfigured(): boolean {
    return isSupabaseConfigured();
  },

  async getSession(): Promise<{ session: Session | null; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { session: null, error: null };
    }
    try {
      const { data, error } = await supabase.auth.getSession();
      return { session: data.session, error };
    } catch (err: any) {
      return { session: null, error: err };
    }
  },

  async getUser(): Promise<{ user: User | null; error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { user: null, error: null };
    }
    try {
      const { data, error } = await supabase.auth.getUser();
      return { user: data.user, error };
    } catch (err: any) {
      return { user: null, error: err };
    }
  },

  async signUp(email: string, password: string, fullName: string, workspaceName?: string): Promise<AuthResponse<{ user: User | null; session: Session | null }>> {
    if (!isSupabaseConfigured()) {
      return {
        data: null,
        error: new Error('Supabase is not configured. Please add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.')
      };
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            workspace_name: workspaceName || `${fullName}'s Business`
          }
        }
      });

      if (error) throw error;
      return { data: { user: data.user, session: data.session }, error: null };
    } catch (err: any) {
      return { data: null, error: err };
    }
  },

  async signIn(email: string, password: string): Promise<AuthResponse<{ user: User | null; session: Session | null }>> {
    if (!isSupabaseConfigured()) {
      return {
        data: null,
        error: new Error('Supabase is not configured. Please add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.')
      };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;
      return { data: { user: data.user, session: data.session }, error: null };
    } catch (err: any) {
      return { data: null, error: err };
    }
  },

  async signOut(): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return { error: null };
    }
    try {
      const { error } = await supabase.auth.signOut();
      return { error };
    } catch (err: any) {
      return { error: err };
    }
  },

  async resetPasswordForEmail(email: string): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return {
        error: new Error('Supabase is not configured. Please configure your .env file.')
      };
    }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin
      });
      return { error };
    } catch (err: any) {
      return { error: err };
    }
  },

  onAuthStateChange(callback: (event: AuthChangeEvent, session: Session | null) => void) {
    if (!isSupabaseConfigured()) {
      return { data: { subscription: { unsubscribe: () => {} } } };
    }
    return supabase.auth.onAuthStateChange(callback);
  }
};
