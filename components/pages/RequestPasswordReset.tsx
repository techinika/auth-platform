"use client";

import { useMemo, useState } from "react";
import { Mail, LogIn, UserPlus } from "lucide-react";
import Link from "next/link";
import { Logo } from "../parts/Logo";
import PageTitle from "../parts/PageTitle";
import { InstructionBox } from "../parts/InstructionBox";
import Button from "../ui/button";
import { getSafeRedirect } from "@/lib/redirect";

const RequestPassReset = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const redirect = useMemo(
    () =>
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("redirect")
        : null,
    [],
  );
  const safeRedirect = useMemo(() => getSafeRedirect(redirect), [redirect]);
  const redirectQuery = safeRedirect
    ? `?redirect=${encodeURIComponent(safeRedirect)}`
    : "";

  const handleResetRequest = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");

    if (!email) {
      setError("Please enter your email address to proceed.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/reset", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, redirect: safeRedirect }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Unable to send reset email.");
        setLoading(false);
        return;
      }

      setMessage(
        `If an account exists for ${email}, a password reset link has been sent. Please check your inbox and spam folder.`,
      );
      setEmail("");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Logo />
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          <PageTitle
            title="Reset password"
            description="Enter your account email address to receive a secure password reset link."
          />

          <InstructionBox text="If you no longer have access to the email address on your account, contact Techinika support for recovery help." />

          <form onSubmit={handleResetRequest} className="space-y-4 mt-5">
            {(error || message) && (
              <div
                className={`p-3 text-sm font-medium rounded-lg border ${
                  error
                    ? "text-red-700 bg-red-50 border-red-200"
                    : "text-emerald-700 bg-emerald-50 border-emerald-200"
                }`}
                role="alert"
              >
                {error || message}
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

            <Button loading={loading} text="Send Reset Link" />
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between gap-4 text-sm">
            <Link
              href={`/${redirectQuery}`}
              className="inline-flex items-center gap-1.5 min-h-[40px] font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              <LogIn className="h-4 w-4 text-slate-400" />
              <span>Back to Sign In</span>
            </Link>

            <Link
              href={`/register${redirectQuery}`}
              className="inline-flex items-center gap-1.5 min-h-[40px] font-semibold text-blue-600 hover:text-blue-700 transition-colors whitespace-nowrap"
            >
              <UserPlus className="h-4 w-4" />
              <span>Create Account</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
};

export default RequestPassReset;
