"use client";

export default function Loading() {
  const word = "TechinikaAuth";
  const letters = word.split("");

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50 text-gray-900">
      <h1 className="text-6xl sm:text-7xl font-extrabold flex">
        {letters.map((letter, index) => (
          <span
            key={index}
            className="text-primary inline-block opacity-0 animate-wavy-text"
            style={{
              animationDelay: `${index * 0.08}s`,
            }}
          >
            {letter}
          </span>
        ))}
      </h1>
      <p className="mt-6 text-xl font-semibold text-gray-700 tracking-widest">
        L O A D I N G
      </p>
      <style jsx>{`
        /* 
      `}</style>
    </div>
  );
}
