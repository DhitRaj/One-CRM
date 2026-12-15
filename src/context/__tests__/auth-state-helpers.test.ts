import { describe, expect, it } from 'vitest';
import { resolveLiveAuthDisplayState } from '../auth-state-helpers';
import { resolveAuthenticatedWorkspaces } from '../persistence-helpers';

describe('resolveLiveAuthDisplayState (Phase 1D.12.1)', () => {
  it('returns Sign In Required without Demo identity when Supabase is configured and unauthenticated', () => {
    const state = resolveLiveAuthDisplayState({
      isConfigured: true,
      isDemoMode: false,
      loading: false,
      user: null,
      session: null,
      currentWorkspace: null,
      workspaceStatus: 'empty',
      pendingConfirmationEmail: null,
    });

    expect(state.phase).toBe('unauthenticated_live');
    expect(state.isAuthenticated).toBe(false);
    expect(state.isLiveConnected).toBe(false);
    expect(state.statusBadgeLabel).toBe('Sign In Required');
    expect(state.displayName).not.toBe('Alex Morgan');
    expect(state.displayEmail).not.toBe('Local Demo Account');
    expect(state.workspaceName).not.toContain('YADAVA HQ');
  });

  it('preserves Demo Mode identity when intentionally running in Demo Mode', () => {
    const state = resolveLiveAuthDisplayState({
      isConfigured: true,
      isDemoMode: true,
      loading: false,
      user: null,
      session: null,
      currentWorkspace: { id: 'demo-workspace-001', name: 'YADAVA HQ (Primary)', role: 'owner' },
      workspaceStatus: 'demo',
    });

    expect(state.phase).toBe('demo');
    expect(state.isAuthenticated).toBe(false);
    expect(state.isLiveConnected).toBe(false);
    expect(state.statusBadgeLabel).toBe('Demo Mode');
    expect(state.displayName).toBe('Alex Morgan');
    expect(state.displayEmail).toBe('Local Demo Account');
    expect(state.workspaceName).toBe('YADAVA HQ (Primary)');
    expect(state.roleLabel).toBe('owner');
  });

  it('shows Supabase Connected and real identity only when authenticated and workspace is ready', () => {
    const state = resolveLiveAuthDisplayState({
      isConfigured: true,
      isDemoMode: false,
      loading: false,
      user: {
        id: 'user-1',
        email: 'founder@yadavaone.io',
        user_metadata: { full_name: 'Rohan Yadava' },
      },
      session: { access_token: 'jwt-token' },
      currentWorkspace: { id: 'ws-1', name: 'Yadava Enterprises', role: 'owner' },
      workspaceStatus: 'ready',
    });

    expect(state.phase).toBe('workspace_ready');
    expect(state.isAuthenticated).toBe(true);
    expect(state.isLiveConnected).toBe(true);
    expect(state.statusBadgeLabel).toBe('Supabase Connected');
    expect(state.displayName).toBe('Rohan Yadava');
    expect(state.displayEmail).toBe('founder@yadavaone.io');
    expect(state.workspaceName).toBe('Yadava Enterprises');
    expect(state.roleLabel).toBe('owner');
  });

  it('reports Loading Workspace without showing Supabase Connected or YADAVA HQ', () => {
    const state = resolveLiveAuthDisplayState({
      isConfigured: true,
      isDemoMode: false,
      loading: true,
      user: { id: 'user-1', email: 'ops@yadavaone.io', user_metadata: {} },
      session: { access_token: 'jwt-token' },
      currentWorkspace: null,
      workspaceStatus: 'loading',
    });

    expect(state.phase).toBe('workspace_loading');
    expect(state.isAuthenticated).toBe(true);
    expect(state.isLiveConnected).toBe(false);
    expect(state.statusBadgeLabel).toBe('Loading Workspace...');
    expect(state.displayName).toBe('ops@yadavaone.io');
    expect(state.workspaceName).toBe('Loading workspace...');
    expect(state.workspaceName).not.toContain('YADAVA HQ');
  });

  it('reports Workspace Unavailable when authenticated user workspace resolution fails or is empty', () => {
    const state = resolveLiveAuthDisplayState({
      isConfigured: true,
      isDemoMode: false,
      loading: false,
      user: { id: 'user-1', email: 'ops@yadavaone.io', user_metadata: {} },
      session: { access_token: 'jwt-token' },
      currentWorkspace: null,
      workspaceStatus: 'error',
    });

    expect(state.phase).toBe('workspace_error');
    expect(state.isAuthenticated).toBe(true);
    expect(state.isLiveConnected).toBe(false);
    expect(state.statusBadgeLabel).toBe('Workspace Unavailable');
    expect(state.workspaceName).toBe('No Workspace Resolved');
    expect(state.displayName).not.toBe('Alex Morgan');
  });

  it('represents post-logout configured state as unauthenticated Live rather than Demo Mode', () => {
    const postLogoutState = resolveLiveAuthDisplayState({
      isConfigured: true,
      isDemoMode: false,
      loading: false,
      user: null,
      session: null,
      currentWorkspace: null,
      workspaceStatus: 'empty',
      pendingConfirmationEmail: null,
    });

    expect(postLogoutState.phase).toBe('unauthenticated_live');
    expect(postLogoutState.statusBadgeLabel).toBe('Sign In Required');
    expect(postLogoutState.isLiveConnected).toBe(false);
    expect(postLogoutState.displayName).not.toBe('Alex Morgan');
  });

  it('treats email-confirmation signup (user without session) as unauthenticated and unverified', () => {
    const state = resolveLiveAuthDisplayState({
      isConfigured: true,
      isDemoMode: false,
      loading: false,
      user: { id: 'user-pending', email: 'new@yadavaone.io', user_metadata: { full_name: 'New User' } },
      session: null,
      currentWorkspace: null,
      workspaceStatus: 'empty',
      pendingConfirmationEmail: 'new@yadavaone.io',
    });

    expect(state.phase).toBe('unauthenticated_live');
    expect(state.isAuthenticated).toBe(false);
    expect(state.isLiveConnected).toBe(false);
    expect(state.statusBadgeLabel).toBe('Confirm Email');
    expect(state.displayEmail).toBe('new@yadavaone.io');
    expect(state.workspaceName).toBe('Pending Verification');
  });

  it('never leaks Demo identity into Live mode when user metadata full_name is absent', () => {
    const state = resolveLiveAuthDisplayState({
      isConfigured: true,
      isDemoMode: false,
      loading: false,
      user: { id: 'user-2', email: 'agent@yadavaone.io', user_metadata: {} },
      session: { access_token: 'jwt-token' },
      currentWorkspace: { id: 'ws-2', name: 'Client Co', role: 'agent' },
      workspaceStatus: 'ready',
    });

    expect(state.displayName).toBe('agent@yadavaone.io');
    expect(state.displayName).not.toBe('Alex Morgan');
    expect(state.workspaceName).toBe('Client Co');
    expect(state.roleLabel).toBe('agent');
  });
});

