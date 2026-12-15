/**
 * Public Frontend Environment & Shared Application Constants
 *
 * SECURITY BOUNDARY:
 * - Only public Vite (`VITE_*`) variables are read here.
 * - Never place private provider keys, admin keys, or webhook secrets
 *   into `VITE_*` variables or frontend modules.
 */

export const SUPABASE_PLACEHOLDER_URL = 'https://placeholder-project.supabase.co';
export const SUPABASE_PLACEHOLDER_ANON_KEY = 'placeholder-anon-key';
export const CANONICAL_DEMO_WORKSPACE_ID = 'demo-workspace-001';
export const DEFAULT_AVATAR_URL =
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80';

const PLACEHOLDER_TOKENS = [
  'placeholder',
  'your-project-ref',
  'your-publishable-or-anon-key-here',
  'your-anon-key',
];

export interface ValidatedSupabasePublicEnv {
  url: string;
  anonKey: string;
  isConfigured: boolean;
  reason?: string;
}

function containsPlaceholderToken(value: string): boolean {
  const lower = value.toLowerCase();
  return PLACEHOLDER_TOKENS.some((token) => lower.includes(token));
}

function isAllowedSupabaseUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' && Boolean(parsed.hostname)) {
      return true;
    }
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Validates public Supabase client configuration without throwing at import time,
 * allowing safe fallback to Demo Mode when credentials are omitted.
 */
export function validateSupabasePublicEnv(
  rawUrl: unknown,
  rawAnonKey: unknown
): ValidatedSupabasePublicEnv {
  const url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  const anonKey = typeof rawAnonKey === 'string' ? rawAnonKey.trim() : '';

  if (!url || !anonKey) {
    return {
      url: SUPABASE_PLACEHOLDER_URL,
      anonKey: SUPABASE_PLACEHOLDER_ANON_KEY,
      isConfigured: false,
      reason: 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY.',
    };
  }

  if (containsPlaceholderToken(url) || containsPlaceholderToken(anonKey)) {
    return {
      url: SUPABASE_PLACEHOLDER_URL,
      anonKey: SUPABASE_PLACEHOLDER_ANON_KEY,
      isConfigured: false,
      reason: 'Placeholder Supabase credentials are not active.',
    };
  }

  if (
    anonKey.startsWith('sk-') ||
    anonKey.toLowerCase().includes('service_role')
  ) {
    return {
      url: SUPABASE_PLACEHOLDER_URL,
      anonKey: SUPABASE_PLACEHOLDER_ANON_KEY,
      isConfigured: false,
      reason: 'Private server-side credentials must never be used as VITE_SUPABASE_ANON_KEY.',
    };
  }

  if (!isAllowedSupabaseUrl(url)) {
    return {
      url: SUPABASE_PLACEHOLDER_URL,
      anonKey: SUPABASE_PLACEHOLDER_ANON_KEY,
      isConfigured: false,
      reason: 'VITE_SUPABASE_URL must use https:// (or http://localhost for local dev).',
    };
  }

  return {
    url,
    anonKey,
    isConfigured: true,
  };
}

export function getPublicRuntimeEnvironment() {
  return {
    mode: import.meta.env.MODE || 'development',
    isDev: Boolean(import.meta.env.DEV),
    isProd: Boolean(import.meta.env.PROD),
  };
}
