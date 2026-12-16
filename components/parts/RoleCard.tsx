import { Role } from "@/types/role";
import { Check } from "lucide-react";

export const RoleCard = ({
  role,
  selectedRole,
  onClick,
  isPending,
  disabled,
}: {
  role: Role;
  selectedRole: string;
  onClick: (v: string) => void;
  isPending: boolean;
  disabled: boolean;
}) => {
  const isSelected = selectedRole === role.id;

  return (
    <button
      type="button"
      onClick={() => onClick(role.id)}
      disabled={disabled || isPending}
      className={`flex flex-col items-start p-4 sm:p-5 text-left rounded-xl border transition-colors w-full min-h-[44px] ${
        isSelected
          ? "border-blue-600 bg-blue-50/60"
          : "border-slate-200 bg-white hover:border-slate-300"
      } ${isPending ? "opacity-60 cursor-not-allowed" : ""}`}
    >
      <div className="w-full flex items-center justify-between mb-2">
        <div
          className={`w-9 h-9 rounded-lg flex items-center justify-center ${
            isSelected
              ? "bg-blue-600 text-white"
              : "bg-slate-100 text-slate-700"
          }`}
        >
          <role.icon className="h-4 w-4" />
        </div>
        {isSelected && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
            <Check className="h-3.5 w-3.5" />
            Active
          </span>
        )}
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{role.title}</h3>
      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
        {role.description}
      </p>
    </button>
  );
};
