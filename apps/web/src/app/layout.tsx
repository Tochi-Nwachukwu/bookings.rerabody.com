import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Book an Appointment | Rera Beauty",
  description:
    "Book makeup and gele with Rera Beauty in Heartland, TX and across Dallas–Fort Worth. See open times, pay online and get instant confirmation.",
  openGraph: { siteName: "Rera Beauty", type: "website" },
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
