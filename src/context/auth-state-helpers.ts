import type { Session, User } from '@supabase/supabase-js';
import type { WorkspaceRecord } from '../services/workspace.service';
import type { AuthenticatedWorkspaceStatus } from './persistence-helpers';

export type AuthLifecyclePhase =
  | 'demo'
  | 'unauthenticated_live'
  | 'workspace_loading'
  | 'workspace_ready'
  | 'workspace_error';

export interface LiveAuthDisplayInput {
  isConfigured: boolean;
  isDemoMode: boolean;
  loading: boolean;
  user: Pick<User, 'id' | 'email' | 'user_metadata'> | null;
  session: Pick<Session, 'access_token'> | null;
  currentWorkspace: Pick<WorkspaceRecord, 'id' | 'name' | 'role'> | null;
  workspaceStatus: AuthenticatedWorkspaceStatus;
  pendingConfirmationEmail?: string | null;
}

export interface LiveAuthDisplayState {
  phase: AuthLifecyclePhase;
  isAuthenticated: boolean;
  isLiveConnected: boolean;
  statusBadgeLabel: string;
  statusBadgeTone: 'demo' | 'warning' | 'loading' | 'connected' | 'error';
  displayName: string;
  displayEmail: string;
  workspaceName: string;
  roleLabel: string;
}

/**
 * Resolves the exact authentication & workspace display state across Demo Mode,
 * unauthenticated Live Mode, Workspace Loading, Workspace Ready, and Workspace Error.
 * Guarantees Demo identity (Alex Morgan / Local Demo Account / YADAVA HQ) never
 * leaks into Live Mode.
 */
export function resolveLiveAuthDisplayState(
  input: LiveAuthDisplayInput
): LiveAuthDisplayState {
  const {
    isConfigured,
    isDemoMode,
    loading,
    user,
    session,
    currentWorkspace,
    workspaceStatus,
    pendingConfirmationEmail,
  } = input;

  if (isDemoMode || !isConfigured) {
    return {
      phase: 'demo',
      isAuthenticated: false,
      isLiveConnected: false,
      statusBadgeLabel: 'Demo Mode',
      statusBadgeTone: 'demo',
      displayName: 'Alex Morgan',
      displayEmail: 'Local Demo Account',
      workspaceName: currentWorkspace?.name || 'YADAVA HQ (Primary)',
      roleLabel: currentWorkspace?.role || 'owner',
    };
  }

  const hasValidSession = Boolean(user && session);
  if (!hasValidSession) {
    if (pendingConfirmationEmail) {
      return {
        phase: 'unauthenticated_live',
        isAuthenticated: false,
        isLiveConnected: false,
        statusBadgeLabel: 'Confirm Email',
        statusBadgeTone: 'warning',
        displayName: 'Email Confirmation Required',
        displayEmail: pendingConfirmationEmail,
        workspaceName: 'Pending Verification',
        roleLabel: 'unverified',
      };
    }

    return {
      phase: 'unauthenticated_live',
      isAuthenticated: false,
      isLiveConnected: false,
      statusBadgeLabel: 'Sign In Required',
      statusBadgeTone: 'warning',
      displayName: 'Not Signed In',
      displayEmail: 'Sign in to access your workspace',
      workspaceName: 'No Active Workspace',
      roleLabel: 'guest',
    };
  }

  const metaName =
    typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()
      ? user.user_metadata.full_name.trim()
      : null;
  const displayName = metaName || user?.email || 'Authenticated User';
  const displayEmail = user?.email || '';

  if (loading || workspaceStatus === 'loading') {
    return {
      phase: 'workspace_loading',
      isAuthenticated: true,
      isLiveConnected: false,
      statusBadgeLabel: 'Loading Workspace...',
      statusBadgeTone: 'loading',
      displayName,
      displayEmail,
      workspaceName: 'Loading workspace...',
      roleLabel: currentWorkspace?.role || 'loading',
    };
  }

  if (workspaceStatus === 'ready' && currentWorkspace) {
    return {
      phase: 'workspace_ready',
      isAuthenticated: true,
      isLiveConnected: true,
      statusBadgeLabel: 'Supabase Connected',
      statusBadgeTone: 'connected',
      displayName,
      displayEmail,
      workspaceName: currentWorkspace.name,
      roleLabel: currentWorkspace.role,
    };
  }

  return {
    phase: 'workspace_error',
    isAuthenticated: true,
    isLiveConnected: false,
    statusBadgeLabel: 'Workspace Unavailable',
    statusBadgeTone: 'error',
    displayName,
    displayEmail,
    workspaceName: 'No Workspace Resolved',
    roleLabel: 'none',
  };
}

export function normalizeAuthEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Supabase Auth returns a user object with an empty `identities` array and
 * `session: null` when `signUp()` is called for an already-registered email
 * (with email confirmation enabled) to avoid leaking account existence.
 */
export function isObfuscatedDuplicateSignup(
  user: Pick<User, 'identities'> | null | undefined,
  session: Session | null | undefined
): boolean {
  return Boolean(
    user &&
    !session &&
    Array.isArray(user.identities) &&
    user.identities.length === 0
  );
}

export function formatAuthErrorMessage(
  error: { message?: string; code?: string; status?: number } | null | undefined
): { message: string; isEmailNotConfirmed: boolean } {
  const rawMessage = error?.message?.trim() || 'Authentication failed. Please try again.';
  const code = error?.code?.toLowerCase() || '';

  if (code === 'email_not_confirmed' || /email not confirmed/i.test(rawMessage)) {
    return {
      message: 'Please confirm your email address before signing in. Check your inbox (and spam folder) for the verification link, or resend it below.',
      isEmailNotConfirmed: true,
    };
  }

  if (code === 'invalid_credentials' || /invalid login credentials/i.test(rawMessage)) {
    return {
      message: 'Invalid email or password. Please check your credentials or use Forgot Password.',
      isEmailNotConfirmed: false,
    };
  }

  if (code === 'over_email_send_rate_limit' || error?.status === 429) {
    return {
      message: 'Too many authentication email requests. Please wait a moment before trying again.',
      isEmailNotConfirmed: false,
    };
  }

  return {
    message: rawMessage,
    isEmailNotConfirmed: false,
  };
}
