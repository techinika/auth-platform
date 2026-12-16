"use client";

import { useState, useMemo, useEffect, type ChangeEvent } from "react";
import {
  Mail,
  Lock,
  User,
  Briefcase,
  Code,
  Link2,
  Aperture,
  MapPin,
  X,
  Linkedin,
  Github,
  RefreshCw,
  Eye,
  EyeOff,
  ArrowUpRight,
  Users,
  HelpCircle,
  BookOpen,
  MailCheck,
  LogIn,
} from "lucide-react";
import Link from "next/link";
import { Logo } from "../parts/Logo";
import { generateStrongPassword } from "@/lib/generatePassword";
import { InputField } from "../ui/input";
import { SectionTitle } from "../parts/SectionTitle";
import PageTitle from "../parts/PageTitle";
import Button from "../ui/button";
import { getRedirectDisplayLabel, getSafeRedirect } from "@/lib/redirect";
import { validatePasswordStrength } from "@/lib/validation";
import type { Role } from "@/types/role";

export const ACCOUNT_ROLES: Role[] = [
  {
    id: "reader",
    title: "Member / Reader",
    description: "Access Techinika apps, comment, and save your profile.",
    icon: BookOpen,
    color: "bg-blue-600",
    disabled: false,
  },
  {
    id: "manager",
    title: "Manage a Company",
    description:
      "Access company analytics, manage content, and oversee team members.",
    icon: Users,
    color: "bg-blue-600",
    disabled: false,
  },
  {
    id: "undecided",
    title: "Not Sure Yet",
    description: "Still exploring the ecosystem. You can update this anytime.",
    icon: HelpCircle,
    color: "bg-blue-600",
    disabled: false,
  },
];

