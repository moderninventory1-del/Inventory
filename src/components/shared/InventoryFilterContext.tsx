"use client";
// src/components/shared/InventoryFilterContext.tsx
// Shared synchronous filter state, shallow URL sync (history.replaceState), and transition coordination

import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";

export interface InventoryFilterState {
  search: string;
  category: string;
  brand: string;
  box: string;
  status: string; // "active" | "deleted" | "all"
  sort: "latest" | "oldest";
}

export type FilterTriggerSource = "initial" | "user" | "external";

export interface FilterTrigger {
  nonce: number;
  source: FilterTriggerSource;
}

interface InventoryFilterContextValue {
  filters: InventoryFilterState;
  initialFiltersKey: string;
  activeFiltersKey: string;
  filterTrigger: FilterTrigger;
  isFiltering: boolean;
  setIsFiltering: (loading: boolean) => void;
  totalCount: number;
  setTotalCount: React.Dispatch<React.SetStateAction<number>>;
  filterError: boolean;
  setFilterError: (err: boolean) => void;
  enableStatus: boolean;
  enableBox: boolean;
  updateFilters: (
    updates: Partial<InventoryFilterState>,
    options?: { forceReload?: boolean; scrollTop?: boolean }
  ) => void;
  resetFilters: () => void;
  retryFilter: () => void;
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function normalizeStatus(
  value?: string | null,
  enableStatus: boolean = false
): string {
  if (!enableStatus) return "active";
  if (value === "deleted") return "deleted";
  if (value === "all") return "all";
  return "active";
}

export function normalizeSort(value?: string | null): "latest" | "oldest" {
  return value === "oldest" ? "oldest" : "latest";
}

export function normalizeFilters(
  raw: Partial<InventoryFilterState>,
  options: { enableBox?: boolean; enableStatus?: boolean }
): InventoryFilterState {
  return {
    search: raw.search?.trim() ?? "",
    category: raw.category?.trim() ?? "",
    brand: raw.brand?.trim() ?? "",
    box: options.enableBox ? (raw.box?.trim() ?? "") : "",
    status: normalizeStatus(raw.status, options.enableStatus),
    sort: normalizeSort(raw.sort),
  };
}

export function buildFilterKey(filters: InventoryFilterState): string {
  return `${filters.search}|${filters.category}|${filters.brand}|${filters.box}|${filters.status}|${filters.sort}`;
}

export function buildQueryString(
  filters: InventoryFilterState,
  options: { includeBox: boolean; includeStatus: boolean }
): string {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.category) params.set("category", filters.category);
  if (filters.brand) params.set("brand", filters.brand);
  if (options.includeBox && filters.box) params.set("box", filters.box);
  if (options.includeStatus && filters.status && filters.status !== "active") {
    params.set("status", filters.status);
  }
  if (filters.sort === "oldest") params.set("sort", "oldest");
  return params.toString();
}

const InventoryFilterContext = createContext<InventoryFilterContextValue | null>(null);

interface SearchParamsWatcherProps {
  initialFilters: InventoryFilterState;
  initialFiltersKey: string;
  initialUrlQuery: string;
  enableBox: boolean;
  enableStatus: boolean;
  filtersRef: MutableRefObject<InventoryFilterState>;
  expectedUrlQueryRef: MutableRefObject<string>;
  onExternalSync: (nextFilters: InventoryFilterState) => void;
}

