import Link from "next/link";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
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
    </>
  );
}
