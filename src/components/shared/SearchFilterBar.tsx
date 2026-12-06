"use client";
// src/components/shared/SearchFilterBar.tsx
// Instant responsive search + iOS-inspired dropdown filter bar backed by synchronous InventoryFilterContext

import { useCallback, useEffect, useRef, useState } from "react";
import { Search, Loader2, Tag, Tv2, Filter, RotateCcw, ArrowUpDown, Package } from "lucide-react";
import { ITEM_CATEGORIES } from "@/types";
import { extractItemIdFromQuery } from "@/lib/utils";
import IOSDropdown from "./IOSDropdown";
import { useInventoryFilter } from "./InventoryFilterContext";
import { getAllAdminItems } from "@/lib/offline-db";
import { getOfflineBoxesForBrand } from "@/lib/offline-search";

type DropdownKey = "category" | "brand" | "box" | "status";

interface SearchFilterBarProps {
  brands: { id: string; name: string }[];
  categories?: { id: string; name: string }[] | string[];
  showStatusFilter?: boolean;
  showBoxFilter?: boolean;
  initialBoxes?: { key: string; name: string }[];
  placeholder?: string;
  onSearchActiveChange?: (active: boolean) => void;
}

function getEffectiveSearchValue(raw: string): string {
  const clean = raw.trim();
  const extractedId = extractItemIdFromQuery(clean);
  return extractedId || clean;
}

