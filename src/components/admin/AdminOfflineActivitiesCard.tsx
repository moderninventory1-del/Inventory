"use client";
// src/components/admin/AdminOfflineActivitiesCard.tsx
// Scrollable "Offline Activities" history card (latest 50 tasks) with WhatsApp-style status icons:
// Clock (pending) -> Processing (syncing) -> Double-Tick CheckCheck (synced)

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Clock,
  CheckCheck,
  Loader2,
  AlertCircle,
  RefreshCw,
  RotateCcw,
  History,
} from "lucide-react";
import {
  getOfflineActivities,
  retryOfflineActivity,
  type OfflineActivityAction,
  type OfflineActivityRecord,
} from "@/lib/offline-db";
import { useOfflineSync } from "@/components/shared/OfflineSyncProvider";
import { formatDateTime } from "@/lib/utils";

const ACTION_LABELS: Record<OfflineActivityAction, { label: string; color: string; bg: string }> = {
  delete: { label: "Deleted", color: "#dc2626", bg: "rgba(239, 68, 68, 0.1)" },
  restore: { label: "Restored", color: "#16a34a", bg: "rgba(34, 197, 94, 0.1)" },
  edit: { label: "Edited", color: "#2563eb", bg: "rgba(37, 99, 235, 0.1)" },
  not_sure_mark: { label: "Marked Not Sure", color: "#d97706", bg: "rgba(245, 158, 11, 0.12)" },
  not_sure_clear: { label: "Cleared Not Sure", color: "#059669", bg: "rgba(16, 185, 129, 0.1)" },
  not_sure_resolve_sold: { label: "Sold Out", color: "#dc2626", bg: "rgba(239, 68, 68, 0.1)" },
  not_sure_resolve_keep: { label: "Kept in Stock", color: "#16a34a", bg: "rgba(34, 197, 94, 0.1)" },
};

