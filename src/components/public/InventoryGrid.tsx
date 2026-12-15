"use client";
// src/components/public/InventoryGrid.tsx
// Infinite-scroll inventory grid with immediate skeleton transitions and scroll restoration

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import ItemCard from "./ItemCard";
import ItemCardSkeleton from "./ItemCardSkeleton";
import type { PublicInventoryItem, PaginatedResponse } from "@/types";
import { Loader2, PackageSearch, RotateCcw, AlertCircle } from "lucide-react";
import { getScrollCache, saveScrollCache } from "@/lib/scroll-cache";
import { useInventoryFilter } from "@/components/shared/InventoryFilterContext";
import { useOfflineSync } from "@/components/shared/OfflineSyncProvider";
import {
  getAllPublicItems,
<<<<<<< HEAD
  getPublicSyncMeta,
=======
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
  mergeFreshPublicItems,
  seedPublicItemsIfEmpty,
  type BrandRecord,
} from "@/lib/offline-db";
import { searchOfflinePublicItems } from "@/lib/offline-search";

interface InventoryGridProps {
  initialData: PaginatedResponse<PublicInventoryItem>;
  search?: string;
  category?: string;
  brandId?: string;
  sort?: string;
  brands?: BrandRecord[];
  categories?: string[];
}

const STORAGE_KEY = "user_inventory_scroll_cache";

export function PublicInventorySkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
        gap: "24px",
      }}
      aria-busy="true"
      aria-label="Loading inventory items"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={`skel-public-${i}`}
          className="animate-fade-in"
          style={{ animationDelay: `${i * 35}ms` }}
        >
          <ItemCardSkeleton />
        </div>
      ))}
    </div>
  );
}

