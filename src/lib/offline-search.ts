// src/lib/offline-search.ts
// Pure client-side search, filter, sort, and pagination over IndexedDB records
// Mirrors the exact forward-subsequence and model-first ranking logic of src/lib/search.ts

import type { InventoryItem, PaginatedResponse, PublicInventoryItem } from "@/types";
import { extractItemIdFromQuery } from "@/lib/utils";
import { groupAndFormatBoxes, normalizeBoxKey, type BoxFilterOption } from "@/lib/box-utils";

export function buildForwardSubsequenceRegExp(query: string): RegExp | null {
  const clean = query.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!clean) return null;
  const pattern = clean
    .split("")
    .map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(pattern, "i");
}

function toTimestamp(date: Date | string | null | undefined): number {
  if (!date) return 0;
  const t = new Date(date).getTime();
  return Number.isNaN(t) ? 0 : t;
}

export interface OfflinePublicSearchOptions {
  search?: string;
  category?: string;
  brandId?: string;
  sort?: "latest" | "oldest";
  cursor?: string;
  limit?: number;
}

export interface OfflineAdminSearchOptions extends OfflinePublicSearchOptions {
  status?: string; // "active" | "deleted" | "all"
  box?: string;
}

export function searchOfflinePublicItems(
  allItems: PublicInventoryItem[],
  {
    search = "",
    category = "",
    brandId = "",
    sort = "latest",
    cursor,
    limit = 15,
  }: OfflinePublicSearchOptions
): PaginatedResponse<PublicInventoryItem> {
  const cleanSearch = search.trim();
  const extractedId = extractItemIdFromQuery(cleanSearch);

  // Direct ID / URL lookup
  if (extractedId) {
    const direct = allItems.find(
      (item) =>
        item.id === extractedId &&
        (!category || item.category === category) &&
        (!brandId || item.brandId === brandId)
    );
    if (direct) {
      return {
        items: [direct],
        nextCursor: null,
        total: 1,
      };
    }
  }

  const effectiveSearch = extractedId || cleanSearch;
  const regex = buildForwardSubsequenceRegExp(effectiveSearch);
  const lowerQuery = effectiveSearch.toLowerCase();
  const sortMultiplier = sort === "oldest" ? 1 : -1;
  const offset = cursor ? parseInt(cursor, 10) || 0 : 0;

  let filtered = allItems.filter((item) => {
    if (category && item.category !== category) return false;
    if (brandId && item.brandId !== brandId) return false;
    return true;
  });

  if (!effectiveSearch || !regex) {
    filtered = [...filtered].sort(
      (a, b) => (toTimestamp(a.createdAt) - toTimestamp(b.createdAt)) * sortMultiplier
    );
  } else {
    const ranked: Array<{ item: PublicInventoryItem; rank: number }> = [];

    for (const item of filtered) {
      const model = item.modelNumber || "";
      const brandName = item.brand?.name || "";
      const desc = item.description || "";

      const modelMatchesRegex = regex.test(model);
      const descMatchesRegex = desc ? regex.test(desc) : false;
      const brandMatchesRegex = brandName ? regex.test(brandName) : false;

      if (!modelMatchesRegex && !descMatchesRegex && !brandMatchesRegex) {
        continue;
      }

      let rank = 6;
      if (model.toLowerCase().includes(lowerQuery)) rank = 1;
      else if (modelMatchesRegex) rank = 2;
      else if (brandName.toLowerCase().includes(lowerQuery)) rank = 3;
      else if (desc.toLowerCase().includes(lowerQuery)) rank = 4;
      else if (descMatchesRegex) rank = 5;

      ranked.push({ item, rank });
    }

    ranked.sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      return (toTimestamp(a.item.createdAt) - toTimestamp(b.item.createdAt)) * sortMultiplier;
    });

    filtered = ranked.map((r) => r.item);
  }

  const total = filtered.length;
  const slice = filtered.slice(offset, offset + limit);
  const nextCursor = offset + limit < total ? String(offset + limit) : null;

  return {
    items: slice,
    nextCursor,
    ...(offset === 0 ? { total } : {}),
  };
}

