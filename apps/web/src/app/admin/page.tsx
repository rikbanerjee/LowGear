import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonClass } from "@/components/form-styles";
import { listMyRestaurants } from "@/lib/admin";

export default async function AdminHome() {
  const restaurants = await listMyRestaurants();
  if (restaurants.length === 0) redirect("/admin/new");
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Your restaurants</h1>
      <ul className="my-8 divide-y divide-neutral-200 border-y border-neutral-200">
        {restaurants.map((r) => (
          <li key={r.slug}>
            <Link
              href={`/admin/r/${r.slug}`}
              className="flex items-center justify-between gap-4 py-4 hover:underline"
            >
              <span className="font-medium">{r.name}</span>
              <span className="text-sm text-neutral-600">
                {r.status === "published" ? "Live" : "Not live yet"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/admin/new" className={buttonClass}>
        Add another restaurant
      </Link>
    </>
  );
}
