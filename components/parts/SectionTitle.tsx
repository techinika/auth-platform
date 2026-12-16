import React from "react";

export const SectionTitle = ({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  title: string;
  description: string;
}) => (
  <div className="flex items-start gap-3 mb-5 border-b border-slate-200 pb-4">
    <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
      <Icon className="h-4 w-4" />
    </div>
    <div>
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{description}</p>
    </div>
  </div>
);
