export const InputField = ({
  label,
  id,
  icon: Icon,
  type = "text",
  placeholder,
  value,
  onChange,
  required = false,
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
    [key: string]: string | number | boolean | undefined | React.ComponentType<React.SVGProps<SVGSVGElement>> | ((e: React.ChangeEvent<HTMLInputElement>) => void);
}) => (
  <div>
    <label
      htmlFor={id}
      className="block text-sm font-medium text-gray-700 mb-2"
    >
      {label}
    </label>
    <div className="relative">
      <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
        <Icon className="h-5 w-5 text-gray-400" />
      </div>
      <input
        type={type}
        id={id}
        name={id}
        value={value}
        onChange={onChange}
        required={required}
        className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-tech-primary focus:border-tech-primary transition duration-150 shadow-sm text-sm"
        placeholder={placeholder}
        {...props}
      />
    </div>
  </div>
);
