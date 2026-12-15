import { describe, expect, it } from 'vitest';
import {
  CANONICAL_DEMO_WORKSPACE_ID,
  DEFAULT_AVATAR_URL,
  SUPABASE_PLACEHOLDER_ANON_KEY,
  SUPABASE_PLACEHOLDER_URL,
  getPublicRuntimeEnvironment,
  validateSupabasePublicEnv,
} from '../env';
import { getSupabaseConfigStatus, supabase } from '../supabase';

describe('Frontend environment validation & secret isolation', () => {
  it('accepts valid hosted HTTPS Supabase credentials', () => {
    const result = validateSupabasePublicEnv(
      'https://exampleproj.supabase.co',
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.public-anon-key'
    );
    expect(result.isConfigured).toBe(true);
    expect(result.url).toBe('https://exampleproj.supabase.co');
    expect(result.anonKey).toBe('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.public-anon-key');
  });

  it('falls back safely when credentials are missing or empty', () => {
    for (const [url, key] of [
      [undefined, undefined],
      ['', ''],
      ['   ', 'some-key'],
      ['https://exampleproj.supabase.co', ''],
    ]) {
      const result = validateSupabasePublicEnv(url, key);
      expect(result.isConfigured).toBe(false);
      expect(result.url).toBe(SUPABASE_PLACEHOLDER_URL);
      expect(result.anonKey).toBe(SUPABASE_PLACEHOLDER_ANON_KEY);
      expect(result.reason).toBeTruthy();
    }
  });

  it('rejects .env.example placeholder strings, non-HTTPS remote URLs, and server-secret patterns', () => {
    expect(
      validateSupabasePublicEnv(
        'https://your-project-ref.supabase.co',
        'your-publishable-or-anon-key-here'
      ).isConfigured
    ).toBe(false);

    expect(
      validateSupabasePublicEnv('https://placeholder-project.supabase.co', 'real-looking-key')
        .isConfigured
    ).toBe(false);

    expect(
      validateSupabasePublicEnv('http://remote-insecure.example.com', 'real-looking-key')
        .isConfigured
    ).toBe(false);

    expect(validateSupabasePublicEnv('not-a-url', 'real-looking-key').isConfigured).toBe(false);

    // Reject accidental placement of private keys in public VITE_SUPABASE_ANON_KEY
    expect(
      validateSupabasePublicEnv('https://exampleproj.supabase.co', 'sk-secret-provider-key')
        .isConfigured
    ).toBe(false);
    expect(
      validateSupabasePublicEnv('https://exampleproj.supabase.co', 'my-service_role-secret')
        .isConfigured
    ).toBe(false);
  });

  it('allows localhost / 127.0.0.1 HTTP URLs for local Supabase development', () => {
    expect(
      validateSupabasePublicEnv('http://127.0.0.1:54321', 'local-dev-anon-key').isConfigured
    ).toBe(true);
    expect(
      validateSupabasePublicEnv('http://localhost:54321', 'local-dev-anon-key').isConfigured
    ).toBe(true);
  });

  it('exposes safe runtime and Supabase status without leaking keys or server secrets', () => {
    const runtime = getPublicRuntimeEnvironment();
    expect(typeof runtime.mode).toBe('string');
    expect(typeof runtime.isDev).toBe('boolean');
    expect(typeof runtime.isProd).toBe('boolean');

    const exposedEnvKeys = Object.keys(import.meta.env);
    for (const key of exposedEnvKeys) {
      expect(key).not.toMatch(/OPENAI|SERVICE_ROLE|ALLOWED_ORIGINS/i);
    }

    const status = getSupabaseConfigStatus();
    expect(status).toHaveProperty('isConfigured');
    expect(status).toHaveProperty('hasAnonKey');
    expect(status).toHaveProperty('mode');
    expect(status).toHaveProperty('environment');
    expect(JSON.stringify(status)).not.toContain('OPENAI_API_KEY');
    expect(JSON.stringify(status)).not.toContain('service_role');

    expect(supabase).toBeDefined();
    expect(typeof supabase.auth.getSession).toBe('function');
    expect(CANONICAL_DEMO_WORKSPACE_ID).toBe('demo-workspace-001');
    expect(DEFAULT_AVATAR_URL.startsWith('https://')).toBe(true);
  });
});
