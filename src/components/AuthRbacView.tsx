import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  LogOut,
  Play,
  Shield,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import type {
  AuditLogItem,
  AuthSession,
  AuthStatus,
  MilestoneVerification,
  UserDirectoryItem,
} from '../types/api';

interface AuthRbacViewProps {
  session: AuthSession | null;
  onSessionChange: (session: AuthSession | null) => void;
  focusSection: 'auth' | 'routes';
  verification?: MilestoneVerification;
  onVerifyTask2: () => Promise<void>;
}

type AuthMode = 'login' | 'register' | 'bootstrap';

function decodeJwtParts(token: string): {
  header: unknown;
  payload: unknown;
  signature: string;
} | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const parseB64Url = (segment: string) => {
      const b64 = segment.replace(/-/g, '+').replace(/_/g, '/');
      const pad = (4 - (b64.length % 4)) % 4;
      return JSON.parse(atob(b64 + '='.repeat(pad)));
    };
    return {
      header: parseB64Url(parts[0]),
      payload: parseB64Url(parts[1]),
      signature: parts[2],
    };
  } catch {
    return null;
  }
}

export function AuthRbacView({
  session,
  onSessionChange,
  focusSection,
  verification,
  onVerifyTask2,
}: AuthRbacViewProps) {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState<string>('');
  const [fullName, setFullName] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [passcode, setPasscode] = useState<string>('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [verifying, setVerifying] = useState<boolean>(false);

  const [probeResult, setProbeResult] = useState<{
    endpoint: string;
    method: string;
    status: number;
    note: string;
    body: unknown;
  } | null>(null);

  const [users, setUsers] = useState<UserDirectoryItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  async function refreshStatus() {
    const res = await fetch('/api/auth/status');
    const data = (await res.json()) as AuthStatus;
    setAuthStatus(data);
    if (!data.has_admin) {
      setMode('bootstrap');
    }
  }

  async function refreshAdminTables(activeSession: AuthSession | null) {
    if (!activeSession || activeSession.user.role !== 'admin') {
      setUsers([]);
      setAuditLogs([]);
      return;
    }
    const headers = { Authorization: `Bearer ${activeSession.token}` };
    const [usersRes, auditRes] = await Promise.all([
      fetch('/api/admin/users', { headers }),
      fetch('/api/admin/audit', { headers }),
    ]);
    if (usersRes.ok) {
      const uData = (await usersRes.json()) as { items: UserDirectoryItem[] };
      setUsers(uData.items ?? []);
    }
    if (auditRes.ok) {
      const aData = (await auditRes.json()) as { items: AuditLogItem[] };
      setAuditLogs(aData.items ?? []);
    }
  }

  useEffect(() => {
    void refreshStatus();
  }, []);

  useEffect(() => {
    void refreshAdminTables(session);
  }, [session]);

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setSubmitting(true);

    try {
      const endpoint =
        mode === 'bootstrap'
          ? '/api/auth/bootstrap-admin'
          : mode === 'register'
            ? '/api/auth/register'
            : '/api/auth/login';

      const payload: Record<string, string> = { email, password };
      if (mode !== 'login') {
        payload.full_name = fullName;
      }
      if (mode === 'bootstrap' && authStatus?.env_admin_passcode_configured) {
        payload.passcode = passcode;
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        const message =
          typeof data.detail === 'string'
            ? data.detail
            : Array.isArray(data.detail)
              ? data.detail.map((d: { msg: string }) => d.msg).join('; ')
              : 'Authentication request failed.';
        setAuthError(message);
        return;
      }

      onSessionChange({
        token: data.access_token,
        user: data.user,
        claims: data.claims,
      });
      setPassword('');
      setPasscode('');
      await refreshStatus();
      if (mode === 'bootstrap') {
        setMode('login');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function probeEndpoint(
    method: string,
    endpoint: string,
    tokenMode: 'none' | 'active' | 'tampered',
    note: string,
    body?: unknown
  ) {
    const headers: Record<string, string> = {};
    if (body) headers['Content-Type'] = 'application/json';
    if (tokenMode === 'active' && session?.token) {
      headers.Authorization = `Bearer ${session.token}`;
    } else if (tokenMode === 'tampered') {
      const base = session?.token ?? 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0.signature';
      headers.Authorization = `Bearer ${base.slice(0, -5)}XXXXX`;
    }

    const res = await fetch(endpoint, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    setProbeResult({ endpoint, method, status: res.status, note, body: data });
    if (session?.user.role === 'admin') {
      await refreshAdminTables(session);
    }
  }

  async function handleRunVerify() {
    setVerifying(true);
    try {
      await onVerifyTask2();
    } finally {
      setVerifying(false);
    }
  }

  const decoded = session ? decodeJwtParts(session.token) : null;

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#111918]">
            {focusSection === 'routes'
              ? 'Protected Routes & RBAC Verification'
              : 'User Authentication & RBAC with JWT'}
          </h1>
          <p className="mt-1 text-sm text-[#5A6B68]">
            Task 2 · OAuth2PasswordBearer · Salted password hashing · HS256 JWT claims · Depends(get_current_user)
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {verification?.verified && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F6E6E]">
              <CheckCircle2 className="w-4 h-4" />
              <span>Task 2 Verified</span>
            </span>
          )}
          <button
            type="button"
            disabled={verifying}
            onClick={handleRunVerify}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#C9D6D3] bg-white text-[#111918] hover:bg-[#F4F7F6] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-[#0F6E6E]" />
            <span>{verifying ? 'Verifying...' : 'Verify Task 2'}</span>
          </button>
        </div>
      </div>

      {verification && (
        <div className="rounded-xl border border-[#DCE4E2] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs">
            {verification.checks.map((c) => (
              <span key={c.label} className="inline-flex items-center gap-1.5 text-[#2E3F3C]">
                <span
                  className={`font-mono font-semibold ${
                    c.passed ? 'text-[#0F6E6E]' : 'text-[#B91C1C]'
                  }`}
                >
                  [{c.passed ? 'PASS' : 'FAIL'}]
                </span>
                <span>{c.label}</span>
              </span>
            ))}
          </div>
          {verification.last_checked_at && (
            <span className="font-mono text-xs text-[#647572]">
              {new Date(verification.last_checked_at).toLocaleTimeString()}
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Left Column: Auth Form or Active Session Card */}
        <div className="rounded-xl border border-[#DCE4E2] bg-white p-5 space-y-5">
          {authStatus && !authStatus.has_admin && (
            <div className="rounded-lg bg-[#F4F7F6] border border-[#C9DBD7] p-3.5 flex items-start gap-3">
              <ShieldAlert className="w-4 h-4 text-[#0F6E6E] mt-0.5 shrink-0" />
              <div className="text-xs text-[#2B3B38] leading-relaxed">
                <strong className="font-semibold text-[#111918]">
                  First-Run Admin Setup:
                </strong>{' '}
                Claim the initial <code className="font-mono">admin</code> role below to test
                admin-protected endpoints, or switch to <code className="font-mono">Register Reader</code>{' '}
                to verify <code className="font-mono">403 Forbidden</code> RBAC rejection.
              </div>
            </div>
          )}

          <div className="flex items-center gap-1 p-1 bg-[#EDF2F1] rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setAuthError(null);
              }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-[#111918] shadow-xs' : 'text-[#526360]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setAuthError(null);
              }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'register' ? 'bg-white text-[#111918] shadow-xs' : 'text-[#526360]'
              }`}
            >
              Register Reader
            </button>
            {(!authStatus?.has_admin || authStatus?.env_admin_passcode_configured) && (
              <button
                type="button"
                onClick={() => {
                  setMode('bootstrap');
                  setAuthError(null);
                }}
                className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mode === 'bootstrap' ? 'bg-white text-[#0F6E6E] shadow-xs' : 'text-[#526360]'
                }`}
              >
                Claim Admin
              </button>
            )}
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3.5">
            {mode !== 'login' && (
              <label className="block text-xs font-medium text-[#415350]">
                Full Name
                <input
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Ada Lovelace"
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4E2] focus:outline-none focus:border-[#0F6E6E]"
                />
              </label>
            )}

            <label className="block text-xs font-medium text-[#415350]">
              Email Address
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ada@bookstore.dev"
                className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4E2] focus:outline-none focus:border-[#0F6E6E]"
              />
            </label>

            <label className="block text-xs font-medium text-[#415350]">
              Password (minimum 8 characters)
              <input
                required
                type="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4E2] focus:outline-none focus:border-[#0F6E6E]"
              />
            </label>

            {mode === 'bootstrap' && authStatus?.env_admin_passcode_configured && (
              <label className="block text-xs font-medium text-[#415350]">
                Configured Admin Passcode
                <input
                  required
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter ADMIN_PASSCODE"
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#DCE4E2] focus:outline-none focus:border-[#0F6E6E]"
                />
              </label>
            )}

            {authError && (
              <p className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg bg-[#0F6E6E] text-white hover:bg-[#0B5656] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting
                ? 'Authenticating...'
                : mode === 'bootstrap'
                  ? 'Claim Initial Admin & Issue JWT'
                  : mode === 'register'
                    ? 'Register Reader & Issue JWT'
                    : 'Sign In & Issue JWT'}
            </button>
          </form>

          {session && (
            <div className="pt-4 border-t border-[#E6ECEA] flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <UserCheck className="w-4 h-4 text-[#0F6E6E] shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#111918] truncate">
                    {session.user.full_name}
                  </div>
                  <div className="text-xs text-[#5A6B68] font-mono truncate">
                    {session.user.email} · role={session.user.role}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSessionChange(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#DCE4E2] text-[#415350] hover:bg-[#F4F7F6] shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Live JWT Anatomy & Protected Endpoints Tester */}
        <div className="space-y-5">
          {focusSection === 'auth' && (
            <div className="rounded-xl border border-[#DCE4E2] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#111918] inline-flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#0F6E6E]" />
                  <span>In-Memory JWT Claims Inspector</span>
                </h2>
                <span className="text-xs font-mono text-[#5A6B68]">
                  {session ? 'HS256 · Active' : 'No active token'}
                </span>
              </div>

              {session && decoded ? (
                <div className="space-y-3">
                  <div className="rounded-lg bg-[#121C1B] text-[#E6F0EE] p-3 text-xs font-mono break-all">
                    {session.token}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-lg bg-[#F8FAFA] border border-[#E6ECEA] p-3">
                      <div className="text-[11px] font-semibold text-[#5A6B68] mb-1">
                        Decoded Header
                      </div>
                      <pre className="text-xs font-mono text-[#111918] overflow-x-auto">
                        {JSON.stringify(decoded.header, null, 2)}
                      </pre>
                    </div>
                    <div className="rounded-lg bg-[#F8FAFA] border border-[#E6ECEA] p-3">
                      <div className="text-[11px] font-semibold text-[#5A6B68] mb-1">
                        Verified Payload Claims
                      </div>
                      <pre className="text-xs font-mono text-[#111918] overflow-x-auto">
                        {JSON.stringify(decoded.payload, null, 2)}
                      </pre>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#5A6B68] leading-relaxed">
                  Register or sign in to issue an HMAC-SHA256 Bearer token. Tokens are kept strictly
                  in React memory rather than browser storage.
                </p>
              )}
            </div>
          )}

          <div className="rounded-xl border border-[#DCE4E2] bg-white p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#0F6E6E]" />
              <h2 className="font-display text-base font-bold text-[#111918]">
                Protected Endpoint &amp; RBAC Tester
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  probeEndpoint(
                    'GET',
                    '/api/auth/me',
                    'none',
                    'Anonymous request without Bearer token'
                  )
                }
                className="px-3 py-2 text-left rounded-lg border border-[#DCE4E2] hover:bg-[#F4F7F6] transition-colors cursor-pointer"
              >
                <div className="font-mono text-xs font-semibold text-[#111918]">
                  GET /api/auth/me (No Token)
                </div>
                <div className="text-[11px] text-[#5A6B68] mt-0.5">Expects 401 Unauthorized</div>
              </button>

              <button
                type="button"
                onClick={() =>
                  probeEndpoint(
                    'GET',
                    '/api/auth/me',
                    'tampered',
                    'Tampered JWT signature probe'
                  )
                }
                className="px-3 py-2 text-left rounded-lg border border-[#DCE4E2] hover:bg-[#F4F7F6] transition-colors cursor-pointer"
              >
                <div className="font-mono text-xs font-semibold text-[#111918]">
                  GET /api/auth/me (Tampered JWT)
                </div>
                <div className="text-[11px] text-[#5A6B68] mt-0.5">
                  Rejects forged signature (401)
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  probeEndpoint(
                    'GET',
                    '/api/auth/me',
                    'active',
                    'Authenticated claims via Depends(get_current_user)'
                  )
                }
                className="px-3 py-2 text-left rounded-lg border border-[#DCE4E2] hover:bg-[#F4F7F6] transition-colors cursor-pointer"
              >
                <div className="font-mono text-xs font-semibold text-[#111918]">
                  GET /api/auth/me (Valid JWT)
                </div>
                <div className="text-[11px] text-[#5A6B68] mt-0.5">
                  Returns decoded JWT claims (200)
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  probeEndpoint(
                    'GET',
                    '/api/protected/books',
                    'active',
                    'Protected catalog route via Depends(get_current_user)'
                  )
                }
                className="px-3 py-2 text-left rounded-lg border border-[#DCE4E2] hover:bg-[#F4F7F6] transition-colors cursor-pointer"
              >
                <div className="font-mono text-xs font-semibold text-[#111918]">
                  GET /api/protected/books
                </div>
                <div className="text-[11px] text-[#5A6B68] mt-0.5">
                  Requires valid Bearer JWT (200 / 401)
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  probeEndpoint(
                    'GET',
                    '/api/admin/users',
                    'active',
                    'Admin-only RBAC guard (require_admin)'
                  )
                }
                className="px-3 py-2 text-left rounded-lg border border-[#DCE4E2] hover:bg-[#F4F7F6] transition-colors cursor-pointer"
              >
                <div className="font-mono text-xs font-semibold text-[#111918]">
                  GET /api/admin/users
                </div>
                <div className="text-[11px] text-[#5A6B68] mt-0.5">
                  403 for reader · 200 for admin
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  probeEndpoint(
                    'POST',
                    '/api/books',
                    'active',
                    'Admin write guard on /api/books',
                    {
                      title: 'RBAC Verification Title',
                      author: 'Auth Guard',
                      isbn: '9780000000001',
                      category: 'Security',
                      price: 29.5,
                    }
                  )
                }
                className="px-3 py-2 text-left rounded-lg border border-[#DCE4E2] hover:bg-[#F4F7F6] transition-colors cursor-pointer"
              >
                <div className="font-mono text-xs font-semibold text-[#111918]">
                  POST /api/books (Admin Guard)
                </div>
                <div className="text-[11px] text-[#5A6B68] mt-0.5">
                  401 anon · 403 reader · 201/409 admin
                </div>
              </button>
            </div>

            {probeResult && (
              <div className="rounded-lg bg-[#121C1B] text-[#E6F0EE] overflow-hidden">
                <div className="px-3 py-2 border-b border-[#253533] flex items-center justify-between gap-2 text-xs font-mono">
                  <span
                    className={
                      probeResult.status < 300 ? 'text-[#5EEAD4]' : 'text-[#FCA5A5]'
                    }
                  >
                    HTTP {probeResult.status} · {probeResult.method} {probeResult.endpoint}
                  </span>
                  <span className="text-[#9BB0AC] truncate">{probeResult.note}</span>
                </div>
                <pre className="p-3 text-xs font-mono overflow-x-auto max-h-56">
                  <code>{JSON.stringify(probeResult.body, null, 2)}</code>
                </pre>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Admin-only Directory & Audit Log */}
      {session?.user.role === 'admin' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-[#DCE4E2] bg-white overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E6ECEA] flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#111918]">
                Registered Accounts
              </h3>
              <span className="text-xs font-mono text-[#5A6B68] tabular-nums">
                {users.length} users
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E6ECEA] bg-[#F8FAFA] text-[#5A6B68]">
                    <th className="py-2.5 px-4">Name</th>
                    <th className="py-2.5 px-4">Email</th>
                    <th className="py-2.5 px-4">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F1]">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 px-4 font-medium text-[#111918]">{u.full_name}</td>
                      <td className="py-2.5 px-4 font-mono text-[#415350]">{u.email}</td>
                      <td className="py-2.5 px-4 font-mono font-semibold text-[#0F6E6E]">
                        {u.role}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-[#DCE4E2] bg-white overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E6ECEA] flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#111918]">
                RBAC &amp; Security Audit Log
              </h3>
              <span className="text-xs font-mono text-[#5A6B68] tabular-nums">
                Latest {auditLogs.length}
              </span>
            </div>
            <div className="overflow-x-auto max-h-64">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E6ECEA] bg-[#F8FAFA] text-[#5A6B68]">
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Actor</th>
                    <th className="py-2.5 px-3">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F1]">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 px-3 font-mono font-semibold tabular-nums text-[#111918]">
                        {log.status_code}
                      </td>
                      <td className="py-2 px-3 font-mono text-[#415350]">{log.actor_email}</td>
                      <td className="py-2 px-3 text-[#2E3F3C]">{log.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
