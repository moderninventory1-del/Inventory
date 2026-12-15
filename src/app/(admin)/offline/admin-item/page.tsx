// src/app/(admin)/offline/admin-item/page.tsx
// Pre-cached static app shell used when viewing an admin inventory item offline

import AdminItemDetailClient from "@/components/admin/AdminItemDetailClient";

export const dynamic = "force-static";

export default function OfflineAdminItemPage() {
  return <AdminItemDetailClient />;
}
