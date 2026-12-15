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

function toAlpha(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function scoreSearchMatch(
  params: {
    modelNumber?: string | null;
    brandName?: string | null;
    description?: string | null;
    itemNumber?: string | null;
    boxLocation?: string | null;
    id?: string | null;
  },
  lowerQuery: string,
  alphaQuery: string,
  regex: RegExp,
  includeAdminFields: boolean
): number | null {
  const model = params.modelNumber || "";
  const modelLower = model.toLowerCase();
  const modelAlpha = toAlpha(model);

  // Tier 1: Exact Model Match
  if (modelLower === lowerQuery || (alphaQuery.length > 0 && modelAlpha === alphaQuery)) {
    return 1;
  }

  // Tier 2a: Prefix / Postfix Model Match
  if (
    modelLower.startsWith(lowerQuery) ||
    modelLower.endsWith(lowerQuery) ||
    (alphaQuery.length > 0 && (modelAlpha.startsWith(alphaQuery) || modelAlpha.endsWith(alphaQuery)))
  ) {
    return 2;
  }

  // Tier 2b: Intact Substring Model Match
  if (modelLower.includes(lowerQuery) || (alphaQuery.length > 0 && modelAlpha.includes(alphaQuery))) {
    return 3;
  }

  // Tier 2c: Forward Subsequence Model Match (e.g. "AD" -> "ACD" / "ABCD")
  if (regex.test(modelAlpha) || regex.test(model)) {
    return 4;
  }

  // Brand match
  const brandLower = (params.brandName || "").toLowerCase();
  if (brandLower && (brandLower.includes(lowerQuery) || regex.test(brandLower))) {
    return 5;
  }

  // Tier 3: Description Match (intact phrase, all-tokens, or subsequence)
  const descLower = (params.description || "").toLowerCase();
  if (descLower) {
    if (descLower.includes(lowerQuery)) return 6;
    const tokens = lowerQuery.split(/\s+/).filter(Boolean);
    if (tokens.length > 1 && tokens.every((t) => descLower.includes(t))) return 6;
    if (regex.test(descLower)) return 7;
  }

  // Tier 4 (Admin Only): Item ID (itemNumber), Box Location, or DB ID
  if (includeAdminFields) {
    const itemNum = params.itemNumber || "";
    const itemNumLower = itemNum.toLowerCase();
    const itemNumAlpha = toAlpha(itemNum);
    if (
      itemNum &&
      (itemNumLower === lowerQuery ||
        itemNumLower.includes(lowerQuery) ||
        (alphaQuery.length > 0 && itemNumAlpha.includes(alphaQuery)) ||
        regex.test(itemNumAlpha) ||
        regex.test(itemNum))
    ) {
      return 8;
    }

    const boxLoc = (params.boxLocation || "").toLowerCase();
    const id = (params.id || "").toLowerCase();
    if ((boxLoc && regex.test(boxLoc)) || (id && id.includes(lowerQuery))) {
      return 9;
    }
  }

  return null;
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
    filtered = [...filtered].sort((a, b) => {
      const diff = (toTimestamp(a.createdAt) - toTimestamp(b.createdAt)) * sortMultiplier;
      return diff !== 0 ? diff : a.id.localeCompare(b.id) * sortMultiplier;
    });
  } else {
    const alphaQuery = toAlpha(effectiveSearch);
    const ranked: Array<{ item: PublicInventoryItem; rank: number }> = [];

    for (const item of filtered) {
      const rank = scoreSearchMatch(
        {
          modelNumber: item.modelNumber,
          brandName: item.brand?.name,
          description: item.description,
        },
        lowerQuery,
        alphaQuery,
        regex,
        false
      );
      if (rank !== null) {
        ranked.push({ item, rank });
      }
    }

    ranked.sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      const diff = (toTimestamp(a.item.createdAt) - toTimestamp(b.item.createdAt)) * sortMultiplier;
      return diff !== 0 ? diff : a.item.id.localeCompare(b.item.id) * sortMultiplier;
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
    filtered = [...filtered].sort((a, b) => {
      const diff = (getSortTime(a) - getSortTime(b)) * sortMultiplier;
      return diff !== 0 ? diff : a.id.localeCompare(b.id) * sortMultiplier;
    });
  } else {
    const alphaQuery = toAlpha(effectiveSearch);
    const ranked: Array<{ item: InventoryItem; rank: number }> = [];

    for (const item of filtered) {
      const rank = scoreSearchMatch(
        {
          modelNumber: item.modelNumber,
          brandName: item.brand?.name,
          description: item.description,
          itemNumber: item.itemNumber,
          boxLocation: item.boxLocation,
          id: item.id,
        },
        lowerQuery,
        alphaQuery,
        regex,
        true
      );
      if (rank !== null) {
        ranked.push({ item, rank });
      }
    }

    ranked.sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      const diff = (getSortTime(a.item) - getSortTime(b.item)) * sortMultiplier;
      return diff !== 0 ? diff : a.item.id.localeCompare(b.item.id) * sortMultiplier;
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
