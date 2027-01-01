import type { Metadata } from "next";
import { Suspense } from "react";
import { countUnseenOrders } from "@/lib/data/admin-orders";
import { countUnseenRequests } from "@/lib/data/admin-requests";
import { countPendingReviews } from "@/lib/data/admin-reviews";
import { getAdmin } from "@/lib/supabase/admin";
import { AdminNav, type AdminTab } from "./admin-nav";

export const metadata: Metadata = {
  title: { default: "ადმინ-პანელი", template: "%s — ადმინი" },
  robots: { index: false, follow: false },
};

const TABS: AdminTab[] = [
  { href: "/admin/orders", label: "შეკვეთები" },
  { href: "/admin/requests", label: "მოთხოვნები" },
  { href: "/admin/offers", label: "შეთავაზებები" },
  { href: "/admin/products", label: "პროდუქტები" },
  { href: "/admin/pricing", label: "ფასები და იმპორტი" },
  { href: "/admin/price-sync", label: "ფასების განახლება" },
  { href: "/admin/slides", label: "სლაიდები" },
  { href: "/admin/promos", label: "პრომო-კოდები" },
  { href: "/admin/reviews", label: "შეფასებები" },
  { href: "/admin/stats", label: "სტატისტიკა" },
  { href: "/admin/settings", label: "პარამეტრები" },
];

async function LiveNav() {
  // On the code page the admin is not confirmed yet: no tabs, no counts.
  if (!(await getAdmin())) return null;
  const [orders, requests, reviews] = await Promise.all([
    countUnseenOrders(),
    countUnseenRequests(),
    countPendingReviews(),
  ]);
  const badges: Record<string, number> = {
    "/admin/orders": orders,
    "/admin/requests": requests,
    "/admin/reviews": reviews,
  };
  return <AdminNav tabs={TABS.map((tab) => ({ ...tab, badge: badges[tab.href] }))} />;
}

export default function AdminLayout({ children }: LayoutProps<"/[lang]/admin">) {
  return (
    <div data-admin className="container-page py-6 sm:py-8">
      <p data-print-hide className="text-[13px] font-bold tracking-widest text-brand uppercase">
        ადმინ-პანელი
      </p>
      <div data-print-hide className="mt-3 mb-6 sm:mb-8">
        {/* The tabs read the current address and the live counts of what waits for the admin. */}
        <Suspense
          fallback={<div aria-hidden="true" className="h-10 w-32 rounded-full bg-surface" />}
        >
          <LiveNav />
        </Suspense>
      </div>
      {children}
    </div>
  );
}
