import Link from "next/link";
import { adminApi, AdminAddOn } from "@/lib/admin-api";
import { formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AddOnsPage() {
  const addOns = await adminApi<AdminAddOn[]>("/add-ons");
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-3xl">Add-ons</h1>
        <Link
          href="/admin/add-ons/new"
          className="rounded-md bg-accent px-5 py-2.5 font-medium text-accent-ink hover:opacity-90"
        >
          Add add-on
        </Link>
      </div>
      <p className="mt-2 max-w-prose text-muted">
        Extras customers can choose at checkout, like gele tying or travel. They&apos;re added to
        the price they pay. Add-ons don&apos;t add time, so set each service&apos;s length to
        cover them.
      </p>
      {addOns.length === 0 ? (
        <p className="mt-10 text-muted">No add-ons yet.</p>
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line bg-surface">
          {addOns.map((a) => (
            <li key={a.id}>
              <Link
                href={`/admin/add-ons/${a.id}`}
                className="grid grid-cols-[1fr_auto] gap-x-4 px-3 py-3 hover:bg-accent-soft"
              >
                <span className={a.active ? "font-medium" : "text-muted"}>
                  {a.name}
                  {!a.active && <span className="ml-2 text-sm">(hidden)</span>}
                </span>
                <span className="text-right">
                  {formatPrice(a.priceCents)}
                  {a.maxQuantity > 1 && <span className="text-sm text-muted"> each</span>}
                </span>
                <span className="col-span-2 text-sm text-muted">
                  {a.allServices
                    ? "With every service"
                    : `With ${a.services.map((s) => s.name).join(", ")}`}
                  {a.needsAddress && " · asks for an address"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
