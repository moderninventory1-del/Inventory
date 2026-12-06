// src/app/(admin)/offline/admin-dashboard/page.tsx
// Pre-cached static app shell used when opening admin dashboard offline

import AdminDashboardClient from "@/components/admin/AdminDashboardClient";

export const dynamic = "force-static";

export default function OfflineAdminDashboardPage() {
  return (
    <AdminDashboardClient
      initialStats={{ total: 0, deleted: 0, recentCount: 0 }}
      initialRecentItems={[]}
    />
  );
}
