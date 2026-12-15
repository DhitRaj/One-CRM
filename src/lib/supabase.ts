import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  getPublicRuntimeEnvironment,
  validateSupabasePublicEnv,
} from './env';

const validatedEnv = validateSupabasePublicEnv(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

export const isSupabaseConfigured = (): boolean => validatedEnv.isConfigured;

export const getSupabaseConfigStatus = () => {
  const runtime = getPublicRuntimeEnvironment();
  return {
    isConfigured: validatedEnv.isConfigured,
    url: validatedEnv.isConfigured ? `${validatedEnv.url.substring(0, 18)}...` : 'Not provided',
    hasAnonKey: validatedEnv.isConfigured,
    mode: validatedEnv.isConfigured ? 'live_supabase' : 'local_storage_demo',
    environment: runtime.mode,
  };
};

/**
 * Supabase client instance.
 * If credentials are not supplied in `.env.local`, a safe placeholder client is created
 * so the app can start smoothly in offline/demo mode without unhandled exceptions.
 */
export const supabase: SupabaseClient = createClient(
  validatedEnv.url,
  validatedEnv.anonKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: typeof window !== 'undefined' ? window.localStorage : undefined,
    },
  }
);
