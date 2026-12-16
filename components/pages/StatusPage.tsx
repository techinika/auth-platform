"use client";

import { useEffect, useState } from "react";
import {
  LogOut,
  LayoutDashboard,
  Users,
  HelpCircle,
  User,
  Save,
  X,
  Mail,
  Globe,
  AtSign,
  MapPin,
  Linkedin,
  Github,
  Twitter,
} from "lucide-react";
import { Logo } from "../parts/Logo";
import PageTitle from "../parts/PageTitle";
import { RoleCard } from "../parts/RoleCard";
import IfNoAccess from "../parts/IfNoAccess";
import Button from "../ui/button";
import Link from "next/link";
import { Role, UpdateMessage } from "@/types/role";
import Loading from "@/app/loading";
import { getSafeRedirect } from "@/lib/redirect";

export const ROLES: Role[] = [
  {
    id: "manager",
    title: "Manage a Company",
    description:
      "Access company analytics, manage content, and oversee team members.",
    icon: Users,
    color: "bg-indigo-500 hover:bg-indigo-600",
    disabled: false,
  },
  {
    id: "undecided",
    title: "Not Sure Yet",
    description: "I am still exploring the platform. I will decide later.",
    icon: HelpCircle,
    color: "bg-yellow-500 hover:bg-yellow-600",
    disabled: false,
  },
];

interface AuthorProfile {
  id: string;
  name: string;
  username: string;
  title: string | null;
  bio: string | null;
  location: string | null;
  external_link: string | null;
  x_handle: string | null;
  github_handle: string | null;
  linkedin_handle: string | null;
  role: string;
  is_admin: boolean;
  image_url: string | null;
  image_ref: { id: string; url: string } | null;
}

