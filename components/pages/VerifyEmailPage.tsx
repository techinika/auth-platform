"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, AlertCircle, LogIn, MailCheck } from "lucide-react";
import { Logo } from "../parts/Logo";
import { getSafeRedirect } from "@/lib/redirect";

export default function VerifyEmailPage() {
  const [status, setStatus] = useState<"verifying" | "verified" | "error">(
    "verifying",
  );
  const [message, setMessage] = useState("Confirming your email address...");

  const { token, safeRedirect } = useMemo(() => {
    if (typeof window === "undefined") {
      return { token: "", safeRedirect: null as string | null };
    }
    const params = new URLSearchParams(window.location.search);
    return {
      token: params.get("token") || "",
      safeRedirect: getSafeRedirect(params.get("redirect")),
    };
  }, []);

  useEffect(() => {
    if (!token) {
      queueMicrotask(() => {
        setStatus("error");
        setMessage("Verification token is missing.");
      });
      return;
    }

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setStatus("error");
          setMessage(data.error || "Verification link is invalid or expired.");
        } else {
          setStatus("verified");
          setMessage(
            `Your email (${data.email}) has been verified. You can now sign in.`,
          );
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Network error while verifying email.");
      });
  }, [token]);

  const signInHref = safeRedirect
    ? `/?redirect=${encodeURIComponent(safeRedirect)}`
    : "/";

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Logo />
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center">
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4 ${
              status === "verified"
                ? "bg-emerald-50 text-emerald-600"
                : status === "error"
                  ? "bg-red-50 text-red-600"
                  : "bg-blue-50 text-blue-600"
            }`}
          >
            {status === "verified" ? (
              <CheckCircle2 className="h-6 w-6" />
            ) : status === "error" ? (
              <AlertCircle className="h-6 w-6" />
            ) : (
              <MailCheck className="h-6 w-6" />
            )}
          </div>

          <h1 className="text-xl font-bold text-slate-900 mb-2">
            {status === "verified"
              ? "Email verified"
              : status === "error"
                ? "Verification failed"
                : "Verifying email"}
          </h1>

          <p className="text-sm text-slate-600 mb-6 leading-relaxed">{message}</p>

          {status !== "verifying" && (
            <Link
              href={signInHref}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
            >
              <LogIn className="h-4 w-4" />
              <span>Continue to Sign In</span>
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}