export default function AdminOfflineActivitiesCard() {
  const {
    isOnline,
    isSyncingAdmin,
    adminActivityVersion,
    pendingAdminCount,
    syncAdminQueueNow,
    bumpAdminActivityVersion,
  } = useOfflineSync();

  const [activities, setActivities] = useState<OfflineActivityRecord[]>([]);

  useEffect(() => {
    let active = true;
    getOfflineActivities(50).then((rows) => {
      if (active) setActivities(rows);
    });
    return () => {
      active = false;
    };
  }, [adminActivityVersion]);

  const handleRetry = async (id: string) => {
    await retryOfflineActivity(id);
    bumpAdminActivityVersion();
    if (isOnline) {
      await syncAdminQueueNow();
    }
  };

  return (
    <section>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "14px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <History size={18} color="var(--color-accent)" />
          <h2 style={{ fontSize: "17px", fontWeight: 750, letterSpacing: "-0.02em", margin: 0 }}>
            Offline Activities
          </h2>
          <span
            style={{
              fontSize: "11px",
              fontWeight: 700,
              color: "var(--color-text-muted)",
              background: "var(--color-bg-surface)",
              border: "1px solid var(--color-border)",
              padding: "2px 8px",
              borderRadius: "100px",
            }}
          >
            Latest {activities.length}/50
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {pendingAdminCount > 0 ? (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                fontSize: "12px",
                fontWeight: 750,
                color: "#92400e",
                background: "linear-gradient(145deg, #fffbeb 0%, #fde68a 100%)",
                border: "1px solid rgba(255, 255, 255, 0.88)",
                boxShadow:
                  "3px 4px 9px rgba(217, 119, 6, 0.14), -2px -2px 6px rgba(255, 255, 255, 0.9), inset 1.5px 1.5px 3px rgba(255, 255, 255, 0.9)",
                padding: "4px 11px",
                borderRadius: "999px",
              }}
            >
              <Clock size={12} />
              <span>{pendingAdminCount} Pending</span>
            </span>
          ) : activities.length > 0 ? (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                fontSize: "12px",
                fontWeight: 750,
                color: "#065f46",
                background: "linear-gradient(145deg, #f0fdf4 0%, #d1fae5 100%)",
                border: "1px solid rgba(255, 255, 255, 0.88)",
                boxShadow:
                  "3px 4px 9px rgba(16, 185, 129, 0.14), -2px -2px 6px rgba(255, 255, 255, 0.9), inset 1.5px 1.5px 3px rgba(255, 255, 255, 0.9)",
                padding: "4px 11px",
                borderRadius: "999px",
              }}
            >
              <CheckCheck size={13} />
              <span>All Synced</span>
            </span>
          ) : null}

          {isOnline && pendingAdminCount > 0 && (
            <button
              type="button"
              onClick={() => void syncAdminQueueNow()}
              disabled={isSyncingAdmin}
              className="btn-secondary"
              style={{
                padding: "4px 12px",
                fontSize: "12px",
                fontWeight: 700,
                borderRadius: "100px",
              }}
            >
              <RefreshCw size={12} className={isSyncingAdmin ? "animate-spin" : undefined} />
              <span>{isSyncingAdmin ? "Syncing…" : "Sync Now"}</span>
            </button>
          )}
        </div>
      </div>

      <div className="card" style={{ overflow: "hidden" }}>
        {activities.length === 0 ? (
          <div
            style={{
              padding: "28px 16px",
              textAlign: "center",
              color: "var(--color-text-muted)",
              fontSize: "13px",
            }}
          >
            No offline tasks recorded yet. Deletions, edits, restores, and Not Sure updates performed offline will appear here and auto-sync when online.
          </div>
        ) : (
          <div
            style={{
              maxHeight: "360px",
              overflowY: "auto",
              WebkitOverflowScrolling: "touch",
            }}
          >
            {activities.map((act, i) => {
              const badge = ACTION_LABELS[act.action] || {
                label: act.action,
                color: "var(--color-accent)",
                bg: "var(--color-accent-glow)",
              };
              const itemHref = isOnline
                ? `/admin/inventory/${act.itemId}`
                : `/admin/item-view?id=${encodeURIComponent(act.itemId)}`;

              return (
                <div
                  key={act.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    padding: "12px 16px",
                    borderBottom:
                      i < activities.length - 1 ? "1px solid var(--color-border)" : "none",
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                      <span
                        style={{
                          fontSize: "10.5px",
                          fontWeight: 800,
                          textTransform: "uppercase",
                          letterSpacing: "0.03em",
                          padding: "2px 7px",
                          borderRadius: "100px",
                          color: badge.color,
                          background: badge.bg,
                        }}
                      >
                        {badge.label}
                      </span>
                      <Link
                        href={itemHref}
                        style={{
                          fontSize: "13.5px",
                          fontWeight: 700,
                          fontFamily: "var(--font-mono)",
                          color: "var(--color-text-primary)",
                          textDecoration: "none",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {act.brandName} • {act.modelNumber}
                      </Link>
                    </div>

                    <p
                      style={{
                        fontSize: "12px",
                        color: "var(--color-text-secondary)",
                        margin: "3px 0 0",
                        lineHeight: 1.4,
                      }}
                    >
                      {act.summary}
                      {act.errorMessage ? (
                        <span style={{ color: "var(--color-danger)", marginLeft: "6px" }}>
                          ({act.errorMessage})
                        </span>
                      ) : null}
                    </p>
                    <span
                      style={{
                        fontSize: "11px",
                        color: "var(--color-text-muted)",
                        display: "block",
                        marginTop: "2px",
                      }}
                    >
                      {formatDateTime(new Date(act.createdAt))}
                    </span>
                  </div>

                  {/* WhatsApp-style Status Indicator */}
                  <div style={{ flexShrink: 0, display: "flex", alignItems: "center", gap: "6px" }}>
                    {act.status === "pending" && (
                      <span
                        title="Queued offline — waiting for internet"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "11.5px",
                          fontWeight: 700,
                          color: "#b45309",
                          background: "rgba(245, 158, 11, 0.12)",
                          padding: "4px 9px",
                          borderRadius: "100px",
                        }}
                      >
                        <Clock size={13} />
                        <span>Pending</span>
                      </span>
                    )}

                    {act.status === "syncing" && (
                      <span
                        title="Syncing to online database…"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "11.5px",
                          fontWeight: 700,
                          color: "var(--color-accent)",
                          background: "var(--color-accent-glow)",
                          padding: "4px 9px",
                          borderRadius: "100px",
                        }}
                      >
                        <Loader2 size={13} className="animate-spin" />
                        <span>Syncing…</span>
                      </span>
                    )}

                    {act.status === "synced" && (
                      <span
                        title={
                          act.syncedAt
                            ? `Synced at ${formatDateTime(new Date(act.syncedAt))}`
                            : "Synced with online database"
                        }
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "11.5px",
                          fontWeight: 700,
                          color: "#0284c7",
                          background: "rgba(2, 132, 199, 0.1)",
                          padding: "4px 9px",
                          borderRadius: "100px",
                        }}
                      >
                        <CheckCheck size={14} strokeWidth={2.4} />
                        <span>Synced</span>
                      </span>
                    )}

                    {act.status === "failed" && (
                      <button
                        type="button"
                        onClick={() => void handleRetry(act.id)}
                        title="Failed to sync — tap to retry"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "11.5px",
                          fontWeight: 700,
                          color: "#dc2626",
                          background: "rgba(239, 68, 68, 0.1)",
                          border: "1px solid rgba(239, 68, 68, 0.25)",
                          padding: "4px 9px",
                          borderRadius: "100px",
                          cursor: "pointer",
                        }}
                      >
                        <AlertCircle size={13} />
                        <RotateCcw size={11} />
                        <span>Retry</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
