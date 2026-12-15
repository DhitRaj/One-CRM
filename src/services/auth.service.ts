import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { User, Session, AuthChangeEvent } from '@supabase/supabase-js';
import { isObfuscatedDuplicateSignup, normalizeAuthEmail } from '../context/auth-state-helpers';

export interface AuthResponse<T = unknown> {
  data: T | null;
  error: Error | null;
}

function getAuthRedirectUrl(): string | undefined {
  return typeof window !== 'undefined' ? window.location.origin : undefined;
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

  async signUp(
    email: string,
    password: string,
    fullName: string,
    workspaceName?: string
  ): Promise<AuthResponse<{ user: User | null; session: Session | null; isDuplicateSignup: boolean }>> {
    if (!isSupabaseConfigured()) {
      return {
        data: null,
        error: new Error('Supabase is not configured. Please add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.')
      };
    }

    const normalizedEmail = normalizeAuthEmail(email);
    const trimmedFullName = fullName.trim();
    const trimmedWorkspaceName = workspaceName?.trim();

    if (!normalizedEmail) {
      return { data: null, error: new Error('Email address is required.') };
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo: getAuthRedirectUrl(),
          data: {
            full_name: trimmedFullName,
            workspace_name: trimmedWorkspaceName || `${trimmedFullName}'s Business`
          }
        }
      });

      if (error) throw error;
      return {
        data: {
          user: data.user,
          session: data.session,
          isDuplicateSignup: isObfuscatedDuplicateSignup(data.user, data.session)
        },
        error: null
      };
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

    const normalizedEmail = normalizeAuthEmail(email);
    if (!normalizedEmail) {
      return { data: null, error: new Error('Email address is required.') };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password
      });

      if (error) throw error;
      return { data: { user: data.user, session: data.session }, error: null };
    } catch (err: any) {
      return { data: null, error: err };
    }
  },

  async resendConfirmationEmail(email: string): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return {
        error: new Error('Supabase is not configured. Please configure your .env file.')
      };
    }
    const normalizedEmail = normalizeAuthEmail(email);
    if (!normalizedEmail) {
      return { error: new Error('Email address is required.') };
    }
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: normalizedEmail,
        options: {
          emailRedirectTo: getAuthRedirectUrl()
        }
      });
      return { error };
    } catch (err: any) {
      return { error: err };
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
    const normalizedEmail = normalizeAuthEmail(email);
    if (!normalizedEmail) {
      return { error: new Error('Email address is required.') };
    }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: getAuthRedirectUrl()
      });
      return { error };
    } catch (err: any) {
      return { error: err };
    }
  },

  async updatePassword(newPassword: string): Promise<{ error: Error | null }> {
    if (!isSupabaseConfigured()) {
      return {
        error: new Error('Supabase is not configured. Please configure your .env file.')
      };
    }
    if (!newPassword || newPassword.length < 6) {
      return { error: new Error('Password must be at least 6 characters long.') };
    }
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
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
