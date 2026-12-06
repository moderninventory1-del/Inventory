"use client";
// src/components/admin/AdminPageHeader.tsx
// Interactive admin inventory header with slide-up collapse and sticky docked search bar

import { useState, useCallback, useRef, useEffect } from "react";
import { WifiOff, RefreshCw, HardDrive, CheckCircle2 } from "lucide-react";
import SearchFilterBar from "@/components/shared/SearchFilterBar";
import MobileMenuButton from "@/components/admin/MobileMenuButton";
import { useInventoryFilter } from "@/components/shared/InventoryFilterContext";
import { useOfflineSync } from "@/components/shared/OfflineSyncProvider";
import { getAdminSyncMeta, getOpenedItems } from "@/lib/offline-db";
import RecentOfflineModal from "@/components/shared/RecentOfflineModal";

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
  const {
    isOnline,
    isSyncingAdmin,
    adminItemCount,
    adminSyncVersion,
    syncAdminNow,
  } = useOfflineSync();

  const [brands, setBrands] = useState(initialBrands);
  const [categories, setCategories] = useState(initialCategories);
  const [openedCount, setOpenedCount] = useState(0);
  const [showRecentModal, setShowRecentModal] = useState(false);

  const [isSearchActive, setIsSearchActive] = useState(false);
  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    Promise.all([getAdminSyncMeta(), getOpenedItems("admin")]).then(
      ([meta, opened]) => {
        if (!active) return;
        if (meta?.brands && meta.brands.length > 0) {
          setBrands(meta.brands);
        }
        if (meta?.categories && meta.categories.length > 0) {
          setCategories(meta.categories);
        }
        setOpenedCount(opened.length);
      }
    );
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
            <button
              type="button"
              onClick={() => setShowRecentModal(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "6px 11px",
                borderRadius: "100px",
                fontSize: "12px",
                fontWeight: 600,
                color: "var(--color-text-secondary)",
                background: "var(--color-bg-card)",
                border: "1px solid var(--color-border)",
                cursor: "pointer",
              }}
              title="View last 10 opened items & photos stored offline"
            >
              <HardDrive size={12} />
              <span>Saved ({openedCount}/10)</span>
            </button>

            {!isOnline ? (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "6px 11px",
                  borderRadius: "100px",
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "#b45309",
                  background: "rgba(245, 158, 11, 0.12)",
                  border: "1px solid rgba(245, 158, 11, 0.3)",
                }}
              >
                <WifiOff size={12} />
                <span>Offline DB{adminItemCount > 0 ? ` (${adminItemCount})` : ""}</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => void syncAdminNow(true)}
                disabled={isSyncingAdmin}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "6px 11px",
                  borderRadius: "100px",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: isSyncingAdmin ? "var(--color-accent)" : "var(--color-text-secondary)",
                  background: "var(--color-bg-card)",
                  border: "1px solid var(--color-border)",
                  cursor: "pointer",
                }}
                title="Sync offline admin database from server"
              >
                {isSyncingAdmin ? (
                  <RefreshCw size={12} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={12} color="#059669" />
                )}
                <span>
                  {isSyncingAdmin
                    ? "Syncing…"
                    : adminItemCount > 0
                    ? `${adminItemCount} Offline Ready`
                    : "Sync DB"}
                </span>
              </button>
            )}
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

      <RecentOfflineModal
        isOpen={showRecentModal}
        onClose={() => setShowRecentModal(false)}
        scope="admin"
      />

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
          top: 0;
          z-index: 35;
          background: rgba(251, 251, 253, 0.94);
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          padding-top: 6px;
          padding-bottom: 12px;
          margin-bottom: 16px;
          transition: all 240ms cubic-bezier(0.16, 1, 0.3, 1);
        }

        .sticky-search-container.search-docked {
          padding-top: 10px;
          padding-bottom: 12px;
        }
      `}</style>
    </div>
  );
}
