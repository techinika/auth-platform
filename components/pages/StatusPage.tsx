"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  LayoutGrid,
  User,
  Blocks,
  ShieldCheck,
  ExternalLink,
  Copy,
  Check,
  Plus,
  KeyRound,
  RotateCw,
  Trash2,
  Pencil,
  LogOut,
  Code2,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  RefreshCw,
  Search,
  Users,
  HelpCircle,
  BookOpen,
  Monitor,
  Smartphone,
  Tablet,
  Globe,
  Upload,
  FileText,
} from "lucide-react";
import { Logo, type ConsoleTab } from "../parts/Logo";
import IfNoAccess from "../parts/IfNoAccess";
import Loading from "@/app/loading";
import { getSafeRedirect, sanitizeExternalUrl } from "@/lib/redirect";
import { validatePasswordStrength } from "@/lib/validation";
import { generateStrongPassword } from "@/lib/generatePassword";
import type { Role } from "@/types/role";

export const ROLES: Role[] = [
  {
    id: "reader",
    title: "Member / Reader",
    description: "Access Techinika apps, comment, and manage your profile.",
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
    description: "Exploring the platform and deciding later.",
    icon: HelpCircle,
    color: "bg-blue-600",
    disabled: false,
  },
];

interface AuthorProfile {
  id: string;
  auth_user_id?: string | null;
  email?: string | null;
  name: string;
  username: string | null;
  title: string | null;
  bio: string | null;
  location: string | null;
  lang?: string;
  external_link: string | null;
  x_handle: string | null;
  github_handle: string | null;
  linkedin_handle: string | null;
  role: string;
  is_admin: boolean | null;
  active?: boolean | null;
  image_url: string | null;
  image_ref: { id: string; url: string } | null;
}

interface ScopeOption {
  id: string;
  label: string;
  description: string;
}

interface ConnectedApp {
  id: string;
  name: string;
  description: string | null;
  app_url: string;
  client_id?: string;
  client_secret_prefix?: string;
  allowed_origins?: string[];
  redirect_uris?: string[];
  allowed_scopes: string[];
  is_active: boolean;
  is_system: boolean;
  requires_token?: boolean;
  can_manage: boolean;
  last_used_at?: string | null;
}

interface DeviceSession {
  id: string;
  device_name: string;
  device_type: "desktop" | "mobile" | "tablet" | "unknown";
  browser: string;
  os: string;
  ip_address: string | null;
  client_app_name: string | null;
  created_at: string;
  last_active_at: string;
  is_current: boolean;
}

interface BannerMessage {
  type: "success" | "error";
  text: string;
}

function getInitials(name: string | null | undefined, email: string | null | undefined): string {
  const source = (name || email || "TU").trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function getHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return rawUrl;
  }
}

function isTechinikaDomainOrigin(rawUrl: string): boolean {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return host === "techinika.com" || host.endsWith(".techinika.com");
  } catch {
    return false;
  }
}

