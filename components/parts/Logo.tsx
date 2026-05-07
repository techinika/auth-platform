"use client";

import Link from "next/link";
import { LayoutDashboard } from "lucide-react";

export const Logo = ({
  role,
  isAdmin,
}: {
  role?: string | null;
  isAdmin?: boolean | null;
}) => {
  const authorUrl = process.env.NEXT_PUBLIC_AUTHOR_DASHBOARD_URL;
  const orgUrl = process.env.NEXT_PUBLIC_ORG_DASHBOARD_URL;

  return (
    <header className="bg-primary">
      <div className="px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="text-center sm:text-left">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            <span>Techinika</span>
            <span className="opacity-70">Auth</span>
          </h1>
          <p className="text-white/80 text-xs sm:text-sm">
            One-stop auth for all Techinika services.
          </p>
        </div>
        {role && (
          <nav className="flex flex-wrap items-center gap-2 justify-center">
            {(isAdmin || role === "author") && authorUrl && (
              <Link
                href={authorUrl}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-white text-sm font-medium hover:bg-white/20 transition"
              >
                <LayoutDashboard className="h-4 w-4" /> Author Dashboard
              </Link>
            )}
            {(isAdmin || role === "manager") && orgUrl && (
              <Link
                href={orgUrl}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-white text-sm font-medium hover:bg-white/20 transition"
              >
                <LayoutDashboard className="h-4 w-4" /> Org Dashboard
              </Link>
            )}
          </nav>
        )}
      </div>
    </header>
  );
};
