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
  <div className="flex items-start space-x-3 mb-6 border-b border-gray-200 pb-4">
    <Icon className="h-6 w-6 text-tech-primary mt-1" />
    <div>
      <h2 className="text-xl font-bold text-tech-dark">{title}</h2>
      <p className="text-sm text-gray-500">{description}</p>
    </div>
  </div>
);
