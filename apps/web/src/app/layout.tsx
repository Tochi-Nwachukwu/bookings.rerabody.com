import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Book an Appointment | Rera Beauty",
  description: "Book your Rera Beauty appointment online.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen flex flex-col">{children}</body>
    </html>
  );
}
