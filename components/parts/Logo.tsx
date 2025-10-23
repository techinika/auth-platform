"use client";

export const Logo = () => {
  return (
    <header className="text-center p-5 bg-primary">
      <div className="flex flex-col items-center space-x-2 mb-2">
        <h1 className="text-3xl font-extrabold text-white">
          <span className="">Techinika</span>
          <span className="rounded-md opacity-70 italic">Auth</span>
        </h1>
        <p className="text-white">One-stop auth for all Techinika services.</p>
      </div>
    </header>
  );
};