function SearchParamsWatcher({
  initialFilters,
  initialFiltersKey,
  initialUrlQuery,
  enableBox,
  enableStatus,
  filtersRef,
  expectedUrlQueryRef,
  onExternalSync,
}: SearchParamsWatcherProps) {
  const searchParams = useSearchParams();
  const searchParamsString = searchParams.toString();
  const prevInitialKeyRef = useRef(initialFiltersKey);

  const syncFromLiveLocation = useCallback(() => {
    const liveSearch =
      typeof window !== "undefined"
        ? window.location.search.replace(/^\?/, "")
        : searchParamsString;
    const liveParams = new URLSearchParams(liveSearch);
    const parsedFromLive: InventoryFilterState = {
      search: liveParams.get("search") ?? "",
      category: liveParams.get("category") ?? "",
      brand: liveParams.get("brand") ?? "",
      box: enableBox ? (liveParams.get("box") ?? "") : "",
      status: normalizeStatus(liveParams.get("status"), enableStatus),
      sort: normalizeSort(liveParams.get("sort")),
    };

    const liveCanonicalQuery = buildQueryString(parsedFromLive, {
      includeBox: enableBox,
      includeStatus: enableStatus,
    });

    // If live window.location already matches our latest local URL write (or fresh SSR URL),
    // ignore intermediate queued transitions from Next's useSearchParams startTransition.
    if (liveCanonicalQuery === expectedUrlQueryRef.current) {
      return;
    }

    // Genuine external URL change (sidebar <Link>, browser Back/Forward, or router cache restore)
    expectedUrlQueryRef.current = liveCanonicalQuery;
    if (buildFilterKey(parsedFromLive) !== buildFilterKey(filtersRef.current)) {
      onExternalSync(parsedFromLive);
    }
  }, [
    searchParamsString,
    enableBox,
    enableStatus,
    filtersRef,
    expectedUrlQueryRef,
    onExternalSync,
  ]);

  useIsomorphicLayoutEffect(() => {
    // If Server Component props changed directly (e.g. RSC <Link> navigation or router.refresh()),
    // keep refs aligned with the fresh SSR props before comparing live location.
    if (prevInitialKeyRef.current !== initialFiltersKey) {
      prevInitialKeyRef.current = initialFiltersKey;
      filtersRef.current = initialFilters;
      expectedUrlQueryRef.current = initialUrlQuery;
    }

    syncFromLiveLocation();
  }, [
    initialFilters,
    initialFiltersKey,
    initialUrlQuery,
    filtersRef,
    expectedUrlQueryRef,
    syncFromLiveLocation,
    searchParamsString,
  ]);

  useEffect(() => {
    window.addEventListener("popstate", syncFromLiveLocation);
    return () => window.removeEventListener("popstate", syncFromLiveLocation);
  }, [syncFromLiveLocation]);

  return null;
}

interface InventoryFilterProviderProps {
  initialFilters: Partial<InventoryFilterState>;
  initialTotal?: number;
  enableStatus?: boolean;
  enableBox?: boolean;
  children: ReactNode;
}

