// src/app/(admin)/admin/item-view/page.tsx
// Pre-cached static admin item detail route inside /admin PWA scope (?id=<itemId>)

import { Suspense } from "react";
import AdminItemDetailClient from "@/components/admin/AdminItemDetailClient";

export const dynamic = "force-static";

export default function AdminItemViewPage() {
  return (
    <Suspense
      fallback={
        <div style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "12px 0" }}>
          <div className="skeleton" style={{ height: "42px", width: "160px", borderRadius: "100px" }} />
          <div className="skeleton" style={{ height: "320px", width: "100%", borderRadius: "20px" }} />
        </div>
      }
    >
      <AdminItemDetailClient />
    </Suspense>
  );
}