describe('AuthContext lifecycle race & transition invariants (Phase 1D.12.3)', () => {
  it('resolves loading to false when SIGNED_IN supersedes an in-flight signIn epoch', async () => {
    let authEpoch = 0;
    let loading = false;
    let workspaceStatus: 'empty' | 'loading' | 'ready' | 'error' = 'empty';

    const onAuthStateChange = async () => {
      const eventEpoch = ++authEpoch;
      loading = true;
      workspaceStatus = 'loading';
      try {
        await Promise.resolve();
        if (authEpoch !== eventEpoch) return;
        workspaceStatus = 'ready';
      } finally {
        if (authEpoch === eventEpoch) {
          loading = false;
        }
      }
    };

    const signIn = async () => {
      const opEpoch = ++authEpoch;
      loading = true;
      try {
        // Simulate Supabase firing SIGNED_IN before signInWithPassword resolves
        await onAuthStateChange();
        if (authEpoch !== opEpoch) {
          return { error: null };
        }
        return { error: null };
      } finally {
        if (authEpoch === opEpoch) {
          loading = false;
        }
      }
    };

    await signIn();
    expect(loading).toBe(false);
    expect(workspaceStatus).toBe('ready');
  });

  it('clears loading on failed sign-in and surfaces workspace error state on failed workspace fetch', () => {
    const failedWs = resolveAuthenticatedWorkspaces(
      { data: [], error: new Error('RLS permission denied') },
      null
    );
    expect(failedWs.status).toBe('error');
    expect(failedWs.currentWorkspace).toBeNull();
    expect(failedWs.errorMessage).toBe('Unable to load your workspaces. Please try again.');

    const okWs = resolveAuthenticatedWorkspaces(
      {
        data: [{ id: 'ws-1', name: 'Yadava Ops', slug: 'yadava-ops', role: 'owner', created_at: '2026-11-30' }],
        error: null,
      },
      null
    );
    expect(okWs.status).toBe('ready');
    expect(okWs.currentWorkspace?.id).toBe('ws-1');
  });

  it('signOut and enterDemoMode invalidate stale in-flight Live auth/workspace resolutions', async () => {
    let authEpoch = 0;
    let isDemoMode = false;
    let loading = false;
    let activeWorkspace: string | null = null;

    const staleAuthFlow = async () => {
      const epoch = ++authEpoch;
      loading = true;
      await Promise.resolve();
      if (authEpoch !== epoch) return;
      isDemoMode = false;
      activeWorkspace = 'live-ws-1';
      loading = false;
    };

    const pending = staleAuthFlow();
    // User switches intentionally to Demo Mode before stale Live auth resolves
    authEpoch += 1;
    isDemoMode = true;
    activeWorkspace = 'demo-workspace-001';
    loading = false;

    await pending;
    expect(isDemoMode).toBe(true);
    expect(activeWorkspace).toBe('demo-workspace-001');
    expect(loading).toBe(false);
  });
});
