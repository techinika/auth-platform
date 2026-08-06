import { LogIn } from "lucide-react";
import { Logo } from "./Logo";
import Link from "next/link";

function IfNoAccess({ redirect }: { redirect?: string | null }) {
  const loginHref = redirect
    ? `/?redirect=${encodeURIComponent(redirect)}`
    : "/";

  return (
    <div>
      <Logo />
      <div className="py-4 bg-gray-50 flex items-center justify-center p-4">
        <div className="w-full max-w-lg text-center bg-white shadow-2xl rounded-xl p-10 border border-gray-100">
          <LogIn className="mx-auto h-16 w-16 text-red-500 mb-4" />
          <h2 className="text-3xl font-bold text-red-700 mb-4">
            Access Denied
          </h2>
          <p className="text-lg text-gray-600 mb-8">
            You are <b>not currently logged in</b>. Please sign in to gain
            access to Techinika services.
          </p>
          <Link
            href={loginHref}
            className="inline-flex items-center justify-center py-3 px-8 rounded-lg shadow-xl text-xl font-bold text-white transition duration-200 bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-4 focus:ring-red-300"
          >
            <LogIn className="h-6 w-6 mr-3" />
            Go to Login Page
          </Link>
        </div>
      </div>
    </div>
  );
}

export default IfNoAccess;
