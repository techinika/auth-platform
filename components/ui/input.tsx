import { Eye, EyeOff } from "lucide-react";

export const InputField = ({
  label,
  id,
  icon: Icon,
  type = "text",
  placeholder,
  value,
  onChange,
  required = false,
  showPassword,
  togglePasswordVisibility,
  ...props
}: {
  label: string;
  id: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  type?: string;
  placeholder?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  required?: boolean;
  showPassword?: boolean;
  togglePasswordVisibility?: () => void;
  [key: string]:
    | string
    | number
    | boolean
    | undefined
    | React.ComponentType<React.SVGProps<SVGSVGElement>>
    | ((e: React.ChangeEvent<HTMLInputElement>) => void)
    | (() => void);
}) => {
  const inputType =
    togglePasswordVisibility !== undefined
      ? showPassword
        ? "text"
        : "password"
      : type;

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-medium text-slate-700 mb-1.5"
      >
        {label}
      </label>
      <div className="relative">
        <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
          <Icon className="h-4 w-4 text-slate-400" />
        </div>
        <input
          type={inputType}
          id={id}
          name={id}
          value={value}
          onChange={onChange}
          required={required}
          className={`w-full min-h-[44px] pl-10 ${
            togglePasswordVisibility ? "pr-12" : "pr-3.5"
          } py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-colors`}
          placeholder={placeholder}
          {...props}
        />
        {togglePasswordVisibility && (
          <button
            type="button"
            onClick={togglePasswordVisibility}
            className="absolute inset-y-0 right-0 min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 transition-colors"
            title={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
          </button>
        )}
      </div>
    </div>
  );
};