const StatusPage = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(true);
  const [name, setName] = useState("");
  const [selectedRole, setSelectedRole] = useState("undecided");
  const [isPending, setIsPending] = useState(false);
  const [updateMessage, setUpdateMessage] = useState<UpdateMessage | null>(
    null,
  );
  const [userRole, setUserRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [author, setAuthor] = useState<AuthorProfile | null>(null);
  const [editing, setEditing] = useState(false);

  const [editName, setEditName] = useState("");
  const [editUsername, setEditUsername] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editExternalLink, setEditExternalLink] = useState("");
  const [editXHandle, setEditXHandle] = useState("");
  const [editGithubHandle, setEditGithubHandle] = useState("");
  const [editLinkedinHandle, setEditLinkedinHandle] = useState("");
  const [redirectParam, setRedirectParam] = useState<string | null>(null);

  const populateEditFields = (a: AuthorProfile | null) => {
    setEditName(a?.name ?? "");
    setEditUsername(a?.username ?? "");
    setEditTitle(a?.title ?? "");
    setEditBio(a?.bio ?? "");
    setEditLocation(a?.location ?? "");
    setEditExternalLink(a?.external_link ?? "");
    setEditXHandle(a?.x_handle ?? "");
    setEditGithubHandle(a?.github_handle ?? "");
    setEditLinkedinHandle(a?.linkedin_handle ?? "");
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rawRedirect = params.get("redirect");

    async function loadUser() {
      setRedirectParam(rawRedirect);
      setLoading(true);
      const res = await fetch("/api/user/me", { credentials: "include" });
      if (!res.ok) {
        setLoading(false);
        return setIsLoggedIn(false);
      }

      const data = await res.json();
      const a = data?.author as AuthorProfile;
      setAuthor(a);
      setSelectedRole(a?.role || "undecided");
      setName(a?.name ?? a?.username);
      setUserRole(a?.role);
      populateEditFields(a);

      const safeRedirect = getSafeRedirect(rawRedirect);
      if (safeRedirect && safeRedirect !== window.location.href) {
        window.location.href = safeRedirect;
        return;
      }

      setLoading(false);
    }

    loadUser();
  }, []);

  const startEditing = () => {
    populateEditFields(author);
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
    setUpdateMessage(null);
  };

  const handleRoleUpdate = async () => {
    setIsPending(true);

    const res = await fetch("/api/user/update", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ role: selectedRole }),
    });

    const data = await res.json();
    setIsPending(false);

    if (!res.ok) {
      return setUpdateMessage({
        type: "error",
        text: data.error || "Failed to update role",
        roleId: selectedRole,
      });
    }

    setUserRole(selectedRole);
    setUpdateMessage({
      type: "success",
      text: "Role updated!",
      roleId: selectedRole,
    });
  };

  const handleProfileUpdate = async () => {
    setIsPending(true);

    const res = await fetch("/api/user/update", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        name: editName,
        title: editTitle,
        bio: editBio,
        location: editLocation,
        external_link: editExternalLink,
        x_handle: editXHandle,
        github_handle: editGithubHandle,
        linkedin_handle: editLinkedinHandle,
      }),
    });

    const data = await res.json();
    setIsPending(false);

    if (!res.ok) {
      return setUpdateMessage({
        type: "error",
        text: data.error || "Failed to update profile",
        roleId: selectedRole,
      });
    }

    const updated = data.author as AuthorProfile;
    setAuthor(updated);
    setName(updated?.name ?? updated?.username);
    setEditing(false);
    setUpdateMessage({
      type: "success",
      text: "Profile updated successfully!",
      roleId: selectedRole,
    });
  };

  const handleLogout = async () => {
    try {
      setIsPending(true);

      const res = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });

      setIsPending(false);

      if (!res.ok) {
        setUpdateMessage({
          type: "error",
          text: "Failed to sign out. Please try again.",
          roleId: selectedRole,
        });
        return;
      }

      setIsLoggedIn(false);
      setSelectedRole("undecided");

      window.location.href = "/";
    } catch (err) {
      console.error("Logout error:", err);
      setIsPending(false);
    }
  };

  if (loading) return <Loading />;

  if (!isLoggedIn) {
    return <IfNoAccess redirect={redirectParam} />;
  }

  const profilePicUrl = author?.image_ref?.url || author?.image_url;

  return (
    <div>
      <Logo role={userRole} isAdmin={author?.is_admin} />
      <div className="py-4 bg-gray-50 p-6 md:p-10 flex flex-col items-center">
        <PageTitle
          title={`Welcome Back, ${name}!`}
          description="Manage your profile and choose your primary role."
        />

        <div className="w-full max-w-4xl mt-6 space-y-8">
          {/* Profile Section */}
          <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                <User className="h-5 w-5" /> Profile
              </h2>
              {!editing && (
                <button
                  onClick={startEditing}
                  className="text-sm text-primary hover:underline font-medium"
                >
                  Edit Profile
                </button>
              )}
            </div>

            {editing ? (
              <div className="space-y-4">
                <div className="flex flex-col items-center mb-6">
                  {profilePicUrl ? (
                    <img
                      src={profilePicUrl}
                      alt="Profile"
                      className="w-24 h-24 rounded-full object-cover border-2 border-gray-200"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-full bg-gray-200 flex items-center justify-center">
                      <User className="h-10 w-10 text-gray-400" />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Name
                    </label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Username
                    </label>
                    <div className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-gray-50 text-sm text-gray-500">
                      @{author?.username || editUsername}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Title
                    </label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Location
                    </label>
                    <input
                      type="text"
                      value={editLocation}
                      onChange={(e) => setEditLocation(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Bio
                  </label>
                  <textarea
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary text-sm resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      External Link
                    </label>
                    <input
                      type="url"
                      value={editExternalLink}
                      onChange={(e) => setEditExternalLink(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      X (Twitter) Handle
                    </label>
                    <input
                      type="text"
                      value={editXHandle}
                      onChange={(e) => setEditXHandle(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      GitHub Handle
                    </label>
                    <input
                      type="text"
                      value={editGithubHandle}
                      onChange={(e) => setEditGithubHandle(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      LinkedIn Handle
                    </label>
                    <input
                      type="text"
                      value={editLinkedinHandle}
                      onChange={(e) => setEditLinkedinHandle(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary text-sm"
                    />
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={handleProfileUpdate}
                    disabled={isPending}
                    className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:scale-105 transition font-medium disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {isPending ? "Saving..." : "Save"}
                  </button>
                  <button
                    onClick={cancelEditing}
                    disabled={isPending}
                    className="flex items-center gap-2 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition font-medium"
                  >
                    <X className="h-4 w-4" />
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-6">
                <div className="flex-shrink-0 flex flex-col items-center">
                  {profilePicUrl ? (
                    <img
                      src={profilePicUrl}
                      alt="Profile"
                      className="w-24 h-24 rounded-full object-cover border-2 border-gray-200"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-full bg-gray-200 flex items-center justify-center">
                      <User className="h-10 w-10 text-gray-400" />
                    </div>
                  )}
                </div>
                <div className="flex-1 space-y-2 text-sm text-gray-600">
                  <p>
                    <span className="font-semibold text-gray-800">Name:</span>{" "}
                    {author?.name || "—"}
                  </p>
                  <p>
                    <span className="font-semibold text-gray-800">
                      Username:
                    </span>{" "}
                    {(author?.username && (
                      <>
                        <AtSign className="h-3 w-3 inline" />
                        {author.username}
                      </>
                    )) ||
                      "—"}
                  </p>
                  <p>
                    <span className="font-semibold text-gray-800">Title:</span>{" "}
                    {author?.title || "—"}
                  </p>
                  {author?.bio && (
                    <p>
                      <span className="font-semibold text-gray-800">Bio:</span>{" "}
                      {author.bio}
                    </p>
                  )}
                  {author?.location && (
                    <p>
                      <span className="font-semibold text-gray-800">
                        Location:
                      </span>{" "}
                      <MapPin className="h-3 w-3 inline" /> {author.location}
                    </p>
                  )}
                  <div className="flex gap-4 pt-1 flex-wrap">
                    {author?.external_link && (
                      <Link
                        href={author.external_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline inline-flex items-center gap-1"
                      >
                        <Globe className="h-3 w-3" /> Website
                      </Link>
                    )}
                    {author?.x_handle && (
                      <Link
                        href={`https://x.com/${author.x_handle}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline inline-flex items-center gap-1"
                      >
                        <Twitter className="h-3 w-3" /> @{author.x_handle}
                      </Link>
                    )}
                    {author?.github_handle && (
                      <Link
                        href={`https://github.com/${author.github_handle}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline inline-flex items-center gap-1"
                      >
                        <Github className="h-3 w-3" /> @{author.github_handle}
                      </Link>
                    )}
                    {author?.linkedin_handle && (
                      <Link
                        href={`${author.linkedin_handle}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:underline inline-flex items-center gap-1"
                      >
                        <Linkedin className="h-3 w-3" /> @
                        {author.linkedin_handle}
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Role Selection */}
          <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
            <h2 className="text-xl font-bold text-gray-800 mb-4">
              Select Your Role
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {ROLES.map((role) => (
                <RoleCard
                  key={role.id}
                  role={role}
                  selectedRole={selectedRole}
                  onClick={setSelectedRole}
                  isPending={isPending}
                  disabled={role?.disabled}
                />
              ))}
            </div>

            <div className="flex flex-col items-center mt-6 space-y-4">
              {updateMessage && (
                <div
                  className={`p-4 text-center w-full max-w-md rounded-lg font-medium shadow-md ${
                    updateMessage.type === "success"
                      ? "bg-green-100 text-green-800 border-2 border-green-300"
                      : "bg-red-100 text-red-800 border-2 border-red-300"
                  }`}
                >
                  {updateMessage.text}
                </div>
              )}

              <Button
                text="Update Role"
                onClick={handleRoleUpdate}
                loading={isPending}
              />
            </div>
          </div>

          {/* Navigation */}
          <div className="pt-8 border-t border-gray-200 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <Link
              href={
                (userRole === "author"
                  ? process.env.NEXT_PUBLIC_AUTHOR_DASHBOARD_URL
                  : process.env.NEXT_PUBLIC_ORG_DASHBOARD_URL) || "/status"
              }
              className="group flex flex-col items-center justify-center p-8 rounded-xl shadow-2xl bg-tech-primary text-white bg-primary transition duration-300 transform hover:scale-[1.02] active:scale-[0.98] focus:outline-none focus:ring-4 focus:ring-tech-primary/50"
            >
              <LayoutDashboard className="h-8 w-8 mb-2" />
              <span className="text-xl font-bold">Go to Dashboard</span>
              <span className="text-sm opacity-80">
                (Based on your selected role)
              </span>
            </Link>

            <button
              onClick={handleLogout}
              className="group flex flex-col items-center justify-center p-8 rounded-xl shadow-xl bg-white border border-red-200 text-red-600 hover:bg-red-50 hover:border-red-600 transition duration-300 transform hover:scale-[1.02] active:scale-[0.98]"
            >
              <LogOut className="h-8 w-8 mb-2" />
              <span className="text-xl font-bold">Sign Out</span>
              <span className="text-sm text-gray-500 group-hover:text-red-700">
                Log out of your Techinika account.
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StatusPage;
