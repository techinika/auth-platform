"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, Copy, ArrowRight } from "lucide-react";
import { Logo } from "../parts/Logo";

type IntegrationMode = "internal" | "external";
type ResponseTab = "success" | "failure";

interface FailureExample {
  status: number;
  label: string;
  body: string;
}

interface EndpointDoc {
  id: string;
  method: "GET" | "POST";
  path: string;
  title: string;
  summary: string;
  requestSnippet: string;
  successStatus: string;
  successBody: string;
  failures: FailureExample[];
}

const subscribeNoop = () => () => {};

const SCOPE_ROWS = [
  {
    scope: "profile:basic",
    fields: "id, name, username, title, bio, location, image_url, active",
    notes: "Default public identity profile fields.",
  },
  {
    scope: "profile:email",
    fields: "email",
    notes: "Primary verified Techinika account email address.",
  },
  {
    scope: "profile:role",
    fields: "role, is_admin",
    notes: "Role assignment (reader, manager, undecided) and admin flag.",
  },
  {
    scope: "profile:social",
    fields: "external_link, x_handle, github_handle, linkedin_handle",
    notes: "Website and social profile links.",
  },
  {
    scope: "profile:full",
    fields: "All fields above + lang, created_at",
    notes: "Complete author record for trusted internal consoles.",
  },
];