export function InventoryFilterProvider({
  initialFilters,
  initialTotal = 0,
  enableStatus = false,
  enableBox = false,
  children,
}: InventoryFilterProviderProps) {
  const pathname = usePathname();

  const normalizedInitial = useMemo(
    () => normalizeFilters(initialFilters, { enableBox, enableStatus }),
    [initialFilters, enableBox, enableStatus]
  );
  const initialFiltersKey = useMemo(
    () => buildFilterKey(normalizedInitial),
    [normalizedInitial]
  );
  const initialUrlQuery = useMemo(
    () =>
      buildQueryString(normalizedInitial, {
        includeBox: enableBox,
        includeStatus: enableStatus,
      }),
    [normalizedInitial, enableBox, enableStatus]
  );

  const [filters, setFilters] = useState<InventoryFilterState>(normalizedInitial);
  const filtersRef = useRef<InventoryFilterState>(normalizedInitial);
  const [filterTrigger, setFilterTrigger] = useState<FilterTrigger>({
    nonce: 0,
    source: "initial",
  });
  const [isFiltering, setIsFiltering] = useState(false);
  const [totalCount, setTotalCount] = useState<number>(initialTotal);
  const [filterError, setFilterError] = useState(false);

  const expectedUrlQueryRef = useRef<string>(initialUrlQuery);

  // Sync if server component props change directly (e.g. router.refresh() or RSC link nav)
<<<<<<< HEAD
  const prevInitialKeyRef = useRef(initialFiltersKey);
  const prevInitialTotalRef = useRef(initialTotal);
  useEffect(() => {
    if (prevInitialKeyRef.current !== initialFiltersKey) {
      prevInitialKeyRef.current = initialFiltersKey;
      prevInitialTotalRef.current = initialTotal;
      setFilters(normalizedInitial);
      setTotalCount(initialTotal);
      setFilterError(false);
      setIsFiltering(false);
      setFilterTrigger({ nonce: 0, source: "initial" });
    } else if (
      prevInitialTotalRef.current !== initialTotal &&
      buildFilterKey(filtersRef.current) === initialFiltersKey
    ) {
      prevInitialTotalRef.current = initialTotal;
      setTotalCount(initialTotal);
    }
  }, [initialFiltersKey, initialTotal, normalizedInitial]);
=======
  const [syncedInitialKey, setSyncedInitialKey] = useState(initialFiltersKey);
  const [syncedInitialTotal, setSyncedInitialTotal] = useState(initialTotal);
  if (syncedInitialKey !== initialFiltersKey) {
    setSyncedInitialKey(initialFiltersKey);
    setSyncedInitialTotal(initialTotal);
    setFilters(normalizedInitial);
    setTotalCount(initialTotal);
    setFilterError(false);
    setIsFiltering(false);
    setFilterTrigger({ nonce: 0, source: "initial" });
  } else if (
    syncedInitialTotal !== initialTotal &&
    buildFilterKey(filters) === initialFiltersKey
  ) {
    setSyncedInitialTotal(initialTotal);
    setTotalCount(initialTotal);
  }
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a

  const handleExternalSync = useCallback((nextFilters: InventoryFilterState) => {
    filtersRef.current = nextFilters;
    setFilters(nextFilters);
    setFilterError(false);
    setFilterTrigger((prev) => ({ nonce: prev.nonce + 1, source: "external" }));
  }, []);

  const updateFilters = useCallback(
    (
      updates: Partial<InventoryFilterState>,
      options?: { forceReload?: boolean; scrollTop?: boolean }
    ) => {
      const current = filtersRef.current;
      const nextBrand = "brand" in updates ? (updates.brand ?? "") : current.brand;
      const brandChanged = nextBrand !== current.brand;

      const nextFilters: InventoryFilterState = {
        search:
          "search" in updates ? (updates.search?.trim() ?? "") : current.search,
        category: "category" in updates ? (updates.category ?? "") : current.category,
        brand: nextBrand,
        box: !enableBox
          ? ""
          : "box" in updates
          ? (updates.box ?? "")
          : brandChanged
          ? ""
          : current.box,
        status: normalizeStatus(
          "status" in updates ? updates.status : current.status,
          enableStatus
        ),
        sort: normalizeSort("sort" in updates ? updates.sort : current.sort),
      };

      const prevKey = buildFilterKey(current);
      const nextKey = buildFilterKey(nextFilters);

      if (prevKey === nextKey && !options?.forceReload) {
        return;
      }

      filtersRef.current = nextFilters;
      setFilters(nextFilters);
      setFilterError(false);
      setIsFiltering(true);
      setFilterTrigger((prev) => ({ nonce: prev.nonce + 1, source: "user" }));

      const nextQuery = buildQueryString(nextFilters, {
        includeBox: enableBox,
        includeStatus: enableStatus,
      });
      expectedUrlQueryRef.current = nextQuery;

      if (typeof window !== "undefined") {
        const nextUrl = nextQuery ? `${pathname}?${nextQuery}` : pathname;
        window.history.replaceState(null, "", nextUrl);

        if (options?.scrollTop || window.scrollY > 80) {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      }
    },
    [enableBox, enableStatus, pathname]
  );

  const resetFilters = useCallback(() => {
    updateFilters(
      {
        search: "",
        category: "",
        brand: "",
        box: "",
        status: "active",
        sort: "latest",
      },
      { forceReload: filterError, scrollTop: true }
    );
  }, [filterError, updateFilters]);

  const retryFilter = useCallback(() => {
    setFilterError(false);
    setIsFiltering(true);
    setFilterTrigger((prev) => ({ nonce: prev.nonce + 1, source: "user" }));
  }, []);

  const activeFiltersKey = useMemo(() => buildFilterKey(filters), [filters]);

  const value = useMemo<InventoryFilterContextValue>(
    () => ({
      filters,
      initialFiltersKey,
      activeFiltersKey,
      filterTrigger,
      isFiltering,
      setIsFiltering,
      totalCount,
      setTotalCount,
      filterError,
      setFilterError,
      enableStatus,
      enableBox,
      updateFilters,
      resetFilters,
      retryFilter,
    }),
    [
      filters,
      initialFiltersKey,
      activeFiltersKey,
      filterTrigger,
      isFiltering,
      totalCount,
      filterError,
      enableStatus,
      enableBox,
      updateFilters,
      resetFilters,
      retryFilter,
    ]
  );

  return (
    <InventoryFilterContext.Provider value={value}>
      <Suspense fallback={null}>
        <SearchParamsWatcher
          initialFilters={normalizedInitial}
          initialFiltersKey={initialFiltersKey}
          initialUrlQuery={initialUrlQuery}
          enableBox={enableBox}
          enableStatus={enableStatus}
          filtersRef={filtersRef}
          expectedUrlQueryRef={expectedUrlQueryRef}
          onExternalSync={handleExternalSync}
        />
      </Suspense>
      {children}
    </InventoryFilterContext.Provider>
  );
}

export function useInventoryFilter(): InventoryFilterContextValue {
  const ctx = useContext(InventoryFilterContext);
  if (!ctx) {
    throw new Error("useInventoryFilter must be used within an InventoryFilterProvider");
  }
  return ctx;
}

