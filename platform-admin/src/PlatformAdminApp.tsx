import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import {
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router";

import { useAuth } from "./auth/AuthContext";
import BrandLogo from "./components/BrandLogo";
import PlatformAdminPage from "./pages/PlatformAdminPage";

const publicSiteUrl =
  import.meta.env.VITE_PUBLIC_SITE_URL ?? "http://localhost:5173";

function AdminRoute({ children }: { children: ReactNode }) {
  const { user, loading, sessionError, refreshSession, logout } = useAuth();

  if (loading) {
    return (
      <main className="workspace-surface flex min-h-screen items-center justify-center">
        <p className="text-sm text-muted">Checking administrator access…</p>
      </main>
    );
  }

  if (sessionError) {
    return (
      <main className="workspace-surface flex min-h-screen items-center justify-center px-5">
        <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="font-display text-xl font-bold">
            Unable to verify administrator access
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">{sessionError}</p>
          <div className="mt-5 flex gap-3">
            <button
              type="button"
              onClick={() => void refreshSession()}
              className="rounded-lg bg-brand-blue px-4 py-2.5 text-sm font-semibold text-white"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold"
            >
              Sign out
            </button>
          </div>
        </section>
      </main>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  return <>{children}</>;
}

function AdminLoginPage() {
  const navigate = useNavigate();
  const { user, loading, sessionError, login, logout } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  if (user && !loading && !sessionError) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage("");
    setSubmitting(true);

    try {
      await login(email.trim(), password);
      navigate("/", { replace: true });
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to sign in.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="grid min-h-screen bg-slate-50 lg:grid-cols-2">
      <section className="auth-hero relative hidden overflow-hidden px-12 py-14 text-white lg:flex lg:flex-col lg:justify-between xl:px-16">
        <a href={publicSiteUrl} className="relative z-10 inline-flex w-fit">
          <BrandLogo subtitle="Platform administration" inverse />
        </a>
        <div className="relative z-10 max-w-xl py-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-sm text-slate-200">
            <ShieldCheck size={16} className="text-brand-amber" />
            Authorized administrators only
          </span>
          <h1 className="mt-7 font-display text-5xl font-bold leading-tight xl:text-6xl">
            One place to
            <span className="block text-brand-amber">run the platform.</span>
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-slate-300">
            Manage customer organizations, user access, subscriptions, usage,
            and platform operations.
          </p>
        </div>
        <p className="text-sm text-slate-400">
          Platform Admin access is provisioned privately.
        </p>
      </section>

      <section className="workspace-surface flex min-h-screen items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-md rounded-3xl border border-white/80 bg-white/90 p-6 shadow-xl shadow-violet-950/5 backdrop-blur sm:p-9">
          <a href={publicSiteUrl} className="mb-8 inline-flex lg:hidden">
            <BrandLogo subtitle="Platform administration" compact />
          </a>

          <p className="text-sm font-semibold text-brand-blue">
            SECURE ADMIN SIGN-IN
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight">
            Sign in to Platform Admin
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted">
            Use your provisioned administrator account. Public registration is
            not available for this site.
          </p>

          {sessionError && (
            <p
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {sessionError}
            </p>
          )}

          {errorMessage && (
            <p
              role="alert"
              className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {errorMessage}
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <label className="block text-sm font-medium text-slate-700">
              Email
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="admin@company.com"
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-brand-blue focus:ring-2 focus:ring-blue-100"
              />
            </label>

            <label className="block text-sm font-medium text-slate-700">
              Password
              <span className="relative mt-2 block">
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 pr-12 text-sm outline-none focus:border-brand-blue focus:ring-2 focus:ring-blue-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-3 flex items-center text-slate-500 hover:text-slate-800"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting || loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-blue px-4 py-3 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Signing in…" : "Sign in"}
              {!submitting && <ArrowRight size={17} />}
            </button>
          </form>

          <a
            href={publicSiteUrl}
            className="mt-6 inline-flex w-full justify-center text-sm font-semibold text-brand-blue hover:text-blue-800"
          >
            Return to the main website
          </a>

          {user && (
            <button
              type="button"
              onClick={logout}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 text-xs text-slate-500 hover:text-slate-800"
            >
              <LogOut size={14} />
              Sign out of current account
            </button>
          )}
        </div>
      </section>
    </main>
  );
}

export default function PlatformAdminApp() {
  return (
    <Routes>
      <Route path="/login" element={<AdminLoginPage />} />
      <Route
        path="/"
        element={
          <AdminRoute>
            <PlatformAdminPage />
          </AdminRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
