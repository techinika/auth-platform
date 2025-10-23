import React from "react";

function PageTitle({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <header className="text-center mb-8">
      <h1 className="text-2xl font-extrabold text-primary mb-2">{title} </h1>
      <p className="text-sm text-gray-500">{description} </p>
    </header>
  );
}

export default PageTitle;