export default function SearchFilterBar({
  brands,
  categories,
  showStatusFilter,
  showBoxFilter,
  initialBoxes,
  placeholder,
  onSearchActiveChange,
}: SearchFilterBarProps) {
  const {
    filters,
    isFiltering,
    filterError,
    updateFilters,
    resetFilters,
  } = useInventoryFilter();

  const categoryList: string[] =
    categories && categories.length > 0
      ? categories.map((c) => (typeof c === "string" ? c : c.name))
      : ITEM_CATEGORIES;

  // Local input value for typing responsiveness; context holds committed active search
  const [searchValue, setSearchValue] = useState(filters.search);
  const [boxesState, setBoxesState] = useState<{
    brandId: string;
    boxes: { key: string; name: string }[];
    loadingForBrand: string | null;
  }>(() => ({
    brandId: filters.brand,
    boxes: initialBoxes || [],
    loadingForBrand: null,
  }));

  const boxes = filters.brand && boxesState.brandId === filters.brand ? boxesState.boxes : [];
  const isLoadingBoxes =
    Boolean(showBoxFilter) &&
    Boolean(filters.brand) &&
    boxesState.brandId !== filters.brand;

  const controlsRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerDownInsideRef = useRef(false);

  const [isFocused, setIsFocused] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<DropdownKey | null>(null);
  const openDropdownRef = useRef<DropdownKey | null>(null);
  const pointerDownResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [holdSearchWhileDropdownOpen, setHoldSearchWhileDropdownOpen] = useState(false);

  useEffect(() => {
    openDropdownRef.current = openDropdown;
  }, [openDropdown]);

  useEffect(() => {
    return () => {
      if (pointerDownResetTimerRef.current) {
        clearTimeout(pointerDownResetTimerRef.current);
      }
    };
  }, []);

  const isSearchActive =
    isFocused || Boolean(searchValue) || (holdSearchWhileDropdownOpen && openDropdown !== null);

  // Sync local search input only when context search changes externally (Reset, Clear, Back, etc.)
  const [syncedContextSearch, setSyncedContextSearch] = useState(filters.search);
  if (syncedContextSearch !== filters.search) {
    setSyncedContextSearch(filters.search);
    setSearchValue(filters.search);
  }

  // Skip redundant /api/admin/boxes call on mount when SSR already supplied initialBoxes for initial brand
  const skipInitialBoxFetchRef = useRef(
    Boolean(showBoxFilter && initialBoxes !== undefined && filters.brand)
  );
  const initialMountBrandRef = useRef(filters.brand);

  useEffect(() => {
    if (!showBoxFilter) return;

    if (!filters.brand) {
      return;
    }

    if (
      skipInitialBoxFetchRef.current &&
      filters.brand === initialMountBrandRef.current
    ) {
      skipInitialBoxFetchRef.current = false;
      return;
    }
    skipInitialBoxFetchRef.current = false;

    const targetBrand = filters.brand;
    const controller = new AbortController();

    async function loadBoxes() {
      const adminItems = await getAllAdminItems();
      if (controller.signal.aborted) return;

      if (adminItems.length > 0) {
        setBoxesState({
          brandId: targetBrand,
          boxes: getOfflineBoxesForBrand(adminItems, targetBrand),
          loadingForBrand: null,
        });
        return;
      }

      try {
        const res = await fetch(`/api/admin/boxes?brandId=${encodeURIComponent(targetBrand)}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) throw new Error("Failed to fetch boxes");
        const data = await res.json();
        if (!controller.signal.aborted) {
          setBoxesState({
            brandId: targetBrand,
            boxes: Array.isArray(data.boxes) ? data.boxes : [],
            loadingForBrand: null,
          });
        }
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          console.error("Failed to load boxes for brand:", err);
          setBoxesState({
            brandId: targetBrand,
            boxes: [],
            loadingForBrand: null,
          });
        }
      }
    }

    loadBoxes();

    return () => {
      controller.abort();
    };
  }, [filters.brand, showBoxFilter]);

  const clearPendingSearchTimer = useCallback(() => {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
  }, []);

  const flushPendingSearch = useCallback((): string => {
    clearPendingSearchTimer();
    const effectiveSearch = getEffectiveSearchValue(searchValue);
    if (effectiveSearch !== searchValue && extractItemIdFromQuery(searchValue.trim())) {
      setSearchValue(effectiveSearch);
    }
    return effectiveSearch;
  }, [clearPendingSearchTimer, searchValue]);

  const handleDismissSearchKeyboard = useCallback(() => {
    inputRef.current?.blur();
    if (typeof document !== "undefined") {
      (document.activeElement as HTMLElement)?.blur?.();
    }
    setIsFocused(false);
  }, []);

  // Coordinate dropdown open/close so collapsed hero won't slide under an open desktop popover
  const handleDropdownOpenChange = useCallback(
    (key: DropdownKey, open: boolean) => {
      if (open) {
        openDropdownRef.current = key;
        setOpenDropdown(key);
        if (isFocused || Boolean(searchValue)) {
          setHoldSearchWhileDropdownOpen(true);
        }
      } else if (openDropdownRef.current === key || openDropdownRef.current === null) {
        openDropdownRef.current = null;
        setOpenDropdown(null);
        setHoldSearchWhileDropdownOpen(false);
        if (typeof document !== "undefined" && document.activeElement !== inputRef.current) {
          setIsFocused(false);
        }
      }
    },
    [isFocused, searchValue]
  );

  // Dismiss keyboard & flush search ONLY when tapping outside ALL filter controls and dropdown portals
  useEffect(() => {
    const handlePointerDownOutside = (e: Event) => {
      if (!isFocused && document.activeElement !== inputRef.current) return;

      const target = e.target as Node | null;
      if (!target) return;

      if (controlsRef.current && controlsRef.current.contains(target)) {
        return;
      }
      if (target instanceof Element && target.closest('[data-ios-dropdown-portal="true"]')) {
        return;
      }

      handleDismissSearchKeyboard();

      const finalSearch = getEffectiveSearchValue(searchValue);
      if (finalSearch !== filters.search) {
        clearPendingSearchTimer();
        updateFilters({ search: finalSearch });
      }
    };

    const handleWindowScroll = () => {
      if (document.activeElement === inputRef.current) {
        handleDismissSearchKeyboard();
      }
    };

    document.addEventListener("mousedown", handlePointerDownOutside, true);
    document.addEventListener("touchstart", handlePointerDownOutside, true);
    window.addEventListener("scroll", handleWindowScroll, { passive: true });

    return () => {
      document.removeEventListener("mousedown", handlePointerDownOutside, true);
      document.removeEventListener("touchstart", handlePointerDownOutside, true);
      window.removeEventListener("scroll", handleWindowScroll);
    };
  }, [
    isFocused,
    searchValue,
    filters.search,
    clearPendingSearchTimer,
    updateFilters,
    handleDismissSearchKeyboard,
  ]);

  useEffect(() => {
    onSearchActiveChange?.(isSearchActive);
  }, [isSearchActive, onSearchActiveChange]);

  // Auto-debounce search: wait 1 second of inactivity after typing before searching
  useEffect(() => {
    const effectiveSearch = getEffectiveSearchValue(searchValue);
    if (effectiveSearch === filters.search) return;

    clearPendingSearchTimer();

    searchTimerRef.current = setTimeout(() => {
      updateFilters({ search: getEffectiveSearchValue(searchValue) });
    }, 1000);

    return () => {
      clearPendingSearchTimer();
    };
  }, [searchValue, filters.search, clearPendingSearchTimer, updateFilters]);

  function handleInputFocus() {
    setIsFocused(true);
    if (typeof window !== "undefined" && window.scrollY > 40) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function handleClearSearch() {
    clearPendingSearchTimer();
    setHoldSearchWhileDropdownOpen(false);
    setIsFocused(false);
    setSearchValue("");
    inputRef.current?.blur();
    updateFilters({ search: "" }, { scrollTop: true });
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const pastedText = e.clipboardData.getData("text");
    const extractedId = extractItemIdFromQuery(pastedText);
    if (extractedId) {
      e.preventDefault();
      clearPendingSearchTimer();
      setSearchValue(extractedId);
      updateFilters({ search: extractedId }, { forceReload: filterError, scrollTop: true });
      inputRef.current?.blur();
      setIsFocused(false);
    }
  }

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    const extractedId = extractItemIdFromQuery(val);
    if (extractedId && (val.includes("/") || val.startsWith("http"))) {
      clearPendingSearchTimer();
      setSearchValue(extractedId);
      updateFilters({ search: extractedId }, { forceReload: filterError, scrollTop: true });
      inputRef.current?.blur();
      setIsFocused(false);
      return;
    }
    setSearchValue(val);
  }

  function handleSearchSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault();
    clearPendingSearchTimer();
    inputRef.current?.blur();
    if (typeof document !== "undefined") {
      (document.activeElement as HTMLElement)?.blur?.();
    }
    setIsFocused(false);

    const finalSearch = getEffectiveSearchValue(searchValue);
    if (finalSearch !== searchValue) {
      setSearchValue(finalSearch);
    }
    updateFilters(
      { search: finalSearch },
      { forceReload: filterError, scrollTop: true }
    );
  }

  function handleToggleSort() {
    handleDismissSearchKeyboard();
    const flushedSearch = flushPendingSearch();
    const nextSort = filters.sort === "oldest" ? "latest" : "oldest";
    updateFilters(
      { sort: nextSort, search: flushedSearch },
      { forceReload: filterError, scrollTop: true }
    );
  }

  function handleResetAll() {
    clearPendingSearchTimer();
    setHoldSearchWhileDropdownOpen(false);
    setOpenDropdown(null);
    setIsFocused(false);
    inputRef.current?.blur();
    setSearchValue("");
    setBoxesState({ brandId: "", boxes: [], loadingForBrand: null });
    resetFilters();
  }

  const hasFilters =
    Boolean(searchValue) ||
    Boolean(filters.category) ||
    Boolean(filters.brand) ||
    Boolean(filters.box) ||
    (showStatusFilter && filters.status !== "active");

  return (
    <div
      ref={controlsRef}
      onPointerDownCapture={() => {
        pointerDownInsideRef.current = true;
        if (pointerDownResetTimerRef.current) {
          clearTimeout(pointerDownResetTimerRef.current);
        }
        pointerDownResetTimerRef.current = setTimeout(() => {
          pointerDownInsideRef.current = false;
        }, 150);
      }}
      className="clay-search-tray"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        padding: "14px 16px",
        borderRadius: "26px",
        background: "linear-gradient(145deg, rgba(255, 255, 255, 0.96) 0%, rgba(239, 244, 252, 0.94) 100%)",
        backdropFilter: "blur(18px)",
        WebkitBackdropFilter: "blur(18px)",
        border: "1.5px solid rgba(255, 255, 255, 0.9)",
        boxShadow:
          "10px 14px 26px rgba(148, 163, 184, 0.25), -6px -6px 16px rgba(255, 255, 255, 0.92), inset 3px 3px 6px rgba(255, 255, 255, 0.95), inset -3px -3px 7px rgba(148, 163, 184, 0.14)",
      }}
      data-filter-pending={isFiltering ? "" : undefined}
    >
      {/* ── Search Bar Row ── */}
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <form
          onSubmit={handleSearchSubmit}
          style={{ position: "relative", flex: 1 }}
        >
          <button
            type="submit"
            onMouseDown={(e) => e.preventDefault()}
            aria-label="Search"
            title="Search"
            style={{
              position: "absolute",
              left: "6px",
              top: "50%",
              transform: "translateY(-50%)",
              background: "transparent",
              border: "none",
              padding: "8px",
              cursor: "pointer",
              color: "var(--color-accent)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "50%",
            }}
          >
            <Search size={16} />
          </button>
          <input
            ref={inputRef}
            type="text"
            value={searchValue}
            onFocus={handleInputFocus}
            onClick={handleInputFocus}
            onChange={handleSearchChange}
            onPaste={handlePaste}
            onBlur={() => {
              if (!pointerDownInsideRef.current && !holdSearchWhileDropdownOpen) {
                setIsFocused(false);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleSearchSubmit(e);
              } else if (e.key === "Escape") {
                handleDismissSearchKeyboard();
              }
            }}
            placeholder={placeholder ?? "Search by model number or brand…"}
            className="input-field search-input"
            style={{
              paddingLeft: "40px",
              paddingRight: "96px",
              height: "46px",
              borderRadius: "999px",
              fontSize: "14.5px",
              fontWeight: 550,
            }}
            aria-label="Search inventory"
            enterKeyHint="search"
          />

          <div
            style={{
              position: "absolute",
              right: "6px",
              top: "50%",
              transform: "translateY(-50%)",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            {isFiltering && (
              <Loader2
                size={15}
                className="animate-spin"
                style={{ color: "var(--color-accent)", flexShrink: 0 }}
              />
            )}

            {/* Sculpted Clay Blue Search Button */}
            <button
              type="submit"
              onMouseDown={(e) => e.preventDefault()}
              aria-label="Search"
              className="search-submit-btn"
              title="Search inventory"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "5px",
                padding: "7px 15px",
                height: "34px",
                borderRadius: "999px",
                background: "var(--gradient-accent)",
                color: "#ffffff",
                border: "1px solid rgba(255, 255, 255, 0.35)",
                fontSize: "13px",
                fontWeight: 750,
                cursor: "pointer",
                boxShadow:
                  "0 6px 14px rgba(37, 99, 235, 0.36), inset 1.5px 2px 4px rgba(255, 255, 255, 0.42), inset -2px -2px 4px rgba(29, 78, 216, 0.48)",
                transition: "transform 150ms ease, filter 150ms ease",
                flexShrink: 0,
                userSelect: "none",
              }}
            >
              <Search size={13} strokeWidth={2.4} />
              <span className="search-submit-label">Search</span>
            </button>
          </div>
        </form>

        {isSearchActive && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClearSearch}
            className="search-clear-btn search-cancel-btn animate-fade-in"
            style={{
              background: "var(--clay-surface)",
              border: "1px solid rgba(255, 255, 255, 0.9)",
              borderRadius: "999px",
              boxShadow: "var(--shadow-clay-pill)",
              color: "var(--color-accent)",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
              padding: "8px 14px",
              flexShrink: 0,
              userSelect: "none",
            }}
            aria-label="Clear search"
            title="Clear search"
          >
            Clear
          </button>
        )}
      </div>

      <style>{`
        .search-submit-btn:hover {
          filter: brightness(1.05);
        }
        .search-submit-btn:active {
          transform: scale(0.94) !important;
        }
        @media (max-width: 440px) {
          .search-submit-label {
            display: none;
          }
          .search-submit-btn {
            padding: 7px 10px !important;
            border-radius: 50% !important;
            width: 34px !important;
          }
          .search-input {
            padding-right: 48px !important;
          }
        }
        .filter-dropdowns-row::-webkit-scrollbar {
          display: none;
        }
        @media (min-width: 768px) {
          .filter-dropdowns-row {
            overflow: visible !important;
            overflow-x: visible !important;
            overflow-y: visible !important;
            flex-wrap: wrap !important;
          }
        }
        .filter-reset-pill:active {
          transform: scale(0.95) !important;
        }
        .sort-toggle-btn:hover {
          transform: translateY(-1px);
        }
        .sort-toggle-btn:active {
          transform: scale(0.95) !important;
        }
      `}</style>

      {/* ── iOS-inspired Dropdowns Row ── */}
      <div
        className="filter-dropdowns-row"
        style={{
          display: "flex",
          gap: "8px",
          alignItems: "center",
          flexWrap: "nowrap",
          overflowX: "auto",
          WebkitOverflowScrolling: "touch",
          scrollbarWidth: "none",
          padding: "2px 0 4px",
        }}
      >
        {/* Category iOS Dropdown */}
        <IOSDropdown
          label="Category"
          allLabel="All Categories"
          options={categoryList.map((c) => ({ value: c, label: c }))}
          selectedValue={filters.category}
          onChange={(val) => {
            const flushedSearch = flushPendingSearch();
            updateFilters(
              { category: val, search: flushedSearch },
              { forceReload: filterError }
            );
          }}
          onOpenChange={(open) => handleDropdownOpenChange("category", open)}
          icon={<Tag size={12} />}
        />

        {/* Brand iOS Dropdown */}
        <IOSDropdown
          label="Brand"
          allLabel="All Brands"
          options={brands.map((b) => ({ value: b.id, label: b.name }))}
          selectedValue={filters.brand}
          onChange={(val) => {
            const flushedSearch = flushPendingSearch();
            updateFilters(
              { brand: val, box: "", search: flushedSearch },
              { forceReload: filterError }
            );
          }}
          onOpenChange={(open) => handleDropdownOpenChange("brand", open)}
          icon={<Tv2 size={12} />}
        />

        {/* Box Location iOS Dropdown (Admin only: visible ONLY when brand is selected) */}
        {showBoxFilter && Boolean(filters.brand) && (
          <IOSDropdown
            label="Box"
            allLabel={isLoadingBoxes ? "Loading boxes…" : "All Boxes"}
            options={boxes.map((b) => ({ value: b.key, label: b.name }))}
            selectedValue={filters.box}
            isLoading={isLoadingBoxes}
            onChange={(val) => {
              const flushedSearch = flushPendingSearch();
              updateFilters(
                { box: val, search: flushedSearch },
                { forceReload: filterError }
              );
            }}
            onOpenChange={(open) => handleDropdownOpenChange("box", open)}
            icon={<Package size={12} />}
          />
        )}

        {/* Status iOS Dropdown (Admin only) */}
        {showStatusFilter && (
          <IOSDropdown
            label="Status"
            hideAllOption
            defaultValue="active"
            options={[
              { value: "active", label: "Active Only" },
              { value: "deleted", label: "Deleted Only" },
              { value: "all", label: "All Items" },
            ]}
            selectedValue={filters.status}
            onChange={(val) => {
              const flushedSearch = flushPendingSearch();
              updateFilters(
                { status: val || "active", search: flushedSearch },
                { forceReload: filterError }
              );
            }}
            onOpenChange={(open) => handleDropdownOpenChange("status", open)}
            icon={<Filter size={12} />}
          />
        )}

        {/* Reset Filter Button — Claymorphism Pill */}
        {hasFilters && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleResetAll}
            className="btn-secondary filter-reset-pill animate-fade-in"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              padding: "7px 14px",
              borderRadius: "999px",
              fontSize: "12.5px",
              fontWeight: 650,
              color: "#dc2626",
              background: "linear-gradient(145deg, #fff5f5 0%, #ffe4e6 100%)",
              border: "1px solid rgba(255, 255, 255, 0.88)",
              boxShadow:
                "4px 5px 11px rgba(239, 68, 68, 0.14), -3px -3px 8px rgba(255, 255, 255, 0.9), inset 1.5px 1.5px 3px rgba(255, 255, 255, 0.9)",
              cursor: "pointer",
              whiteSpace: "nowrap",
              flexShrink: 0,
              transition: "all 150ms ease",
              userSelect: "none",
            }}
            title="Reset filters"
          >
            <RotateCcw size={11} />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* ── Toggle Sort Button (Claymorphism Sculpted Capsule) ── */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          alignItems: "center",
          marginTop: "2px",
          paddingRight: "2px",
        }}
      >
        {(() => {
          const isDeletedMode = filters.status === "deleted";
          const sortLabel = isDeletedMode
            ? filters.sort === "oldest"
              ? "Oldest Deleted"
              : "Recently Deleted"
            : filters.sort === "oldest"
            ? "Oldest First"
            : "Latest First";
          const sortTitle = isDeletedMode
            ? filters.sort === "oldest"
              ? "Currently sorted Oldest Deleted First. Click to switch to Recently Deleted."
              : "Currently sorted Recently Deleted (Default). Click to switch to Oldest Deleted First."
            : filters.sort === "oldest"
            ? "Currently sorted Oldest First. Click to switch to Latest First."
            : "Currently sorted Latest First (Default). Click to switch to Oldest First.";
          const sortAriaLabel = `Current sort order: ${sortLabel}. Click to toggle.`;

          return (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleToggleSort}
              className="sort-toggle-btn"
              aria-label={sortAriaLabel}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "7px 14px",
                borderRadius: "999px",
                fontSize: "12.5px",
                fontWeight: 750,
                letterSpacing: "-0.01em",
                cursor: "pointer",
                border: "1px solid rgba(255, 255, 255, 0.35)",
                background:
                  filters.sort === "oldest"
                    ? "var(--gradient-accent)"
                    : "linear-gradient(145deg, #334155 0%, #1e293b 100%)",
                color: "#ffffff",
                boxShadow:
                  filters.sort === "oldest"
                    ? "0 6px 14px rgba(37, 99, 235, 0.34), -2px -2px 6px rgba(255, 255, 255, 0.7), inset 1.5px 2px 4px rgba(255, 255, 255, 0.4)"
                    : "0 6px 14px rgba(15, 23, 42, 0.24), -2px -2px 6px rgba(255, 255, 255, 0.75), inset 1.5px 2px 4px rgba(255, 255, 255, 0.22)",
                transition: "all 180ms cubic-bezier(0.16, 1, 0.3, 1)",
                userSelect: "none",
              }}
              title={sortTitle}
            >
              <ArrowUpDown
                size={12}
                strokeWidth={2.5}
                style={{
                  flexShrink: 0,
                  color: filters.sort === "oldest" ? "#ffffff" : "#cbd5e1",
                }}
              />
              <span>Sort: {sortLabel}</span>
            </button>
          );
        })()}
      </div>
    </div>
  );
}
