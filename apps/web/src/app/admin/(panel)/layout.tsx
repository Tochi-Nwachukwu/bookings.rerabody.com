import Link from "next/link";
import { logout } from "../actions";
import { AdminNav } from "./AdminNav";

export const metadata = { title: "Admin | Rera Beauty", robots: { index: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-4 sm:px-6">
          <Link href="/admin" className="font-serif text-xl">
            Rera Beauty
          </Link>
          <AdminNav />
          <form action={logout} className="ml-auto">
            <button type="submit" className="text-sm text-muted hover:text-ink">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">{children}</main>
    </>
  );
}
