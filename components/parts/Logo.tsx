"use client";

import Link from "next/link";
import { LogOut, LogIn } from "lucide-react";

export type ConsoleTab = "overview" | "profile" | "apps" | "security";

export const Logo = ({
  isAdmin,
  activeTab,
  onTabChange,
  isAuthenticated,
  onLogout,
  loggingOut,
}: {
  role?: string | null;
  isAdmin?: boolean | null;
  activeTab?: ConsoleTab;
  onTabChange?: (tab: ConsoleTab) => void;
  isAuthenticated?: boolean;
  onLogout?: () => void;
  loggingOut?: boolean;
}) => {
  const navItems: Array<{ id: ConsoleTab; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "profile", label: "Profile" },
    ...(isAdmin ? [{ id: "apps" as ConsoleTab, label: "Apps & Keys" }] : []),
    { id: "security", label: "Security" },
  ];

  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
        <Link
          href="/"
          className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Techinika Auth
        </Link>

        {onTabChange ? (
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeTab === item.id
                    ? "text-blue-600 border-blue-600"
                    : "text-slate-600 border-transparent hover:text-slate-900"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        ) : (
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <Link
              href="/"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Register
            </Link>
            <Link
              href="/reset-password"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Reset Password
            </Link>
            <Link
              href="/status"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Account
            </Link>
          </nav>
        )}

        <div className="flex items-center shrink-0">
          {isAuthenticated && onLogout ? (
            <button
              type="button"
              onClick={onLogout}
              disabled={loggingOut}
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{loggingOut ? "Signing out..." : "Sign Out"}</span>
            </button>
          ) : (
            <Link
              href="/status"
              className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Account</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};
