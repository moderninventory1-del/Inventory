"use client";
// src/components/admin/AdminDashboardClient.tsx
// Offline-first Admin Dashboard — computes stats & recent items from IndexedDB when offline or synced,
// and embeds the scrollable 50-item Offline Activities card.

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Package,
  PackageX,
  TrendingUp,
  PlusCircle,
  Tv2,
  WifiOff,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";
import MobileMenuButton from "@/components/admin/MobileMenuButton";
import AdminNotSureModal from "@/components/admin/AdminNotSureModal";
import AdminOfflineActivitiesCard from "@/components/admin/AdminOfflineActivitiesCard";
import { getOptimizedImageUrl } from "@/lib/utils";
import { useOfflineSync } from "@/components/shared/OfflineSyncProvider";
import {
  getAllAdminItems,
  getOfflinePhotoObjectUrls,
  getOfflineThumbnailObjectUrl,
} from "@/lib/offline-db";

export interface DashboardStats {
  total: number;
  deleted: number;
  recentCount: number;
}

export interface DashboardRecentItem {
  id: string;
  brand: { id: string; name: string };
  modelNumber: string;
  category: string;
  frontImage: string;
  createdAt: Date | string;
}

interface AdminDashboardClientProps {
  initialStats: DashboardStats;
  initialRecentItems: DashboardRecentItem[];
}

function DashboardRecentThumb({
  itemId,
  frontImage,
  isOnline,
}: {
  itemId: string;
  frontImage: string;
  isOnline: boolean;
}) {
  const [offlineUrl, setOfflineUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (isOnline && !failed) return;
    let active = true;
    let cleanup = () => {};

    getOfflineThumbnailObjectUrl(itemId).then(async (thumbRes) => {
      if (!active) {
        thumbRes.revoke();
        return;
      }
      if (thumbRes.url) {
        cleanup = thumbRes.revoke;
        setOfflineUrl(thumbRes.url);
        return;
      }
      const photoRes = await getOfflinePhotoObjectUrls(itemId);
      if (!active) {
        photoRes.revokeAll();
        return;
      }
      cleanup = photoRes.revokeAll;
      setOfflineUrl(photoRes.frontDetailUrl || photoRes.frontFullUrl || null);
    });

    return () => {
      active = false;
      cleanup();
    };
  }, [itemId, isOnline, failed]);

  const src = isOnline
    ? offlineUrl ||
      getOptimizedImageUrl(frontImage, {
        width: 120,
        height: 90,
        crop: "fill",
        quality: "auto:eco",
      })
    : offlineUrl;

  if (!src) {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--color-text-muted)",
        }}
      >
        <Tv2 size={16} />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      style={{ width: "100%", height: "100%", objectFit: "cover" }}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

