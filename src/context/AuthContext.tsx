import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { authService } from '../services/auth.service';
import { workspaceService, type WorkspaceRecord } from '../services/workspace.service';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  resolveAuthenticatedWorkspaces,
  type AuthenticatedWorkspaceStatus
} from './persistence-helpers';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  workspaces: WorkspaceRecord[];
  currentWorkspace: WorkspaceRecord | null;
  role: 'owner' | 'admin' | 'agent' | 'viewer';
  loading: boolean;
  isConfigured: boolean;
  isDemoMode: boolean;
  workspaceStatus: AuthenticatedWorkspaceStatus;
  workspaceError: string | null;
  retryLoadWorkspaces: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string, workspaceName?: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  switchWorkspace: (workspaceId: string) => void;
  createWorkspace: (name: string) => Promise<{ data: WorkspaceRecord | null; error: Error | null }>;
  enterDemoMode: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DEMO_WORKSPACE: WorkspaceRecord = {
  id: 'demo-workspace-001',
  name: 'NEXORA HQ (Primary)',
  slug: 'nexora-hq',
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
  const [workspaceStatus, setWorkspaceStatus] = useState<AuthenticatedWorkspaceStatus>(() =>
    isSupabaseConfigured() ? 'loading' : 'demo'
  );
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const currentWorkspaceIdRef = React.useRef<string | null>(currentWorkspace?.id ?? null);

  useEffect(() => {
    currentWorkspaceIdRef.current = currentWorkspace?.id ?? null;
  }, [currentWorkspace?.id]);

  const loadWorkspacesForUser = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setWorkspaces([DEMO_WORKSPACE]);
      setCurrentWorkspace(DEMO_WORKSPACE);
      setWorkspaceStatus('demo');
      setWorkspaceError(null);
      return;
    }

    setWorkspaceStatus('loading');
    setWorkspaceError(null);
    const result = await workspaceService.getUserWorkspaces();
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

    // Check active session
    authService.getSession().then(({ session: initialSession }) => {
      setSession(initialSession);
      setUser(initialSession?.user ?? null);
      if (initialSession?.user) {
        setIsDemoMode(false);
        loadWorkspacesForUser().finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    // Listen to Supabase auth events
    const { data: { subscription } } = authService.onAuthStateChange(async (_event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);

      if (newSession?.user) {
        setIsDemoMode(false);
        await loadWorkspacesForUser();
      } else {
        // Logged out: clear authenticated workspaces (never leave stale workspace selection)
        setWorkspaces([]);
        setCurrentWorkspace(null);
        setWorkspaceStatus('empty');
        setWorkspaceError(null);
        setIsDemoMode(!isSupabaseConfigured());
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [loadWorkspacesForUser]);

  const signIn = async (email: string, password: string) => {
    setLoading(true);
    const result = await authService.signIn(email, password);
    if (!result.error && result.data?.user) {
      setUser(result.data.user);
      setSession(result.data.session);
      setIsDemoMode(false);
      await loadWorkspacesForUser();
    }
    setLoading(false);
    return { error: result.error };
  };

  const signUp = async (email: string, password: string, fullName: string, workspaceName?: string) => {
    setLoading(true);
    const result = await authService.signUp(email, password, fullName, workspaceName);
    if (!result.error && result.data?.user) {
      setUser(result.data.user);
      setSession(result.data.session);
      setIsDemoMode(false);
      await loadWorkspacesForUser();
    }
    setLoading(false);
    return { error: result.error };
  };

  const signOut = async () => {
    setLoading(true);
    await authService.signOut();
    setUser(null);
    setSession(null);
    setIsDemoMode(true);
    setWorkspaces([DEMO_WORKSPACE]);
    setCurrentWorkspace(DEMO_WORKSPACE);
    setWorkspaceStatus('demo');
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
    setIsDemoMode(true);
    setUser(null);
    setSession(null);
    setWorkspaces([DEMO_WORKSPACE]);
    setCurrentWorkspace(DEMO_WORKSPACE);
    setWorkspaceStatus('demo');
    setWorkspaceError(null);
  };

  const retryLoadWorkspaces = async () => {
    if (!isSupabaseConfigured() || isDemoMode || !user) return;
    await loadWorkspacesForUser();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        workspaces,
        currentWorkspace,
        role: currentWorkspace?.role || (isDemoMode ? 'owner' : 'viewer'),
        loading,
        isConfigured: isSupabaseConfigured(),
        isDemoMode,
        workspaceStatus,
        workspaceError,
        retryLoadWorkspaces,
        signIn,
        signUp,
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
