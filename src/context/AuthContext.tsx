import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { authService } from '../services/auth.service';
import { workspaceService, type WorkspaceRecord } from '../services/workspace.service';
import { isSupabaseConfigured } from '../lib/supabase';
import { CANONICAL_DEMO_WORKSPACE_ID } from '../lib/env';
import {
  resolveAuthenticatedWorkspaces,
  type AuthenticatedWorkspaceStatus
} from './persistence-helpers';
import {
  resolveLiveAuthDisplayState,
  type LiveAuthDisplayState
} from './auth-state-helpers';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  workspaces: WorkspaceRecord[];
  currentWorkspace: WorkspaceRecord | null;
  role: 'owner' | 'admin' | 'agent' | 'viewer';
  loading: boolean;
  isConfigured: boolean;
  isDemoMode: boolean;
  isPasswordRecovery: boolean;
  pendingConfirmationEmail: string | null;
  workspaceStatus: AuthenticatedWorkspaceStatus;
  workspaceError: string | null;
  authDisplay: LiveAuthDisplayState;
  retryLoadWorkspaces: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
    workspaceName?: string
  ) => Promise<{ error: Error | null; requiresEmailConfirmation?: boolean; isDuplicateSignup?: boolean }>;
  resendConfirmationEmail: (email: string) => Promise<{ error: Error | null }>;
  resetPasswordForEmail: (email: string) => Promise<{ error: Error | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: Error | null }>;
  clearPasswordRecovery: () => void;
  signOut: () => Promise<void>;
  switchWorkspace: (workspaceId: string) => void;
  createWorkspace: (name: string) => Promise<{ data: WorkspaceRecord | null; error: Error | null }>;
  enterDemoMode: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DEMO_WORKSPACE: WorkspaceRecord = {
  id: CANONICAL_DEMO_WORKSPACE_ID,
  name: 'YADAVA HQ (Primary)',
  slug: 'yadava-hq',
  role: 'owner',
  created_at: new Date().toISOString()
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceRecord[]>(() =>
    isSupabaseConfigured() ? [] : [DEMO_WORKSPACE]
  );
  const [currentWorkspace, setCurrentWorkspace] = useState<WorkspaceRecord | null>(() =>
    isSupabaseConfigured() ? null : DEMO_WORKSPACE
  );
  const [loading, setLoading] = useState(() => isSupabaseConfigured());
  const [isDemoMode, setIsDemoMode] = useState(() => !isSupabaseConfigured());
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState<string | null>(null);
  const [workspaceStatus, setWorkspaceStatus] = useState<AuthenticatedWorkspaceStatus>(() =>
    isSupabaseConfigured() ? 'empty' : 'demo'
  );
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const currentWorkspaceIdRef = React.useRef<string | null>(currentWorkspace?.id ?? null);
  const authEpochRef = React.useRef(0);
  const signUpInFlightRef = React.useRef(false);

  useEffect(() => {
    currentWorkspaceIdRef.current = currentWorkspace?.id ?? null;
  }, [currentWorkspace?.id]);

  const loadWorkspacesForUser = useCallback(async (epoch: number) => {
    if (!isSupabaseConfigured()) {
      setWorkspaces([DEMO_WORKSPACE]);
      setCurrentWorkspace(DEMO_WORKSPACE);
      setWorkspaceStatus('demo');
      setWorkspaceError(null);
      return;
    }

    if (authEpochRef.current !== epoch) return;
    setWorkspaceStatus('loading');
    setWorkspaceError(null);
    const result = await workspaceService.getUserWorkspaces();
    if (authEpochRef.current !== epoch) return;

    const resolved = resolveAuthenticatedWorkspaces(result, currentWorkspaceIdRef.current);

    setWorkspaces(resolved.workspaces);
    setCurrentWorkspace(resolved.currentWorkspace);
    setWorkspaceStatus(resolved.status);
    setWorkspaceError(resolved.errorMessage);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      return;
    }

    const initialEpoch = ++authEpochRef.current;

    // Check active session
    authService.getSession().then(({ session: initialSession }) => {
      if (authEpochRef.current !== initialEpoch) return;
      setSession(initialSession);
      setUser(initialSession?.user ?? null);
      if (initialSession?.user) {
        setPendingConfirmationEmail(null);
        setIsDemoMode(false);
        loadWorkspacesForUser(initialEpoch).finally(() => {
          if (authEpochRef.current === initialEpoch) {
            setLoading(false);
          }
        });
      } else {
        setWorkspaces([]);
        setCurrentWorkspace(null);
        setWorkspaceStatus('empty');
        setWorkspaceError(null);
        setLoading(false);
      }
    });

    // Listen to Supabase auth events (single authoritative owner of session -> workspace transitions)
    const { data: { subscription } } = authService.onAuthStateChange(async (event, newSession) => {
      const eventEpoch = ++authEpochRef.current;
      setSession(newSession);
      setUser(newSession?.user ?? null);

      if (event === 'PASSWORD_RECOVERY' && newSession?.user) {
        setPendingConfirmationEmail(null);
        setIsDemoMode(false);
        setIsPasswordRecovery(true);
        setLoading(false);
        return;
      }

      if (newSession?.user) {
        setPendingConfirmationEmail(null);
        setIsDemoMode(false);
        setLoading(true);
        try {
          await loadWorkspacesForUser(eventEpoch);
        } finally {
          if (authEpochRef.current === eventEpoch) {
            setLoading(false);
          }
        }
      } else {
        // Logged out or unauthenticated: clear workspaces without silently entering Demo Mode
        setIsPasswordRecovery(false);
        setWorkspaces([]);
        setCurrentWorkspace(null);
        setWorkspaceStatus(isSupabaseConfigured() ? 'empty' : 'demo');
        setWorkspaceError(null);
        setIsDemoMode(!isSupabaseConfigured());
        setLoading(false);
      }
    });

    return () => {
      authEpochRef.current += 1;
      subscription.unsubscribe();
    };
  }, [loadWorkspacesForUser]);

  const signIn = async (email: string, password: string) => {
    const epoch = ++authEpochRef.current;
    setLoading(true);
    try {
      const result = await authService.signIn(email, password);
      if (authEpochRef.current !== epoch) {
        // A newer auth event (e.g. SIGNED_IN from onAuthStateChange, signOut, or enterDemoMode)
        // already superseded this call and owns the loading/workspace transition.
        return { error: result.error };
      }
      if (!result.error && result.data?.user && result.data?.session) {
        setPendingConfirmationEmail(null);
        setUser(result.data.user);
        setSession(result.data.session);
        setIsDemoMode(false);
        await loadWorkspacesForUser(epoch);
      }
      return { error: result.error };
    } finally {
      if (authEpochRef.current === epoch) {
        setLoading(false);
      }
    }
  };

  const signUp = async (email: string, password: string, fullName: string, workspaceName?: string) => {
    if (signUpInFlightRef.current) {
      return { error: new Error('Registration request is already in progress. Please wait.') };
    }
    signUpInFlightRef.current = true;
    const epoch = ++authEpochRef.current;
    setLoading(true);
    try {
      const result = await authService.signUp(email, password, fullName, workspaceName);
      if (authEpochRef.current !== epoch) {
        return { error: result.error };
      }
      if (!result.error && result.data?.user && result.data?.session) {
        setPendingConfirmationEmail(null);
        setUser(result.data.user);
        setSession(result.data.session);
        setIsDemoMode(false);
        await loadWorkspacesForUser(epoch);
        return { error: null, requiresEmailConfirmation: false, isDuplicateSignup: false };
      }
      if (!result.error && result.data?.user && !result.data?.session) {
        // Email confirmation required or obfuscated duplicate signup: never treat user as authenticated without a session
        setUser(null);
        setSession(null);
        setWorkspaces([]);
        setCurrentWorkspace(null);
        setWorkspaceStatus('empty');
        setWorkspaceError(null);
        setIsDemoMode(false);
        if (result.data.isDuplicateSignup) {
          setPendingConfirmationEmail(null);
          return { error: null, requiresEmailConfirmation: true, isDuplicateSignup: true };
        }
        setPendingConfirmationEmail(result.data.user.email || email.trim().toLowerCase());
        return { error: null, requiresEmailConfirmation: true, isDuplicateSignup: false };
      }
      return { error: result.error };
    } finally {
      signUpInFlightRef.current = false;
      if (authEpochRef.current === epoch) {
        setLoading(false);
      }
    }
  };

  const resendConfirmationEmail = async (email: string) => {
    return authService.resendConfirmationEmail(email);
  };

  const resetPasswordForEmail = async (email: string) => {
    return authService.resetPasswordForEmail(email);
  };

  const updatePassword = async (newPassword: string) => {
    const epoch = ++authEpochRef.current;
    const result = await authService.updatePassword(newPassword);
    if (!result.error && authEpochRef.current === epoch) {
      setIsPasswordRecovery(false);
      if (session?.user) {
        await loadWorkspacesForUser(epoch);
      }
    }
    return result;
  };

  const clearPasswordRecovery = () => {
    setIsPasswordRecovery(false);
  };

  const signOut = async () => {
    const epoch = ++authEpochRef.current;
    setLoading(true);
    await authService.signOut();
    if (authEpochRef.current !== epoch) return;
    setUser(null);
    setSession(null);
    setPendingConfirmationEmail(null);
    if (isSupabaseConfigured()) {
      setIsDemoMode(false);
      setWorkspaces([]);
      setCurrentWorkspace(null);
      setWorkspaceStatus('empty');
    } else {
      setIsDemoMode(true);
      setWorkspaces([DEMO_WORKSPACE]);
      setCurrentWorkspace(DEMO_WORKSPACE);
      setWorkspaceStatus('demo');
    }
    setWorkspaceError(null);
    setLoading(false);
  };

  const switchWorkspace = (workspaceId: string) => {
    const found = workspaces.find((w) => w.id === workspaceId);
    if (found) {
      setCurrentWorkspace(found);
    }
  };

  const createWorkspace = async (name: string) => {
    const result = await workspaceService.createWorkspace(name);
    if (!result.error && result.data) {
      setWorkspaces((prev) => [...prev, result.data!]);
      setCurrentWorkspace(result.data);
      setWorkspaceStatus('ready');
      setWorkspaceError(null);
    }
    return result;
  };

  const enterDemoMode = () => {
    authEpochRef.current += 1;
    setPendingConfirmationEmail(null);
    setIsDemoMode(true);
    setUser(null);
    setSession(null);
    setWorkspaces([DEMO_WORKSPACE]);
    setCurrentWorkspace(DEMO_WORKSPACE);
    setWorkspaceStatus('demo');
    setWorkspaceError(null);
    setLoading(false);
  };

  const retryLoadWorkspaces = async () => {
    if (!isSupabaseConfigured() || isDemoMode || !user || !session) return;
    const epoch = ++authEpochRef.current;
    setLoading(true);
    try {
      await loadWorkspacesForUser(epoch);
    } finally {
      if (authEpochRef.current === epoch) {
        setLoading(false);
      }
    }
  };

  const isConfigured = isSupabaseConfigured();
  const authDisplay = resolveLiveAuthDisplayState({
    isConfigured,
    isDemoMode,
    loading,
    user,
    session,
    currentWorkspace,
    workspaceStatus,
    pendingConfirmationEmail
  });

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        workspaces,
        currentWorkspace,
        role: currentWorkspace?.role || (isDemoMode ? 'owner' : 'viewer'),
        loading,
        isConfigured,
        isDemoMode,
        isPasswordRecovery,
        pendingConfirmationEmail,
        workspaceStatus,
        workspaceError,
        authDisplay,
        retryLoadWorkspaces,
        signIn,
        signUp,
        resendConfirmationEmail,
        resetPasswordForEmail,
        updatePassword,
        clearPasswordRecovery,
        signOut,
        switchWorkspace,
        createWorkspace,
        enterDemoMode
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
