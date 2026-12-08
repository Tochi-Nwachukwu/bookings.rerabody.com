import type { Metadata } from "next";
import Link from "next/link";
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
      <body className="antialiased min-h-screen flex flex-col">
        <header className="mx-auto w-full max-w-2xl px-4 pt-8 pb-4 sm:px-6">
          <Link href="/" className="font-serif text-2xl tracking-tight text-ink">
            Rera Beauty
          </Link>
        </header>
        <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-16 sm:px-6">{children}</main>
        <footer className="mx-auto w-full max-w-2xl px-4 py-8 text-sm text-muted sm:px-6">
          <p>All times are Atlanta time (Eastern).</p>
          <p className="mt-1">
            <Link href="/policies" className="underline underline-offset-4 hover:text-ink">
              Booking and cancellation policy
            </Link>
          </p>
        </footer>
      </body>
    </html>
  );
}
