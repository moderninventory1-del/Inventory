// src/app/(admin)/offline/admin-inventory/page.tsx
// Pre-cached static app shell used when opening admin inventory offline

import AdminInventoryGrid from "@/components/admin/AdminInventoryGrid";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { InventoryFilterProvider } from "@/components/shared/InventoryFilterContext";

export const dynamic = "force-static";

export default function OfflineAdminInventoryPage() {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <InventoryFilterProvider
        initialFilters={{
          status: "active",
          search: "",
          category: "",
          brand: "",
          box: "",
          sort: "latest",
        }}
        initialTotal={0}
        enableBox={true}
        enableStatus={true}
      >
        <AdminPageHeader
          totalCount={0}
          statusLabel="active "
          brands={[]}
          categories={[]}
          boxes={[]}
        />

        <div className="filter-grid-container">
          <div className="inventory-grid-area">
            <AdminInventoryGrid
              initialData={{ items: [], nextCursor: null, total: 0 }}
              search=""
              category=""
              brandId=""
              box=""
              status="active"
              sort="latest"
              showDeleted={false}
              brands={[]}
              categories={[]}
            />
          </div>
        </div>
      </InventoryFilterProvider>
    </div>
  );
}
