// src/app/(admin)/admin/inventory/page.tsx
// Admin inventory list — initial batch of 15, infinite scroll via AdminInventoryGrid
// Paired with InventoryFilterProvider for instant client skeleton transitions and accurate live counts

import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import AdminInventoryGrid from "@/components/admin/AdminInventoryGrid";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { InventoryFilterProvider } from "@/components/shared/InventoryFilterContext";
import type { Metadata } from "next";
import { searchAdminInventory } from "@/lib/search";
import { ITEM_CATEGORIES, type InventoryItem, type PaginatedResponse } from "@/types";
import { getBoxesForBrand } from "@/lib/boxes";

export const metadata: Metadata = {
  title: "Inventory Management",
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

const LIMIT = 15;

interface PageProps {
  searchParams: Promise<{
    status?: string;
    search?: string;
    category?: string;
    brand?: string;
    box?: string;
    sort?: string;
  }>;
}

async function getInitialAdminInventory(
  status: string,
  search: string,
  category: string,
  brandId: string,
  box: string = "",
  sort: "latest" | "oldest" = "latest"
): Promise<PaginatedResponse<InventoryItem>> {
  try {
    return await searchAdminInventory({
      status,
      search,
      category,
      brandId,
      box,
      sort,
      limit: LIMIT,
    });
  } catch (err) {
    console.error("[AdminInventoryPage] Failed to fetch initial inventory:", err);
    return { items: [], nextCursor: null, total: 0 };
  }
}

export default async function AdminInventoryPage({ searchParams }: PageProps) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "admin") redirect("/login");

  const params   = await searchParams;
  const status   = params.status   ?? "active";
  const search   = params.search   ?? "";
  const category = params.category ?? "";
  const brandId  = params.brand    ?? "";
  const box      = params.box      ?? "";
  const sort: "latest" | "oldest" = params.sort === "oldest" ? "oldest" : "latest";

  const [initialData, brands, boxes, dbCategories] = await Promise.all([
    getInitialAdminInventory(status, search, category, brandId, box, sort),
<<<<<<< HEAD
    prisma.brand
      .findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } })
      .catch(() => []),
    brandId ? getBoxesForBrand(brandId).catch(() => []) : Promise.resolve([]),
    prisma.category
      .findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } })
      .catch(() => []),
=======
    prisma.brand.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    brandId ? getBoxesForBrand(brandId) : Promise.resolve([]),
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
  ]);

  const categories =
    dbCategories.length > 0
      ? dbCategories
      : ITEM_CATEGORIES.map((c) => ({ id: c, name: c }));

  const totalCount =
    typeof initialData.total === "number"
      ? initialData.total
      : initialData.items.length;

  const statusLabel =
    status === "deleted" ? "deleted "
    : status === "active" ? "active "
    : "";

  const showDeleted = status === "deleted" || status === "all";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
      <InventoryFilterProvider
        initialFilters={{ status, search, category, brand: brandId, box, sort }}
        initialTotal={totalCount}
        enableBox={true}
        enableStatus={true}
      >
        {/* ── Top Header & Sliding Sticky Search Bar ── */}
        <AdminPageHeader
          totalCount={totalCount}
          statusLabel={statusLabel}
          brands={brands}
          categories={categories}
          boxes={boxes}
        />

        <div className="filter-grid-container">
          {/* Infinite-scroll grid with instant skeleton fallback on filter changes */}
          <div className="inventory-grid-area">
            <AdminInventoryGrid
              initialData={initialData}
              search={search}
              category={category}
              brandId={brandId}
              box={box}
              status={status}
              sort={sort}
              showDeleted={showDeleted}
              brands={brands}
              categories={categories}
            />
          </div>
        </div>
      </InventoryFilterProvider>
    </div>
  );
}
