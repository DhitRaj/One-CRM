import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { formatAuthErrorMessage } from '../../context/auth-state-helpers';
import { Button } from '../common/Button';
import { 
  Sparkles, 
  Lock, 
  Mail, 
  User, 
  Building, 
  AlertCircle, 
  CheckCircle2, 
  X, 
  Database,
  ArrowRight,
  Eye,
  EyeOff
} from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const {
    signIn,
    signUp,
    resendConfirmationEmail,
    resetPasswordForEmail,
    updatePassword,
    isConfigured,
    isPasswordRecovery,
    enterDemoMode
  } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const effectiveMode: 'signin' | 'signup' | 'forgot' | 'recovery' = isPasswordRecovery ? 'recovery' : mode;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showResendConfirmation, setShowResendConfirmation] = useState(false);
  const [isResendingConfirmation, setIsResendingConfirmation] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setShowResendConfirmation(false);
    setIsSubmitting(true);

    try {
      if (effectiveMode === 'signin') {
        const res = await signIn(email, password);
        if (res.error) {
          const formatted = formatAuthErrorMessage(res.error as { message?: string; code?: string; status?: number });
          setErrorMsg(formatted.message);
          setShowResendConfirmation(formatted.isEmailNotConfirmed);
        } else {
          onClose();
        }
      } else if (effectiveMode === 'signup') {
        if (!fullName.trim()) {
          setErrorMsg('Please enter your full name.');
          return;
        }
        const res = await signUp(email, password, fullName, workspaceName);
        if (res.error) {
          const formatted = formatAuthErrorMessage(res.error as { message?: string; code?: string; status?: number });
          setErrorMsg(formatted.message);
        } else if (res.isDuplicateSignup) {
          setSuccessMsg(
            'If an account with this email already exists, please sign in or use Forgot Password. Otherwise, check your inbox to confirm your account.'
          );
          setMode('signin');
        } else if (res.requiresEmailConfirmation) {
          setSuccessMsg(
            `Email confirmation required: check ${email.trim().toLowerCase()} (including spam) to verify your account before signing in. Your workspace will become active after confirmation.`
          );
          setMode('signin');
        } else {
          onClose();
        }
      } else if (effectiveMode === 'forgot') {
        if (!email.trim()) {
          setErrorMsg('Please enter your email address.');
          return;
        }
        const res = await resetPasswordForEmail(email);
        if (res.error) {
          const formatted = formatAuthErrorMessage(res.error as { message?: string; code?: string; status?: number });
          setErrorMsg(formatted.message);
        } else {
          setSuccessMsg(
            `If an account exists for ${email.trim().toLowerCase()}, a password recovery link has been sent. Open the link in your email to set a new password.`
          );
        }
      } else if (effectiveMode === 'recovery') {
        if (newPassword.length < 6) {
          setErrorMsg('New password must be at least 6 characters long.');
          return;
        }
        if (newPassword !== confirmPassword) {
          setErrorMsg('Passwords do not match.');
          return;
        }
        const res = await updatePassword(newPassword);
        if (res.error) {
          const formatted = formatAuthErrorMessage(res.error as { message?: string; code?: string; status?: number });
          setErrorMsg(formatted.message);
        } else {
          setNewPassword('');
          setConfirmPassword('');
          setMode('signin');
          onClose();
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'An unexpected error occurred.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!email.trim() || isResendingConfirmation) return;
    setIsResendingConfirmation(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await resendConfirmationEmail(email);
      if (res.error) {
        const formatted = formatAuthErrorMessage(res.error as { message?: string; code?: string; status?: number });
        setErrorMsg(formatted.message);
      } else {
        setShowResendConfirmation(false);
        setSuccessMsg(`Confirmation email resent to ${email.trim().toLowerCase()}. Please check your inbox and spam folder.`);
      }
    } finally {
      setIsResendingConfirmation(false);
    }
  };

  const handleDemoClick = () => {
    enterDemoMode();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Authentication"
        className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200/80 overflow-hidden"
      >
        {/* Header */}
        <div className="relative px-6 pt-7 pb-5 bg-gradient-to-b from-indigo-50/50 to-white border-b border-slate-100">
          <button 
            onClick={onClose}
            aria-label="Close dialog"
            className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 mb-2">
            <div className="w-9 h-9 rounded-xl bg-[#635BFF] flex items-center justify-center shadow-md shadow-indigo-500/20 text-white">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#172033]">YADAVA One</h2>
              <p className="text-xs text-slate-500 font-medium">AI-powered CRM & Business Management</p>
            </div>
          </div>

          <p className="text-sm text-slate-600 mt-2">
            {effectiveMode === 'signin' && 'Sign in to access your intelligent business workspaces.'}
            {effectiveMode === 'signup' && 'Create your account and provision a dedicated AI workspace.'}
            {effectiveMode === 'forgot' && 'Reset your password with your verified email address.'}
            {effectiveMode === 'recovery' && 'Choose a new password for your account.'}
          </p>

          {/* Mode Switcher Tabs */}
          {effectiveMode !== 'recovery' && (
          <div className="flex gap-1 mt-4 p-1 bg-slate-100/80 rounded-lg">
            <button
              type="button"
              onClick={() => { setMode('signin'); setErrorMsg(null); setSuccessMsg(null); setShowResendConfirmation(false); }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${
                effectiveMode === 'signin'
                  ? 'bg-white text-[#172033] shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('signup'); setErrorMsg(null); setSuccessMsg(null); setShowResendConfirmation(false); }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${
                effectiveMode === 'signup'
                  ? 'bg-white text-[#172033] shadow-xs' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Register
            </button>
          </div>
          )}
        </div>

        {/* Content Body */}
        <div className="p-6">
          {/* Supabase backend status callout */}
          {!isConfigured && (
            <div className="mb-5 p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/80 text-amber-900 text-xs">
              <div className="flex items-start gap-2.5">
                <Database className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold block text-amber-950">Local Demo Mode Active</span>
                  <span>Supabase credentials are not yet configured in <code className="bg-amber-100/80 px-1 py-0.5 rounded text-[11px] font-mono">.env</code>. You can explore full features locally or connect live PostgreSQL.</span>
                </div>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              {showResendConfirmation && email.trim() && (
                <button
                  type="button"
                  disabled={isResendingConfirmation}
                  onClick={handleResendConfirmation}
                  className="text-xs font-semibold text-[#635BFF] hover:underline disabled:opacity-50 cursor-pointer"
                >
                  {isResendingConfirmation ? 'Sending verification email...' : 'Resend confirmation email'}
                </button>
              )}
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {effectiveMode === 'signup' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Morgan"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Business / Workspace Name</label>
                  <div className="relative">
                    <Building className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={workspaceName}
                      onChange={(e) => setWorkspaceName(e.target.value)}
                      placeholder="Acme Growth Inc."
                      className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
                    />
                  </div>
                </div>
              </>
            )}

            {effectiveMode !== 'recovery' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Work Email</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@company.com"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
                />
              </div>
            </div>
            )}

            {(effectiveMode === 'signin' || effectiveMode === 'signup') && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                {effectiveMode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setErrorMsg(null);
                      setSuccessMsg(null);
                      setShowResendConfirmation(false);
                    }}
                    className="text-xs text-[#635BFF] hover:underline cursor-pointer"
                  >
                    Forgot?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  minLength={6}
                  className="w-full pl-9 pr-10 py-2 text-sm bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-2 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            )}

            {effectiveMode === 'recovery' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full pl-9 pr-10 py-2 text-sm bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                      className="absolute right-2.5 top-2 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full pl-9 pr-10 py-2 text-sm bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#635BFF]/30 focus:border-[#635BFF]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-2.5 top-2 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </>
            )}

            <Button
              type="submit"
              variant="primary"
              disabled={isSubmitting}
              className="w-full justify-center py-2.5 mt-2"
            >
              {isSubmitting
                ? effectiveMode === 'forgot'
                  ? 'Sending Reset Link...'
                  : effectiveMode === 'recovery'
                    ? 'Updating Password...'
                    : 'Authenticating...'
                : effectiveMode === 'signin'
                  ? 'Sign In to Workspace'
                  : effectiveMode === 'signup'
                    ? 'Provision My Workspace'
                    : effectiveMode === 'forgot'
                      ? 'Send Password Reset Email'
                      : 'Update Password'}
            </Button>

            {effectiveMode === 'forgot' && (
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => { setMode('signin'); setErrorMsg(null); setSuccessMsg(null); }}
                  className="text-xs text-[#635BFF] hover:underline font-medium cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            )}
          </form>

          {/* Quick Demo Access Button */}
          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col items-center">
            <button
              type="button"
              onClick={handleDemoClick}
              className="text-xs text-slate-500 hover:text-slate-800 font-medium flex items-center gap-1.5 transition-colors py-1"
            >
              <span>Continue in Local Demo Mode</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