function formatRelativeTime(isoString?: string | null, emptyLabel = "Never"): string {
  if (!isoString) return emptyLabel;
  const ms = Date.parse(isoString);
  if (!Number.isFinite(ms)) return emptyLabel;
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ms).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const StatusPage = () => {
  const [loading, setLoading] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(true);
  const [activeTab, setActiveTab] = useState<ConsoleTab>("overview");
  const [redirectParam, setRedirectParam] = useState<string | null>(null);

  const [authUser, setAuthUser] = useState<{
    id: string;
    email?: string;
    email_confirmed_at?: string | null;
  } | null>(null);
  const [author, setAuthor] = useState<AuthorProfile | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Profile editor state
  const [editName, setEditName] = useState("");
  const [editUsername, setEditUsername] = useState("");
  const [editTitle, setEditTitle] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editLang, setEditLang] = useState("en");
  const [editImageUrl, setEditImageUrl] = useState("");
  const [editExternalLink, setEditExternalLink] = useState("");
  const [editXHandle, setEditXHandle] = useState("");
  const [editGithubHandle, setEditGithubHandle] = useState("");
  const [editLinkedinHandle, setEditLinkedinHandle] = useState("");
  const [editRole, setEditRole] = useState("reader");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<BannerMessage | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarRemoving, setAvatarRemoving] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  // Apps state
  const [apps, setApps] = useState<ConnectedApp[]>([]);
  const [appsIsAdmin, setAppsIsAdmin] = useState(false);
  const [scopesCatalog, setScopesCatalog] = useState<ScopeOption[]>([]);
  const [appsLoading, setAppsLoading] = useState(false);
  const [appSearch, setAppSearch] = useState("");
  const [appFormOpen, setAppFormOpen] = useState(false);
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [appName, setAppName] = useState("");
  const [appDescription, setAppDescription] = useState("");
  const [appUrl, setAppUrl] = useState("");
  const [originList, setOriginList] = useState<string[]>([]);
  const [originInput, setOriginInput] = useState("");
  const [originError, setOriginError] = useState<string | null>(null);
  const [appRedirectUris, setAppRedirectUris] = useState("");
  const [appScopes, setAppScopes] = useState<string[]>(["profile:basic", "profile:email"]);
  const [appSaving, setAppSaving] = useState(false);
  const [appMsg, setAppMsg] = useState<BannerMessage | null>(null);
  const [revealedSecret, setRevealedSecret] = useState<{
    appName: string;
    clientId: string;
    clientSecret: string;
  } | null>(null);
  const [expandedIntegrationId, setExpandedIntegrationId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Security password form state
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<BannerMessage | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  // Active sessions & devices state
  const [sessions, setSessions] = useState<DeviceSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionMsg, setSessionMsg] = useState<BannerMessage | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokingOthers, setRevokingOthers] = useState(false);

  const populateProfileForm = useCallback((a: AuthorProfile | null) => {
    setEditName(a?.name ?? "");
    setEditUsername(a?.username ?? "");
    setEditTitle(a?.title ?? "");
    setEditBio(a?.bio ?? "");
    setEditLocation(a?.location ?? "");
    setEditLang(a?.lang || "en");
    setEditImageUrl(a?.image_url ?? "");
    setEditExternalLink(a?.external_link ?? "");
    setEditXHandle(a?.x_handle ?? "");
    setEditGithubHandle(a?.github_handle ?? "");
    setEditLinkedinHandle(a?.linkedin_handle ?? "");
    setEditRole(a?.role || "reader");
  }, []);

  const loadApps = useCallback(async () => {
    setAppsLoading(true);
    try {
      const res = await fetch("/api/apps", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setApps(data.apps || []);
        setScopesCatalog(data.scopes || []);
        setAppsIsAdmin(Boolean(data.isAdmin));
      }
    } catch {
      // ignore
    } finally {
      setAppsLoading(false);
    }
  }, []);

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const res = await fetch("/api/user/sessions", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions || []);
      }
    } catch {
      // ignore
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rawRedirect = params.get("redirect");
    const clientId = params.get("client_id");
    const responseType = params.get("response_type");
    const codeChallenge = params.get("code_challenge");
    const codeChallengeMethod = params.get("code_challenge_method");
    const safeRedirect = getSafeRedirect(rawRedirect);

    async function loadSession() {
      setRedirectParam(safeRedirect);
      setLoading(true);
      try {
        const res = await fetch("/api/user/me", { credentials: "include" });
        if (!res.ok) {
          setIsLoggedIn(false);
          setLoading(false);
          return;
        }

        const data = await res.json();
        setAuthUser(data?.user || null);
        const a = (data?.author as AuthorProfile | null) || null;
        setAuthor(a);
        populateProfileForm(a);

        if (rawRedirect) {
          if (clientId) {
            const infoRes = await fetch(
              `/api/auth/authorize?client_id=${encodeURIComponent(clientId)}`,
              { credentials: "include" },
            );
            if (infoRes.ok) {
              const infoData = await infoRes.json();
              if (infoData?.app?.requires_token) {
                window.location.href = `/?${params.toString()}`;
                return;
              }
            }
          }

          const authRes = await fetch("/api/auth/authorize", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
              redirect: rawRedirect,
              client_id: clientId,
              response_type: responseType,
              code_challenge: codeChallenge,
              code_challenge_method: codeChallengeMethod,
            }),
          });
          if (authRes.ok) {
            const authData = await authRes.json();
            if (authData.redirectUrl && authData.redirectUrl !== "/status") {
              window.location.href = authData.redirectUrl;
              return;
            }
          }
          if (safeRedirect && safeRedirect !== window.location.href) {
            window.location.href = safeRedirect;
            return;
          }
        }

        await Promise.all([loadApps(), loadSessions()]);
      } catch {
        setIsLoggedIn(false);
      } finally {
        setLoading(false);
      }
    }

    loadSession();
  }, [loadApps, loadSessions, populateProfileForm]);

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(label);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === label ? null : prev));
      }, 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg(null);

    try {
      const profilePayload: Record<string, unknown> = {
        name: editName,
        username: editUsername,
        title: editTitle,
        bio: editBio,
        location: editLocation,
        lang: editLang,
        image_url: editImageUrl,
        external_link: editExternalLink,
        x_handle: editXHandle,
        github_handle: editGithubHandle,
        linkedin_handle: editLinkedinHandle,
      };
      if (editRole !== (author?.role || "reader")) {
        profilePayload.role = editRole;
      }

      const res = await fetch("/api/user/update", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(profilePayload),
      });
      const data = await res.json();
      if (!res.ok) {
        setProfileMsg({
          type: "error",
          text: data.error || "Could not update profile.",
        });
      } else {
        const updated = data.author as AuthorProfile;
        setAuthor(updated);
        setAvatarFailed(false);
        populateProfileForm(updated);
        setProfileMsg({
          type: "success",
          text: "Your profile and account data have been saved.",
        });
      }
    } catch {
      setProfileMsg({ type: "error", text: "Network error while saving profile." });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const allowedTypes = new Set([
      "image/png",
      "image/jpeg",
      "image/jpg",
      "image/webp",
      "image/gif",
      "image/avif",
    ]);
    if (file.type && !allowedTypes.has(file.type.toLowerCase())) {
      setProfileMsg({
        type: "error",
        text: "Please select a PNG, JPG, WebP, GIF, or AVIF image.",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setProfileMsg({
        type: "error",
        text: "Profile photo must be 5 MB or smaller.",
      });
      return;
    }

    setAvatarUploading(true);
    setProfileMsg(null);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/user/avatar", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        author?: AuthorProfile;
        asset?: { url?: string };
      };
      if (!res.ok) {
        setProfileMsg({
          type: "error",
          text:
            data.error ||
            `Could not upload profile photo (HTTP ${res.status}).`,
        });
        return;
      }

      const updated = data.author as AuthorProfile;
      setAuthor(updated);
      setAvatarFailed(false);
      setEditImageUrl(updated?.image_ref?.url || updated?.image_url || data.asset?.url || "");
      setProfileMsg({
        type: "success",
        text: "Profile photo uploaded and linked to your account.",
      });
    } catch {
      setProfileMsg({
        type: "error",
        text: "Network error while uploading profile photo.",
      });
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleAvatarRemove = async () => {
    setAvatarRemoving(true);
    setProfileMsg(null);
    try {
      const res = await fetch("/api/user/avatar", {
        method: "DELETE",
        credentials: "include",
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        author?: AuthorProfile;
      };
      if (!res.ok) {
        setProfileMsg({
          type: "error",
          text:
            data.error ||
            `Could not remove profile photo (HTTP ${res.status}).`,
        });
        return;
      }
      const updated = data.author as AuthorProfile;
      setAuthor(updated);
      setAvatarFailed(false);
      setEditImageUrl("");
      setProfileMsg({
        type: "success",
        text: "Profile photo removed.",
      });
    } catch {
      setProfileMsg({
        type: "error",
        text: "Network error removing profile photo.",
      });
    } finally {
      setAvatarRemoving(false);
    }
  };

  const openNewAppForm = () => {
    setEditingAppId(null);
    setAppName("");
    setAppDescription("");
    setAppUrl("");
    setOriginList([]);
    setOriginInput("");
    setOriginError(null);
    setAppRedirectUris("");
    setAppScopes(["profile:basic", "profile:email"]);
    setAppMsg(null);
    setAppFormOpen(true);
  };

  const openEditAppForm = (app: ConnectedApp) => {
    setEditingAppId(app.id);
    setAppName(app.name);
    setAppDescription(app.description || "");
    setAppUrl(app.app_url);
    setOriginList(app.allowed_origins || []);
    setOriginInput("");
    setOriginError(null);
    setAppRedirectUris((app.redirect_uris || []).join("\n"));
    setAppScopes(app.allowed_scopes);
    setAppMsg(null);
    setAppFormOpen(true);
  };

  const handleAddOrigin = () => {
    const trimmed = originInput.trim();
    if (!trimmed) return;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        setOriginError("Origin URL must start with http:// or https://.");
        return;
      }
      if (!originList.includes(parsed.origin)) {
        setOriginList((prev) => [...prev, parsed.origin]);
      }
      setOriginInput("");
      setOriginError(null);
    } catch {
      setOriginError("Enter a valid origin URL, e.g. https://portal.example.com");
    }
  };

  const handleRemoveOrigin = (originToRemove: string) => {
    setOriginList((prev) => prev.filter((o) => o !== originToRemove));
  };

  const toggleScope = (scopeId: string) => {
    setAppScopes((prev) =>
      prev.includes(scopeId)
        ? prev.filter((s) => s !== scopeId)
        : [...prev, scopeId],
    );
  };

  const handleSaveApp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAppSaving(true);
    setAppMsg(null);
    setOriginError(null);

    const nextOrigins = [...originList];
    const pendingOrigin = originInput.trim();
    if (pendingOrigin) {
      try {
        const parsed = new URL(pendingOrigin);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") {
          if (!nextOrigins.includes(parsed.origin)) {
            nextOrigins.push(parsed.origin);
          }
          setOriginInput("");
        } else {
          setOriginError("Origin URL must start with http:// or https://.");
          setAppSaving(false);
          return;
        }
      } catch {
        setOriginError("Enter a valid origin URL or clear the pending input.");
        setAppSaving(false);
        return;
      }
    }

    if (nextOrigins.length === 0 && appUrl.trim()) {
      try {
        const parsedApp = new URL(appUrl.trim());
        if (parsedApp.protocol === "http:" || parsedApp.protocol === "https:") {
          nextOrigins.push(parsedApp.origin);
        }
      } catch {
        // handled by API validation
      }
    }

    try {
      const endpoint = editingAppId ? `/api/apps/${editingAppId}` : "/api/apps";
      const method = editingAppId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: appName,
          description: appDescription,
          app_url: appUrl,
          allowed_origins: nextOrigins,
          redirect_uris: appRedirectUris,
          allowed_scopes: appScopes.length > 0 ? appScopes : ["profile:basic"],
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setAppMsg({
          type: "error",
          text: data.error || "Failed to save application configuration.",
        });
        setAppSaving(false);
        return;
      }

      if (data.clientSecret && data.app) {
        setRevealedSecret({
          appName: data.app.name,
          clientId: data.app.client_id,
          clientSecret: data.clientSecret,
        });
      }

      setAppFormOpen(false);
      setEditingAppId(null);
      setAppMsg({
        type: "success",
        text: editingAppId
          ? "Application configuration and origins updated."
          : "Application configured and client credentials issued.",
      });
      await loadApps();
    } catch {
      setAppMsg({ type: "error", text: "Network error saving app." });
    } finally {
      setAppSaving(false);
    }
  };

  const handleRotateSecret = async (app: ConnectedApp) => {
    setAppMsg(null);
    try {
      const res = await fetch(`/api/apps/${app.id}/rotate-secret`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        setAppMsg({ type: "error", text: data.error || "Could not rotate secret." });
        return;
      }
      setRevealedSecret({
        appName: app.name,
        clientId: data.app?.client_id || app.client_id || "",
        clientSecret: data.clientSecret,
      });
      setAppMsg({ type: "success", text: `New client token generated for ${app.name}.` });
      await loadApps();
    } catch {
      setAppMsg({ type: "error", text: "Failed to rotate secret." });
    }
  };

  const handleToggleAppActive = async (app: ConnectedApp) => {
    setAppMsg(null);
    try {
      const res = await fetch(`/api/apps/${app.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ is_active: !app.is_active }),
      });
      if (res.ok) {
        await loadApps();
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteApp = async (id: string) => {
    setAppMsg(null);
    try {
      const res = await fetch(`/api/apps/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        setConfirmDeleteId(null);
        setAppMsg({ type: "success", text: "Application removed." });
        await loadApps();
      } else {
        const data = await res.json();
        setAppMsg({ type: "error", text: data.error || "Failed to delete app." });
      }
    } catch {
      setAppMsg({ type: "error", text: "Network error deleting app." });
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);

    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: "error", text: "Passwords do not match." });
      return;
    }

    const strengthError = validatePasswordStrength(newPassword);
    if (strengthError) {
      setPasswordMsg({ type: "error", text: strengthError });
      return;
    }

    setPasswordSaving(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasswordMsg({
          type: "error",
          text: data.error || "Could not update password.",
        });
      } else {
        setNewPassword("");
        setConfirmPassword("");
        setPasswordMsg({
          type: "success",
          text: "Your password has been updated and all other sessions have been signed out.",
        });
        await loadSessions();
      }
    } catch {
      setPasswordMsg({ type: "error", text: "Network error updating password." });
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    setSessionMsg(null);
    setRevokingId(sessionId);
    try {
      const res = await fetch(`/api/user/sessions/${encodeURIComponent(sessionId)}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        setSessionMsg({
          type: "error",
          text: data.error || "Could not revoke session.",
        });
        return;
      }
      if (data.signedOutCurrent) {
        setIsLoggedIn(false);
        window.location.assign("/");
        return;
      }
      setSessionMsg({
        type: "success",
        text: "Device session has been signed out.",
      });
      await loadSessions();
    } catch {
      setSessionMsg({
        type: "error",
        text: "Network error revoking session.",
      });
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeOtherSessions = async () => {
    setSessionMsg(null);
    setRevokingOthers(true);
    try {
      const res = await fetch("/api/user/sessions/revoke-others", {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) {
        setSessionMsg({
          type: "error",
          text: data.error || "Could not sign out other devices.",
        });
        return;
      }
      setSessionMsg({
        type: "success",
        text: data.message || "All other sessions have been signed out.",
      });
      await loadSessions();
    } catch {
      setSessionMsg({
        type: "error",
        text: "Network error signing out other devices.",
      });
    } finally {
      setRevokingOthers(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
      setIsLoggedIn(false);
      window.location.href = "/";
    } catch {
      setLoggingOut(false);
    }
  };

  const isAdmin =
    Boolean(author?.is_admin) ||
    author?.role?.trim().toLowerCase() === "admin" ||
    appsIsAdmin;
  const effectiveTab: ConsoleTab = !isAdmin && activeTab === "apps" ? "overview" : activeTab;

  const filteredApps = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    if (!q) return apps;
    return apps.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        (a.client_id || "").toLowerCase().includes(q) ||
        a.app_url.toLowerCase().includes(q) ||
        (a.allowed_origins || []).some((o) => o.toLowerCase().includes(q)),
    );
  }, [apps, appSearch]);

  const activeEcosystemApps = useMemo(
    () => apps.filter((a) => a.is_active),
    [apps],
  );

  const tokenOptionalCount = useMemo(
    () => apps.filter((a) => a.requires_token === false).length,
    [apps],
  );

  const tokenRequiredCount = useMemo(
    () => apps.filter((a) => a.requires_token !== false).length,
    [apps],
  );

  const scopeLabelMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of scopesCatalog) m.set(s.id, s.label);
    return m;
  }, [scopesCatalog]);

  const authBaseUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_BASE_URL || "https://auth.techinika.com";

  if (loading) return <Loading />;
  if (!isLoggedIn) return <IfNoAccess redirect={redirectParam} />;

  const displayEmail = author?.email || authUser?.email || "—";
  const displayName = author?.name || author?.username || displayEmail;
  const profilePicUrl = sanitizeExternalUrl(
    author?.image_ref?.url || author?.image_url,
  );
  const initials = getInitials(author?.name, displayEmail);
  const passwordStrength = newPassword
    ? validatePasswordStrength(newPassword) || "Strong password."
    : "";

  const navTabs: Array<{
    id: ConsoleTab;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  }> = [
    { id: "overview", label: "Overview", shortLabel: "Home", icon: LayoutGrid },
    { id: "profile", label: "Profile & Data", shortLabel: "Profile", icon: User },
    ...(isAdmin
      ? [{ id: "apps" as ConsoleTab, label: "Apps & Keys", shortLabel: "Apps", icon: Blocks }]
      : []),
    { id: "security", label: "Security", shortLabel: "Security", icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Logo
        isAdmin={isAdmin}
        activeTab={effectiveTab}
        onTabChange={setActiveTab}
        isAuthenticated
        onLogout={handleLogout}
        loggingOut={loggingOut}
      />

      <div className="flex-1 max-w-6xl w-full mx-auto flex">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex w-60 shrink-0 flex-col justify-between py-6 pr-6 pl-4 sm:pl-6">
          <nav className="space-y-1">
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = effectiveTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? "bg-white text-blue-600 border border-slate-200"
                      : "text-slate-600 hover:text-slate-900 hover:bg-white/60 border border-transparent"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="pt-6 border-t border-slate-200 space-y-3">
            <Link
              href="/docs"
              className="w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-200 transition-colors"
            >
              <FileText className="h-4 w-4 shrink-0" />
              <span>API Docs</span>
            </Link>
            <div>
              <div className="text-xs font-medium text-slate-900 truncate">
                {displayName}
              </div>
              <div className="text-xs text-slate-500 truncate mt-0.5">
                {displayEmail}
              </div>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 py-6 pb-24 md:pb-12">
          {/* OVERVIEW TAB */}
          {effectiveTab === "overview" && (
            <div className="space-y-6">
              {/* Identity Header Card */}
              <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div className="flex items-center gap-4 min-w-0">
                    {profilePicUrl && !avatarFailed ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={profilePicUrl}
                        alt={displayName}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarFailed(true)}
                        className="w-16 h-16 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-blue-600 text-white font-bold text-lg flex items-center justify-center shrink-0">
                        {initials}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h1 className="text-xl sm:text-2xl font-bold text-slate-900 truncate">
                        {displayName}
                      </h1>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-slate-600 mt-1">
                        {author?.username && <span>@{author.username}</span>}
                        {author?.username && <span aria-hidden="true">·</span>}
                        <span className="truncate">{displayEmail}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{author?.role || "reader"}</span>
                        {isAdmin && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-blue-700 font-medium">Admin</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveTab("profile")}
                      className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors whitespace-nowrap"
                    >
                      Manage Data
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("apps");
                          openNewAppForm();
                        }}
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition-colors whitespace-nowrap"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Configure App</span>
                      </button>
                    )}
                  </div>
                </div>

                {(author?.title || author?.bio) && (
                  <div className="mt-5 pt-4 border-t border-slate-100 text-sm text-slate-600 space-y-1">
                    {author.title && (
                      <p className="font-medium text-slate-800">{author.title}</p>
                    )}
                    {author.bio && <p className="leading-relaxed">{author.bio}</p>}
                  </div>
                )}
              </section>

              {/* Admin Connected Apps & API Keys Summary */}
              {isAdmin && (
                <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <KeyRound className="h-4 w-4 text-blue-600 shrink-0" />
                      <h2 className="text-base font-bold text-slate-900">
                        Connected Apps &amp; API Keys
                      </h2>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1">
                      {apps.length} configured · {tokenOptionalCount} on techinika.com
                      (token optional) · {tokenRequiredCount} external (token required)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("apps")}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Blocks className="h-4 w-4 text-blue-600" />
                    <span>Manage Origins &amp; Tokens</span>
                  </button>
                </section>
              )}

              {/* Apps Using Techinika Auth */}
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Apps Using Techinika Auth
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                      Services authenticated with your Techinika account.
                    </p>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setActiveTab("apps")}
                      className="min-h-[40px] text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
                    >
                      Apps &amp; API keys
                    </button>
                  )}
                </div>

                {appsLoading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="h-40 rounded-2xl border border-slate-200 bg-slate-100"
                      />
                    ))}
                  </div>
                ) : activeEcosystemApps.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
                    <p className="text-sm text-slate-600 mb-4">
                      No active apps are configured yet.
                    </p>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("apps");
                          openNewAppForm();
                        }}
                        className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Configure First App</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {activeEcosystemApps.map((app) => {
                      const safeAppHref = sanitizeExternalUrl(app.app_url);
                      return (
                        <div
                          key={app.id}
                          className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-base font-semibold text-slate-900">
                                {app.name}
                              </h3>
                              <span className="text-xs font-mono text-slate-500 truncate max-w-[140px]">
                                {getHostname(app.app_url)}
                              </span>
                            </div>
                            {app.description && (
                              <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                                {app.description}
                              </p>
                            )}
                            <p className="text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100">
                              Access:{" "}
                              {app.allowed_scopes
                                .map((s) => scopeLabelMap.get(s) || s)
                                .join(" · ")}
                            </p>
                          </div>

                          {safeAppHref && (
                            <a
                              href={safeAppHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-sm font-medium text-slate-800 transition-colors"
                            >
                              <span>Open App</span>
                              <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* PROFILE & DATA TAB */}
          {effectiveTab === "profile" && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8">
              <div className="mb-6 pb-4 border-b border-slate-200">
                <h1 className="text-xl font-bold text-slate-900">
                  Manage User Data
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Update the identity and profile details stored in your Techinika account.
                </p>
              </div>

              {profileMsg && (
                <div
                  className={`mb-6 p-3.5 rounded-lg border text-sm font-medium flex items-center gap-2 ${
                    profileMsg.type === "success"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-red-50 border-red-200 text-red-700"
                  }`}
                  role="alert"
                >
                  {profileMsg.type === "success" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{profileMsg.text}</span>
                </div>
              )}

              <form onSubmit={handleProfileSave} className="space-y-6">
                {/* Profile Photo Upload */}
                <div className="p-4 sm:p-5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    {profilePicUrl && !avatarFailed ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={profilePicUrl}
                        alt={displayName}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarFailed(true)}
                        className="w-16 h-16 rounded-full object-cover border border-slate-200 shrink-0 bg-white"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-blue-600 text-white font-bold text-lg flex items-center justify-center shrink-0">
                        {initials}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        Profile Photo
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        Upload a PNG, JPG, WebP, GIF, or AVIF image up to 5 MB.
                      </p>
                      {author?.image_ref?.id && (
                        <div className="text-[11px] font-mono text-slate-500 mt-1 truncate">
                          Linked asset: {author.image_ref.id}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <input
                      ref={avatarInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                      onChange={handleAvatarUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={avatarUploading || avatarRemoving}
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-800 transition-colors disabled:opacity-60 whitespace-nowrap"
                    >
                      <Upload className="h-4 w-4 text-blue-600" />
                      <span>{avatarUploading ? "Uploading..." : "Upload Photo"}</span>
                    </button>
                    {profilePicUrl && (
                      <button
                        type="button"
                        onClick={handleAvatarRemove}
                        disabled={avatarUploading || avatarRemoving}
                        className="min-h-[44px] px-3.5 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs sm:text-sm font-medium transition-colors disabled:opacity-60 whitespace-nowrap"
                      >
                        {avatarRemoving ? "Removing..." : "Remove"}
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Username
                    </label>
                    <input
                      type="text"
                      value={editUsername}
                      onChange={(e) => setEditUsername(e.target.value)}
                      placeholder="username"
                      className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Account Email
                    </label>
                    <input
                      type="email"
                      value={displayEmail}
                      disabled
                      className="w-full min-h-[44px] px-3.5 py-2 border border-slate-200 bg-slate-50 text-slate-500 rounded-lg text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Language
                    </label>
                    <input
                      type="text"
                      value={editLang}
                      onChange={(e) => setEditLang(e.target.value)}
                      placeholder="en"
                      className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Headline / Title
                    </label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="Software Engineer"
                      className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Location
                    </label>
                    <input
                      type="text"
                      value={editLocation}
                      onChange={(e) => setEditLocation(e.target.value)}
                      placeholder="Kigali, Rwanda"
                      className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Bio
                  </label>
                  <textarea
                    rows={3}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    className="w-full p-3.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Avatar Image URL
                    </label>
                    <input
                      type="url"
                      value={editImageUrl}
                      onChange={(e) => setEditImageUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Website / Portfolio URL
                    </label>
                    <input
                      type="url"
                      value={editExternalLink}
                      onChange={(e) => setEditExternalLink(e.target.value)}
                      placeholder="https://..."
                      className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      X Handle
                    </label>
                    <input
                      type="text"
                      value={editXHandle}
                      onChange={(e) => setEditXHandle(e.target.value)}
                      placeholder="handle"
                      className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      GitHub Handle
                    </label>
                    <input
                      type="text"
                      value={editGithubHandle}
                      onChange={(e) => setEditGithubHandle(e.target.value)}
                      placeholder="username"
                      className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      LinkedIn Profile URL
                    </label>
                    <input
                      type="url"
                      value={editLinkedinHandle}
                      onChange={(e) => setEditLinkedinHandle(e.target.value)}
                      placeholder="https://linkedin.com/in/..."
                      className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200">
                  <label className="block text-sm font-medium text-slate-700 mb-3">
                    Account Role
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {ROLES.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setEditRole(r.id)}
                        className={`min-h-[44px] p-3.5 rounded-xl border text-left transition-colors ${
                          editRole === r.id
                            ? "border-blue-600 bg-blue-50/60"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="text-sm font-semibold text-slate-900">
                          {r.title}
                        </div>
                        <div className="text-xs text-slate-600 mt-1">
                          {r.description}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="min-h-[44px] px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition-colors disabled:opacity-60"
                  >
                    {profileSaving ? "Saving..." : "Save Profile Changes"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      populateProfileForm(author);
                      setProfileMsg(null);
                    }}
                    className="min-h-[44px] px-5 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors"
                  >
                    Reset
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* CONNECTED APPS & API KEYS MANAGEMENT TAB (ADMIN ONLY) */}
          {isAdmin && effectiveTab === "apps" && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">
                    Connected Apps &amp; API Keys
                  </h1>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Configure authorized origin URLs, manage client tokens, and control permitted data scopes.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    href="/docs"
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 transition-colors whitespace-nowrap"
                  >
                    <FileText className="h-4 w-4 text-blue-600" />
                    <span>API Docs</span>
                  </Link>
                  {!appFormOpen && (
                    <button
                      type="button"
                      onClick={openNewAppForm}
                      className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition-colors whitespace-nowrap"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Configure New App</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Domain & Token Policy Notice */}
              <section className="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 sm:p-5 text-sm text-slate-800 space-y-1.5">
                <div className="font-semibold text-slate-900">
                  Domain &amp; Client Token Policy
                </div>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  Apps hosted on <code className="font-mono text-slate-900">techinika.com</code> or
                  any <code className="font-mono text-slate-900">*.techinika.com</code> subdomain do
                  not require client tokens or API keys—browser SSO cookies and trusted redirects work
                  automatically, though issuing a Client ID and Token adds scoped data filtering and
                  server verification. External domains must configure authorized origin URLs and
                  authenticate with a Client Token.
                </p>
              </section>

              {appMsg && (
                <div
                  className={`p-3.5 rounded-lg border text-sm font-medium flex items-center gap-2 ${
                    appMsg.type === "success"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-red-50 border-red-200 text-red-700"
                  }`}
                  role="alert"
                >
                  {appMsg.type === "success" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{appMsg.text}</span>
                </div>
              )}

              {/* One-Time Client Token Reveal */}
              {revealedSecret && (
                <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="text-base font-bold">
                        Client Credentials for {revealedSecret.appName}
                      </h2>
                      <p className="text-xs text-slate-300 mt-1">
                        Copy your Client Token now. For security, the full token is only shown once.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRevealedSecret(null)}
                      className="min-h-[40px] px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white border border-slate-700 rounded-lg"
                    >
                      Dismiss
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="bg-slate-800 rounded-xl p-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-400">Client ID</div>
                        <div className="font-mono text-xs truncate mt-0.5">
                          {revealedSecret.clientId}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy("new-cid", revealedSecret.clientId)
                        }
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-slate-700 hover:bg-slate-600 shrink-0"
                        title="Copy Client ID"
                      >
                        {copiedKey === "new-cid" ? (
                          <Check className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>

                    <div className="bg-slate-800 rounded-xl p-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-400">Client Token</div>
                        <div className="font-mono text-xs truncate mt-0.5">
                          {revealedSecret.clientSecret}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy("new-sec", revealedSecret.clientSecret)
                        }
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-slate-700 hover:bg-slate-600 shrink-0"
                        title="Copy Client Token"
                      >
                        {copiedKey === "new-sec" ? (
                          <Check className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Create / Edit App Form */}
              {appFormOpen && (
                <form
                  onSubmit={handleSaveApp}
                  className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5"
                >
                  <div className="pb-3 border-b border-slate-200">
                    <h2 className="text-lg font-bold text-slate-900">
                      {editingAppId ? "Update Connected Application" : "Configure New App"}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                      Register authorized origin URLs, redirect targets, and permitted user data fields.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">
                        App Name
                      </label>
                      <input
                        type="text"
                        required
                        value={appName}
                        onChange={(e) => setAppName(e.target.value)}
                        placeholder="Companies Portal"
                        className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1.5">
                        App URL
                      </label>
                      <input
                        type="url"
                        required
                        value={appUrl}
                        onChange={(e) => setAppUrl(e.target.value)}
                        placeholder="https://techinika.com/companies/manage"
                        className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Description
                    </label>
                    <input
                      type="text"
                      value={appDescription}
                      onChange={(e) => setAppDescription(e.target.value)}
                      placeholder="Short summary shown to users when signing in."
                      className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>

                  {/* Interactive Authorized Origin URLs Manager */}
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-slate-700">
                        Authorized Origin URLs
                      </label>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Add each browser origin allowed to query session state. Origins on{" "}
                        <code className="font-mono">techinika.com</code> do not require client tokens.
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={originInput}
                        onChange={(e) => {
                          setOriginInput(e.target.value);
                          if (originError) setOriginError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddOrigin();
                          }
                        }}
                        placeholder="https://portal.example.com"
                        className="flex-1 min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                      <button
                        type="button"
                        onClick={handleAddOrigin}
                        className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-sm font-semibold text-slate-800 whitespace-nowrap"
                      >
                        Add Origin
                      </button>
                    </div>

                    {originError && (
                      <p className="text-xs font-medium text-red-600">{originError}</p>
                    )}

                    {originList.length > 0 && (
                      <ul className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-slate-50/50">
                        {originList.map((origin) => {
                          const isTechinika = isTechinikaDomainOrigin(origin);
                          return (
                            <li
                              key={origin}
                              className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                            >
                              <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <code className="font-mono text-slate-900 break-all">
                                  {origin}
                                </code>
                                <span className="text-slate-400" aria-hidden="true">
                                  ·
                                </span>
                                <span
                                  className={
                                    isTechinika
                                      ? "font-medium text-emerald-700"
                                      : "font-medium text-amber-700"
                                  }
                                >
                                  {isTechinika
                                    ? "techinika.com (Token optional)"
                                    : "External origin (Token required)"}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveOrigin(origin)}
                                className="min-h-[36px] px-2.5 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg shrink-0"
                              >
                                Remove
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Allowed Redirect URIs (one per line)
                    </label>
                    <textarea
                      rows={3}
                      value={appRedirectUris}
                      onChange={(e) => setAppRedirectUris(e.target.value)}
                      placeholder={"https://techinika.com/companies/manage\nhttps://portal.example.com/auth/callback"}
                      className="w-full p-3 border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                      Permitted User Data Scopes
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {scopesCatalog.map((scope) => {
                        const checked = appScopes.includes(scope.id);
                        return (
                          <label
                            key={scope.id}
                            className={`min-h-[44px] p-3 rounded-xl border cursor-pointer flex items-start gap-3 transition-colors ${
                              checked
                                ? "border-blue-600 bg-blue-50/50"
                                : "border-slate-200 hover:border-slate-300"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleScope(scope.id)}
                              className="mt-1 h-4 w-4 accent-blue-600 shrink-0"
                            />
                            <div>
                              <div className="text-sm font-medium text-slate-900">
                                {scope.label}{" "}
                                <span className="font-mono text-xs text-slate-500">
                                  ({scope.id})
                                </span>
                              </div>
                              <div className="text-xs text-slate-600 mt-0.5">
                                {scope.description}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    <button
                      type="submit"
                      disabled={appSaving}
                      className="min-h-[44px] px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition-colors disabled:opacity-60"
                    >
                      {appSaving
                        ? "Saving..."
                        : editingAppId
                          ? "Save App Settings"
                          : "Create App & Issue Credentials"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAppFormOpen(false);
                        setEditingAppId(null);
                      }}
                      className="min-h-[44px] px-5 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* Search Bar */}
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={appSearch}
                  onChange={(e) => setAppSearch(e.target.value)}
                  placeholder="Filter apps by name, client ID, or authorized origin..."
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              {/* Client Tokens & API Keys Registry */}
              {filteredApps.length > 0 && (
                <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200">
                    <h2 className="text-base font-bold text-slate-900">
                      Client Tokens &amp; API Keys
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Copy client IDs or generate a new client token for any connected application.
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Application</th>
                          <th className="px-4 py-3 font-semibold">Token Policy</th>
                          <th className="px-4 py-3 font-semibold">Client ID</th>
                          <th className="px-4 py-3 font-semibold">Client Token</th>
                          <th className="px-4 py-3 font-semibold">Last Used</th>
                          <th className="px-4 py-3 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredApps.map((app) => {
                          const cid = app.client_id || "—";
                          const tokenRequired = app.requires_token !== false;
                          return (
                            <tr key={`key-${app.id}`} className="hover:bg-slate-50/70">
                              <td className="px-4 py-3 whitespace-nowrap">
                                <div className="font-semibold text-slate-900">
                                  {app.name}
                                </div>
                                <div className="font-mono text-[11px] text-slate-500">
                                  {getHostname(app.app_url)}
                                </div>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <span
                                  className={
                                    tokenRequired
                                      ? "font-medium text-amber-700"
                                      : "font-medium text-emerald-700"
                                  }
                                >
                                  {tokenRequired
                                    ? "Required (External)"
                                    : "Optional (techinika.com)"}
                                </span>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <div className="flex items-center gap-1.5">
                                  <code className="font-mono text-slate-800">{cid}</code>
                                  {app.client_id && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleCopy(`tbl-${app.id}`, app.client_id || "")
                                      }
                                      className="p-1.5 text-slate-500 hover:text-slate-900"
                                      title="Copy Client ID"
                                    >
                                      {copiedKey === `tbl-${app.id}` ? (
                                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                                      ) : (
                                        <Copy className="h-3.5 w-3.5" />
                                      )}
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap font-mono text-slate-600">
                                {app.client_secret_prefix || "tka_sec_..."}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                                {formatRelativeTime(app.last_used_at, "Never")}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-right">
                                <button
                                  type="button"
                                  onClick={() => handleRotateSecret(app)}
                                  className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                                >
                                  <RotateCw className="h-3 w-3" />
                                  <span>Rotate Key</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* Apps Detail Cards */}
              <div className="space-y-4">
                {filteredApps.map((app) => {
                  const isIntegrationOpen = expandedIntegrationId === app.id;
                  const origins = app.allowed_origins || [];
                  const redirectUris = app.redirect_uris || [];
                  const primaryRedirect =
                    redirectUris[0] || app.app_url || "https://techinika.com";
                  const clientId = app.client_id || "";
                  const tokenRequired = app.requires_token !== false;
                  const loginUrlExample = clientId
                    ? `${authBaseUrl}/?client_id=${encodeURIComponent(
                        clientId,
                      )}&redirect=${encodeURIComponent(primaryRedirect)}`
                    : `${authBaseUrl}/?redirect=${encodeURIComponent(primaryRedirect)}`;
                  const domainOnlyLoginExample = `${authBaseUrl}/?redirect=${encodeURIComponent(
                    primaryRedirect,
                  )}`;
                  const codeFlowExample = `${loginUrlExample}&response_type=code`;

                  return (
                    <div
                      key={app.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-slate-900">
                              {app.name}
                            </h3>
                            <span className="text-xs text-slate-400" aria-hidden="true">
                              ·
                            </span>
                            <span
                              className={`text-xs font-medium ${
                                app.is_active ? "text-emerald-700" : "text-amber-700"
                              }`}
                            >
                              {app.is_active ? "Active" : "Paused"}
                            </span>
                            <span className="text-xs text-slate-400" aria-hidden="true">
                              ·
                            </span>
                            <span
                              className={`text-xs font-medium ${
                                tokenRequired ? "text-amber-700" : "text-emerald-700"
                              }`}
                            >
                              {tokenRequired
                                ? "Token required"
                                : "techinika.com (Token optional)"}
                            </span>
                          </div>
                          {app.description && (
                            <p className="text-sm text-slate-600 mt-1">
                              {app.description}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedIntegrationId(
                                isIntegrationOpen ? null : app.id,
                              )
                            }
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                          >
                            <Code2 className="h-3.5 w-3.5" />
                            <span>{isIntegrationOpen ? "Hide Guide" : "Integrate"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditAppForm(app)}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Edit Origins &amp; App</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRotateSecret(app)}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                            <span>Rotate Key</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleAppActive(app)}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                          >
                            {app.is_active ? "Pause" : "Enable"}
                          </button>
                          {confirmDeleteId === app.id ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteApp(app.id)}
                              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-semibold text-white"
                            >
                              Confirm Delete
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(app.id)}
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                              title="Delete app"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100 text-xs">
                        <div>
                          <div className="text-slate-500 mb-1">Client ID &amp; Token</div>
                          <div className="flex items-center gap-2">
                            <code className="font-mono text-slate-900 truncate">
                              {clientId || "—"}
                            </code>
                            {clientId && (
                              <button
                                type="button"
                                onClick={() => handleCopy(app.id, clientId)}
                                className="text-slate-500 hover:text-slate-900 shrink-0 p-1"
                                title="Copy Client ID"
                              >
                                {copiedKey === app.id ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500 mt-1">
                            Token: {app.client_secret_prefix || "tka_sec_..."}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1">
                            Last used: {formatRelativeTime(app.last_used_at, "Never")}
                          </div>
                        </div>

                        <div>
                          <div className="text-slate-500 mb-1">Authorized Origins</div>
                          <div className="font-mono text-slate-800 break-all space-y-0.5">
                            {origins.length > 0 ? (
                              origins.map((o) => <div key={o}>{o}</div>)
                            ) : (
                              <span>—</span>
                            )}
                          </div>
                        </div>

                        <div>
                          <div className="text-slate-500 mb-1">Permitted Data</div>
                          <div className="text-slate-800">
                            {app.allowed_scopes
                              .map((s) => scopeLabelMap.get(s) || s)
                              .join(" · ")}
                          </div>
                        </div>
                      </div>

                      {isIntegrationOpen && (
                        <div className="pt-4 border-t border-slate-200 space-y-3 text-xs">
                          {!tokenRequired && (
                            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 space-y-2">
                              <div className="font-semibold text-emerald-900">
                                Zero-Token Integration (techinika.com Domain SSO)
                              </div>
                              <p className="text-emerald-800">
                                Because this app runs on <code className="font-mono">techinika.com</code>,
                                you can redirect directly and fetch session data without passing a{" "}
                                <code className="font-mono">client_id</code> or secret token:
                              </p>
                              <pre className="bg-slate-900 text-slate-100 rounded-lg p-3 font-mono overflow-x-auto leading-relaxed">
{`// Redirect URL (no client_id needed)
${domainOnlyLoginExample}

// Browser session check
const res = await fetch("${authBaseUrl}/api/apps/userinfo", {
  credentials: "include",
});`}
                              </pre>
                            </div>
                          )}

                          <div>
                            <div className="font-semibold text-slate-800 mb-1">
                              1. Redirect Users to Sign In (with Scoped Client ID)
                            </div>
                            <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                              <code className="font-mono text-slate-800 break-all">
                                {loginUrlExample}
                              </code>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopy(`${app.id}-login`, loginUrlExample)
                                }
                                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded border border-slate-200 bg-white shrink-0"
                                title="Copy URL"
                              >
                                {copiedKey === `${app.id}-login` ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          <div>
                            <div className="font-semibold text-slate-800 mb-1">
                              2. Browser Session Check (Authorized CORS Origins)
                            </div>
                            <pre className="bg-slate-900 text-slate-100 rounded-lg p-3 font-mono overflow-x-auto leading-relaxed">
{`const res = await fetch("${authBaseUrl}/api/apps/userinfo?client_id=${clientId}", {
  credentials: "include",
});
const { authenticated, user } = await res.json();`}
                            </pre>
                          </div>

                          <div>
                            <div className="font-semibold text-slate-800 mb-1">
                              3. Backend Code Exchange (Client Token Auth)
                            </div>
                            <p className="text-slate-600 mb-1.5">
                              Redirect with{" "}
                              <code className="font-mono text-slate-800">
                                {codeFlowExample}
                              </code>{" "}
                              and exchange the returned <code className="font-mono">code</code>:
                            </p>
                            <pre className="bg-slate-900 text-slate-100 rounded-lg p-3 font-mono overflow-x-auto leading-relaxed">
{`await fetch("${authBaseUrl}/api/apps/token", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    client_id: "${clientId}",
    client_secret: process.env.TECHINIKA_CLIENT_SECRET,
    code,
  }),
});`}
                            </pre>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECURITY TAB */}
          {effectiveTab === "security" && (
            <div className="space-y-6">
              <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
                <h1 className="text-xl font-bold text-slate-900 mb-1">
                  Account Security
                </h1>
                <p className="text-sm text-slate-600 mb-5">
                  Review your active identity session and update your password.
                </p>

                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4 border-t border-slate-200 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">Signed-in Email</dt>
                    <dd className="font-medium text-slate-900 mt-0.5">
                      {displayEmail}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Account Status</dt>
                    <dd
                      className={`font-medium mt-0.5 ${
                        author?.active === false ? "text-red-700" : "text-emerald-700"
                      }`}
                    >
                      {author?.active === false ? "Inactive" : "Active"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Email Verification</dt>
                    <dd
                      className={`font-medium mt-0.5 ${
                        authUser?.email_confirmed_at ? "text-emerald-700" : "text-amber-700"
                      }`}
                    >
                      {authUser?.email_confirmed_at ? "Verified" : "Unverified"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Auth User ID</dt>
                    <dd className="font-mono text-xs text-slate-700 mt-0.5 break-all">
                      {authUser?.id || author?.auth_user_id || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Author Profile ID</dt>
                    <dd className="font-mono text-xs text-slate-700 mt-0.5 break-all">
                      {author?.id || "—"}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Active Sessions &amp; Devices
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                      Devices and browsers currently signed in to your Techinika account.
                    </p>
                  </div>
                  {sessions.filter((s) => !s.is_current).length > 0 && (
                    <button
                      type="button"
                      onClick={handleRevokeOtherSessions}
                      disabled={revokingOthers}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      {revokingOthers ? "Signing out..." : "Sign out all other devices"}
                    </button>
                  )}
                </div>

                {sessionMsg && (
                  <div
                    className={`mb-4 p-3 rounded-lg border text-sm font-medium flex items-center gap-2 ${
                      sessionMsg.type === "success"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-red-50 border-red-200 text-red-700"
                    }`}
                    role="alert"
                  >
                    {sessionMsg.type === "success" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0" />
                    )}
                    <span>{sessionMsg.text}</span>
                  </div>
                )}

                {sessionsLoading && sessions.length === 0 ? (
                  <p className="text-sm text-slate-500">Loading active sessions...</p>
                ) : sessions.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No active device sessions found.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                    {sessions.map((session) => {
                      const DeviceIcon =
                        session.device_type === "mobile"
                          ? Smartphone
                          : session.device_type === "tablet"
                            ? Tablet
                            : session.device_type === "desktop"
                              ? Monitor
                              : Globe;
                      const metaParts = [
                        session.client_app_name,
                        session.ip_address ? `IP ${session.ip_address}` : null,
                        `Last active ${formatRelativeTime(session.last_active_at, "Just now")}`,
                      ].filter(Boolean);

                      return (
                        <li
                          key={session.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="h-9 w-9 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-600 shrink-0 mt-0.5">
                              <DeviceIcon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span className="text-sm font-semibold text-slate-900">
                                  {session.device_name}
                                </span>
                                {session.is_current && (
                                  <>
                                    <span className="text-slate-400 text-xs" aria-hidden="true">
                                      ·
                                    </span>
                                    <span className="text-xs font-semibold text-emerald-700">
                                      Current device
                                    </span>
                                  </>
                                )}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5 break-words">
                                {metaParts.join(" · ")}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleRevokeSession(session.id)}
                            disabled={revokingId === session.id}
                            className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-slate-200 hover:border-red-200 hover:bg-red-50 text-xs font-semibold text-slate-700 hover:text-red-600 transition-colors whitespace-nowrap self-start sm:self-center shrink-0 disabled:opacity-60"
                          >
                            {revokingId === session.id
                              ? "Revoking..."
                              : session.is_current
                                ? "Sign Out"
                                : "Revoke"}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
                <div className="flex items-center gap-2.5 mb-4">
                  <KeyRound className="h-5 w-5 text-blue-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    Change Password
                  </h2>
                </div>

                {passwordMsg && (
                  <div
                    className={`mb-4 p-3 rounded-lg border text-sm font-medium flex items-center gap-2 ${
                      passwordMsg.type === "success"
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                        : "bg-red-50 border-red-200 text-red-700"
                    }`}
                    role="alert"
                  >
                    {passwordMsg.type === "success" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0" />
                    )}
                    <span>{passwordMsg.text}</span>
                  </div>
                )}

                <form onSubmit={handlePasswordChange} className="space-y-4 max-w-md">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 12 characters"
                        className="w-full min-h-[44px] pl-3.5 pr-12 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-0 min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {passwordStrength && (
                      <p
                        className={`mt-1.5 text-xs font-medium ${
                          passwordStrength === "Strong password."
                            ? "text-emerald-700"
                            : "text-slate-500"
                        }`}
                      >
                        {passwordStrength}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">
                      Confirm New Password
                    </label>
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm password"
                      className="w-full min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const generated = generateStrongPassword();
                      setNewPassword(generated);
                      setConfirmPassword(generated);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[40px] text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Auto-generate strong password</span>
                  </button>

                  <div>
                    <button
                      type="submit"
                      disabled={passwordSaving}
                      className="min-h-[44px] px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition-colors disabled:opacity-60"
                    >
                      {passwordSaving ? "Updating..." : "Update Password"}
                    </button>
                  </div>
                </form>
              </section>

              <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Sign Out</h2>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                    End your current Techinika session on this device.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{loggingOut ? "Signing out..." : "Sign Out"}</span>
                </button>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar */}
      <nav
        aria-label="Account sections"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid ${
          isAdmin ? "grid-cols-4" : "grid-cols-3"
        }`}
      >
        {navTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = effectiveTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
                isActive ? "text-blue-600" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[11px] font-medium tracking-tight">
                {tab.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default StatusPage;
