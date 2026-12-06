"use client";
// src/components/shared/ConnectionStatusPill.tsx
// Unified Claymorphism Online / Offline database status indicator

import { RefreshCw, WifiOff } from "lucide-react";
import { useOfflineSync } from "@/components/shared/OfflineSyncProvider";

interface ConnectionStatusPillProps {
  scope?: "public" | "admin";
  size?: "sm" | "md";
  interactive?: boolean;
}

export default function ConnectionStatusPill({
  scope = "public",
  size = "md",
  interactive = false,
}: ConnectionStatusPillProps) {
  const {
    isOnline,
    isSyncingPublic,
    isSyncingAdmin,
    syncPublicNow,
    syncAdminNow,
  } = useOfflineSync();

  const isSyncing = scope === "admin" ? isSyncingAdmin : isSyncingPublic;
  const triggerSync = scope === "admin" ? syncAdminNow : syncPublicNow;

  const isCompact = size === "sm";
  const padding = isCompact ? "5px 11px" : "7px 14px";
  const fontSize = isCompact ? "11.5px" : "12.5px";

  if (!isOnline) {
    return (
      <span
        className="clay-status-pill clay-status-offline"
        role="status"
        aria-live="polite"
        title="Offline — Using local device database"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: isCompact ? "5px" : "6px",
          padding,
          borderRadius: "999px",
          fontSize,
          fontWeight: 750,
          letterSpacing: "0.01em",
          color: "#92400e",
          background: "linear-gradient(145deg, #fffbeb 0%, #fde68a 100%)",
          border: "1px solid rgba(255, 255, 255, 0.88)",
          boxShadow:
            "5px 5px 12px rgba(217, 119, 6, 0.16), -3px -3px 8px rgba(255, 255, 255, 0.92), inset 2px 2px 4px rgba(255, 255, 255, 0.9), inset -2px -2px 5px rgba(217, 119, 6, 0.16)",
          userSelect: "none",
          whiteSpace: "nowrap",
          flexShrink: 0,
        }}
      >
        <WifiOff size={isCompact ? 11 : 13} strokeWidth={2.5} style={{ color: "#d97706", flexShrink: 0 }} />
        <span>Offline</span>
      </span>
    );
  }

  const sharedOnlineStyle: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: isCompact ? "6px" : "7px",
    padding,
    borderRadius: "999px",
    fontSize,
    fontWeight: 750,
    letterSpacing: "0.01em",
    color: "#065f46",
    background: "linear-gradient(145deg, #f0fdf4 0%, #d1fae5 100%)",
    border: "1px solid rgba(255, 255, 255, 0.9)",
    boxShadow:
      "5px 5px 12px rgba(16, 185, 129, 0.16), -3px -3px 8px rgba(255, 255, 255, 0.94), inset 2px 2px 4px rgba(255, 255, 255, 0.92), inset -2px -2px 5px rgba(16, 185, 129, 0.16)",
    userSelect: "none",
    whiteSpace: "nowrap",
    flexShrink: 0,
    transition: "transform 160ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 160ms ease",
  };

  const dotOrSpinner = isSyncing ? (
    <RefreshCw
      size={isCompact ? 11 : 12}
      strokeWidth={2.6}
      className="animate-spin"
      style={{ color: "#059669", flexShrink: 0 }}
    />
  ) : (
    <span
      aria-hidden="true"
      style={{
        width: isCompact ? "7px" : "8px",
        height: isCompact ? "7px" : "8px",
        borderRadius: "50%",
        background: "radial-gradient(circle at 35% 35%, #6ee7b7, #10b981)",
        boxShadow: "0 0 0 2.5px rgba(16, 185, 129, 0.2), 0 0 8px rgba(16, 185, 129, 0.5)",
        flexShrink: 0,
      }}
    />
  );

  if (interactive) {
    return (
      <button
        type="button"
        onClick={() => void triggerSync(true)}
        disabled={isSyncing}
        className="clay-status-pill clay-status-online"
        aria-live="polite"
        title={isSyncing ? "Syncing database…" : "Online — Connected to live database (tap to refresh)"}
        style={{
          ...sharedOnlineStyle,
          cursor: isSyncing ? "wait" : "pointer",
        }}
      >
        {dotOrSpinner}
        <span>Online</span>
      </button>
    );
  }

  return (
    <span
      className="clay-status-pill clay-status-online"
      role="status"
      aria-live="polite"
      title="Online — Connected to live database"
      style={sharedOnlineStyle}
    >
      {dotOrSpinner}
      <span>Online</span>
    </span>
  );
}