const DocsPage = () => {
  const baseUrl = useSyncExternalStore(
    subscribeNoop,
    () => window.location.origin,
    () => "https://auth.techinika.com",
  );

  const [mode, setMode] = useState<IntegrationMode>("internal");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeResponses, setActiveResponses] = useState<Record<string, ResponseTab>>({});

  const getTab = (id: string): ResponseTab => activeResponses[id] || "success";
  const setTab = (id: string, tab: ResponseTab) =>
    setActiveResponses((prev) => ({ ...prev, [id]: tab }));

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const redirectExample =
    mode === "internal"
      ? `${baseUrl}/?redirect=${encodeURIComponent("https://techinika.com/companies/manage")}`
      : `${baseUrl}/?client_id=tka_app_your_client_id&redirect=${encodeURIComponent(
          "https://app.example.com/auth/callback",
        )}&response_type=code&code_challenge=BASE64URL_SHA256_CHALLENGE&code_challenge_method=S256`;

  const endpoints: EndpointDoc[] = [
    {
      id: "userinfo",
      method: "GET",
      path: "/api/apps/userinfo",
      title: "Browser Session & Userinfo",
      summary:
        "Reads the current Techinika browser SSO session using credentials: 'include' and returns scoped user fields. Apps on *.techinika.com can omit client_id; external origins must pass client_id and be listed in Allowed Origins.",
      requestSnippet:
        mode === "internal"
          ? `const res = await fetch("${baseUrl}/api/apps/userinfo", {
  method: "GET",
  credentials: "include",
});

const data = await res.json();
if (res.ok && data.authenticated) {
  console.log("Signed in as:", data.user);
}`
          : `const res = await fetch(
  "${baseUrl}/api/apps/userinfo?client_id=tka_app_your_client_id",
  {
    method: "GET",
    credentials: "include",
  },
);

const data = await res.json();`,
      successStatus: "200 OK",
      successBody:
        mode === "internal"
          ? `{
  "authenticated": true,
  "token_required": false,
  "app": {
    "name": "Techinika Domain SSO",
    "client_id": null,
    "allowed_scopes": ["profile:basic", "profile:email"]
  },
  "user": {
    "id": "a7f92c10-...",
    "name": "Amina Uwase",
    "username": "amina",
    "email": "amina@techinika.com",
    "image_url": "https://assets.techinika.com/avatars/...",
    "active": true
  }
}`
          : `{
  "authenticated": true,
  "token_required": true,
  "app": {
    "name": "Partner Portal",
    "client_id": "tka_app_your_client_id",
    "allowed_scopes": ["profile:basic", "profile:email", "profile:role"]
  },
  "user": {
    "id": "a7f92c10-...",
    "name": "Amina Uwase",
    "username": "amina",
    "email": "amina@techinika.com",
    "role": "manager",
    "is_admin": false,
    "active": true
  }
}`,
      failures: [
        {
          status: 400,
          label: "Missing client_id from external origin",
          body: `{
  "error": "client_id is required for external origins"
}`,
        },
        {
          status: 401,
          label: "No active session or revoked/inactive user",
          body: `{
  "authenticated": false,
  "user": null
}`,
        },
        {
          status: 403,
          label: "Origin not registered for this client_id",
          body: `{
  "error": "Origin not allowed for this application"
}`,
        },
        {
          status: 404,
          label: "Unknown or paused application",
          body: `{
  "error": "Unknown or inactive application"
}`,
        },
      ],
    },
    {
      id: "token",
      method: "POST",
      path: "/api/apps/token",
      title: "Backend Authorization Code Exchange",
      summary:
        "Server-to-server endpoint to exchange a single-use authorization code (and optional PKCE code_verifier) or a Supabase access_token for scoped user profile data. Authenticate using X-Client-Id / X-Client-Secret headers, HTTP Basic auth, or JSON body credentials.",
      requestSnippet: `const res = await fetch("${baseUrl}/api/apps/token", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-Client-Id": process.env.TECHINIKA_CLIENT_ID,
    "X-Client-Secret": process.env.TECHINIKA_CLIENT_SECRET,
  },
  body: JSON.stringify({
    code,
    redirect_uri: "https://app.example.com/auth/callback",
    code_verifier: pkceCodeVerifier,
  }),
});

const data = await res.json();`,
      successStatus: "200 OK",
      successBody: `{
  "authenticated": true,
  "app": {
    "id": "app-uuid-...",
    "name": "Partner Portal",
    "client_id": "tka_app_your_client_id",
    "allowed_scopes": ["profile:basic", "profile:email"]
  },
  "user": {
    "id": "a7f92c10-...",
    "name": "Amina Uwase",
    "username": "amina",
    "email": "amina@techinika.com",
    "active": true
  }
}`,
      failures: [
        {
          status: 400,
          label: "Expired, replayed, mismatched redirect_uri, or failed PKCE verifier",
          body: `{
  "error": "Invalid or expired authorization code"
}`,
        },
        {
          status: 401,
          label: "Missing or invalid client credentials",
          body: `{
  "error": "Invalid client credentials"
}`,
        },
        {
          status: 403,
          label: "User account deactivated",
          body: `{
  "error": "Account is inactive"
}`,
        },
        {
          status: 429,
          label: "Rate limit exceeded (max 30 requests/min)",
          body: `{
  "error": "Too many requests"
}`,
        },
      ],
    },
    {
      id: "authorize",
      method: "POST",
      path: "/api/auth/authorize",
      title: "Issue Redirect / Authorization Code",
      summary:
        "Used by authenticated browser sessions to resolve a safe redirect URL or issue a short-lived single-use authorization code (response_type: 'code') bound to client_id, redirect_uri, and optional PKCE code_challenge.",
      requestSnippet: `const res = await fetch("${baseUrl}/api/auth/authorize", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  credentials: "include",
  body: JSON.stringify({
    redirect: "https://app.example.com/auth/callback",
    client_id: "tka_app_your_client_id",
    response_type: "code",
    code_challenge: base64UrlSha256Challenge,
    code_challenge_method: "S256",
  }),
});`,
      successStatus: "200 OK",
      successBody: `{
  "redirectUrl": "https://app.example.com/auth/callback?code=tka_code_9f2a..."
}`,
      failures: [
        {
          status: 400,
          label: "Unauthorized redirect URI or unsupported PKCE method",
          body: `{
  "error": "Redirect URI is not authorized for this application"
}`,
        },
        {
          status: 401,
          label: "User is not signed in",
          body: `{
  "error": "Not authenticated"
}`,
        },
        {
          status: 403,
          label: "Untrusted cross-site mutation origin",
          body: `{
  "error": "Untrusted origin"
}`,
        },
      ],
    },
    {
      id: "avatar",
      method: "POST",
      path: "/api/user/avatar",
      title: "Upload Profile Photo",
      summary:
        "Authenticated multipart upload endpoint. Validates raster image signatures (PNG, JPG, WebP, GIF, AVIF up to 5 MB), uploads to the Techinika uploads worker, inserts a record in public.assets, and links authors.image_ref.",
      requestSnippet: `const formData = new FormData();
formData.append("file", fileInput.files[0]);

const res = await fetch("${baseUrl}/api/user/avatar", {
  method: "POST",
  credentials: "include",
  body: formData,
});

const data = await res.json();`,
      successStatus: "200 OK",
      successBody: `{
  "message": "Profile photo uploaded successfully.",
  "asset": {
    "id": "9c1e3b10-...",
    "name": "avatar-a7f92c10-1765887412000-4d1a9c.png",
    "url": "https://assets.techinika.com/avatars/...",
    "type": "image",
    "views": 0,
    "author_id": "a7f92c10-...",
    "created_at": "2026-12-16T12:16:52.000Z"
  },
  "author": {
    "id": "a7f92c10-...",
    "image_url": "https://assets.techinika.com/avatars/...",
    "image_ref": {
      "id": "9c1e3b10-...",
      "url": "https://assets.techinika.com/avatars/..."
    }
  }
}`,
      failures: [
        {
          status: 400,
          label: "Missing file or unsupported image type",
          body: `{
  "error": "Unsupported image format. Please upload a PNG, JPG, WebP, GIF, or AVIF image."
}`,
        },
        {
          status: 401,
          label: "Not authenticated",
          body: `{
  "error": "Not authenticated"
}`,
        },
        {
          status: 413,
          label: "File exceeds 5 MB limit",
          body: `{
  "error": "Profile photo must be 5 MB or smaller."
}`,
        },
        {
          status: 503,
          label: "Upload worker API key not configured",
          body: `{
  "error": "Upload worker API key is not configured on the server. Set UPLOAD_WORKER_API_KEY or WORKER_API_KEY."
}`,
        },
      ],
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Logo />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
        {/* Header */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Techinika Auth Platform</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{baseUrl}</span>
          </div>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                API Integration &amp; Reference
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Connect Techinika subdomains and external applications to{" "}
                <code className="font-mono text-slate-900">auth.techinika.com</code>{" "}
                for single sign-on, authorization code exchange with PKCE, and user
                profile management.
              </p>
            </div>
            <Link
              href="/status"
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <span>Open Account Console</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        {/* Quick Start Mode Switcher */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                01. Redirect Users to Sign In
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Choose your integration type to generate the sign-in redirect URL.
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setMode("internal")}
                className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  mode === "internal"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                techinika.com App (Token Optional)
              </button>
              <button
                type="button"
                onClick={() => setMode("external")}
                className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  mode === "external"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                External App (Token + PKCE)
              </button>
            </div>
          </div>

          <div className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {mode === "internal" ? (
              <p>
                Apps hosted on <code className="font-mono text-slate-900">techinika.com</code>{" "}
                or any <code className="font-mono text-slate-900">*.techinika.com</code>{" "}
                subdomain share the domain SSO session cookie automatically and do not
                need a <code className="font-mono text-slate-900">client_id</code> or client
                secret token unless you want scoped field filtering.
              </p>
            ) : (
              <p>
                External applications must register an Allowed Origin, Redirect URI, and{" "}
                <code className="font-mono text-slate-900">client_id</code> in{" "}
                <strong className="font-semibold text-slate-900">Apps &amp; Keys</strong>,
                prompt the user for consent, and exchange the returned{" "}
                <code className="font-mono text-slate-900">code</code> on your backend.
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 bg-slate-900 text-slate-100 rounded-xl p-3.5 text-xs font-mono">
            <code className="overflow-x-auto whitespace-nowrap">{redirectExample}</code>
            <button
              type="button"
              onClick={() => handleCopy("redirect-url", redirectExample)}
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 shrink-0"
              title="Copy URL"
            >
              {copiedId === "redirect-url" ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </section>

        {/* Endpoint Reference */}
        <section className="space-y-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              02. Endpoints &amp; Expected Outputs
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Every endpoint returns JSON with consistent status codes for success and error handling.
            </p>
          </div>

          <div className="space-y-6">
            {endpoints.map((ep) => {
              const activeRespTab = getTab(ep.id);
              return (
                <article
                  key={ep.id}
                  id={ep.id}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
                >
                  <div className="p-5 sm:p-6 border-b border-slate-200 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`font-mono text-xs font-bold ${
                            ep.method === "GET" ? "text-emerald-700" : "text-blue-700"
                          }`}
                        >
                          {ep.method}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <code className="font-mono text-sm font-semibold text-slate-900">
                          {ep.path}
                        </code>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-700">
                        {ep.title}
                      </h3>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {ep.summary}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
                    {/* Request Example */}
                    <div className="p-5 sm:p-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-700">
                          Request Example
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(`req-${ep.id}`, ep.requestSnippet)}
                          className="min-h-[32px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
                        >
                          {copiedId === `req-${ep.id}` ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-600" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="bg-slate-900 text-slate-100 rounded-xl p-4 text-xs font-mono overflow-x-auto leading-relaxed">
                        {ep.requestSnippet}
                      </pre>
                    </div>

                    {/* Expected Outputs */}
                    <div className="p-5 sm:p-6 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          Expected Output
                        </span>
                        <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
                          <button
                            type="button"
                            onClick={() => setTab(ep.id, "success")}
                            className={`min-h-[30px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                              activeRespTab === "success"
                                ? "bg-white text-emerald-700 shadow-xs"
                                : "text-slate-600 hover:text-slate-900"
                            }`}
                          >
                            Success
                          </button>
                          <button
                            type="button"
                            onClick={() => setTab(ep.id, "failure")}
                            className={`min-h-[30px] px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                              activeRespTab === "failure"
                                ? "bg-white text-red-700 shadow-xs"
                                : "text-slate-600 hover:text-slate-900"
                            }`}
                          >
                            Failures ({ep.failures.length})
                          </button>
                        </div>
                      </div>

                      {activeRespTab === "success" ? (
                        <div className="space-y-2">
                          <div className="font-mono tabular-nums text-xs font-semibold text-emerald-700">
                            HTTP {ep.successStatus}
                          </div>
                          <pre className="bg-slate-900 text-slate-100 rounded-xl p-4 text-xs font-mono overflow-x-auto leading-relaxed">
                            {ep.successBody}
                          </pre>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {ep.failures.map((f) => (
                            <div key={`${ep.id}-${f.status}-${f.label}`} className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-mono tabular-nums font-bold text-red-700">
                                  HTTP {f.status}
                                </span>
                                <span className="text-slate-400" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-slate-600">{f.label}</span>
                              </div>
                              <pre className="bg-slate-900 text-slate-100 rounded-lg p-3 text-xs font-mono overflow-x-auto leading-relaxed">
                                {f.body}
                              </pre>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Permitted User Data Scopes Table */}
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">
              03. User Data Scopes
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Scopes configured on each application filter which fields appear inside the{" "}
              <code className="font-mono">user</code> object.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs">
                <tr>
                  <th className="px-5 py-3 font-semibold">Scope ID</th>
                  <th className="px-5 py-3 font-semibold">Returned Fields</th>
                  <th className="px-5 py-3 font-semibold">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {SCOPE_ROWS.map((row) => (
                  <tr key={row.scope}>
                    <td className="px-5 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {row.scope}
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-700">
                      {row.fields}
                    </td>
                    <td className="px-5 py-3 text-slate-600">{row.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
};

export default DocsPage;