export function searchOfflineAdminItems(
  allItems: InventoryItem[],
  {
    search = "",
    category = "",
    brandId = "",
    box = "",
    status = "active",
    sort = "latest",
    cursor,
    limit = 15,
  }: OfflineAdminSearchOptions
): PaginatedResponse<InventoryItem> {
  const cleanSearch = search.trim();
  const cleanBox = box ? normalizeBoxKey(box) : "";
  const extractedId = extractItemIdFromQuery(cleanSearch);

  const matchesStatus = (item: InventoryItem) => {
    if (status === "deleted") return Boolean(item.isDeleted);
    if (status === "active") return !item.isDeleted;
    return true;
  };

  const matchesBox = (item: InventoryItem) => {
    if (!cleanBox) return true;
    return normalizeBoxKey(item.boxLocation || "") === cleanBox;
  };

  if (extractedId) {
    const direct = allItems.find(
      (item) =>
        item.id === extractedId &&
        matchesStatus(item) &&
        (!category || item.category === category) &&
        (!brandId || item.brandId === brandId) &&
        matchesBox(item)
    );
    if (direct) {
      return {
        items: [direct],
        nextCursor: null,
        total: 1,
      };
    }
  }

  const effectiveSearch = extractedId || cleanSearch;
  const regex = buildForwardSubsequenceRegExp(effectiveSearch);
  const lowerQuery = effectiveSearch.toLowerCase();
  const sortMultiplier = sort === "oldest" ? 1 : -1;
  const offset = cursor ? parseInt(cursor, 10) || 0 : 0;

  let filtered = allItems.filter((item) => {
    if (!matchesStatus(item)) return false;
    if (category && item.category !== category) return false;
    if (brandId && item.brandId !== brandId) return false;
    if (!matchesBox(item)) return false;
    return true;
  });

  const getSortTime = (item: InventoryItem) => {
    if (status === "deleted") {
      return toTimestamp(item.deletedAt ?? item.updatedAt ?? item.createdAt);
    }
    return toTimestamp(item.createdAt);
  };

  if (!effectiveSearch || !regex) {
    filtered = [...filtered].sort(
      (a, b) => (getSortTime(a) - getSortTime(b)) * sortMultiplier
    );
  } else {
    const ranked: Array<{ item: InventoryItem; rank: number }> = [];

    for (const item of filtered) {
      const model = item.modelNumber || "";
      const brandName = item.brand?.name || "";
      const desc = item.description || "";
      const boxLoc = item.boxLocation || "";
      const id = item.id || "";

      const modelRegex = regex.test(model);
      const descRegex = desc ? regex.test(desc) : false;
      const brandRegex = brandName ? regex.test(brandName) : false;
      const boxRegex = boxLoc ? regex.test(boxLoc) : false;
      const idMatch = id.toLowerCase().includes(lowerQuery);

      if (!modelRegex && !descRegex && !brandRegex && !boxRegex && !idMatch) {
        continue;
      }

      let rank = 8;
      if (model.toLowerCase().includes(lowerQuery)) rank = 1;
      else if (modelRegex) rank = 2;
      else if (idMatch) rank = 3;
      else if (brandName.toLowerCase().includes(lowerQuery)) rank = 4;
      else if (desc.toLowerCase().includes(lowerQuery)) rank = 5;
      else if (descRegex) rank = 6;
      else if (boxRegex) rank = 7;

      ranked.push({ item, rank });
    }

    ranked.sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      return (getSortTime(a.item) - getSortTime(b.item)) * sortMultiplier;
    });

    filtered = ranked.map((r) => r.item);
  }

  const total = filtered.length;
  const slice = filtered.slice(offset, offset + limit);
  const nextCursor = offset + limit < total ? String(offset + limit) : null;

  return {
    items: slice,
    nextCursor,
    ...(offset === 0 ? { total } : {}),
  };
}

export function getOfflineBoxesForBrand(
  adminItems: InventoryItem[],
  brandId: string
): BoxFilterOption[] {
  if (!brandId) return [];
  const rawLocations = adminItems
    .filter((item) => item.brandId === brandId && Boolean(item.boxLocation?.trim()))
    .map((item) => item.boxLocation as string);
  return groupAndFormatBoxes(rawLocations);
}
