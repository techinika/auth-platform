import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TechinikaAuth: Manage Your Techinika Account",
  description: "Sign up, log in, and manage your Techinika account with ease.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`antialiased`}>{children}</body>
    </html>
  );
}
