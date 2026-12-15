"use client";
// src/components/admin/AdminItemDetailClient.tsx
// Offline-first Admin Item Detail View — loads from SSR, IndexedDB (last 10 opened + admin catalog),
// or admin API; stores last 10 opened admin items + photos offline.

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { formatDate } from "@/lib/utils";
import type { InventoryItem } from "@/types";
import {
  Tv2,
  Calendar,
  Tag,
  Package,
  Clock,
  Fingerprint,
  FileText,
  ChevronRight,
  ShieldCheck,
  WifiOff,
  HardDrive,
} from "lucide-react";
import ItemPhotoGallery from "@/components/public/ItemPhotoGallery";
import AdminItemDetailHeader from "@/components/admin/AdminItemDetailHeader";
import AdminWhatsAppShare from "@/components/admin/AdminWhatsAppShare";
import NotSureToggleButton from "@/components/admin/NotSureToggleButton";
import AdminRestoreBanner from "@/components/admin/AdminRestoreBanner";
import BackButton from "@/components/shared/BackButton";
import {
  getAdminItemById,
  getOpenedItemById,
  recordOpenedItem,
} from "@/lib/offline-db";
import { useOfflineSync } from "@/components/shared/OfflineSyncProvider";

interface AdminItemDetailClientProps {
  itemId?: string;
  initialItem?: InventoryItem | null;
}

