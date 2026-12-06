"use client";
// src/components/public/PublicPageHeader.tsx
// Premium Claymorphism storefront hero header + sticky search & filter tray

import { useState, useCallback, useRef, useEffect } from "react";
import { MapPin, Phone } from "lucide-react";
import SearchFilterBar from "@/components/shared/SearchFilterBar";
import BrandLogo from "@/components/shared/BrandLogo";
import ConnectionStatusPill from "@/components/shared/ConnectionStatusPill";
import { useInventoryFilter } from "@/components/shared/InventoryFilterContext";
import { useOfflineSync } from "@/components/shared/OfflineSyncProvider";
import { getPublicSyncMeta } from "@/lib/offline-db";

interface PublicPageHeaderProps {
  brands: { id: string; name: string }[];
  categories: { id: string; name: string }[] | string[];
}

export default function PublicPageHeader({
  brands: initialBrands,
  categories: initialCategories,
}: PublicPageHeaderProps) {
  const { isFiltering } = useInventoryFilter();
  const { publicSyncVersion } = useOfflineSync();

  const [brands, setBrands] = useState(initialBrands);
  const [categories, setCategories] = useState(initialCategories);

  const [isSearchActive, setIsSearchActive] = useState(false);
  const headerRef = useRef<HTMLDivElement>(null);

  // Keep brands/categories synced with IndexedDB offline metadata
  useEffect(() => {
    let active = true;
    getPublicSyncMeta().then((meta) => {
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
  }, [publicSyncVersion]);

  const handleSearchActiveChange = useCallback((active: boolean) => {
    setIsSearchActive(active);
    if (active && typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  return (
    <div ref={headerRef} className="public-header-wrapper">
      {/* ── 1. Top of the page: Premium Claymorphism Storefront Hero Card ── */}
      <section
        className={`brand-hero-card ${isSearchActive ? "collapsed" : ""}`}
        aria-hidden={isSearchActive}
      >
        <div className="hero-card-inner">
          {/* Top Brand Line: Logo Badge + Title + Unified Online/Offline Status */}
          <div className="hero-top-row">
            <div className="hero-brand-badge" aria-hidden="true">
              <BrandLogo size={24} color="#ffffff" />
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="hero-title-group">
                <h1 className="hero-title">Modern Electronics</h1>
                <ConnectionStatusPill scope="public" size="sm" interactive />
              </div>

              <div className="hero-address">
                <MapPin size={13} className="hero-map-icon" />
                <span>1590/1, sector 45B, Burail, Chandigarh</span>
              </div>
            </div>
          </div>

          {/* Quick Call Action Button & Storefront Tagline */}
          <div className="hero-action-row">
            <a
              href="tel:9872016790"
              className="hero-call-btn"
              title="Call Modern Electronics: 9872016790"
            >
              <Phone size={14} strokeWidth={2.4} />
              <span>Call: 9872016790</span>
            </a>
            <span className="hero-tagline">Genuine TV Spare Parts &amp; Boards</span>
          </div>
        </div>
      </section>

      {/* ── 2. Sticky Search Bar and Filters (Claymorphism Container) ── */}
      <div className={`sticky-search-container ${isSearchActive ? "search-docked" : ""}`}>
        <SearchFilterBar
          brands={brands}
          categories={categories}
          onSearchActiveChange={handleSearchActiveChange}
        />
        {isFiltering && (
          <div
            className="filter-progress-track"
            style={{
              position: "absolute",
              left: "18px",
              right: "18px",
              bottom: "4px",
              marginTop: 0,
            }}
            aria-hidden="true"
          >
            <div className="filter-progress-indicator" />
          </div>
        )}
      </div>

      <style>{`
        .brand-hero-card {
          max-height: 290px;
          opacity: 1;
          transform: translateY(0);
          overflow: visible;
          transition: max-height 340ms cubic-bezier(0.16, 1, 0.3, 1),
                      opacity 260ms cubic-bezier(0.16, 1, 0.3, 1),
                      transform 340ms cubic-bezier(0.16, 1, 0.3, 1),
                      margin-bottom 340ms cubic-bezier(0.16, 1, 0.3, 1);
          margin-bottom: 18px;
        }

        .brand-hero-card.collapsed {
          max-height: 0px !important;
          opacity: 0 !important;
          margin-top: 0 !important;
          margin-bottom: 0 !important;
          overflow: hidden !important;
          transform: translateY(-24px) !important;
          pointer-events: none !important;
        }

        .hero-card-inner {
          background: linear-gradient(145deg, #ffffff 0%, #eff4fc 100%);
          border: 1.5px solid rgba(255, 255, 255, 0.92);
          border-radius: 28px;
          padding: 20px 22px;
          box-shadow:
            12px 14px 28px rgba(148, 163, 184, 0.28),
            -8px -8px 20px rgba(255, 255, 255, 0.96),
            inset 4px 4px 8px rgba(255, 255, 255, 0.96),
            inset -4px -4px 10px rgba(148, 163, 184, 0.16);
          display: flex;
          flex-direction: column;
          gap: 15px;
        }

        .hero-top-row {
          display: flex;
          align-items: center;
          gap: 14px;
        }

        .hero-brand-badge {
          width: 48px;
          height: 48px;
          border-radius: 16px;
          background: linear-gradient(145deg, #4f8ef7 0%, #2563eb 55%, #1d4ed8 100%);
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          border: 1px solid rgba(255, 255, 255, 0.38);
          box-shadow:
            6px 8px 18px rgba(37, 99, 235, 0.36),
            -3px -3px 10px rgba(255, 255, 255, 0.72),
            inset 2px 3px 5px rgba(255, 255, 255, 0.45),
            inset -3px -3px 6px rgba(29, 78, 216, 0.5);
        }

        .hero-title-group {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }

        .hero-title {
          font-size: clamp(22px, 5.5vw, 30px);
          font-weight: 850;
          letter-spacing: -0.035em;
          color: var(--color-text-primary);
          line-height: 1.15;
          margin: 0;
          text-shadow:
            0 2px 0 rgba(255, 255, 255, 0.95),
            0 6px 14px rgba(148, 163, 184, 0.3);
        }

        .hero-address {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          font-weight: 550;
          color: var(--color-text-secondary);
          line-height: 1.4;
          margin-top: 5px;
        }

        .hero-map-icon {
          color: var(--color-accent);
          flex-shrink: 0;
        }

        .hero-action-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          padding-top: 12px;
          border-top: 1px dashed rgba(148, 163, 184, 0.28);
        }

        .hero-call-btn {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 9px 20px;
          border-radius: 999px;
          font-size: 13px;
          font-weight: 750;
          color: #ffffff !important;
          background: linear-gradient(145deg, #4f8ef7 0%, #2563eb 55%, #1d4ed8 100%);
          border: 1px solid rgba(255, 255, 255, 0.35);
          text-decoration: none;
          box-shadow:
            0 8px 18px -2px rgba(37, 99, 235, 0.38),
            -3px -3px 8px rgba(255, 255, 255, 0.72),
            inset 2px 3px 5px rgba(255, 255, 255, 0.42),
            inset -3px -3px 6px rgba(29, 78, 216, 0.48);
          transition: transform 160ms ease, box-shadow 160ms ease;
          user-select: none;
        }

        .hero-call-btn:hover {
          transform: translateY(-1.5px);
          box-shadow:
            0 12px 24px -2px rgba(37, 99, 235, 0.46),
            -3px -3px 10px rgba(255, 255, 255, 0.8),
            inset 2px 3px 6px rgba(255, 255, 255, 0.48),
            inset -3px -3px 6px rgba(29, 78, 216, 0.52);
        }

        .hero-call-btn:active {
          transform: scale(0.96);
        }

        .hero-tagline {
          font-size: 12.5px;
          font-weight: 650;
          color: var(--color-text-muted);
          padding: 5px 12px;
          border-radius: 999px;
          background: linear-gradient(145deg, #f8faff 0%, #eaf0fa 100%);
          border: 1px solid rgba(255, 255, 255, 0.85);
          box-shadow:
            inset 2px 2px 4px rgba(148, 163, 184, 0.16),
            inset -2px -2px 4px rgba(255, 255, 255, 0.85);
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

        @media (max-width: 480px) {
          .hero-card-inner {
            padding: 16px 16px;
            border-radius: 24px;
            gap: 12px;
          }
          .hero-brand-badge {
            width: 42px;
            height: 42px;
            border-radius: 14px;
          }
          .hero-top-row {
            gap: 11px;
          }
          .hero-action-row {
            flex-direction: column;
            align-items: stretch;
            gap: 9px;
          }
          .hero-call-btn {
            width: 100%;
            justify-content: center;
          }
          .hero-tagline {
            text-align: center;
          }
        }
      `}</style>
    </div>
  );
}
