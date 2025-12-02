"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Mail,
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

const ChangePasswordPage = () => {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [accessToken, setAccessToken] = useState("");
  const [refreshToken, setRefreshToken] = useState("");

  useEffect(() => {
    const hash = window.location.hash;
    const params = new URLSearchParams(hash.replace("#", ""));
    const token = params.get("access_token");
    const refresh_token = params.get("refresh_token");

    if (token) {
      setAccessToken(token);
    }
    if (refresh_token) {
      setRefreshToken(refresh_token);
    }
  }, []);

  const togglePasswordVisibility = () => {
    setShowPassword((prev) => !prev);
  };

  const passwordValidation = useMemo(() => {
    if (!newPassword) return "";
    if (newPassword.length < 12)
      return "Password must be at least 12 characters.";
    if (!/[A-Z]/.test(newPassword)) return "Needs an uppercase letter.";
    if (!/[a-z]/.test(newPassword)) return "Needs a lowercase letter.";
    if (!/\d/.test(newPassword)) return "Needs a number.";
    if (!/[!@#$%^&*]/.test(newPassword)) return "Needs a special character.";
    return "Strong password.";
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
      setError("Please choose a stronger password.");
      return;
    }

    setLoading(true);

    console.log(accessToken);

    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          access_token: accessToken,
          refresh_token: refreshToken,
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
    } catch (err) {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div>
        <Logo />
        <div className="py-4 bg-gray-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md text-center bg-white shadow-2xl rounded-xl p-8 md:p-10 border border-gray-100">
            <CheckCircle className="mx-auto h-16 w-16 text-green-500 mb-4" />
            <h2 className="text-2xl font-bold text-tech-dark mb-2">
              Password Changed Successfully!
            </h2>
            <p className="text-gray-600 mb-6">
              Your password has been securely updated. You can now log in to
              your account with your new credentials.
            </p>
            <Link
              href="/"
              className="inline-flex items-center justify-center py-3 px-6 rounded-lg shadow-md text-lg font-semibold text-white transition duration-200 bg-tech-primary bg-primary hover:scale-110 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-tech-primary/50"
            >
              <LogIn className="h-5 w-5 mr-2" />
              Go to Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Logo />
      <div className="py-4 bg-gray-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white shadow-2xl rounded-xl p-8 md:p-10 border border-gray-100">
          <PageTitle
            title="Set New Password"
            description="Secure your account by creating a new, strong password.
"
          />

          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <div
                className="p-3 text-sm font-medium rounded-lg border text-red-700 bg-red-50 border-red-300 flex items-center"
                role="alert"
              >
                <AlertCircle className="h-4 w-4 mr-2" /> {error}
              </div>
            )}

            <InputField
              label="New Password"
              id="newPassword"
              icon={Lock}
              type="password"
              placeholder="Enter your new password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              showPassword={showPassword}
              togglePasswordVisibility={togglePasswordVisibility}
            />

            <p
              className={`-mt-4 text-xs font-semibold ${
                passwordValidation === "Strong password."
                  ? "text-green-600"
                  : "text-orange-500"
              }`}
            >
              {passwordValidation ||
                "Minimum 12 characters, including upper/lower, number, and special character."}
            </p>

            <InputField
              label="Confirm New Password"
              id="confirmPassword"
              icon={Lock}
              type="password"
              placeholder="Confirm your new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              showPassword={showPassword}
              togglePasswordVisibility={togglePasswordVisibility}
            />

            <button
              type="button"
              onClick={handleGeneratePassword}
              className="flex items-center text-sm font-medium text-tech-primary hover:text-cyan-600 transition"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Auto-Generate Strong Password
            </button>

            <Button
              onClick={() => console.log("Ss")}
              loading={loading}
              text="Update Password"
            />
          </form>
        </div>
      </div>
    </div>
  );
};

export default ChangePasswordPage;
