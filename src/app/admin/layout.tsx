import type { Metadata } from "next";
import { Suspense } from "react";
import { countUnseenOrders } from "@/lib/data/admin-orders";
import { countUnseenRequests } from "@/lib/data/admin-requests";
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
];

async function LiveNav() {
  const [orders, requests] = await Promise.all([countUnseenOrders(), countUnseenRequests()]);
  const badges: Record<string, number> = { "/admin/orders": orders, "/admin/requests": requests };
  return <AdminNav tabs={TABS.map((tab) => ({ ...tab, badge: badges[tab.href] }))} />;
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div data-admin className="container-page py-6 sm:py-8">
      <p className="text-[13px] font-bold tracking-widest text-brand uppercase">ადმინ-პანელი</p>
      <div className="mt-3 mb-6 sm:mb-8">
        {/* The tabs read the current address and the live count of new orders. */}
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
