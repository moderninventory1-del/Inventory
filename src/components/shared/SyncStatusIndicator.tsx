"use client";
// src/components/shared/SyncStatusIndicator.tsx
// Minimal Apple-inspired connection & sync status pill with animated states and tap popover

import { useEffect, useRef, useState } from "react";
import { WifiOff, RefreshCw, Database, Clock } from "lucide-react";
import { useOfflineSync } from "@/components/shared/OfflineSyncProvider";

interface SyncStatusIndicatorProps {
  scope: "admin" | "public";
  compact?: boolean;
}

function formatRelativeSyncTime(iso: string | null): string {
  if (!iso) return "Not synced yet";
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return "Synced recently";
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Synced just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Synced ${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `Synced ${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `Synced ${diffDay}d ago`;
}

export default function SyncStatusIndicator({
  scope,
  compact = false,
}: SyncStatusIndicatorProps) {
  const {
    isOnline,
    isSyncingPublic,
    isSyncingAdmin,
    publicItemCount,
    adminItemCount,
    publicLastSyncedAt,
    adminLastSyncedAt,
    pendingAdminCount,
    syncPublicNow,
    syncAdminNow,
  } = useOfflineSync();

  const [open, setOpen] = useState(false);
  const [relativeTime, setRelativeTime] = useState("Synced recently");
  const containerRef = useRef<HTMLDivElement>(null);

  const isSyncing = scope === "admin" ? isSyncingAdmin : isSyncingPublic;
  const itemCount = scope === "admin" ? adminItemCount : publicItemCount;
  const lastSyncedAt = scope === "admin" ? adminLastSyncedAt : publicLastSyncedAt;
  const triggerSync = scope === "admin" ? syncAdminNow : syncPublicNow;

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, lastSyncedAt]);

  const label = !isOnline
    ? "Offline"
    : isSyncing
    ? "Syncing"
    : scope === "admin"
    ? "Online"
    : "Live";

  return (
    <div ref={containerRef} style={{ position: "relative", display: "inline-flex" }}>
      <button
        type="button"
        onClick={() => {
          setRelativeTime(formatRelativeSyncTime(lastSyncedAt));
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        aria-label={`Connection status: ${label}`}
        style={{
          position: "relative",
          overflow: "hidden",
          display: "inline-flex",
          alignItems: "center",
          gap: compact ? "5px" : "6px",
          padding: compact ? "3px 9px" : "5px 11px",
          borderRadius: "100px",
          fontSize: compact ? "11px" : "11.5px",
          fontWeight: 600,
          letterSpacing: "-0.005em",
          lineHeight: 1.2,
          cursor: "pointer",
          userSelect: "none",
          transition: "all 180ms cubic-bezier(0.16, 1, 0.3, 1)",
          background: !isOnline
            ? "rgba(245, 158, 11, 0.08)"
            : isSyncing
            ? "rgba(37, 99, 235, 0.08)"
            : "var(--glass-bg)",
          border: !isOnline
            ? "1px solid rgba(15, 23, 42, 0.08)"
            : isSyncing
            ? "1px solid rgba(37, 99, 235, 0.2)"
            : "1px solid var(--glass-border)",
          color: !isOnline
            ? "#475569"
            : isSyncing
            ? "#1d4ed8"
            : "var(--color-text-secondary)",
          boxShadow: "var(--shadow-pill)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
        }}
      >
        {/* Subtle shimmer sweep when syncing */}
        {isOnline && isSyncing && (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              width: "45%",
              background:
                "linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.65) 50%, transparent 100%)",
              animation: "syncShimmerSweep 1.3s ease-in-out infinite",
              pointerEvents: "none",
            }}
          />
        )}

        {/* Status Icon / Dot */}
        {!isOnline ? (
          <WifiOff size={compact ? 10 : 11} color="#92400e" strokeWidth={2.2} />
        ) : isSyncing ? (
          <svg
            width={compact ? 11 : 12}
            height={compact ? 11 : 12}
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            style={{
              animation: "syncOrbitSpin 0.9s linear infinite",
              flexShrink: 0,
            }}
          >
            <circle
              cx="8"
              cy="8"
              r="6"
              stroke="rgba(37, 99, 235, 0.22)"
              strokeWidth="2"
            />
            <path
              d="M8 2a6 6 0 0 1 6 6"
              stroke="#2563eb"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <span
            aria-hidden="true"
            style={{
              width: compact ? "5.5px" : "6px",
              height: compact ? "5.5px" : "6px",
              borderRadius: "50%",
              background: "#10b981",
              animation: "statusBeaconPulse 2.4s ease-in-out infinite",
              flexShrink: 0,
            }}
          />
        )}

        <span>{label}</span>

        {/* Subtle pending dot for admin offline queue */}
        {scope === "admin" && pendingAdminCount > 0 && (
          <span
            title={`${pendingAdminCount} pending offline change${pendingAdminCount !== 1 ? "s" : ""}`}
            style={{
              width: "5px",
              height: "5px",
              borderRadius: "50%",
              background: "#f59e0b",
              flexShrink: 0,
            }}
          />
        )}
      </button>

      {/* Interactive Tap Popover */}
      {open && (
        <div
          role="dialog"
          aria-label="Sync status details"
          style={{
            position: "absolute",
            top: "calc(100% + 8px)",
            right: 0,
            width: "240px",
            background: "rgba(255, 255, 255, 0.96)",
            backdropFilter: "blur(20px)",
            WebkitBackdropFilter: "blur(20px)",
            border: "1px solid var(--color-border)",
            borderRadius: "14px",
            boxShadow: "0 12px 32px rgba(0, 0, 0, 0.12), 0 2px 8px rgba(0, 0, 0, 0.04)",
            padding: "12px",
            zIndex: 80,
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            animation: "fadeIn 160ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
            <span
              style={{
                fontSize: "12px",
                fontWeight: 700,
                color: "var(--color-text-primary)",
              }}
            >
              {isOnline ? "Connected · Cloud Sync" : "Offline · Local DB"}
            </span>
            <span
              style={{
                width: "7px",
                height: "7px",
                borderRadius: "50%",
                background: isOnline ? (isSyncing ? "#2563eb" : "#10b981") : "#f59e0b",
                flexShrink: 0,
              }}
            />
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              padding: "8px 10px",
              borderRadius: "10px",
              background: "var(--color-bg-secondary)",
              border: "1px solid var(--color-border)",
              fontSize: "11.5px",
              color: "var(--color-text-secondary)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Database size={12} color="var(--color-text-muted)" />
              <span className="tabular-nums" style={{ fontWeight: 500 }}>
                {itemCount} item{itemCount !== 1 ? "s" : ""} cached offline
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <Clock size={12} color="var(--color-text-muted)" />
              <span style={{ fontWeight: 500 }}>{relativeTime}</span>
            </div>
            {scope === "admin" && pendingAdminCount > 0 && (
              <div
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  color: "#b45309",
                  marginTop: "2px",
                }}
                className="tabular-nums"
              >
                {pendingAdminCount} pending change{pendingAdminCount !== 1 ? "s" : ""} to sync
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!isOnline || isSyncing}
            onClick={() => {
              void triggerSync(true);
            }}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              width: "100%",
              padding: "7px 10px",
              borderRadius: "9px",
              fontSize: "12px",
              fontWeight: 600,
              border: "1px solid var(--color-border)",
              background: !isOnline
                ? "var(--color-bg-surface)"
                : isSyncing
                ? "rgba(37, 99, 235, 0.08)"
                : "var(--color-bg-card)",
              color: !isOnline
                ? "var(--color-text-muted)"
                : isSyncing
                ? "var(--color-accent)"
                : "var(--color-text-primary)",
              cursor: !isOnline || isSyncing ? "not-allowed" : "pointer",
              opacity: !isOnline ? 0.6 : 1,
              transition: "all 150ms ease",
            }}
          >
            <RefreshCw size={12} className={isSyncing ? "animate-spin" : undefined} />
            <span>{isSyncing ? "Syncing…" : isOnline ? "Sync Now" : "Offline"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
