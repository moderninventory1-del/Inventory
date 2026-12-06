// src/app/(public)/page.tsx
// Public inventory browse page — server-side initial data + client infinite scroll
// Uses streaming Suspense with instant skeleton fallback on filter changes

import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import InventoryGrid, { PublicInventorySkeletonGrid } from "@/components/public/InventoryGrid";
import PublicPageHeader from "@/components/public/PublicPageHeader";
import { InventoryFilterProvider } from "@/components/shared/InventoryFilterContext";
import { searchPublicInventory } from "@/lib/search";
import { ITEM_CATEGORIES, type PaginatedResponse, type PublicInventoryItem } from "@/types";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Modern Electronics | TV Spare Parts Inventory",
  description:
    "Modern Electronics — 1590/1, sector 45B, Burail, Chandigarh. Browse our available TV spare parts and boards.",
};

// Force dynamic rendering so newly added/deleted items appear immediately
export const dynamic = "force-dynamic";
export const revalidate = 0;

const LIMIT = 15;

interface PageProps {
  searchParams: Promise<{ search?: string; category?: string; brand?: string; sort?: string }>;
}

async function getInitialInventory(
  search: string,
  category: string,
  brandId: string,
  sort: "latest" | "oldest" = "latest"
): Promise<PaginatedResponse<PublicInventoryItem>> {
  return searchPublicInventory({
    search,
    category,
    brandId,
    sort,
    limit: LIMIT,
  });
}

async function getCategories() {
  try {
    const list = await prisma.category.findMany({
      orderBy: { name: "asc" },
      select: { name: true },
    });
    return list.length > 0 ? list.map((c) => c.name) : ITEM_CATEGORIES;
  } catch (err) {
    console.error("[PublicPage] Failed to fetch categories:", err);
    return ITEM_CATEGORIES;
  }
}

async function getBrands() {
  try {
    return await prisma.brand.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    });
  } catch (err) {
    console.error("[PublicPage] Failed to fetch brands:", err);
    return [];
  }
}

async function PublicInventoryList({
  search,
  category,
  brandId,
  sort,
  brands,
  categories,
}: {
  search: string;
  category: string;
  brandId: string;
  sort: "latest" | "oldest";
  brands: { id: string; name: string }[];
  categories: string[];
}) {
  let initialData: PaginatedResponse<PublicInventoryItem>;
  try {
    initialData = await getInitialInventory(search, category, brandId, sort);
  } catch (err) {
    console.error("[PublicPage] Failed to fetch inventory:", err);
    initialData = { items: [], nextCursor: null };
  }

  return (
    <InventoryGrid
      initialData={initialData}
      search={search}
      category={category}
      brandId={brandId}
      sort={sort}
      brands={brands}
      categories={categories}
    />
  );
}

function PublicInventorySkeleton() {
  return <PublicInventorySkeletonGrid count={6} />;
}

export default async function PublicInventoryPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const search = params.search ?? "";
  const category = params.category ?? "";
  const brandId = params.brand ?? "";
  const sort: "latest" | "oldest" = params.sort === "oldest" ? "oldest" : "latest";

  const [brands, categories] = await Promise.all([getBrands(), getCategories()]);

  return (
    <div className="page-container public-page-wrapper">
      <InventoryFilterProvider
        initialFilters={{ search, category, brand: brandId, sort }}
        enableBox={false}
        enableStatus={false}
      >
        {/* ── Top Header & Sliding Sticky Search Bar ── */}
        <PublicPageHeader brands={brands} categories={categories} />

        {/* ── 3. Inventory grid with instant streaming & client skeleton transitions ── */}
        <div className="inventory-grid-area">
          <Suspense
            key={`${search}-${category}-${brandId}-${sort}`}
            fallback={<PublicInventorySkeleton />}
          >
            <PublicInventoryList
              search={search}
              category={category}
              brandId={brandId}
              sort={sort}
              brands={brands}
              categories={categories}
            />
          </Suspense>
        </div>
      </InventoryFilterProvider>

      <style>{`
        .public-page-wrapper {
          padding-top: 18px;
          padding-bottom: 60px;
        }
        .brand-hero-header {
          margin-bottom: 8px;
        }
        @media (min-width: 640px) {
          .public-page-wrapper {
            padding-top: 28px;
            padding-bottom: 60px;
          }
          .brand-hero-header {
            margin-bottom: 16px;
          }
        }
      `}</style>
    </div>
  );
}
