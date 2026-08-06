"use client";

import { useState, useMemo, useEffect } from "react";
import { Mail, Lock, LogIn, HelpCircle } from "lucide-react";
import Link from "next/link";
import { Logo } from "../parts/Logo";
import PageTitle from "../parts/PageTitle";
import Button from "../ui/button";
import { getSafeRedirect } from "@/lib/redirect";

const LoginPage = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const redirect = useMemo(
    () => (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("redirect") : null),
    [],
  );

  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/status", { credentials: "include" });
        const data = res.ok ? await res.json() : null;
        if (data?.authenticated) {
          window.location.href = getSafeRedirect(redirect) || "/status";
          return;
        }
      } catch {
        // ignore — fall through to the login form
      } finally {
        if (!cancelled) setCheckingAuth(false);
      }
    }

    checkAuth();
    return () => {
      cancelled = true;
    };
  }, [redirect]);

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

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
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Login failed.");
        setLoading(false);
        return;
      }

      window.location.href = getSafeRedirect(redirect) || "/status";
    } catch (err) {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Logo />
      <div className="bg-gray-50 flex items-center justify-center p-4 py-4">
        <div className="w-full max-w-md bg-white shadow-2xl rounded-xl p-8 md:p-12 border border-gray-100">
          <PageTitle
            title="Login"
            description="Login to manage your company, or create content."
          />
          <form onSubmit={handleLogin} className="space-y-6">
            {error && (
              <div
                className="p-3 text-sm font-medium text-red-700 bg-red-50 border border-red-300 rounded-lg"
                role="alert"
              >
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                  <Mail className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="email"
                  id="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-tech-primary focus:border-tech-primary transition duration-150 shadow-sm"
                  placeholder="you@techinika.com"
                  autoComplete="email"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="password"
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-tech-primary focus:border-tech-primary transition duration-150 shadow-sm"
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
              </div>
            </div>

            <Button loading={loading} text="Sign In" />
          </form>

          <div className="mt-8 pt-6 border-t border-gray-100 space-y-3">
            <div className="text-sm text-center">
              <Link
                href="/reset-password"
                className="inline-flex items-center font-medium text-gray-600 hover:text-tech-primary transition group"
              >
                <HelpCircle className="h-4 w-4 mr-1 text-gray-400 group-hover:text-tech-primary" />
                Reset your password
              </Link>
            </div>

            <div className="text-sm text-center">
              <span className="text-gray-500">{`Don't have an account? `}</span>
              <Link
                href={redirect ? `/register?redirect=${encodeURIComponent(redirect)}` : "/register"}
                className="inline-flex items-center font-semibold text-primary hover:underline transition"
              >
                Register Now
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
