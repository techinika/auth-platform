"use client";

import { useState, useMemo, type ChangeEvent } from "react";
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
} from "lucide-react";
import Link from "next/link";
import { Logo } from "../parts/Logo";
import { generateStrongPassword } from "@/lib/generatePassword";
import { InputField } from "../ui/input";
import { SectionTitle } from "../parts/SectionTitle";
import PageTitle from "../parts/PageTitle";
import Button from "../ui/button";
import { ROLES } from "./StatusPage";
import { getSafeRedirect } from "@/lib/redirect";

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
  const [joinAs, setJoinAs] = useState("undecided");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [isPasswordGenerated, setIsPasswordGenerated] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const redirect = useMemo(
    () => (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("redirect") : null),
    [],
  );

  const handleChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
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

    if (joinAs === "author" && !formData.externalLink) {
      setError("As an Author, you must provide a link to your previous work.");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          role: joinAs,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Something went wrong.");
        setLoading(false);
        return;
      }

      alert("Account created successfully!");
      const safeRedirect = getSafeRedirect(redirect);
      const target = safeRedirect
        ? `/?redirect=${encodeURIComponent(safeRedirect)}`
        : "/";
      window.location.href = target;
    } catch (err) {
      console.error(err);
      setError("Server error.");
    } finally {
      setLoading(false);
    }
  };

  const passwordValidation = useMemo(() => {
    if (!formData.password) return "";
    if (formData.password.length < 12)
      return "Password must be at least 12 characters.";
    if (!/[A-Z]/.test(formData.password)) return "Needs an uppercase letter.";
    if (!/[a-z]/.test(formData.password)) return "Needs a lowercase letter.";
    if (!/\d/.test(formData.password)) return "Needs a number.";
    if (!/[!@#$%^&*]/.test(formData.password))
      return "Needs a special character.";
    return "Strong password.";
  }, [formData.password]);

  return (
    <div>
      <Logo />
      <div className="py-4 bg-gray-50 flex items-center justify-center p-4">
        <div className="w-full max-w-4xl bg-white shadow-3xl rounded-xl p-6 md:p-12 border border-gray-100">
          <PageTitle
            title="Register an Account"
            description="Create an account to manage a company or join Techinika as a contributor."
          />
          <form onSubmit={handleSubmit} className="space-y-10">
            {error && (
              <div className="p-4 text-sm font-medium text-red-700 bg-red-50 border border-red-300 rounded-lg">
                {error}
              </div>
            )}

            <section>
              <SectionTitle
                icon={Lock}
                title="Account Credentials"
                description="Set up your secure login details."
              />

              <div className="grid md:grid-cols-2 gap-6">
                <InputField
                  label="Email Address"
                  id="email"
                  icon={Mail}
                  type="email"
                  placeholder="example@techinika.com"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  autoComplete="email"
                />

                <div className="space-y-4 md:col-span-2 lg:col-span-1">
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
                        type={showPassword ? "text" : "password"}
                        id="password"
                        name="password"
                        value={formData.password}
                        onChange={handleChange}
                        required
                        className="w-full pl-10 pr-10 py-3 border border-gray-300 rounded-lg focus:ring-tech-primary focus:border-tech-primary transition duration-150 shadow-sm text-sm"
                        placeholder="••••••••"
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-500 hover:text-tech-primary transition"
                        title={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? (
                          <EyeOff className="h-5 w-5" />
                        ) : (
                          <Eye className="h-5 w-5" />
                        )}
                      </button>
                    </div>

                    {/* Password Strength/Validation */}
                    <p
                      className={`mt-2 text-xs font-semibold ${
                        passwordValidation === "Strong password."
                          ? "text-green-600"
                          : "text-orange-500"
                      }`}
                    >
                      {passwordValidation ||
                        "Minimum 12 characters, including upper/lower, number, and special character."}
                    </p>
                  </div>

                  {/* Confirm Password Input */}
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

                  {/* Password Generator Button */}
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="flex items-center text-sm font-medium text-tech-primary hover:text-cyan-600 transition"
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    {isPasswordGenerated
                      ? "Password Generated!"
                      : "Auto-Generate Strong Password"}
                  </button>
                </div>
              </div>
            </section>

            <section>
              <SectionTitle
                icon={User}
                title="Public Profile Information"
                description="Information visible to other users and companies."
              />

              <div className="grid md:grid-cols-2 gap-6">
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
                  label="Username (Unique)"
                  id="username"
                  icon={Code}
                  placeholder="janedoe123 (No spaces or special characters)"
                  value={formData.username}
                  onChange={handleChange}
                  required
                  pattern="^[a-zA-Z0-9_-]+$"
                  title="Username can only contain letters, numbers, hyphens, and underscores."
                />

                <div className="md:col-span-2">
                  <InputField
                    label="Title (Short Bio/Headline)"
                    id="title"
                    icon={Aperture}
                    placeholder="Full Stack Developer, Senior Marketing Strategist, etc."
                    value={formData.title}
                    onChange={handleChange}
                    required
                    maxLength={100}
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="bio"
                    className="block text-sm font-medium text-gray-700 mb-2"
                  >
                    Bio (About You)
                  </label>
                  <textarea
                    id="bio"
                    name="bio"
                    value={formData.bio}
                    onChange={handleChange}
                    required
                    rows={4}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-tech-primary focus:border-tech-primary transition duration-150 shadow-sm text-sm"
                    placeholder="Tell us about your background, skills, and what you are passionate about."
                    maxLength={500}
                  />
                </div>
              </div>
            </section>

            {/* --- SECTION 3: SOCIAL & LOCATION --- */}
            <section>
              <SectionTitle
                icon={Link2}
                title="Connect & Locate"
                description="Link your professional and social profiles."
              />

              <div className="grid md:grid-cols-2 gap-6">
                <InputField
                  label="Portfolio/External Link"
                  id="externalLink"
                  icon={Link2}
                  placeholder="https://yourportfolio.com (Required for Authors)"
                  value={formData.externalLink}
                  onChange={handleChange}
                  type="url"
                />
                <InputField
                  label="Location"
                  id="location"
                  icon={MapPin}
                  placeholder="San Francisco, CA or Remote"
                  value={formData.location}
                  onChange={handleChange}
                />
                <InputField
                  label="X (Twitter) Handle"
                  id="xHandle"
                  icon={X}
                  placeholder="@yourhandle"
                  value={formData.xHandle}
                  onChange={handleChange}
                />
                <InputField
                  label="LinkedIn Profile URL"
                  id="linkedinLink"
                  icon={Linkedin}
                  placeholder="https://linkedin.com/in/..."
                  value={formData.linkedinLink}
                  onChange={handleChange}
                  type="url"
                />
                <InputField
                  label="GitHub Handle"
                  id="githubHandle"
                  icon={Github}
                  placeholder="your-github-username"
                  value={formData.githubHandle}
                  onChange={handleChange}
                />
                <InputField
                  label="Profile Picture URL (Mock)"
                  id="profilePicture"
                  icon={Aperture}
                  placeholder="https://placehold.co/150x150"
                  value={formData.profilePicture || ""}
                  onChange={handleChange}
                  type="url"
                />
              </div>
            </section>

            <section>
              <SectionTitle
                icon={Briefcase}
                title="How Would You Like to Join?"
                description="Choose your primary role on the platform. This determines your initial permissions."
              />

              <div className="grid md:grid-cols-2 gap-4">
                {ROLES.map((option) => (
                  <label
                    key={option.id}
                    className={`p-5 rounded-xl border-2 cursor-pointer transition duration-200
                            ${
                              joinAs === option.id
                                ? "border-tech-primary bg-cyan-50 shadow-lg"
                                : "border-gray-200 hover:border-tech-primary/50"
                            }`}
                  >
                    <input
                      type="radio"
                      name="joinAs"
                      value={option.id}
                      checked={joinAs === option.id}
                      onChange={() => setJoinAs(option.id)}
                      disabled={option?.disabled}
                      className="hidden"
                    />
                    <div className="flex flex-col items-start">
                      <option.icon
                        className={`h-6 w-6 mb-3 ${
                          joinAs === option.id
                            ? "text-tech-primary"
                            : "text-gray-500"
                        }`}
                      />
                      <span className="font-semibold text-gray-800">
                        {option.title}
                      </span>
                      <span className="text-xs text-gray-500 mt-1">
                        {option.description}
                      </span>
                    </div>
                  </label>
                ))}
              </div>

              {joinAs === "author" && (
                <div className="mt-6 p-4 bg-yellow-50 border-l-4 border-yellow-500 text-yellow-800 rounded-lg">
                  <p className="font-semibold text-sm">
                    Author Review Required
                  </p>
                  <p className="text-xs">
                    By selecting **Author/Contributor**, your account will be
                    marked as **Pending Review**. We will review your provided
                    links/work and either approve your request, reject it, or
                    contact you for more information within 48 hours.
                  </p>
                </div>
              )}

              {joinAs === "admin" && (
                <div className="mt-6 p-4 bg-blue-50 border-l-4 border-blue-500 text-blue-800 rounded-lg">
                  <p className="font-semibold text-sm">Company Creation</p>
                  <p className="text-xs">
                    As a Company Admin, you will be prompted to create your
                    company profile and organization details immediately after
                    successful registration.
                  </p>
                </div>
              )}
            </section>

            <Button
              loading={loading}
              text="Create Account"
            />
          </form>

          <div className="mt-8 text-center text-sm text-gray-500">
            Already have an account?{" "}
            <Link
              href={redirect ? `/?redirect=${encodeURIComponent(redirect)}` : "/"}
              className="font-semibold text-primary hover:text-tech-primary transition"
            >
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
