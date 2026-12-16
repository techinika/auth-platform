"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Lock,
  RefreshCw,
  CheckCircle,
  LogIn,
  AlertCircle,
} from "lucide-react";
import { InputField } from "../ui/input";
import { generateStrongPassword } from "@/lib/generatePassword";
import { Logo } from "../parts/Logo";
import PageTitle from "../parts/PageTitle";
import Button from "../ui/button";
import Link from "next/link";
import { getSafeRedirect } from "@/lib/redirect";
import { validatePasswordStrength } from "@/lib/validation";

const ChangePasswordPage = () => {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [accessToken, setAccessToken] = useState("");
  const [refreshToken, setRefreshToken] = useState("");
  const [hasSession, setHasSession] = useState(false);

  const redirect = useMemo(
    () =>
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("redirect")
        : null,
    [],
  );
  const safeRedirect = useMemo(() => getSafeRedirect(redirect), [redirect]);

  useEffect(() => {
    const hash = window.location.hash;
    const params = new URLSearchParams(hash.replace("#", ""));
    const token = params.get("access_token");
    const refresh_token = params.get("refresh_token");

    queueMicrotask(() => {
      if (token) setAccessToken(token);
      if (refresh_token) setRefreshToken(refresh_token);
    });

    if (!token) {
      fetch("/api/auth/status", { credentials: "include" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.authenticated) {
            setHasSession(true);
          }
        })
        .catch(() => {});
    }
  }, []);

  const togglePasswordVisibility = () => {
    setShowPassword((prev) => !prev);
  };

  const passwordValidation = useMemo(() => {
    if (!newPassword) return "";
    return validatePasswordStrength(newPassword) || "Strong password.";
  }, [newPassword]);

  const handleGeneratePassword = () => {
    const strongPass = generateStrongPassword();
    setNewPassword(strongPass);
    setConfirmPassword(strongPass);
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess(false);

    if (newPassword !== confirmPassword) {
      setError("New Password and Confirm Password must match.");
      return;
    }

    if (passwordValidation !== "Strong password.") {
      setError(passwordValidation || "Please choose a stronger password.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          access_token: accessToken || undefined,
          refresh_token: refreshToken || undefined,
          newPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Something went wrong.");
        return;
      }

      setSuccess(true);
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    const continueHref = safeRedirect
      ? hasSession
        ? safeRedirect
        : `/?redirect=${encodeURIComponent(safeRedirect)}`
      : hasSession
        ? "/status"
        : "/";

    return (
      <div className="min-h-screen flex flex-col bg-slate-50">
        <Logo isAuthenticated={hasSession} />
        <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-md text-center bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="h-6 w-6" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2">
              Password updated
            </h1>
            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              Your Techinika password has been securely updated. You can now
              continue with your new credentials.
            </p>
            <Link
              href={continueHref}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              <LogIn className="h-4 w-4" />
              <span>
                {safeRedirect ? "Continue" : hasSession ? "Back to Account" : "Go to Sign In"}
              </span>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Logo isAuthenticated={hasSession} />
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          <PageTitle
            title="Set new password"
            description="Create a strong password with at least 12 characters."
          />

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                className="p-3 text-sm font-medium rounded-lg border text-red-700 bg-red-50 border-red-200 flex items-center gap-2"
                role="alert"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <InputField
              label="New Password"
              id="newPassword"
              icon={Lock}
              type="password"
              placeholder="Enter new password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              showPassword={showPassword}
              togglePasswordVisibility={togglePasswordVisibility}
            />

            <p
              className={`text-xs font-medium ${
                passwordValidation === "Strong password."
                  ? "text-emerald-700"
                  : "text-slate-500"
              }`}
            >
              {passwordValidation ||
                "Minimum 12 characters with upper/lower, number, and symbol."}
            </p>

            <InputField
              label="Confirm New Password"
              id="confirmPassword"
              icon={Lock}
              type="password"
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              showPassword={showPassword}
              togglePasswordVisibility={togglePasswordVisibility}
            />

            <button
              type="button"
              onClick={handleGeneratePassword}
              className="inline-flex items-center gap-1.5 min-h-[40px] text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Auto-generate strong password</span>
            </button>

            <Button loading={loading} text="Update Password" />
          </form>
        </div>
      </main>
    </div>
  );
};

export default ChangePasswordPage;
