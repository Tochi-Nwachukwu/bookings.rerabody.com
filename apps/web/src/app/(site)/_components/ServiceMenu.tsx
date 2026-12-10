"use client";

import Link from "next/link";
import { useState } from "react";
import { ServicePhoto } from "@/components/ServicePhoto";
import type { Service } from "@/lib/api";
import { formatDuration, formatPrice } from "@/lib/format";

const ALL = "All services";

/** Category filter and service cards, like a salon menu. */
export function ServiceMenu({ services }: { services: Service[] }) {
  const categories = [
    ALL,
    ...Array.from(new Set(services.map((s) => s.category).filter((c): c is string => !!c))),
  ];
  const [category, setCategory] = useState(ALL);
  const shown = category === ALL ? services : services.filter((s) => s.category === category);

  return (
    <>
      {categories.length > 2 && (
        <div role="group" aria-label="Filter by category" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={c === category}
              onClick={() => setCategory(c)}
              className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm ${
                c === category
                  ? "border-accent bg-accent text-accent-ink"
                  : "border-line bg-surface text-ink hover:border-accent hover:text-accent"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      <ul className="mt-6 space-y-4">
        {shown.map((s, i) => {
          const consult = s.bookingMode === "CONSULT";
          const href = consult ? `/consult/${s.id}` : `/book/${s.id}`;
          return (
            <li
              key={s.id}
              className="grid grid-cols-[6.5rem_1fr] gap-4 rounded-lg border border-line bg-surface p-3 sm:grid-cols-[10rem_1fr] sm:gap-6 sm:p-4"
            >
              <Link href={href} tabIndex={-1} aria-hidden="true">
                <ServicePhoto name={s.name} photoPath={s.photoPath} priority={i < 3} className="w-full" />
              </Link>
              <div className="flex min-w-0 flex-col">
                <h2 className="font-serif text-xl leading-snug sm:text-2xl">
                  <Link href={href} className="hover:text-accent">
                    {s.name}
                  </Link>
                </h2>
                <p className="mt-1 text-sm">
                  <span className="font-medium">
                    {consult ? `From ${formatPrice(s.priceCents)}` : formatPrice(s.priceCents)}
                  </span>
                  {!consult && <span className="text-muted"> · {formatDuration(s.durationMin)}</span>}
                </p>
                {s.description && (
                  <p className="mt-2 line-clamp-3 text-sm text-muted">{s.description}</p>
                )}
                <div className="mt-auto pt-3">
                  <Link
                    href={href}
                    className={`inline-block rounded-md px-4 py-2 text-sm font-medium ${
                      consult
                        ? "border border-accent text-accent hover:bg-accent-soft"
                        : "bg-accent text-accent-ink hover:opacity-90"
                    }`}
                  >
                    {consult ? "Request a consultation" : "Book"}
                    <span className="sr-only">: {s.name}</span>
                  </Link>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
