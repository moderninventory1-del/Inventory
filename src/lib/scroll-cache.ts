// src/lib/scroll-cache.ts
// Session-based scroll and pagination progress cache for seamless back-navigation restoration

export interface InventoryScrollCache<T> {
  cacheKey: string;
  loadedCount: number;
  firstItemId?: string;
  items?: T[];
  cursor: string | null;
  scrollY: number;
  total?: number;
}

const MAX_FALLBACK_CACHED_ITEMS = 300;

export function getScrollCache<T>(
  storageKey: string,
  currentKey: string
): InventoryScrollCache<T> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(storageKey);
    if (!raw) return null;
    const data: InventoryScrollCache<T> = JSON.parse(raw);
    if (
      data &&
      data.cacheKey === currentKey &&
      (data.loadedCount > 0 || (Array.isArray(data.items) && data.items.length > 0))
    ) {
      let latestScrollY = data.scrollY || 0;
      try {
        const yRaw = sessionStorage.getItem(`${storageKey}_y`);
        if (yRaw) {
          const parsedY = JSON.parse(yRaw) as { cacheKey?: string; scrollY?: number };
          if (parsedY?.cacheKey === currentKey && typeof parsedY.scrollY === "number") {
            latestScrollY = parsedY.scrollY;
          }
        }
      } catch {}

      return {
        ...data,
        scrollY: latestScrollY,
        loadedCount:
          data.loadedCount || (Array.isArray(data.items) ? data.items.length : 0),
      };
    }
  } catch {
    // If parsing fails or storage restricted
  }
  return null;
}

export function saveScrollPositionOnly(
  storageKey: string,
  cacheKey: string,
  scrollY: number
) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(
      `${storageKey}_y`,
      JSON.stringify({ cacheKey, scrollY: Math.max(0, Math.round(scrollY)) })
    );
  } catch {}
}

export function saveScrollCache<T extends { id?: string }>(
  storageKey: string,
  cacheKey: string,
  items: T[],
  cursor: string | null,
  scrollY: number,
  total?: number
) {
  if (typeof window === "undefined") return;
  const roundedY = Math.max(0, Math.round(scrollY));
  saveScrollPositionOnly(storageKey, cacheKey, roundedY);
  try {
    const data: InventoryScrollCache<T> = {
      cacheKey,
      loadedCount: items.length,
      firstItemId: items[0]?.id,
      ...(items.length <= MAX_FALLBACK_CACHED_ITEMS ? { items } : {}),
      cursor,
      scrollY: roundedY,
      ...(typeof total === "number" ? { total } : {}),
    };
    sessionStorage.setItem(storageKey, JSON.stringify(data));
  } catch {
    // If items exceeded quota, still keep lightweight metadata without items
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          cacheKey,
          loadedCount: items.length,
          firstItemId: items[0]?.id,
          cursor,
          scrollY: roundedY,
          ...(typeof total === "number" ? { total } : {}),
        })
      );
    } catch {}
  }
}

export function clearScrollCache(storageKey: string) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(storageKey);
    sessionStorage.removeItem(`${storageKey}_y`);
  } catch {}
}

export function clearAllInventoryCaches() {
  clearScrollCache("admin_inventory_scroll_cache");
  clearScrollCache("user_inventory_scroll_cache");
}
