import type { Metadata } from "next";
import { Suspense } from "react";
import { countUnseenOrders } from "@/lib/data/admin-orders";
import { AdminNav, type AdminTab } from "./admin-nav";

export const metadata: Metadata = {
  title: { default: "ადმინ-პანელი", template: "%s — ადმინი" },
  robots: { index: false, follow: false },
};

const TABS: AdminTab[] = [{ href: "/admin/orders", label: "შეკვეთები" }];

async function LiveNav() {
  const unseen = await countUnseenOrders();
  return (
    <AdminNav
      tabs={TABS.map((tab) => (tab.href === "/admin/orders" ? { ...tab, badge: unseen } : tab))}
    />
  );
}

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="container-page py-6 sm:py-8">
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
