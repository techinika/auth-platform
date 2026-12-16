import { LogIn, ShieldAlert } from "lucide-react";
import { Logo } from "./Logo";
import Link from "next/link";
import { getSafeRedirect } from "@/lib/redirect";

function IfNoAccess({ redirect }: { redirect?: string | null }) {
  const safeRedirect = getSafeRedirect(redirect);
  const loginHref = safeRedirect
    ? `/?redirect=${encodeURIComponent(safeRedirect)}`
    : "/";

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Logo />
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2">
            Sign in required
          </h1>
          <p className="text-sm text-slate-600 mb-6 leading-relaxed">
            You are not currently signed in. Sign in with your Techinika account
            to manage your profile, connected apps, and permissions.
          </p>
          <Link
            href={loginHref}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors"
          >
            <LogIn className="h-4 w-4" />
            <span>Continue to Sign In</span>
          </Link>
        </div>
      </main>
    </div>
  );
}

export default IfNoAccess;