export default function InventoryGrid({
  initialData,
  brands = [],
  categories = [],
}: InventoryGridProps) {
  const {
    filters,
    initialFiltersKey,
    activeFiltersKey,
    filterTrigger,
    isFiltering,
    setIsFiltering,
    setTotalCount,
    filterError,
    setFilterError,
    retryFilter,
    resetFilters,
  } = useInventoryFilter();
  const router = useRouter();
  const { isOnline, isPublicOfflineLike, publicSyncVersion, syncPublicNow } = useOfflineSync();

  useEffect(() => {
    if (isOnline) {
      router.prefetch("/item-view");
    }
  }, [isOnline, router]);

  // Initialize from cache ONLY when returning to initial matching filter and initialData is non-empty
  const [items, setItems] = useState<PublicInventoryItem[]>(() => {
    const cached = getScrollCache<PublicInventoryItem>(STORAGE_KEY, activeFiltersKey);
    if (
      activeFiltersKey === initialFiltersKey &&
      initialData.items.length > 0 &&
<<<<<<< HEAD
      cached?.items &&
=======
      cached &&
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
      cached.items.length > 0 &&
      cached.items[0]?.id === initialData.items[0]?.id
    ) {
      return cached.items;
    }
    return initialData.items;
  });

  const [cursor, setCursor] = useState<string | null>(() => {
    const cached = getScrollCache<PublicInventoryItem>(STORAGE_KEY, activeFiltersKey);
    if (
      activeFiltersKey === initialFiltersKey &&
      initialData.items.length > 0 &&
<<<<<<< HEAD
      cached?.items &&
=======
      cached &&
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
      cached.items.length > 0 &&
      cached.items[0]?.id === initialData.items[0]?.id
    ) {
      return cached.cursor;
    }
    return initialData.nextCursor;
  });

<<<<<<< HEAD
  // Sync server initialData updates safely in useEffect
  const prevInitialDataRef = useRef(initialData);
  useEffect(() => {
    if (prevInitialDataRef.current === initialData) return;
    prevInitialDataRef.current = initialData;
    if (filterTrigger.nonce === 0 && activeFiltersKey === initialFiltersKey) {
      const cached = getScrollCache<PublicInventoryItem>(STORAGE_KEY, activeFiltersKey);
      if (!cached || cached.loadedCount <= initialData.items.length) {
        setItems(initialData.items);
        setCursor(initialData.nextCursor);
      }
    }
  }, [initialData, filterTrigger.nonce, activeFiltersKey, initialFiltersKey]);
=======
  // Sync server initialData updates safely without effect cascades
  const [syncedInitialData, setSyncedInitialData] = useState(initialData);
  if (syncedInitialData !== initialData) {
    setSyncedInitialData(initialData);
    if (filterTrigger.nonce === 0 && activeFiltersKey === initialFiltersKey) {
      setItems(initialData.items);
      setCursor(initialData.nextCursor);
    }
  }
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a

  // Key-scoped pagination flags reset automatically whenever activeFiltersKey changes
  const [loadingMoreKey, setLoadingMoreKey] = useState<string | null>(null);
  const [loadMoreErrorKey, setLoadMoreErrorKey] = useState<string | null>(null);
  const isLoadingMore = !isFiltering && loadingMoreKey === activeFiltersKey;
  const hasLoadMoreError = !isFiltering && loadMoreErrorKey === activeFiltersKey;

  // Trigger index: at 10 items (index 9 in a 15-item batch, or items.length - 6)
  const triggerIndex = Math.max(0, items.length - 6);
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const bottomSentinelRef = useRef<HTMLDivElement | null>(null);

  const isRestoredRef = useRef(false);
  const hasClientFetchedRef = useRef(false);
  const filterAbortRef = useRef<AbortController | null>(null);
  const loadMoreAbortRef = useRef<AbortController | null>(null);
  const filterSeqRef = useRef(0);
  const activeKeyRef = useRef(activeFiltersKey);
<<<<<<< HEAD
  const cachedDbItemsRef = useRef<PublicInventoryItem[] | null>(null);
  const isCatalogSyncedRef = useRef(false);
  const itemsRef = useRef(items);
  const cursorRef = useRef(cursor);
=======
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a

  useEffect(() => {
    activeKeyRef.current = activeFiltersKey;
  }, [activeFiltersKey]);

<<<<<<< HEAD
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  useEffect(() => {
    cursorRef.current = cursor;
  }, [cursor]);

  const restoreScrollPosition = useCallback((targetY: number) => {
    if (targetY <= 0) return () => {};
    isRestoredRef.current = true;
    const prevBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.style.scrollBehavior = "auto";
    const rafId = requestAnimationFrame(() => {
      window.scrollTo({ top: targetY, behavior: "instant" });
    });
    const timer = setTimeout(() => {
      window.scrollTo({ top: targetY, behavior: "instant" });
      document.documentElement.style.scrollBehavior = prevBehavior;
    }, 120);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timer);
      document.documentElement.style.scrollBehavior = prevBehavior;
    };
=======
  const restoreScrollPosition = useCallback((targetY: number) => {
    if (targetY <= 0) return () => {};
    isRestoredRef.current = true;
    const timers = [0, 20, 60, 140, 300].map((delay) =>
      setTimeout(() => {
        window.scrollTo({ top: targetY, behavior: "instant" });
      }, delay)
    );
    return () => timers.forEach(clearTimeout);
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
  }, []);

  // Restore scroll position on initial SSR mount when returning from item detail page
  useEffect(() => {
    if (filterTrigger.nonce !== 0) return;
    const cached = getScrollCache<PublicInventoryItem>(STORAGE_KEY, activeFiltersKey);
    const isFresh =
      initialData.items.length > 0 &&
      cached &&
<<<<<<< HEAD
      cached.loadedCount > 0 &&
      (cached.firstItemId === initialData.items[0]?.id ||
        cached.items?.[0]?.id === initialData.items[0]?.id);
=======
      cached.items.length > 0 &&
      cached.items[0]?.id === initialData.items[0]?.id;
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a

    if (cached && cached.scrollY > 0 && !isRestoredRef.current && isFresh) {
      return restoreScrollPosition(cached.scrollY);
    }
  }, [activeFiltersKey, initialData, filterTrigger.nonce, restoreScrollPosition]);

  // Seed IndexedDB on first-ever visit and hydrate from local IndexedDB immediately
  useEffect(() => {
    let cancelled = false;

    async function hydrateFromOfflineDb() {
      if (initialData.items.length > 0) {
        if (typeof navigator !== "undefined" && navigator.onLine) {
          await mergeFreshPublicItems(initialData.items, brands, categories);
        } else {
          await seedPublicItemsIfEmpty(initialData.items, brands, categories);
        }
      }

<<<<<<< HEAD
      cachedDbItemsRef.current = null;
      const [dbItems, syncMeta] = await Promise.all([
        getAllPublicItems(),
        getPublicSyncMeta(),
      ]);
      if (cancelled) return;
      isCatalogSyncedRef.current = Boolean(syncMeta?.lastSyncedAt);
      if (dbItems.length === 0) return;
      cachedDbItemsRef.current = dbItems;

      // Only replace SSR/loaded items from IndexedDB if catalog is fully synced or we are offline
      if (!isCatalogSyncedRef.current && typeof navigator !== "undefined" && navigator.onLine) {
        return;
      }

      // Keep restored scroll cache if user just returned with scrollY > 0
=======
      const dbItems = await getAllPublicItems();
      if (cancelled || dbItems.length === 0) return;

      // Keep restored scroll cache if user just returned with scrollY > 0 and same first page
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
      const cached = getScrollCache<PublicInventoryItem>(STORAGE_KEY, activeFiltersKey);
      const localResult = searchOfflinePublicItems(dbItems, {
        search: filters.search,
        category: filters.category,
        brandId: filters.brand,
        sort: filters.sort,
<<<<<<< HEAD
        limit: Math.max(15, cached?.loadedCount || cached?.items?.length || 15),
=======
        limit: Math.max(15, cached?.items.length || 15),
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
      });

      if (cancelled) return;
      setItems(localResult.items);
      setCursor(localResult.nextCursor);
      if (typeof localResult.total === "number") {
        setTotalCount(localResult.total);
      }
      setFilterError(false);
    }

    hydrateFromOfflineDb();

    return () => {
      cancelled = true;
    };
  }, [
    publicSyncVersion,
    initialData,
    brands,
    categories,
    activeFiltersKey,
    filters.search,
    filters.category,
    filters.brand,
    filters.sort,
    setTotalCount,
    setFilterError,
  ]);

  // Execute IndexedDB-first filter search (with network fallback only if local DB is empty)
  useEffect(() => {
    if (filterTrigger.nonce === 0) return;

    loadMoreAbortRef.current?.abort();
    filterAbortRef.current?.abort();
    isRestoredRef.current = false;

    const controller = new AbortController();
    filterAbortRef.current = controller;
    let cleanupScrollTimers: (() => void) | undefined;

    // On external sync (browser back / router cache restore), check session cache first
    if (filterTrigger.source === "external" && !hasClientFetchedRef.current) {
      const cached = getScrollCache<PublicInventoryItem>(STORAGE_KEY, activeFiltersKey);
<<<<<<< HEAD
      if (cached?.items && cached.items.length > 0) {
        Promise.resolve().then(() => {
          if (controller.signal.aborted) return;
          setItems(cached.items!);
=======
      if (cached && cached.items.length > 0) {
        Promise.resolve().then(() => {
          if (controller.signal.aborted) return;
          setItems(cached.items);
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
          setCursor(cached.cursor);
          if (typeof cached.total === "number") {
            setTotalCount(cached.total);
          }
          setFilterError(false);
          setIsFiltering(false);
          if (cached.scrollY > 0) {
            cleanupScrollTimers = restoreScrollPosition(cached.scrollY);
          }
        });
        return () => {
          controller.abort();
          cleanupScrollTimers?.();
        };
      }
    }

    hasClientFetchedRef.current = true;
    const seq = ++filterSeqRef.current;

    async function runOfflineFirstFilter() {
      if (filterTrigger.source === "external") {
        setIsFiltering(true);
        setFilterError(false);
      }

      // 1. Always try local IndexedDB first (instant & works 100% offline)
<<<<<<< HEAD
      const dbItems = cachedDbItemsRef.current || (await getAllPublicItems());
      if (controller.signal.aborted || seq !== filterSeqRef.current) return;

      if (dbItems.length > 0 && (isCatalogSyncedRef.current || !navigator.onLine)) {
        cachedDbItemsRef.current = dbItems;
=======
      const dbItems = await getAllPublicItems();
      if (controller.signal.aborted || seq !== filterSeqRef.current) return;

      if (dbItems.length > 0) {
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
        const localData = searchOfflinePublicItems(dbItems, {
          search: filters.search,
          category: filters.category,
          brandId: filters.brand,
          sort: filters.sort,
          limit: 15,
        });

        setItems(localData.items);
        setCursor(localData.nextCursor);
        if (typeof localData.total === "number") {
          setTotalCount(localData.total);
        }
        saveScrollCache(
          STORAGE_KEY,
          activeFiltersKey,
          localData.items,
          localData.nextCursor,
          0,
          localData.total
        );
        setLoadMoreErrorKey(null);
        setFilterError(false);
        setIsFiltering(false);
        return;
      }

      // 2. Fallback to network only if local IndexedDB has not been populated yet
      const params = new URLSearchParams();
      if (filters.search) params.set("search", filters.search);
      if (filters.category) params.set("category", filters.category);
      if (filters.brand) params.set("brand", filters.brand);
      if (filters.sort && filters.sort !== "latest") params.set("sort", filters.sort);
      params.set("limit", "15");

      try {
        const res = await fetch(`/api/inventory?${params.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) throw new Error("Failed to fetch");
        const data = (await res.json()) as PaginatedResponse<PublicInventoryItem>;
        if (controller.signal.aborted || seq !== filterSeqRef.current) return;

        setItems(data.items);
        setCursor(data.nextCursor);
        if (typeof data.total === "number") {
          setTotalCount(data.total);
        }
        saveScrollCache(
          STORAGE_KEY,
          activeFiltersKey,
          data.items,
          data.nextCursor,
          0,
          data.total
        );
        setLoadMoreErrorKey(null);
        setFilterError(false);
        setIsFiltering(false);
        void syncPublicNow();
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        if (seq !== filterSeqRef.current) return;
        setFilterError(true);
        setIsFiltering(false);
      }
    }

    runOfflineFirstFilter();

    return () => {
      controller.abort();
      cleanupScrollTimers?.();
    };
  }, [
    filterTrigger,
    activeFiltersKey,
    filters.search,
    filters.category,
    filters.brand,
    filters.sort,
    setIsFiltering,
    setFilterError,
    setTotalCount,
    restoreScrollPosition,
    syncPublicNow,
  ]);

  // Debounced scroll listener to continuously save position for Back navigation
  useEffect(() => {
    if (isFiltering || filterError) return;

    let timer: ReturnType<typeof setTimeout>;
    const handleScroll = () => {
      if (window.scrollY === 0 && isRestoredRef.current) {
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
<<<<<<< HEAD
        saveScrollCache(
          STORAGE_KEY,
          activeFiltersKey,
          itemsRef.current,
          cursorRef.current,
          window.scrollY
        );
      }, 150);
=======
        saveScrollCache(STORAGE_KEY, activeFiltersKey, items, cursor, window.scrollY);
      }, 120);
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", handleScroll);
    };
<<<<<<< HEAD
  }, [activeFiltersKey, isFiltering, filterError]);
=======
  }, [activeFiltersKey, items, cursor, isFiltering, filterError]);
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a

  const loadMore = useCallback(async () => {
    if (!cursor || isLoadingMore || isFiltering || filterError) return;

    loadMoreAbortRef.current?.abort();
    const controller = new AbortController();
    loadMoreAbortRef.current = controller;

    const startKey = activeFiltersKey;
    const startSeq = filterSeqRef.current;

    setLoadingMoreKey(startKey);
    setLoadMoreErrorKey(null);

    try {
<<<<<<< HEAD
      // 1. Paginate directly from cached IndexedDB catalog when populated
      const dbItems = cachedDbItemsRef.current || (await getAllPublicItems());
=======
      // 1. Paginate directly from IndexedDB when local DB is populated
      const dbItems = await getAllPublicItems();
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
      if (
        controller.signal.aborted ||
        activeKeyRef.current !== startKey ||
        filterSeqRef.current !== startSeq
      ) {
        return;
      }

<<<<<<< HEAD
      if (dbItems.length > 0 && (isCatalogSyncedRef.current || !navigator.onLine)) {
        cachedDbItemsRef.current = dbItems;
=======
      if (dbItems.length > 0) {
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
        const localData = searchOfflinePublicItems(dbItems, {
          search: filters.search,
          category: filters.category,
          brandId: filters.brand,
          sort: filters.sort,
<<<<<<< HEAD
          cursor: /^\d+$/.test(cursor) ? cursor : String(itemsRef.current.length),
=======
          cursor: /^\d+$/.test(cursor) ? cursor : String(items.length),
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
          limit: 15,
        });

        setItems((prev) => {
          const existingIds = new Set(prev.map((i) => i.id));
          const uniqueNext = localData.items.filter((i) => !existingIds.has(i.id));
          const nextItems = [...prev, ...uniqueNext];
          saveScrollCache(STORAGE_KEY, startKey, nextItems, localData.nextCursor, window.scrollY);
          return nextItems;
        });
        setCursor(localData.nextCursor);
        return;
      }

      const params = new URLSearchParams();
      if (filters.search) params.set("search", filters.search);
      if (filters.category) params.set("category", filters.category);
      if (filters.brand) params.set("brand", filters.brand);
      if (filters.sort && filters.sort !== "latest") params.set("sort", filters.sort);
      params.set("cursor", cursor);
      params.set("limit", "15");

      const res = await fetch(`/api/inventory?${params.toString()}`, {
        signal: controller.signal,
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed to fetch");

      const data: PaginatedResponse<PublicInventoryItem> = await res.json();
      if (
        controller.signal.aborted ||
        activeKeyRef.current !== startKey ||
        filterSeqRef.current !== startSeq
      ) {
        return;
      }

      setItems((prev) => {
        const nextItems = [...prev, ...data.items];
        saveScrollCache(STORAGE_KEY, startKey, nextItems, data.nextCursor, window.scrollY);
        return nextItems;
      });
      setCursor(data.nextCursor);
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      if (activeKeyRef.current === startKey && filterSeqRef.current === startSeq) {
        setLoadMoreErrorKey(startKey);
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoadingMoreKey((prev) => (prev === startKey ? null : prev));
      }
    }
  }, [
    cursor,
    isLoadingMore,
    isFiltering,
    filterError,
    filters.search,
    filters.category,
    filters.brand,
    filters.sort,
    activeFiltersKey,
<<<<<<< HEAD
=======
    items.length,
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
  ]);

  // IntersectionObserver: triggers loadMore when 10th item or bottom sentinel comes into view
  useEffect(() => {
    if (isFiltering || filterError) return;
    const triggerEl = triggerRef.current;
    const bottomEl = bottomSentinelRef.current;

    const observer = new IntersectionObserver(
      (entries) => {
        const isTriggered = entries.some((e) => e.isIntersecting);
        if (isTriggered && cursor && !isLoadingMore) {
          loadMore();
        }
      },
      { rootMargin: "250px" }
    );

    if (triggerEl) observer.observe(triggerEl);
    if (bottomEl) observer.observe(bottomEl);

    return () => observer.disconnect();
  }, [cursor, isLoadingMore, isFiltering, filterError, loadMore, items.length]);

  // Immediate skeleton grid while any filter change is loading
  if (isFiltering) {
    return <PublicInventorySkeletonGrid count={6} />;
  }

  // Filter request failed — allow instant retry without losing active selections
  if (filterError) {
    return (
      <div
        className="card animate-fade-in"
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "72px 16px",
          gap: "16px",
          color: "var(--color-text-muted)",
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: "56px",
            height: "56px",
            borderRadius: "50%",
            background: "var(--color-danger-dim)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <AlertCircle size={28} strokeWidth={1.6} color="var(--color-danger)" />
        </div>
        <div>
          <p style={{ fontSize: "16px", fontWeight: 600, color: "var(--color-text-primary)" }}>
            Couldn&apos;t load inventory items
          </p>
          <p style={{ fontSize: "14px", marginTop: "4px", color: "var(--color-text-muted)" }}>
            Check your connection and try again
          </p>
        </div>
        <button
          type="button"
          onClick={retryFilter}
          className="btn-primary"
          style={{ borderRadius: "100px", padding: "9px 20px" }}
        >
          <RotateCcw size={14} />
          <span>Try Again</span>
        </button>
      </div>
    );
  }

  const hasActiveFilters = Boolean(
    filters.search || filters.category || filters.brand
  );

  if (items.length === 0) {
    return (
      <div
        className="card animate-fade-in"
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "80px 16px",
          gap: "16px",
          color: "var(--color-text-muted)",
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: "56px",
            height: "56px",
            borderRadius: "50%",
            background: "var(--color-bg-surface)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <PackageSearch size={28} strokeWidth={1.5} color="var(--color-text-secondary)" />
        </div>
        <div>
          <p style={{ fontSize: "16px", fontWeight: 600, color: "var(--color-text-primary)" }}>
            No items found
          </p>
          <p style={{ fontSize: "14px", marginTop: "4px", color: "var(--color-text-muted)" }}>
            {hasActiveFilters
              ? "Try adjusting your search or filter"
              : "No inventory items yet"}
          </p>
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="btn-secondary"
            style={{ borderRadius: "100px", padding: "8px 18px", fontSize: "13px" }}
          >
            <RotateCcw size={13} />
            <span>Reset filters</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div>
      {/* Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
          gap: "24px",
        }}
      >
        {items.map((item, i) => (
          <div
            key={item.id}
            ref={i === triggerIndex ? triggerRef : undefined}
<<<<<<< HEAD
            className={i < 15 ? "inventory-card-item animate-fade-in" : "inventory-card-item"}
            style={i < 15 ? { animationDelay: `${Math.min(i, 6) * 40}ms` } : undefined}
=======
            className="animate-fade-in"
            style={{ animationDelay: `${Math.min(i % 15, 6) * 40}ms` }}
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
          >
            <ItemCard
              item={item}
              priority={i < 4}
              isOffline={isPublicOfflineLike}
            />
          </div>
        ))}

        {/* Skeleton cards shown seamlessly inside the grid while next 15 are loading */}
        {isLoadingMore && (
          <>
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={`skel-more-${i}`} className="animate-fade-in">
                <ItemCardSkeleton />
              </div>
            ))}
          </>
        )}
      </div>

      {/* Fallback sentinel */}
      <div ref={bottomSentinelRef} style={{ height: "1px" }} />

      {/* Subtle bottom indicator while loading next batch */}
      {isLoadingMore && (
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "24px 16px 8px",
            color: "var(--color-text-muted)",
            gap: "8px",
            fontSize: "13px",
            fontWeight: 500,
          }}
        >
          <Loader2 size={15} className="animate-spin" style={{ color: "var(--color-accent)" }} />
          <span>Loading more items…</span>
        </div>
      )}

      {/* Error retry */}
      {hasLoadMoreError && (
        <div style={{ textAlign: "center", padding: "32px 16px" }}>
          <button
            onClick={loadMore}
            className="btn-secondary"
            style={{ borderRadius: "100px", padding: "8px 20px" }}
          >
            Failed to load more — tap to retry
          </button>
        </div>
      )}

      {/* End of list */}
      {!cursor && items.length > 0 && (
        <p
          style={{
            textAlign: "center",
            padding: "36px 16px",
            color: "var(--color-text-muted)",
            fontSize: "13px",
            fontWeight: 500,
            letterSpacing: "0.02em",
          }}
        >
          You have viewed all {items.length} items
        </p>
      )}
    </div>
  );
}