export default function AdminDashboardClient({
  initialStats,
  initialRecentItems,
}: AdminDashboardClientProps) {
  const {
    isOnline,
    isSyncingAdmin,
    adminItemCount,
    adminSyncVersion,
    adminActivityVersion,
    syncAdminNow,
  } = useOfflineSync();

  const [stats, setStats] = useState<DashboardStats>(initialStats);
  const [recentItems, setRecentItems] = useState<DashboardRecentItem[]>(initialRecentItems);

  useEffect(() => {
    let active = true;

    getAllAdminItems().then((allItems) => {
      if (!active || allItems.length === 0) return;

      const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
      const activeItems = allItems.filter((i) => !i.isDeleted);
      const deletedItems = allItems.filter((i) => i.isDeleted);
      const recentWeek = activeItems.filter(
        (i) => new Date(i.createdAt).getTime() >= sevenDaysAgo
      );

      const top5 = [...activeItems]
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
        .slice(0, 5)
        .map((i) => ({
          id: i.id,
          brand: i.brand,
          modelNumber: i.modelNumber,
          category: i.category,
          frontImage: i.frontImage,
          createdAt: i.createdAt,
        }));

      setStats({
        total: activeItems.length,
        deleted: deletedItems.length,
        recentCount: recentWeek.length,
      });
      setRecentItems(top5);
    });

    return () => {
      active = false;
    };
  }, [adminSyncVersion, adminActivityVersion]);

  const statCards = [
    {
      label: "Active Items",
      value: stats.total,
      icon: Package,
      color: "var(--color-accent-text)",
      bg: "var(--color-accent-glow)",
      border: "rgba(0, 113, 227, 0.12)",
    },
    {
      label: "Deleted Items",
      value: stats.deleted,
      icon: PackageX,
      color: "#ff3b30",
      bg: "var(--color-danger-dim)",
      border: "rgba(255, 59, 48, 0.12)",
    },
    {
      label: "Added This Week",
      value: stats.recentCount,
      icon: TrendingUp,
      color: "#34c759",
      bg: "rgba(52, 199, 89, 0.06)",
      border: "rgba(52, 199, 89, 0.12)",
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "16px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <MobileMenuButton />
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <h1 style={{ fontSize: "26px", fontWeight: 800, letterSpacing: "-0.035em", margin: 0 }}>
                Dashboard
              </h1>
              {!isOnline ? (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "2px 9px",
                    borderRadius: "100px",
                    fontSize: "11px",
                    fontWeight: 700,
                    color: "#b45309",
                    background: "rgba(245, 158, 11, 0.12)",
                    border: "1px solid rgba(245, 158, 11, 0.3)",
                  }}
                >
                  <WifiOff size={11} />
                  <span>Offline DB{adminItemCount > 0 ? ` (${adminItemCount})` : ""}</span>
                </span>
              ) : isSyncingAdmin ? (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "2px 9px",
                    borderRadius: "100px",
                    fontSize: "11px",
                    fontWeight: 700,
                    color: "var(--color-accent)",
                    background: "var(--color-accent-glow)",
                  }}
                >
                  <RefreshCw size={11} className="animate-spin" />
                  <span>Syncing…</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void syncAdminNow(true)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "2px 9px",
                    borderRadius: "100px",
                    fontSize: "11px",
                    fontWeight: 700,
                    color: "#059669",
                    background: "rgba(16, 185, 129, 0.1)",
                    border: "1px solid rgba(16, 185, 129, 0.25)",
                    cursor: "pointer",
                  }}
                  title="Tap to sync latest database"
                >
                  <CheckCircle2 size={11} />
                  <span>Offline Ready</span>
                </button>
              )}
            </div>
            <p
              style={{
                fontSize: "14px",
                fontWeight: 500,
                color: "var(--color-text-muted)",
                marginTop: "3px",
              }}
            >
              Welcome back, Admin
            </p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <AdminNotSureModal />
          {isOnline ? (
            <Link href="/admin/inventory/new" className="btn-primary">
              <PlusCircle size={16} />
              Add Item
            </Link>
          ) : (
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="btn-secondary"
              title="Connect to internet to add new items"
              style={{
                background: "var(--color-bg-surface)",
                color: "var(--color-text-muted)",
                border: "1px solid var(--color-border)",
                opacity: 0.55,
                cursor: "not-allowed",
                boxShadow: "none",
              }}
            >
              <PlusCircle size={16} />
              Add Item
            </button>
          )}
        </div>
      </div>

      {/* Stat cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
          gap: "16px",
        }}
      >
        {statCards.map(({ label, value, icon: Icon, color, bg, border }) => (
          <div key={label} className="card" style={{ padding: "20px" }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
              <div>
                <p
                  style={{
                    fontSize: "13.5px",
                    fontWeight: 600,
                    color: "var(--color-text-secondary)",
                    marginBottom: "6px",
                  }}
                >
                  {label}
                </p>
                <p
                  style={{
                    fontSize: "36px",
                    fontWeight: 800,
                    color: "var(--color-text-primary)",
                    letterSpacing: "-0.035em",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {value}
                </p>
              </div>
              <div
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "var(--radius-sm)",
                  background: bg,
                  border: `1px solid ${border}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <Icon size={18} color={color} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Offline Activities History (Latest 50 with WhatsApp-style Clock / Double Tick) */}
      <AdminOfflineActivitiesCard />

      {/* Recent items */}
      <div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "16px",
          }}
        >
          <h2 style={{ fontSize: "17px", fontWeight: 750, letterSpacing: "-0.02em" }}>
            Recent Items
          </h2>
          <Link
            href="/admin/inventory"
            onClick={(e) => {
              if (typeof navigator !== "undefined" && !navigator.onLine) {
                e.preventDefault();
                window.location.assign("/admin/inventory");
              }
            }}
            style={{
              fontSize: "13px",
              fontWeight: 600,
              color: "var(--color-accent-text)",
              textDecoration: "none",
            }}
          >
            View all →
          </Link>
        </div>

        {recentItems.length === 0 ? (
          <div
            className="card"
            style={{
              padding: "40px",
              textAlign: "center",
              color: "var(--color-text-muted)",
            }}
          >
            <Tv2 size={40} strokeWidth={1} style={{ margin: "0 auto 12px" }} />
            <p style={{ fontSize: "14px" }}>No items yet. Add your first TV to get started.</p>
            {isOnline ? (
              <Link
                href="/admin/inventory/new"
                className="btn-primary"
                style={{ marginTop: "16px", display: "inline-flex" }}
              >
                <PlusCircle size={15} />
                Add First Item
              </Link>
            ) : (
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="btn-secondary"
                title="Connect to internet to add new items"
                style={{
                  marginTop: "16px",
                  display: "inline-flex",
                  background: "var(--color-bg-surface)",
                  color: "var(--color-text-muted)",
                  border: "1px solid var(--color-border)",
                  opacity: 0.55,
                  cursor: "not-allowed",
                  boxShadow: "none",
                }}
              >
                <PlusCircle size={15} />
                Add First Item
              </button>
            )}
          </div>
        ) : (
          <div className="card" style={{ overflow: "hidden" }}>
            {recentItems.map((item, i) => {
              const rowHref = isOnline
                ? `/admin/inventory/${item.id}/edit`
                : `/admin/item-edit?id=${encodeURIComponent(item.id)}`;

              return (
                <Link
                  key={item.id}
                  href={rowHref}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    padding: "14px 16px",
                    textDecoration: "none",
                    borderBottom:
                      i < recentItems.length - 1 ? "1px solid var(--color-border)" : "none",
                    transition: "background var(--transition-fast)",
                  }}
                  className="recent-item-row"
                >
                  <div
                    style={{
                      width: "48px",
                      height: "36px",
                      borderRadius: "6px",
                      overflow: "hidden",
                      background: "var(--color-bg-surface)",
                      flexShrink: 0,
                      position: "relative",
                    }}
                  >
                    <DashboardRecentThumb
                      itemId={item.id}
                      frontImage={item.frontImage}
                      isOnline={isOnline}
                    />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <span
                      style={{
                        display: "block",
                        fontSize: "11px",
                        fontWeight: 700,
                        color: "var(--color-text-secondary)",
                        textTransform: "uppercase",
                        letterSpacing: "0.04em",
                        lineHeight: 1.2,
                      }}
                    >
                      {item.brand.name}
                    </span>
                    <p
                      style={{
                        fontSize: "14.5px",
                        fontWeight: 700,
                        color: "var(--color-text-primary)",
                        fontFamily: "var(--font-mono)",
                        letterSpacing: "-0.01em",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {item.modelNumber}
                    </p>
                  </div>
                  <span className="badge badge-accent">{item.category}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <style>{`
        .recent-item-row:hover { background: var(--color-bg-surface) !important; }
      `}</style>
    </div>
  );
}
