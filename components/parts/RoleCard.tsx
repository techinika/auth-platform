import { Role } from "@/types/role";
import { CheckCircle } from "lucide-react";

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
      onClick={() => onClick(role.id)}
      disabled={disabled || isPending}
      className={`flex flex-col items-start p-6 text-left rounded-xl border-2 transition-all duration-300 w-full shadow-lg ${
        isSelected
          ? "border-primary bg-cyan-50 shadow-primary/50 ring-4 ring-primary/30"
          : "border-gray-200 bg-white hover:border-primary/50 hover:shadow-xl"
      } ${isPending ? "opacity-60 cursor-not-allowed" : ""}`}
    >
      <div className={`p-3 rounded-full mb-3 text-white ${role.color}`}>
        <role.icon className="h-6 w-6" />
      </div>
      <h3 className="text-xl font-bold text-tech-dark mb-1">{role.title}</h3>
      <p className="text-sm text-gray-500">{role.description}</p>
      {isSelected && (
        <div className="mt-4 flex items-center text-tech-primary font-semibold text-sm">
          <CheckCircle className="h-4 w-4 mr-1" /> Selected
        </div>
      )}
    </button>
  );
};
