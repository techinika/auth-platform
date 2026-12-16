"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import {
  Mail,
  Lock,
  HelpCircle,
  Eye,
  EyeOff,
  ArrowUpRight,
  ShieldCheck,
  CheckCircle2,
} from "lucide-react";
import Link from "next/link";
import { Logo } from "../parts/Logo";
import PageTitle from "../parts/PageTitle";
import Button from "../ui/button";
import { getRedirectDisplayLabel, getSafeRedirect } from "@/lib/redirect";

interface AppConsentInfo {
  app: {
    name: string;
    description: string | null;
    app_url: string;
    allowed_origins: string[];
    requires_token?: boolean;
  } | null;
  scopes: Array<{ id: string; label: string; description: string }>;
}

const LoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [consentInfo, setConsentInfo] = useState<AppConsentInfo | null>(null);
  const [awaitingConsent, setAwaitingConsent] = useState(false);
  const [consentSubmitting, setConsentSubmitting] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resendStatus, setResendStatus] = useState<string | null>(null);

  const queryParams = useMemo(() => {
    if (typeof window === "undefined") {
      return {
        redirect: null,
        clientId: null,
        responseType: null,
        codeChallenge: null,
        codeChallengeMethod: null,
      };
    }
    const params = new URLSearchParams(window.location.search);
    return {
      redirect: params.get("redirect"),
      clientId: params.get("client_id"),
      responseType: params.get("response_type"),
      codeChallenge: params.get("code_challenge"),
      codeChallengeMethod: params.get("code_challenge_method"),
    };
  }, []);

  const extraOrigins = useMemo(
    () => consentInfo?.app?.allowed_origins || [],
    [consentInfo],
  );
  const safeRedirect = useMemo(
    () => getSafeRedirect(queryParams.redirect, extraOrigins),
    [queryParams.redirect, extraOrigins],
  );
  const redirectLabel = useMemo(
    () => getRedirectDisplayLabel(queryParams.redirect, extraOrigins),
    [queryParams.redirect, extraOrigins],
  );

  const [checkingAuth, setCheckingAuth] = useState(true);

  const resolvePostAuthRedirect = useCallback(async () => {
    if (!queryParams.redirect) {
      window.location.href = "/status";
      return;
    }

    try {
      const authRes = await fetch("/api/auth/authorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          redirect: queryParams.redirect,
          client_id: queryParams.clientId,
          response_type: queryParams.responseType,
          code_challenge: queryParams.codeChallenge,
          code_challenge_method: queryParams.codeChallengeMethod,
        }),
      });
      if (authRes.ok) {
        const authData = await authRes.json();
        window.location.href = authData.redirectUrl || safeRedirect || "/status";
        return;
      }
      const errData = await authRes.json().catch(() => ({}));
      if (errData?.error) {
        setError(errData.error);
        setAwaitingConsent(false);
        return;
      }
    } catch {
      // fallback below
    }

    window.location.href = safeRedirect || "/status";
  }, [
    queryParams.redirect,
    queryParams.clientId,
    queryParams.responseType,
    queryParams.codeChallenge,
    queryParams.codeChallengeMethod,
    safeRedirect,
  ]);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        let fetchedConsent: AppConsentInfo | null = null;
        if (queryParams.clientId) {
          const appRes = await fetch(
            `/api/auth/authorize?client_id=${encodeURIComponent(queryParams.clientId)}`,
          );
          if (appRes.ok && !cancelled) {
            fetchedConsent = (await appRes.json()) as AppConsentInfo;
            setConsentInfo(fetchedConsent);
          }
        }

        const res = await fetch("/api/auth/status", { credentials: "include" });
        const data = res.ok ? await res.json() : null;
        if (data?.authenticated && !cancelled) {
          if (fetchedConsent?.app?.requires_token && queryParams.redirect) {
            setAwaitingConsent(true);
            setCheckingAuth(false);
            return;
          }
          await resolvePostAuthRedirect();
          return;
        }
      } catch {
        // ignore — fall through to login form
      } finally {
        if (!cancelled) setCheckingAuth(false);
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [queryParams.clientId, queryParams.redirect, resolvePostAuthRedirect]);

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <div className="w-8 h-8 border-2 border-slate-200 border-t-blue-600 rounded-full animate-spin" />
        <p className="mt-3 text-sm text-slate-500">Checking session...</p>
      </div>
    );
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setNeedsVerification(false);
    setResendStatus(null);

    if (!email || !password) {
      setError("Please enter both your email and password.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Login failed.");
        setNeedsVerification(Boolean(data.requiresEmailVerification));
        setLoading(false);
        return;
      }

      if (consentInfo?.app?.requires_token && queryParams.redirect) {
        setAwaitingConsent(true);
        setLoading(false);
        return;
      }

      await resolvePostAuthRedirect();
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!email) return;
    setResendStatus(null);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, redirect: queryParams.redirect }),
      });
      const data = await res.json();
      setResendStatus(
        data.message || "Verification email sent. Please check your inbox.",
      );
    } catch {
      setResendStatus("Could not resend verification email right now.");
    }
  };

  const handleConfirmConsent = async () => {
    setConsentSubmitting(true);
    await resolvePostAuthRedirect();
  };

  const buildQueryString = () => {
    const sp = new URLSearchParams();
    if (queryParams.redirect) sp.set("redirect", queryParams.redirect);
    if (queryParams.clientId) sp.set("client_id", queryParams.clientId);
    if (queryParams.responseType) sp.set("response_type", queryParams.responseType);
    if (queryParams.codeChallenge) sp.set("code_challenge", queryParams.codeChallenge);
    if (queryParams.codeChallengeMethod) {
      sp.set("code_challenge_method", queryParams.codeChallengeMethod);
    }
    const qs = sp.toString();
    return qs ? `?${qs}` : "";
  };

  const forwardQuery = buildQueryString();

  if (awaitingConsent && consentInfo?.app) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50">
        <Logo isAuthenticated />
        <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
            <PageTitle
              title={`Authorize ${consentInfo.app.name}`}
              description="This external application is requesting access to your Techinika account details."
            />

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
              <div className="font-semibold text-slate-900">
                Data shared with {consentInfo.app.name}
              </div>
              <ul className="space-y-2 text-slate-700">
                {consentInfo.scopes.map((scope) => (
                  <li key={scope.id} className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-medium text-slate-900">{scope.label}</div>
                      <div className="text-slate-600">{scope.description}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {error && (
              <div
                className="p-3 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
                role="alert"
              >
                {error}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleConfirmConsent}
                disabled={consentSubmitting}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition-colors disabled:opacity-60"
              >
                {consentSubmitting ? "Authorizing..." : "Allow & Continue"}
              </button>
              <Link
                href="/status"
                className="min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors"
              >
                Cancel
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Logo />
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          <PageTitle
            title="Sign in to Techinika"
            description="Use one account across all Techinika services and apps."
          />

          {(consentInfo?.app || redirectLabel) && (
            <div className="mb-6 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2">
              <div className="flex items-center gap-2 font-medium text-slate-900">
                <ArrowUpRight className="h-4 w-4 text-blue-600 shrink-0" />
                <span className="truncate">
                  {consentInfo?.app
                    ? `Sign in to continue to ${consentInfo.app.name}`
                    : `Continuing to ${redirectLabel}`}
                </span>
              </div>
              {consentInfo?.scopes && consentInfo.scopes.length > 0 && (
                <div className="flex items-start gap-2 text-slate-600 pt-1 border-t border-slate-200/80">
                  <ShieldCheck className="h-3.5 w-3.5 text-slate-500 mt-0.5 shrink-0" />
                  <span>
                    Shares:{" "}
                    {consentInfo.scopes.map((s) => s.label).join(" · ")}
                  </span>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div
                className="p-3 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg space-y-2"
                role="alert"
              >
                <div>{error}</div>
                {needsVerification && (
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    className="text-xs font-semibold text-blue-700 hover:underline"
                  >
                    Resend verification email
                  </button>
                )}
              </div>
            )}

            {resendStatus && (
              <div className="p-3 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                {resendStatus}
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
                  <Mail className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type="email"
                  id="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                  placeholder="you@techinika.com"
                  autoComplete="email"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
                  <Lock className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full min-h-[44px] pl-10 pr-12 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                  placeholder="••••••••••••"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 transition-colors"
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="pt-1">
              <Button loading={loading} text="Sign In" />
            </div>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 flex flex-col gap-3 text-sm text-center">
            <Link
              href={`/reset-password${forwardQuery}`}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] font-medium text-slate-600 hover:text-slate-900 transition-colors"
            >
              <HelpCircle className="h-4 w-4 text-slate-400" />
              <span>Forgot your password?</span>
            </Link>

            <div className="text-slate-600">
              <span>{`New to Techinika? `}</span>
              <Link
                href={`/register${forwardQuery}`}
                className="font-semibold text-blue-600 hover:text-blue-700 hover:underline transition-colors"
              >
                Create an account
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default LoginPage;
