import type { Metadata } from "next";
import "./globals.css";

// Brand fonts will be added in the design pass (self-hosted, so builds
// don't depend on fetching from Google Fonts).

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
      <body className="antialiased">{children}</body>
    </html>
  );
}
