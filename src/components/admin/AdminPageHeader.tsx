"use client";
// src/components/admin/AdminPageHeader.tsx
// Interactive admin inventory header with slide-up collapse and sticky docked search bar

import { useState, useCallback, useRef, useEffect } from "react";
import SearchFilterBar from "@/components/shared/SearchFilterBar";
import MobileMenuButton from "@/components/admin/MobileMenuButton";
import ConnectionStatusPill from "@/components/shared/ConnectionStatusPill";
import { useInventoryFilter } from "@/components/shared/InventoryFilterContext";
import { useOfflineSync } from "@/components/shared/OfflineSyncProvider";
import { getAdminSyncMeta } from "@/lib/offline-db";

interface AdminPageHeaderProps {
  totalCount?: number;
  statusLabel?: string;
  brands: { id: string; name: string }[];
  categories: { id: string; name: string }[] | string[];
  boxes?: { key: string; name: string }[];
}

export default function AdminPageHeader({
  brands: initialBrands,
  categories: initialCategories,
  boxes,
}: AdminPageHeaderProps) {
  const { filters, totalCount, isFiltering } = useInventoryFilter();
  const { adminSyncVersion } = useOfflineSync();

  const [brands, setBrands] = useState(initialBrands);
  const [categories, setCategories] = useState(initialCategories);

  const [isSearchActive, setIsSearchActive] = useState(false);
  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    getAdminSyncMeta().then((meta) => {
      if (!active) return;
      if (meta?.brands && meta.brands.length > 0) {
        setBrands(meta.brands);
      }
      if (meta?.categories && meta.categories.length > 0) {
        setCategories(meta.categories);
      }
    });
    return () => {
      active = false;
    };
  }, [adminSyncVersion]);

  const liveStatusLabel =
    filters.status === "deleted"
      ? "deleted "
      : filters.status === "active"
      ? "active "
      : "";

  const handleSearchActiveChange = useCallback((active: boolean) => {
    setIsSearchActive(active);
    if (active && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  return (
    <div ref={headerRef} className="admin-header-wrapper">
      {/* ── 1. Top Admin Inventory Title & Add Item Action (collapses on search) ── */}
      <section
        className={`admin-hero-header ${isSearchActive ? "collapsed" : ""}`}
        aria-hidden={isSearchActive}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: "16px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <MobileMenuButton />
            <div>
              <h1
                style={{
                  fontSize: "24px",
                  fontWeight: 800,
                  letterSpacing: "-0.035em",
                  color: "var(--color-text-primary)",
                  lineHeight: 1.2,
                }}
              >
                Inventory
              </h1>
              <p
                style={{
                  fontSize: "13.5px",
                  color: "var(--color-text-muted)",
                  marginTop: "3px",
                  display: "flex",
                  alignItems: "center",
                  gap: "5px",
                }}
              >
                {isFiltering ? (
                  <>
                    <span
                      className="skeleton"
                      style={{
                        display: "inline-block",
                        width: "30px",
                        height: "15px",
                        borderRadius: "4px",
                      }}
                    />
                    <span>{liveStatusLabel}items</span>
                  </>
                ) : (
                  <>
                    <strong
                      style={{ color: "var(--color-text-secondary)", fontWeight: 700 }}
                      className="tabular-nums"
                    >
                      {totalCount}
                    </strong>
                    <span>
                      {liveStatusLabel}item{totalCount !== 1 ? "s" : ""}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <ConnectionStatusPill scope="admin" size="md" interactive />
          </div>
        </div>
      </section>

      {/* ── 2. Sticky Docked Search & Filters (Slides to top on search) ── */}
      <div className={`sticky-search-container ${isSearchActive ? "search-docked" : ""}`}>
        <SearchFilterBar
          brands={brands}
          categories={categories}
          showStatusFilter={true}
          showBoxFilter={true}
          initialBoxes={boxes}
          placeholder="Search by model, brand, ID…"
          onSearchActiveChange={handleSearchActiveChange}
        />
        {isFiltering && (
          <div
            className="filter-progress-track"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              marginTop: 0,
            }}
            aria-hidden="true"
          >
            <div className="filter-progress-indicator" />
          </div>
        )}
      </div>

      <style>{`
        .admin-hero-header {
          max-height: 120px;
          opacity: 1;
          transform: translateY(0);
          overflow: hidden;
          transition: max-height 320ms cubic-bezier(0.16, 1, 0.3, 1),
                      opacity 240ms cubic-bezier(0.16, 1, 0.3, 1),
                      transform 320ms cubic-bezier(0.16, 1, 0.3, 1),
                      margin-bottom 320ms cubic-bezier(0.16, 1, 0.3, 1);
        }

        .admin-hero-header.collapsed {
          max-height: 0px !important;
          opacity: 0 !important;
          margin-top: 0 !important;
          margin-bottom: 0 !important;
          transform: translateY(-24px) !important;
          pointer-events: none !important;
        }

        .sticky-search-container {
          position: sticky;
          top: 8px;
          z-index: 35;
          margin-bottom: 18px;
          transition: all 240ms cubic-bezier(0.16, 1, 0.3, 1);
        }

        .sticky-search-container.search-docked {
          top: 8px;
        }
      `}</style>
    </div>
  );
}