function resolveAdminRouteId(
  propId?: string,
  paramId?: string | string[],
  searchId?: string | null
): string {
  if (propId) return propId;
  if (searchId) return searchId;
  if (typeof paramId === "string" && paramId) return paramId;
  if (Array.isArray(paramId) && paramId[0]) return paramId[0];
  if (typeof window !== "undefined") {
    const queryId = new URLSearchParams(window.location.search).get("id");
    if (queryId) return queryId;
    const match = window.location.pathname.match(/\/admin\/inventory\/([^/?#]+)/);
    if (match?.[1] && match[1] !== "new") {
      return decodeURIComponent(match[1]);
    }
  }
  return "";
}

const emptySubscribe = () => () => {};

function useIsHydrated(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export default function AdminItemDetailClient({
  itemId,
  initialItem = null,
}: AdminItemDetailClientProps) {
  const params = useParams();
  const searchParams = useSearchParams();
  const searchId = searchParams?.get("id");
<<<<<<< HEAD
  const { isOnline } = useOfflineSync();
=======
  const { isOnline, isAdminOfflineLike } = useOfflineSync();
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
  const isHydrated = useIsHydrated();

  const resolvedId = isHydrated
    ? resolveAdminRouteId(itemId, params?.id, searchId)
    : itemId || searchId || (typeof params?.id === "string" ? params.id : "");

  const [item, setItem] = useState<InventoryItem | null>(initialItem);
  const [isLoading, setIsLoading] = useState(!initialItem);
  const [savedOffline, setSavedOffline] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadAdminItem() {
      const targetId = resolveAdminRouteId(itemId, params?.id, searchId);
      if (!targetId) {
        if (!cancelled) setIsLoading(false);
        return;
      }

      let foundLocal = Boolean(initialItem);
      if (!initialItem) {
        const fromOpened = await getOpenedItemById("admin", targetId);
        const fromCatalog = fromOpened || (await getAdminItemById(targetId));
        if (!cancelled && fromCatalog) {
          foundLocal = true;
          setItem(fromCatalog as InventoryItem);
          setIsLoading(false);
        }
      }

      if (
        !initialItem &&
<<<<<<< HEAD
=======
        !(foundLocal && isAdminOfflineLike) &&
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
        (typeof navigator === "undefined" || navigator.onLine)
      ) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        try {
          const res = await fetch(`/api/admin/inventory/${encodeURIComponent(targetId)}`, {
            cache: "no-store",
            signal: controller.signal,
          });
          if (res.ok) {
            const data = (await res.json()) as { item?: InventoryItem };
            if (!cancelled && data.item) {
              setItem(data.item);
            }
          }
        } catch {} finally {
          clearTimeout(timer);
        }
      }

      if (!cancelled) {
        setIsLoading(false);
      }
    }

    loadAdminItem();

    return () => {
      cancelled = true;
    };
<<<<<<< HEAD
  }, [resolvedId, itemId, params?.id, searchId, initialItem, isOnline]);
=======
  }, [resolvedId, itemId, params?.id, searchId, initialItem, isOnline, isAdminOfflineLike]);
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a

  useEffect(() => {
    if (!item) return;
    let active = true;

<<<<<<< HEAD
    if (isOnline) {
=======
    if (isOnline && !isAdminOfflineLike) {
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
      recordOpenedItem("admin", item).then(() => {
        if (active) setSavedOffline(true);
      });
    } else {
      getOpenedItemById("admin", item.id).then((existing) => {
        if (active && existing) setSavedOffline(true);
      });
    }

    if (typeof document !== "undefined") {
<<<<<<< HEAD
      document.title = `${item.brand?.name || "Unknown"} ${item.modelNumber} | Admin Details`;
=======
      document.title = `${item.brand.name} ${item.modelNumber} | Admin Details`;
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
    }

    return () => {
      active = false;
    };
<<<<<<< HEAD
  }, [item, isOnline]);
=======
  }, [item, isOnline, isAdminOfflineLike]);
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a

  if (isLoading && !item) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "16px", padding: "12px 0" }}>
        <div className="skeleton" style={{ height: "42px", width: "160px", borderRadius: "100px" }} />
        <div className="skeleton" style={{ height: "320px", width: "100%", borderRadius: "20px" }} />
        <div className="skeleton" style={{ height: "160px", width: "100%", borderRadius: "20px" }} />
      </div>
    );
  }

  if (!item) {
    return (
      <div style={{ padding: "24px 0" }}>
        <BackButton
          fallbackHref="/admin/inventory"
          label="Back to Inventory"
          className="btn-secondary"
          style={{ borderRadius: "100px", marginBottom: "24px" }}
        />
        <div
          className="card"
          style={{
            maxWidth: "460px",
            margin: "24px auto",
            padding: "36px 24px",
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "14px",
          }}
        >
          <div
            style={{
              width: "54px",
              height: "54px",
              borderRadius: "50%",
              background: "rgba(245, 158, 11, 0.12)",
              color: "#d97706",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <WifiOff size={26} />
          </div>
          <h1 style={{ fontSize: "19px", fontWeight: 800, margin: 0 }}>
            {isOnline ? "Item Not Found" : "Item Not Available Offline"}
          </h1>
          <p style={{ fontSize: "13.5px", color: "var(--color-text-muted)", lineHeight: 1.55 }}>
            {isOnline
              ? "This item could not be found in inventory."
              : "This item is not stored in your offline admin database yet. Connect to sync."}
          </p>
          <Link href="/admin/inventory" className="btn-primary" style={{ borderRadius: "100px" }}>
            Open Admin Inventory
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className="admin-detail-page-container"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        paddingBottom: "32px",
        maxWidth: "1200px",
        margin: "0 auto",
        width: "100%",
        boxSizing: "border-box",
      }}
    >
      {/* ── 1. Top Navigation Bar ── */}
      <AdminItemDetailHeader item={item} />

      {/* ── Deleted Item Notice & One-Click Restore Banner ── */}
      {item.isDeleted && (
        <AdminRestoreBanner
          id={item.id}
          modelNumber={item.modelNumber}
          brandName={item.brand.name}
          category={item.category}
          boxLocation={item.boxLocation}
          frontImage={item.frontImage}
        />
      )}

      {/* ── 2. Main Content Grid ── */}
      <div className="admin-detail-grid">
        {/* Left Column: Photos Gallery with Pure Black Edge-Grasping Viewer */}
        <section className="detail-photos-section">
          <ItemPhotoGallery
            itemId={item.id}
            frontImage={item.frontImage}
            backImage={item.backImage}
<<<<<<< HEAD
            altText={`${item.brand?.name || "Unknown"} ${item.modelNumber}`}
            brandName={item.brand?.name || "Unknown"}
            modelNumber={item.modelNumber}
            category={item.category}
            isOffline={!isOnline}
=======
            altText={`${item.brand.name} ${item.modelNumber}`}
            brandName={item.brand.name}
            modelNumber={item.modelNumber}
            category={item.category}
            isOffline={isAdminOfflineLike}
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
          />
        </section>

        {/* Right Column: Information Hierarchy & Special Box Number Card */}
        <section className="detail-info-section">
          {/* Header Card */}
          <div className="card identity-card">
            <div className="identity-header">
              <div className="brand-avatar">
                <Tv2 size={24} color="var(--color-accent)" />
              </div>
              <div className="identity-titles">
                <div className="identity-tags">
                  <span className="badge badge-accent">{item.category}</span>
                  {item.isDeleted && (
                    <span className="badge badge-danger">Deleted</span>
                  )}
                  <span className="verified-badge">
                    <ShieldCheck size={12} />
                    <span>Admin Verified</span>
                  </span>
                  {savedOffline && (
                    <span className="offline-saved-admin-badge">
                      <HardDrive size={11} />
                      <span>Saved Offline</span>
                    </span>
                  )}
                </div>
<<<<<<< HEAD
                <h1 className="item-title">{item.brand?.name || "Unknown"}</h1>
=======
                <h1 className="item-title">{item.brand.name}</h1>
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
                <div className="model-pill">
                  <span className="model-label">Model</span>
                  <span className="model-value">{item.modelNumber}</span>
                </div>
              </div>
            </div>
          </div>

          {/* ── 3. SPECIAL HIGHLIGHT: Storage Box Number / Location Card ── */}
          <div className={`card box-highlight-card ${item.boxLocation ? "assigned" : "empty"}`}>
            <div className="box-card-top">
              <div className="box-tag-wrap">
                <div className="box-icon-bubble">
                  <Package size={20} strokeWidth={2.4} />
                </div>
                <div>
                  <span className="box-badge-label">Storage Box Number</span>
                  <span className="box-status-dot">
                    <span className="pulse-dot" />
                    {item.boxLocation ? "Location Assigned" : "Not Assigned"}
                  </span>
                </div>
              </div>

              <Link
                href={
<<<<<<< HEAD
                  isOnline
=======
                  !isAdminOfflineLike
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
                    ? `/admin/inventory/${item.id}/edit`
                    : `/admin/item-edit?id=${encodeURIComponent(item.id)}`
                }
                className="box-edit-link"
                title="Change or update storage box"
              >
                <span>{item.boxLocation ? "Change" : "Assign Box"}</span>
                <ChevronRight size={14} />
              </Link>
            </div>

            <div className="box-value-container">
              <span className="box-main-value">
                {item.boxLocation || "No Box Assigned"}
              </span>
            </div>

            <AdminWhatsAppShare
              id={item.id}
<<<<<<< HEAD
              brand={item.brand?.name || "Unknown"}
=======
              brand={item.brand.name}
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
              modelNumber={item.modelNumber}
              category={item.category}
              boxLocation={item.boxLocation}
              description={item.description}
            />

            <NotSureToggleButton
              id={item.id}
              isNotSureInitially={item.isNotSure}
              initialRemarks={item.notSureRemarks}
              initialNotSureAt={item.notSureAt}
              modelNumber={item.modelNumber}
<<<<<<< HEAD
              brand={item.brand?.name || "Unknown"}
=======
              brand={item.brand.name}
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
              boxLocation={item.boxLocation}
            />
          </div>

          {/* ── 4. Item Specifications (Grouped Apple List) ── */}
          <div className="card specs-card">
            <h2 className="section-eyebrow">Specifications</h2>

            <div className="specs-table">
              <SpecRow
                icon={<Tag size={15} />}
                label="Category"
                value={item.category}
              />
              <SpecRow
                icon={<Tv2 size={15} />}
                label="Model Number"
                value={item.modelNumber}
              />
              <SpecRow
                icon={<Tv2 size={15} />}
                label="Brand"
<<<<<<< HEAD
                value={item.brand?.name || "Unknown"}
=======
                value={item.brand.name}
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
              />
              <SpecRow
                icon={<Package size={15} />}
                label="Box Number"
                value={item.boxLocation || "Not Assigned"}
                isAccent={Boolean(item.boxLocation)}
              />
              {item.itemNumber && (
                <SpecRow
                  icon={<Tag size={15} />}
                  label="Item ID (Admin)"
                  value={item.itemNumber}
                  isMonospace
                />
              )}
              <SpecRow
                icon={<Calendar size={15} />}
                label="Added On"
                value={formatDate(item.createdAt)}
              />
              <SpecRow
                icon={<Clock size={15} />}
                label="Last Modified"
                value={formatDate(item.updatedAt)}
              />
              <SpecRow
                icon={<Fingerprint size={15} />}
                label="Database ID"
                value={item.id}
                isMonospace
              />
            </div>
          </div>

          {/* ── 5. Description Card (if available) ── */}
          {item.description && (
            <div className="card description-card">
              <div className="description-header">
                <FileText size={15} color="var(--color-text-muted)" />
                <h2 className="section-eyebrow">Description &amp; Notes</h2>
              </div>
              <p className="description-body">{item.description}</p>
            </div>
          )}
        </section>
      </div>

      <style>{`
        .admin-detail-page-container {
          display: flex;
          flex-direction: column;
          gap: 16px;
          padding-bottom: 24px;
          margin: 0 auto;
          width: 100%;
        }

        .admin-detail-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 16px;
        }
        .detail-info-section {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .identity-card {
          padding: 18px 20px;
          border-radius: 18px;
        }
        .identity-header {
          display: flex;
          align-items: flex-start;
          gap: 14px;
        }
        .brand-avatar {
          width: 48px;
          height: 48px;
          border-radius: 14px;
          background: var(--color-bg-surface);
          border: 1px solid var(--color-border);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03);
        }
        .identity-titles {
          min-width: 0;
          flex: 1;
        }
        .identity-tags {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 6px;
          margin-bottom: 6px;
        }
        .verified-badge {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 11px;
          font-weight: 600;
          color: var(--color-text-muted);
          background: rgba(0, 0, 0, 0.04);
          padding: 3px 8px;
          border-radius: 100px;
        }
        .offline-saved-admin-badge {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 11px;
          font-weight: 700;
          color: var(--color-accent);
          background: rgba(37, 99, 235, 0.08);
          border: 1px solid rgba(37, 99, 235, 0.18);
          padding: 2px 8px;
          border-radius: 100px;
        }
        .item-title {
          font-size: clamp(24px, 4.5vw, 34px);
          font-weight: 800;
          letter-spacing: -0.035em;
          color: var(--color-text-primary);
          line-height: 1.15;
          margin: 0;
        }
        .model-pill {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          margin-top: 8px;
          background: var(--color-bg-surface);
          border: 1.5px solid var(--color-border);
          padding: 6px 14px;
          border-radius: 10px;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
        }
        .model-label {
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: var(--color-text-muted);
        }
        .model-value {
          font-family: var(--font-mono);
          font-size: 16px;
          font-weight: 700;
          color: var(--color-text-primary);
          letter-spacing: 0.015em;
          text-transform: uppercase;
          font-variant-numeric: tabular-nums;
        }

        .box-highlight-card {
          padding: 18px 20px;
          border-radius: 20px;
          transition: transform 180ms ease, box-shadow 180ms ease;
        }
        .box-highlight-card.assigned {
          background: linear-gradient(135deg, rgba(0, 113, 227, 0.08) 0%, rgba(0, 113, 227, 0.02) 100%);
          border: 1px solid rgba(0, 113, 227, 0.24);
          box-shadow: 0 4px 20px rgba(0, 113, 227, 0.07);
        }
        .box-highlight-card.empty {
          background: var(--color-bg-surface);
          border: 1px dashed var(--color-border);
        }
        .box-card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 12px;
        }
        .box-tag-wrap {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .box-icon-bubble {
          width: 40px;
          height: 40px;
          border-radius: 12px;
          background: var(--color-accent);
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          box-shadow: 0 2px 10px rgba(0, 113, 227, 0.28);
        }
        .box-highlight-card.empty .box-icon-bubble {
          background: rgba(0,0,0,0.08);
          color: var(--color-text-muted);
          box-shadow: none;
        }
        .box-badge-label {
          display: block;
          font-size: 11.5px;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--color-accent-text);
          line-height: 1.2;
        }
        .box-highlight-card.empty .box-badge-label {
          color: var(--color-text-muted);
        }
        .box-status-dot {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 11.5px;
          font-weight: 600;
          color: var(--color-text-muted);
          margin-top: 2px;
        }
        .pulse-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #34c759;
          display: inline-block;
        }
        .box-highlight-card.empty .pulse-dot {
          background: #ff9500;
        }
        .box-edit-link {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 6px 12px;
          border-radius: 100px;
          background: rgba(0, 113, 227, 0.1);
          color: var(--color-accent);
          font-size: 12px;
          font-weight: 700;
          text-decoration: none;
          transition: background 150ms ease;
        }
        .box-edit-link:hover {
          background: rgba(0, 113, 227, 0.18);
        }
        .box-value-container {
          padding: 8px 0 2px;
        }
        .box-main-value {
          font-size: clamp(24px, 5vw, 32px);
          font-weight: 800;
          letter-spacing: -0.025em;
          color: var(--color-text-primary);
          line-height: 1.25;
          word-break: break-word;
        }
        .box-highlight-card.empty .box-main-value {
          color: var(--color-text-muted);
          font-weight: 600;
          font-size: 17px;
        }

        .specs-card {
          padding: 20px;
          border-radius: 20px;
        }
        .section-eyebrow {
          font-size: 11.5px;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--color-text-muted);
          margin: 0 0 14px 0;
        }
        .specs-table {
          display: flex;
          flex-direction: column;
        }
        .spec-item-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 12px 0;
          border-bottom: 1px solid var(--color-border);
        }
        .spec-item-row:last-child {
          border-bottom: none;
          padding-bottom: 0;
        }
        .spec-item-left {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          flex-shrink: 0;
        }
        .spec-icon-box {
          width: 30px;
          height: 30px;
          border-radius: 8px;
          background: var(--color-bg-surface);
          border: 1px solid var(--color-border);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--color-text-muted);
          flex-shrink: 0;
        }
        .spec-icon-box.accent {
          background: rgba(0, 113, 227, 0.1);
          border-color: rgba(0, 113, 227, 0.2);
          color: var(--color-accent);
        }
        .spec-label-text {
          font-size: 13.5px;
          font-weight: 600;
          color: var(--color-text-secondary);
        }
        .spec-value-text {
          font-size: 14.5px;
          font-weight: 700;
          color: var(--color-text-primary);
          text-align: right;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          max-width: 60%;
          font-variant-numeric: tabular-nums;
        }
        .spec-value-text.accent {
          color: var(--color-accent-text);
          font-weight: 800;
        }
        .spec-value-text.monospace {
          font-family: var(--font-mono);
          font-size: 13px;
          font-weight: 600;
          color: var(--color-text-secondary);
        }

        .description-card {
          padding: 20px;
          border-radius: 20px;
        }
        .description-header {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 10px;
        }
        .description-body {
          font-size: 14px;
          color: var(--color-text-secondary);
          line-height: 1.65;
          margin: 0;
          white-space: pre-wrap;
        }

        @media (max-width: 767px) {
          .admin-bottom-nav {
            display: none !important;
          }
          .scroll-to-top-btn.is-admin {
            bottom: max(24px, env(safe-area-inset-bottom, 24px)) !important;
          }
        }

        @media (min-width: 768px) {
          .admin-detail-grid {
            grid-template-columns: 52fr 48fr;
            gap: 28px;
            align-items: start;
          }
        }
      `}</style>
    </div>
  );
}

function SpecRow({
  icon,
  label,
  value,
  isAccent = false,
  isMonospace = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  isAccent?: boolean;
  isMonospace?: boolean;
}) {
  return (
    <div className="spec-item-row">
      <div className="spec-item-left">
        <div className={`spec-icon-box ${isAccent ? "accent" : ""}`}>{icon}</div>
        <span className="spec-label-text">{label}</span>
      </div>
      <span className={`spec-value-text ${isAccent ? "accent" : ""} ${isMonospace ? "monospace" : ""}`}>
        {value}
      </span>
    </div>
  );
}
