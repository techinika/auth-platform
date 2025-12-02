"use client";

import { useState } from "react";
import { Mail, LogIn, UserPlus } from "lucide-react";
import Link from "next/link";
import { Logo } from "../parts/Logo";
import PageTitle from "../parts/PageTitle";
import { InstructionBox } from "../parts/InstructionBox";
import Button from "../ui/button";

const RequestPassReset = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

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
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Unable to send reset email.");
        setLoading(false);
        return;
      }

      setMessage(
        `If an account exists for ${email}, a password reset link has been sent. Please check your inbox and spam folder.`
      );
      setEmail("");
    } catch (err) {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Logo />
      <div className="py-4 bg-gray-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white shadow-2xl rounded-xl p-8 md:p-10 border border-gray-100">
          <PageTitle
            title="Password Reset"
            description="Enter your email address to receive a secure link to reset your password."
          />

          <InstructionBox text="If you do not remember the email address associated with your account, please contact our support team immediately for assistance." />

          <form onSubmit={handleResetRequest} className="space-y-6 mt-6">
            {/* Status Messages */}
            {(error || message) && (
              <div
                className={`p-3 text-sm font-medium rounded-lg border ${
                  error
                    ? "text-red-700 bg-red-50 border-red-300"
                    : "text-green-700 bg-green-50 border-green-300"
                }`}
                role="alert"
              >
                {error || message}
              </div>
            )}

            {/* Email Input */}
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

            <Button
              onClick={() => console.log("Ss")}
              loading={loading}
              text="Send Reset Link"
            />
          </form>

          <div className="mt-8 pt-6 border-t border-gray-100 flex justify-between">
            <Link
              href="/"
              className="inline-flex items-center text-sm font-medium text-gray-600 hover:text-tech-dark transition group"
            >
              <LogIn className="h-4 w-4 mr-1 text-gray-400 group-hover:text-tech-dark" />
              Back to Sign In
            </Link>

            <Link
              href="/register"
              className="inline-flex items-center text-sm font-medium text-primary transition"
            >
              <UserPlus className="h-4 w-4 mr-1" />
              Need an Account?
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RequestPassReset;
