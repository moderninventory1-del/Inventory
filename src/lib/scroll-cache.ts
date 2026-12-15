// src/lib/scroll-cache.ts
// Session-based scroll and pagination progress cache for seamless back-navigation restoration

export interface InventoryScrollCache<T> {
  cacheKey: string;
<<<<<<< HEAD
  loadedCount: number;
  firstItemId?: string;
  items?: T[];
=======
  items: T[];
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
  cursor: string | null;
  scrollY: number;
  total?: number;
}

<<<<<<< HEAD
const MAX_FALLBACK_CACHED_ITEMS = 30;

=======
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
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
<<<<<<< HEAD
      (data.loadedCount > 0 || (Array.isArray(data.items) && data.items.length > 0))
    ) {
      return {
        ...data,
        loadedCount:
          data.loadedCount || (Array.isArray(data.items) ? data.items.length : 0),
      };
=======
      Array.isArray(data.items) &&
      data.items.length > 0
    ) {
      return data;
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
    }
  } catch {
    // If parsing fails or storage restricted
  }
  return null;
}

<<<<<<< HEAD
export function saveScrollCache<T extends { id?: string }>(
=======
export function saveScrollCache<T>(
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
  storageKey: string,
  cacheKey: string,
  items: T[],
  cursor: string | null,
  scrollY: number,
  total?: number
) {
  if (typeof window === "undefined") return;
  try {
    const data: InventoryScrollCache<T> = {
      cacheKey,
<<<<<<< HEAD
      loadedCount: items.length,
      firstItemId: items[0]?.id,
      // Only store a small fallback slice for non-IndexedDB initial render; IndexedDB handles full lists
      ...(items.length <= MAX_FALLBACK_CACHED_ITEMS ? { items } : {}),
=======
      items,
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
      cursor,
      scrollY: Math.max(0, Math.round(scrollY)),
      ...(typeof total === "number" ? { total } : {}),
    };
    sessionStorage.setItem(storageKey, JSON.stringify(data));
  } catch {
    // Silently ignore quota exceeded errors
  }
}

export function clearScrollCache(storageKey: string) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(storageKey);
  } catch {}
}

export function clearAllInventoryCaches() {
  clearScrollCache("admin_inventory_scroll_cache");
  clearScrollCache("user_inventory_scroll_cache");
}
