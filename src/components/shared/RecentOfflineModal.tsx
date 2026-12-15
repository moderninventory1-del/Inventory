"use client";
// src/components/shared/RecentOfflineModal.tsx
// Clean Apple-style modal showing the Last 10 Opened Spare Parts stored offline with photos

import { useEffect, useState } from "react";
import Link from "next/link";
import { X, HardDrive, ChevronRight, Tv2, MapPin } from "lucide-react";
import type { InventoryItem, PublicInventoryItem } from "@/types";
import {
  getOfflinePhotoObjectUrls,
  getOfflineThumbnailObjectUrl,
  getOpenedItems,
  type OpenedItemRecord,
} from "@/lib/offline-db";
import { getOptimizedImageUrl } from "@/lib/utils";
import { useOfflineSync } from "@/components/shared/OfflineSyncProvider";

interface RecentOfflineModalProps {
  isOpen: boolean;
  onClose: () => void;
  scope: "public" | "admin";
}

function RecentOfflineThumb({
  itemId,
  fallbackUrl,
}: {
  itemId: string;
  fallbackUrl: string;
}) {
  const [src, setSrc] = useState<string>(
    getOptimizedImageUrl(fallbackUrl, { width: 140, quality: "auto:eco" })
  );
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let cleanup = () => {};

    getOfflinePhotoObjectUrls(itemId).then((res) => {
      if (!active) {
        res.revokeAll();
        return;
      }
      cleanup = res.revokeAll;
      const localUrl = res.frontDetailUrl || res.frontFullUrl;
      if (localUrl && typeof navigator !== "undefined" && !navigator.onLine) {
        setSrc(localUrl);
      }
    });

    return () => {
      active = false;
      cleanup();
    };
  }, [itemId]);

  if (failed || !src) {
    return (
      <div
        style={{
          width: "52px",
          height: "40px",
          borderRadius: "8px",
          background: "var(--color-bg-surface)",
          border: "1px solid var(--color-border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--color-text-muted)",
          flexShrink: 0,
        }}
      >
        <Tv2 size={18} />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      onError={async () => {
        const res = await getOfflinePhotoObjectUrls(itemId);
        const localUrl = res.frontDetailUrl || res.frontFullUrl;
        if (localUrl) {
          setSrc(localUrl);
          return;
        }
        const thumbRes = await getOfflineThumbnailObjectUrl(itemId);
        if (thumbRes.url) {
          setSrc(thumbRes.url);
        } else {
          setFailed(true);
        }
      }}
      style={{
        width: "52px",
        height: "40px",
        borderRadius: "8px",
        objectFit: "contain",
        background: "var(--color-bg-surface)",
        border: "1px solid var(--color-border)",
        padding: "2px",
        flexShrink: 0,
      }}
    />
  );
}

export default function RecentOfflineModal({
  isOpen,
  onClose,
  scope,
}: RecentOfflineModalProps) {
  const { isOnline } = useOfflineSync();
  const [records, setRecords] = useState<OpenedItemRecord[]>([]);
  const [loadedScope, setLoadedScope] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    getOpenedItems(scope)
      .then((rows) => {
        if (active) {
          setRecords(rows);
          setLoadedScope(scope);
        }
      })
      .catch(() => {
        if (active) setLoadedScope(scope);
      });
    return () => {
      active = false;
    };
  }, [isOpen, scope]);

  const loading = isOpen && loadedScope !== scope;

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 120,
        background: "rgba(0, 0, 0, 0.45)",
        backdropFilter: "blur(6px)",
        WebkitBackdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="card animate-fade-in"
        style={{
          width: "100%",
          maxWidth: "500px",
          maxHeight: "82dvh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          borderRadius: "22px",
          boxShadow: "var(--shadow-modal)",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "16px 20px",
            borderBottom: "1px solid var(--color-border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "10px",
                background: "rgba(37, 99, 235, 0.1)",
                color: "var(--color-accent)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <HardDrive size={17} />
            </div>
            <div>
              <h2 style={{ fontSize: "16px", fontWeight: 800, margin: 0 }}>
                Saved Offline (Last 10)
              </h2>
              <p style={{ fontSize: "12px", color: "var(--color-text-muted)", margin: 0 }}>
                Full pages &amp; photos stored on this device
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "50%",
              border: "1px solid var(--color-border)",
              background: "var(--color-bg-surface)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "var(--color-text-secondary)",
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* List */}
        <div style={{ overflowY: "auto", padding: "8px 12px 16px" }}>
          {loading ? (
            <p style={{ textAlign: "center", padding: "32px 16px", color: "var(--color-text-muted)", fontSize: "13px" }}>
              Loading saved items…
            </p>
          ) : records.length === 0 ? (
            <div style={{ textAlign: "center", padding: "36px 16px", color: "var(--color-text-muted)" }}>
              <Tv2 size={32} strokeWidth={1.4} style={{ margin: "0 auto 10px" }} />
              <p style={{ fontSize: "14px", fontWeight: 600, color: "var(--color-text-primary)" }}>
                No opened parts saved yet
              </p>
              <p style={{ fontSize: "12.5px", marginTop: "4px" }}>
                Open any spare part to automatically store its view page and high-res photos offline.
              </p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "6px" }}>
              {records.map((rec) => {
                const item = rec.item as PublicInventoryItem & Partial<InventoryItem>;
                const href =
                  scope === "admin"
                    ? isOnline
                      ? `/admin/inventory/${item.id}`
                      : `/admin/item-view?id=${encodeURIComponent(item.id)}`
                    : isOnline
                    ? `/item/${item.id}`
                    : `/item-view?id=${encodeURIComponent(item.id)}`;

                return (
                  <Link
                    key={rec.key}
                    href={href}
                    onClick={onClose}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      padding: "10px 12px",
                      borderRadius: "14px",
                      border: "1px solid var(--color-border)",
                      background: "var(--color-bg-card)",
                      textDecoration: "none",
                      transition: "background 150ms ease",
                    }}
                  >
                    <RecentOfflineThumb
                      itemId={item.id}
                      fallbackUrl={item.frontImage}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                        <span
                          style={{
                            fontSize: "11px",
                            fontWeight: 700,
                            color: "var(--color-text-muted)",
                            textTransform: "uppercase",
                          }}
                        >
                          {item.brand?.name}
                        </span>
                        <span className="badge badge-accent" style={{ fontSize: "10px", padding: "1px 7px" }}>
                          {item.category}
                        </span>
                      </div>
                      <p
                        style={{
                          fontSize: "14px",
                          fontWeight: 700,
                          fontFamily: "var(--font-mono)",
                          color: "var(--color-text-primary)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          margin: "2px 0 0",
                        }}
                      >
                        {item.modelNumber}
                      </p>
                      {scope === "admin" && item.boxLocation && (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            fontSize: "11px",
                            fontWeight: 600,
                            color: "var(--color-accent)",
                            marginTop: "2px",
                          }}
                        >
                          <MapPin size={11} />
                          {item.boxLocation}
                        </span>
                      )}
                    </div>
                    <ChevronRight size={16} color="var(--color-text-muted)" />
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
