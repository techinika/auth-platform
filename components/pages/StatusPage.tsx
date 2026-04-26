"use client";

import { useEffect, useState } from "react";
import { LogOut, LayoutDashboard, Users, HelpCircle } from "lucide-react";
import { Logo } from "../parts/Logo";
import PageTitle from "../parts/PageTitle";
import { RoleCard } from "../parts/RoleCard";
import IfNoAccess from "../parts/IfNoAccess";
import Button from "../ui/button";
import Link from "next/link";
import { Role, UpdateMessage } from "@/types/role";
import Loading from "@/app/loading";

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

  useEffect(() => {
    async function loadUser() {
      setLoading(true);
      const res = await fetch("/api/user/me", { credentials: "include" });
      if (!res.ok) {
        setLoading(false);
        return setIsLoggedIn(false);
      }

      const data = await res.json();
      setSelectedRole(data?.author?.role || "undecided");
      setName(data?.author?.name ?? data?.author?.username);
      setUserRole(data?.author?.role);
      setLoading(false);
    }

    loadUser();
  }, []);

  const handleRoleUpdate = async () => {
    setIsPending(true);

const res = await fetch("/api/user/role", {
        method: "POST",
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

    setUpdateMessage({
      type: "success",
      text: "Role updated!",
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
    return <IfNoAccess />;
  }

  return (
    <div>
      <Logo />
      <div className="py-4 bg-gray-50 p-6 md:p-10 flex flex-col items-center">
        <PageTitle
          title={`Welcome Back, ${name}!`}
          description="Choose your primary role to customize your Techinika experience."
        />

        <div className="w-full max-w-4xl mt-6 space-y-8">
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

          <div className="flex flex-col items-center space-y-4">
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

          <div className="pt-8 border-t border-gray-200 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <Link
              href={`${userRole === "author" ? process.env.NEXT_PUBLIC_AUTHOR_DASHBOARD_URL : process.env.NEXT_PUBLIC_ORG_DASHBOARD_URL}`}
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