const RegisterPage = () => {
  const initialData = {
    email: "",
    password: "",
    confirmPassword: "",
    name: "",
    title: "",
    bio: "",
    username: "",
    externalLink: "",
    xHandle: "",
    linkedinLink: "",
    githubHandle: "",
    location: "",
    profilePicture: "",
  };

  const [formData, setFormData] = useState(initialData);
  const [joinAs, setJoinAs] = useState("reader");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [isPasswordGenerated, setIsPasswordGenerated] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [appInfo, setAppInfo] = useState<{
    name: string;
    allowed_origins: string[];
  } | null>(null);
  const [verificationSentEmail, setVerificationSentEmail] = useState<string | null>(
    null,
  );
  const [resendMessage, setResendMessage] = useState<string | null>(null);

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

  useEffect(() => {
    if (!queryParams.clientId) return;
    fetch(`/api/auth/authorize?client_id=${encodeURIComponent(queryParams.clientId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.app) setAppInfo(data.app);
      })
      .catch(() => {});
  }, [queryParams.clientId]);

  const extraOrigins = useMemo(() => appInfo?.allowed_origins || [], [appInfo]);
  const safeRedirect = useMemo(
    () => getSafeRedirect(queryParams.redirect, extraOrigins),
    [queryParams.redirect, extraOrigins],
  );
  const redirectLabel = useMemo(
    () => getRedirectDisplayLabel(queryParams.redirect, extraOrigins),
    [queryParams.redirect, extraOrigins],
  );

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleGeneratePassword = () => {
    const newPassword = generateStrongPassword();
    setFormData((prev) => ({
      ...prev,
      password: newPassword,
      confirmPassword: newPassword,
    }));
    setIsPasswordGenerated(true);
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (formData.password !== formData.confirmPassword) {
      setError("Password and Confirm Password must match.");
      setLoading(false);
      return;
    }

    const strengthError = validatePasswordStrength(formData.password);
    if (strengthError) {
      setError(strengthError);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...formData,
          role: joinAs,
          redirect: queryParams.redirect,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Something went wrong.");
        setLoading(false);
        return;
      }

      if (data.requiresEmailVerification) {
        setVerificationSentEmail(formData.email);
        setLoading(false);
        return;
      }

      if (data.authenticated) {
        if (queryParams.redirect) {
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
          } catch {
            // fallback
          }
        }
        window.location.href = safeRedirect || "/status";
        return;
      }

      const sp = new URLSearchParams();
      if (queryParams.redirect) sp.set("redirect", queryParams.redirect);
      if (queryParams.clientId) sp.set("client_id", queryParams.clientId);
      if (queryParams.responseType) sp.set("response_type", queryParams.responseType);
      if (queryParams.codeChallenge) sp.set("code_challenge", queryParams.codeChallenge);
      if (queryParams.codeChallengeMethod) {
        sp.set("code_challenge_method", queryParams.codeChallengeMethod);
      }
      const qs = sp.toString();
      window.location.href = qs ? `/?${qs}` : "/";
    } catch (err) {
      console.error(err);
      setError("Server error.");
      setLoading(false);
    }
  };

  const passwordValidation = useMemo(() => {
    if (!formData.password) return "";
    return validatePasswordStrength(formData.password) || "Strong password.";
  }, [formData.password]);

  const signInHref = (() => {
    const sp = new URLSearchParams();
    if (queryParams.redirect) sp.set("redirect", queryParams.redirect);
    if (queryParams.clientId) sp.set("client_id", queryParams.clientId);
    if (queryParams.responseType) sp.set("response_type", queryParams.responseType);
    if (queryParams.codeChallenge) sp.set("code_challenge", queryParams.codeChallenge);
    if (queryParams.codeChallengeMethod) {
      sp.set("code_challenge_method", queryParams.codeChallengeMethod);
    }
    const qs = sp.toString();
    return qs ? `/?${qs}` : "/";
  })();

  if (verificationSentEmail) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50">
        <Logo />
        <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
              <MailCheck className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900 mb-2">
              Verify your email
            </h1>
            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              We sent a verification link to <strong>{verificationSentEmail}</strong>.
              Confirm your inbox before signing in.
            </p>
            {resendMessage && (
              <p className="mb-4 text-xs font-medium text-emerald-700">
                {resendMessage}
              </p>
            )}
            <div className="space-y-3">
              <Link
                href={signInHref}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
              >
                <LogIn className="h-4 w-4" />
                <span>Go to Sign In</span>
              </Link>
              <button
                type="button"
                onClick={async () => {
                  const res = await fetch("/api/auth/resend-verification", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      email: verificationSentEmail,
                      redirect: queryParams.redirect,
                    }),
                  });
                  const d = await res.json();
                  setResendMessage(d.message || "Verification email resent.");
                }}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Resend verification email
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Logo />
      <main className="flex-1 py-6 px-4 sm:px-6 flex justify-center">
        <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 lg:p-10 h-fit">
          <PageTitle
            title="Create your Techinika account"
            description="One profile for managing organizations, apps, and publishing across Techinika."
          />

          {(appInfo || redirectLabel) && (
            <div className="mb-6 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-center gap-2">
              <ArrowUpRight className="h-4 w-4 text-blue-600 shrink-0" />
              <span className="truncate">
                After creating your account, you will continue to{" "}
                <strong>{appInfo?.name || redirectLabel}</strong>
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-8">
            {error && (
              <div
                className="p-3.5 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
                role="alert"
              >
                {error}
              </div>
            )}

            <section>
              <SectionTitle
                icon={Lock}
                title="Account Credentials"
                description="Set your login email and a strong password."
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <InputField
                  label="Email Address"
                  id="email"
                  icon={Mail}
                  type="email"
                  placeholder="you@techinika.com"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  autoComplete="email"
                />

                <div className="space-y-3">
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
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        required
                        className="w-full min-h-[44px] pl-10 pr-12 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                        placeholder="••••••••••••"
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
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
                    <p
                      className={`mt-1.5 text-xs font-medium ${
                        passwordValidation === "Strong password."
                          ? "text-emerald-700"
                          : "text-slate-500"
                      }`}
                    >
                      {passwordValidation ||
                        "Minimum 12 characters with upper/lower, number, and symbol."}
                    </p>
                  </div>

                  <InputField
                    label="Confirm Password"
                    id="confirmPassword"
                    icon={Lock}
                    type={showPassword ? "text" : "password"}
                    placeholder="Re-enter password"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    required
                    autoComplete="new-password"
                  />

                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="inline-flex items-center gap-1.5 min-h-[40px] text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>
                      {isPasswordGenerated
                        ? "Strong password generated"
                        : "Auto-generate strong password"}
                    </span>
                  </button>
                </div>
              </div>
            </section>

            <section>
              <SectionTitle
                icon={User}
                title="Public Identity"
                description="Profile information shared with apps you authorize."
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <InputField
                  label="Full Name"
                  id="name"
                  icon={User}
                  placeholder="Jane Doe"
                  value={formData.name}
                  onChange={handleChange}
                  required
                />

                <InputField
                  label="Username"
                  id="username"
                  icon={Code}
                  placeholder="janedoe"
                  value={formData.username}
                  onChange={handleChange}
                  required
                  pattern="^[a-zA-Z0-9_-]{3,30}$"
                  title="3-30 characters using letters, numbers, hyphens, and underscores."
                />

                <div className="md:col-span-2">
                  <InputField
                    label="Headline / Title"
                    id="title"
                    icon={Aperture}
                    placeholder="Product Engineer, Founder, Operations Lead..."
                    value={formData.title}
                    onChange={handleChange}
                    maxLength={100}
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="bio"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Bio
                  </label>
                  <textarea
                    id="bio"
                    name="bio"
                    value={formData.bio}
                    onChange={handleChange}
                    rows={3}
                    className="w-full p-3 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors"
                    placeholder="Short overview about you or your work (optional)."
                    maxLength={500}
                  />
                </div>
              </div>
            </section>

            <section>
              <SectionTitle
                icon={Link2}
                title="Links & Location (Optional)"
                description="Connect your website or social profiles."
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <InputField
                  label="Website / Portfolio"
                  id="externalLink"
                  icon={Link2}
                  placeholder="https://example.com"
                  value={formData.externalLink}
                  onChange={handleChange}
                  type="url"
                />
                <InputField
                  label="Location"
                  id="location"
                  icon={MapPin}
                  placeholder="Kigali, Rwanda or Remote"
                  value={formData.location}
                  onChange={handleChange}
                />
                <InputField
                  label="X (Twitter) Handle"
                  id="xHandle"
                  icon={X}
                  placeholder="yourhandle"
                  value={formData.xHandle}
                  onChange={handleChange}
                />
                <InputField
                  label="LinkedIn URL"
                  id="linkedinLink"
                  icon={Linkedin}
                  placeholder="https://linkedin.com/in/..."
                  value={formData.linkedinLink}
                  onChange={handleChange}
                  type="url"
                />
                <InputField
                  label="GitHub Username"
                  id="githubHandle"
                  icon={Github}
                  placeholder="your-github"
                  value={formData.githubHandle}
                  onChange={handleChange}
                />
                <InputField
                  label="Avatar URL"
                  id="profilePicture"
                  icon={Aperture}
                  placeholder="https://example.com/avatar.jpg"
                  value={formData.profilePicture}
                  onChange={handleChange}
                  type="url"
                />
              </div>
            </section>

            <section>
              <SectionTitle
                icon={Briefcase}
                title="Primary Role"
                description="Select how you plan to use Techinika."
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {ACCOUNT_ROLES.map((option) => (
                  <label
                    key={option.id}
                    className={`p-4 rounded-xl border cursor-pointer transition-colors min-h-[44px] flex flex-col justify-between ${
                      joinAs === option.id
                        ? "border-blue-600 bg-blue-50/60"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="joinAs"
                      value={option.id}
                      checked={joinAs === option.id}
                      onChange={() => setJoinAs(option.id)}
                      className="hidden"
                    />
                    <div>
                      <option.icon
                        className={`h-5 w-5 mb-2.5 ${
                          joinAs === option.id ? "text-blue-600" : "text-slate-500"
                        }`}
                      />
                      <div className="text-sm font-semibold text-slate-900">
                        {option.title}
                      </div>
                      <div className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {option.description}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </section>

            <Button loading={loading} text="Create Account" />
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 text-center text-sm text-slate-600">
            Already have an account?{" "}
            <Link
              href={signInHref}
              className="font-semibold text-blue-600 hover:text-blue-700 hover:underline transition-colors"
            >
              Sign in
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
};

export default RegisterPage;
