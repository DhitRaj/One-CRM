import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockSignUp,
  mockSignInWithPassword,
  mockSignOut,
  mockResetPasswordForEmail,
  mockUpdateUser,
  mockResend,
  mockGetSession,
  mockIsSupabaseConfigured,
} = vi.hoisted(() => ({
  mockSignUp: vi.fn(),
  mockSignInWithPassword: vi.fn(),
  mockSignOut: vi.fn(),
  mockResetPasswordForEmail: vi.fn(),
  mockUpdateUser: vi.fn(),
  mockResend: vi.fn(),
  mockGetSession: vi.fn(),
  mockIsSupabaseConfigured: vi.fn(() => true),
}));

vi.mock('../../lib/supabase', () => ({
  isSupabaseConfigured: mockIsSupabaseConfigured,
  supabase: {
    auth: {
      signUp: mockSignUp,
      signInWithPassword: mockSignInWithPassword,
      signOut: mockSignOut,
      resetPasswordForEmail: mockResetPasswordForEmail,
      updateUser: mockUpdateUser,
      resend: mockResend,
      getSession: mockGetSession,
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
  },
}));

import { authService } from '../auth.service';
import {
  formatAuthErrorMessage,
  isObfuscatedDuplicateSignup,
  normalizeAuthEmail,
  resolveLiveAuthDisplayState,
} from '../../context/auth-state-helpers';

describe('Authentication Audit & Remediation (authService & helpers)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsSupabaseConfigured.mockReturnValue(true);
  });

  it('1. normalizes email and registers a new user with email confirmation pending', async () => {
    mockSignUp.mockResolvedValue({
      data: {
        user: { id: 'u-1', email: 'new@example.com', identities: [{ id: 'id-1' }] },
        session: null,
      },
      error: null,
    });

    const res = await authService.signUp('  New@Example.COM ', 'secret123', '  Jane Doe ', '  Acme ');

    expect(mockSignUp).toHaveBeenCalledWith({
      email: 'new@example.com',
      password: 'secret123',
      options: expect.objectContaining({
        data: {
          full_name: 'Jane Doe',
          workspace_name: 'Acme',
        },
      }),
    });
    expect(res.error).toBeNull();
    expect(res.data?.isDuplicateSignup).toBe(false);
    expect(res.data?.session).toBeNull();
  });

  it('2. detects Supabase obfuscated duplicate signup (identities: []) without creating a new session', async () => {
    mockSignUp.mockResolvedValue({
      data: {
        user: { id: 'u-existing', email: 'existing@example.com', identities: [] },
        session: null,
      },
      error: null,
    });

    const res = await authService.signUp('existing@example.com', 'secret123', 'Jane');

    expect(res.error).toBeNull();
    expect(res.data?.isDuplicateSignup).toBe(true);
    expect(isObfuscatedDuplicateSignup(res.data?.user, res.data?.session)).toBe(true);
  });

  it('3. displays Confirm Email pending state when pendingConfirmationEmail is set', () => {
    const state = resolveLiveAuthDisplayState({
      isConfigured: true,
      isDemoMode: false,
      loading: false,
      user: null,
      session: null,
      currentWorkspace: null,
      workspaceStatus: 'empty',
      pendingConfirmationEmail: 'new@example.com',
    });

    expect(state.isAuthenticated).toBe(false);
    expect(state.statusBadgeLabel).toBe('Confirm Email');
    expect(state.displayEmail).toBe('new@example.com');
  });

  it('4. rejects blank email before calling Supabase signUp', async () => {
    const res = await authService.signUp('   ', 'secret123', 'Jane');
    expect(res.data).toBeNull();
    expect(res.error?.message).toMatch(/required/i);
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  it('5. logs in with valid credentials and normalized email', async () => {
    const user = { id: 'u-1', email: 'user@example.com' };
    const session = { access_token: 'tok', user };
    mockSignInWithPassword.mockResolvedValue({ data: { user, session }, error: null });

    const res = await authService.signIn(' USER@Example.com ', 'password123');
    expect(mockSignInWithPassword).toHaveBeenCalledWith({
      email: 'user@example.com',
      password: 'password123',
    });
    expect(res.error).toBeNull();
    expect(res.data?.session).toEqual(session);
  });

  it('6. formats invalid login credentials safely', async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: 'Invalid login credentials', code: 'invalid_credentials', status: 400 },
    });

    const res = await authService.signIn('user@example.com', 'wrong');
    expect(res.error).toBeTruthy();
    const formatted = formatAuthErrorMessage(res.error as { message?: string; code?: string; status?: number });
    expect(formatted.isEmailNotConfirmed).toBe(false);
    expect(formatted.message).toMatch(/Invalid email or password/i);
  });

  it('7. identifies HTTP 400 email_not_confirmed and enables confirmation resend', async () => {
    mockSignInWithPassword.mockResolvedValue({
      data: { user: null, session: null },
      error: { message: 'Email not confirmed', code: 'email_not_confirmed', status: 400 },
    });
    mockResend.mockResolvedValue({ error: null });

    const res = await authService.signIn('user@example.com', 'password123');
    const formatted = formatAuthErrorMessage(res.error as { message?: string; code?: string; status?: number });
    expect(formatted.isEmailNotConfirmed).toBe(true);
    expect(formatted.message).toMatch(/confirm your email/i);

    const resendRes = await authService.resendConfirmationEmail(' USER@example.com ');
    expect(resendRes.error).toBeNull();
    expect(mockResend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'user@example.com',
      options: expect.any(Object),
    });
  });

  it('8. sends Forgot Password recovery email with normalized email', async () => {
    mockResetPasswordForEmail.mockResolvedValue({ error: null });

    const res = await authService.resetPasswordForEmail(' Reset@Example.com ');
    expect(res.error).toBeNull();
    expect(mockResetPasswordForEmail).toHaveBeenCalledWith('reset@example.com', expect.any(Object));
  });

  it('9. updates password during recovery session and validates minimum length', async () => {
    const shortRes = await authService.updatePassword('123');
    expect(shortRes.error?.message).toMatch(/at least 6/i);
    expect(mockUpdateUser).not.toHaveBeenCalled();

    mockUpdateUser.mockResolvedValue({ error: null });
    const okRes = await authService.updatePassword('newStrongPass123');
    expect(okRes.error).toBeNull();
    expect(mockUpdateUser).toHaveBeenCalledWith({ password: 'newStrongPass123' });
  });

  it('10. surfaces expired or invalid recovery link errors from updateUser', async () => {
    mockUpdateUser.mockResolvedValue({
      error: { message: 'Auth session missing!', status: 400 },
    });

    const res = await authService.updatePassword('newStrongPass123');
    expect(res.error?.message).toBe('Auth session missing!');
  });

  it('11. preserves session on getSession (refresh) and clears on signOut', async () => {
    const session = { user: { id: 'u-1', email: 'user@example.com' } };
    mockGetSession.mockResolvedValue({ data: { session }, error: null });
    mockSignOut.mockResolvedValue({ error: null });

    const refreshRes = await authService.getSession();
    expect(refreshRes.session).toEqual(session);

    const outRes = await authService.signOut();
    expect(outRes.error).toBeNull();
    expect(normalizeAuthEmail('  User@Test.IO ')).toBe('user@test.io');
  });
});
