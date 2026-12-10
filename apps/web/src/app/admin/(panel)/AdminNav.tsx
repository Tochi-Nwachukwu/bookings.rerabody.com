"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Bookings", match: (p: string) => p === "/admin" || p.startsWith("/admin/bookings") },
  { href: "/admin/requests", label: "Requests", match: (p: string) => p.startsWith("/admin/requests") },
  { href: "/admin/services", label: "Services", match: (p: string) => p.startsWith("/admin/services") },
  { href: "/admin/add-ons", label: "Add-ons", match: (p: string) => p.startsWith("/admin/add-ons") },
  { href: "/admin/hours", label: "Hours & time off", match: (p: string) => p.startsWith("/admin/hours") },
  { href: "/admin/settings", label: "Settings", match: (p: string) => p.startsWith("/admin/settings") },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="order-last flex w-full gap-5 overflow-x-auto text-sm sm:order-none sm:w-auto">
      {LINKS.map((l) => {
        const active = l.match(path);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap py-1 ${active ? "border-b-2 border-accent font-medium text-ink" : "text-muted hover:text-ink"}`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
