"use client";
// src/components/admin/AdminItemCard.tsx
// Admin inventory card — includes box location and admin actions

import Image from "next/image";
import Link from "next/link";
<<<<<<< HEAD
import { memo, useEffect, useState, useTransition } from "react";
=======
import { useEffect, useState, useTransition } from "react";
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
import toast from "react-hot-toast";
import { Tv2, ChevronDown, ChevronUp, Pencil, Trash2, RotateCcw, Loader2, Eye, MapPin } from "lucide-react";
import { deleteInventoryItem } from "@/app/actions/inventory";
import type { InventoryItem } from "@/types";
import { formatDate, getOptimizedImageUrl } from "@/lib/utils";
import SlideToDeleteModal from "@/components/admin/SlideToDeleteModal";
import SlideToRestoreModal from "@/components/admin/SlideToRestoreModal";
import { clearAllInventoryCaches } from "@/lib/scroll-cache";
import {
  enqueueOfflineActivity,
  getOfflinePhotoObjectUrls,
  getOfflineThumbnailObjectUrl,
  markAdminItemDeletedLocally,
  saveItemThumbnail,
} from "@/lib/offline-db";
import { useOfflineSync } from "@/components/shared/OfflineSyncProvider";

interface AdminItemCardProps {
  item: InventoryItem;
  showDeleted?: boolean;
  onDelete?: (id: string) => void;
  priority?: boolean;
}

<<<<<<< HEAD
function AdminItemCard({
=======
export default function AdminItemCard({
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
  item,
  showDeleted = false,
  onDelete,
  priority = false,
}: AdminItemCardProps) {
  const { isOnline, isAdminOfflineLike, bumpAdminActivityVersion } = useOfflineSync();
  const isOffline = isAdminOfflineLike;
  const [isPending, startTransition] = useTransition();
  const [localDeleted, setLocalDeleted] = useState(item.isDeleted);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isRestoreModalOpen, setIsRestoreModalOpen] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [offlineThumbState, setOfflineThumbState] = useState<{
    checked: boolean;
    url: string | null;
  }>({ checked: false, url: null });

  useEffect(() => {
    if (!isOffline && !imgError) return;
    let active = true;
    let cleanup = () => {};

    getOfflineThumbnailObjectUrl(item.id).then(async (thumbRes) => {
      if (!active) {
        thumbRes.revoke();
        return;
      }
      if (thumbRes.url) {
        cleanup = thumbRes.revoke;
        setOfflineThumbState({ checked: true, url: thumbRes.url });
        setImgError(false);
        return;
      }

      const photoRes = await getOfflinePhotoObjectUrls(item.id);
      if (!active) {
        photoRes.revokeAll();
        return;
      }
      cleanup = photoRes.revokeAll;
      const fallback = photoRes.frontDetailUrl || photoRes.frontFullUrl || null;
      setOfflineThumbState({ checked: true, url: fallback });
      if (fallback) {
        setImgError(false);
      }
    });

    return () => {
      active = false;
      cleanup();
    };
  }, [imgError, isOffline, item.id]);

  const networkThumbUrl = getOptimizedImageUrl(item.frontImage, {
    width: 400,
    quality: "auto:eco",
  });

  function handleDelete() {
    setIsDeleteModalOpen(true);
  }

  function handleConfirmDelete() {
    if (isAdminOfflineLike || (typeof navigator !== "undefined" && !navigator.onLine)) {
      startTransition(async () => {
        await markAdminItemDeletedLocally(item.id);
        await enqueueOfflineActivity({
          itemId: item.id,
          modelNumber: item.modelNumber,
          brandName: item.brand.name,
          category: item.category,
          boxLocation: item.boxLocation,
          action: "delete",
          summary: "Moved to trash (offline — queued to sync)",
          payload: {},
        });
        toast.success("Deleted offline — queued to sync");
        setLocalDeleted(true);
        setIsDeleteModalOpen(false);
        clearAllInventoryCaches();
        bumpAdminActivityVersion();
        onDelete?.(item.id);
      });
      return;
    }
    startTransition(async () => {
      const result = await deleteInventoryItem(item.id);
      if (result.success) {
        await markAdminItemDeletedLocally(item.id);
        toast.success("Item moved to trash");
        setLocalDeleted(true);
        setIsDeleteModalOpen(false);
        clearAllInventoryCaches();
        bumpAdminActivityVersion();
        onDelete?.(item.id);
      } else {
        toast.error(result.error);
        setIsDeleteModalOpen(false);
      }
    });
  }

  // If it's deleted and we are not explicitly showing deleted items, immediately remove from DOM
  const isHidden = localDeleted && !showDeleted;
  if (isHidden) {
    return null;
  }

  return (
    <article
      className="card"
      style={{
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        height: "100%",
        opacity: isHidden ? 0.4 : 1,
        transition: "opacity var(--transition-base), height var(--transition-base)",
        position: "relative",
      }}
    >
      {/* Clickable Image & Main Content Area */}
      <div 
        onClick={() => setIsExpanded(!isExpanded)}
        style={{ cursor: "pointer", display: "flex", flexDirection: "column", flex: 1 }}
      >
        {/* Image */}
        <div
          className="aspect-inventory"
          style={{
            position: "relative",
            overflow: "hidden",
            background: "var(--color-bg-surface)",
            flexShrink: 0,
          }}
        >
          {isOffline ? (
            !offlineThumbState.checked ? (
              <div
                className="skeleton"
                style={{
                  position: "absolute",
                  inset: 0,
                  zIndex: 1,
                }}
              />
            ) : offlineThumbState.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={offlineThumbState.url}
<<<<<<< HEAD
                alt={`${item.brand?.name || "Unknown"} ${item.modelNumber}`}
=======
                alt={`${item.brand.name} ${item.modelNumber}`}
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "contain",
                  padding: "16px",
                }}
              />
            ) : (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                  color: "var(--color-text-muted)",
                  fontSize: "11.5px",
                  fontWeight: 600,
                }}
              >
                <Tv2 size={28} strokeWidth={1.5} />
                <span>Offline • Tap for details</span>
              </div>
            )
          ) : (
            <>
              {!imgLoaded && !imgError && (
                <div
                  className="skeleton"
                  style={{
                    position: "absolute",
                    inset: 0,
                    zIndex: 1,
                  }}
                />
              )}
              {imgError ? (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    color: "var(--color-text-muted)",
                    fontSize: "11.5px",
                    fontWeight: 600,
                  }}
                >
                  <Tv2 size={28} strokeWidth={1.5} />
                  <span>Photo cached online</span>
                </div>
              ) : (
                <Image
                  src={networkThumbUrl}
<<<<<<< HEAD
                  alt={`${item.brand?.name || "Unknown"} ${item.modelNumber}`}
=======
                  alt={`${item.brand.name} ${item.modelNumber}`}
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  crossOrigin="anonymous"
                  style={{
                    objectFit: "contain",
                    padding: "16px",
                    opacity: imgLoaded ? 1 : 0,
                    transition: "opacity 240ms ease-out",
                  }}
                  loading={priority ? "eager" : "lazy"}
                  priority={priority}
                  unoptimized
                  onLoad={() => {
                    setImgLoaded(true);
                    if (networkThumbUrl) {
                      void saveItemThumbnail(item.id, networkThumbUrl);
                    }
                  }}
                  onError={() => {
                    setImgError(true);
                    setImgLoaded(true);
                  }}
                />
              )}
            </>
          )}
          {/* Category badge overlay */}
          <div
            style={{
              position: "absolute",
              top: "10px",
              left: "10px",
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              zIndex: 2,
            }}
          >
            <span className="badge badge-accent">{item.category}</span>
            {item.isNotSure && (
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  padding: "3px 8px",
                  borderRadius: "100px",
<<<<<<< HEAD
                  background: "rgba(254, 243, 199, 0.96)",
=======
                  background: "rgba(254, 243, 199, 0.92)",
                  backdropFilter: "blur(6px)",
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
                  border: "1px solid rgba(245, 158, 11, 0.35)",
                  color: "#92400e",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  boxShadow: "0 1px 4px rgba(245, 158, 11, 0.14)",
                }}
              >
                ⚠️ Not Sure
              </span>
            )}
            {localDeleted && <span className="badge badge-danger">Deleted</span>}
          </div>
          
          {/* Quick Box Location Overlay (Visible on hover or always in admin) */}
          {item.boxLocation && (
            <div
              style={{
                position: "absolute",
                bottom: "10px",
                right: "10px",
<<<<<<< HEAD
                background: "rgba(0,0,0,0.82)",
=======
                background: "rgba(0,0,0,0.72)",
                backdropFilter: "blur(6px)",
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
                padding: "4px 9px",
                borderRadius: "6px",
                display: "flex",
                alignItems: "center",
                gap: "4px",
                fontSize: "11.5px",
                fontWeight: 700,
                letterSpacing: "0.02em",
                color: "#fff",
                border: "1px solid rgba(255,255,255,0.25)",
                boxShadow: "0 2px 6px rgba(0, 0, 0, 0.25)",
              }}
            >
              <MapPin size={12} strokeWidth={2.4} />
              <span>{item.boxLocation}</span>
            </div>
          )}
        </div>

        {/* Content */}
        <div
          style={{
            padding: "16px",
            flex: 1,
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
            <div
              style={{
                flexShrink: 0,
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                background: "var(--color-bg-surface)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid var(--color-border)",
              }}
            >
              <Tv2 size={16} color="var(--color-accent-text)" />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <span
                style={{
                  display: "block",
                  fontSize: "11px",
                  fontWeight: 600,
                  color: "var(--color-text-muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  lineHeight: 1.2,
                  marginBottom: "2px",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
<<<<<<< HEAD
                {item.brand?.name || "Unknown"}
=======
                {item.brand.name}
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
              </span>
              <h3
                style={{
                  fontSize: "15px",
                  fontWeight: 700,
                  color: "var(--color-text-primary)",
                  fontFamily: "var(--font-mono)",
                  lineHeight: 1.3,
                  letterSpacing: "0.015em",
                  textTransform: "uppercase",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {item.modelNumber}
              </h3>
            </div>
            <div style={{ color: "var(--color-text-muted)" }}>
              {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </div>
          </div>
        </div>
      </div>

      {/* Expandable Admin Panel */}
      {isExpanded && (
        <div
          style={{
            padding: "16px",
            background: "var(--color-bg-surface)",
            borderTop: "1px solid var(--color-border)",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            animation: "fade-in 0.2s ease-out forwards",
          }}
        >
          {/* Metadata Row */}
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "var(--color-text-muted)", fontVariantNumeric: "tabular-nums" }}>
            <span>
              {item.isDeleted || localDeleted ? "Deleted: " : "Added: "}
              <strong
                style={{
                  fontWeight: 600,
                  color: item.isDeleted || localDeleted ? "var(--color-danger)" : "var(--color-text-secondary)",
                }}
              >
                {formatDate(
                  (item.isDeleted || localDeleted) && item.deletedAt
                    ? item.deletedAt
                    : item.createdAt
                )}
              </strong>
            </span>
            <span>{item.itemNumber ? "Item ID: " : "ID: "}<span style={{ fontFamily: "var(--font-mono)", fontWeight: 600, color: "var(--color-text-secondary)" }}>{item.itemNumber || item.id.slice(0, 8)}</span></span>
          </div>

          {/* Actions Row */}
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
            {isPending ? (
              <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", color: "var(--color-text-muted)", padding: "8px" }}>
                <Loader2 size={14} className="animate-spin" />
                Processing...
              </div>
            ) : localDeleted ? (
              <div style={{ display: "flex", gap: "8px", width: "100%" }}>
                <Link
                  href={
                    isOffline
                      ? `/admin/item-view?id=${encodeURIComponent(item.id)}`
                      : `/admin/inventory/${item.id}`
                  }
                  className="btn-secondary"
                  style={{
                    padding: "8px 12px",
                    fontSize: "13px",
                    flex: 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                  }}
                  title="View Item Details"
                >
                  <Eye size={15} />
                  <span>View Details</span>
                </Link>
                <Link
                  href={
                    isOffline
                      ? `/admin/item-edit?id=${encodeURIComponent(item.id)}&restore=true`
                      : `/admin/inventory/${item.id}/edit?restore=true`
                  }
                  className="btn-secondary"
                  style={{
                    padding: "8px 12px",
                    fontSize: "13px",
                    flex: 1,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    color: "#16a34a",
                    borderColor: "rgba(34, 197, 94, 0.35)",
                    background: "rgba(34, 197, 94, 0.08)",
                    textDecoration: "none",
                  }}
                  title="Review and restore this item back to active inventory"
                >
                  <RotateCcw size={15} />
                  <span>Restore</span>
                </Link>
              </div>
            ) : (
              <>
                <Link
                  href={
                    isOffline
                      ? `/admin/item-view?id=${encodeURIComponent(item.id)}`
                      : `/admin/inventory/${item.id}`
                  }
                  className="btn-secondary"
                  style={{ padding: "8px", flex: 1, display: "flex", justifyContent: "center" }}
                  title="View Item Details"
                >
                  <Eye size={16} />
                </Link>
                <Link
                  href={
                    isOffline
                      ? `/admin/item-edit?id=${encodeURIComponent(item.id)}`
                      : `/admin/inventory/${item.id}/edit`
                  }
                  className="btn-secondary"
                  style={{ padding: "8px", flex: 1, display: "flex", justifyContent: "center" }}
                  title="Edit Item"
                >
                  <Pencil size={16} />
                </Link>
                <button
                  onClick={handleDelete}
                  className="btn-danger"
                  style={{ padding: "8px", flex: 1, display: "flex", justifyContent: "center" }}
                  title="Delete Item"
                >
                  <Trash2 size={16} />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Premium Slide-To-Delete Confirmation Modal */}
      <SlideToDeleteModal
        isOpen={isDeleteModalOpen}
        item={item}
        isDeleting={isPending}
        onConfirm={handleConfirmDelete}
        onClose={() => setIsDeleteModalOpen(false)}
      />

      {/* Premium Slide-To-Restore Confirmation Modal */}
      <SlideToRestoreModal
        isOpen={isRestoreModalOpen}
        item={item}
        onClose={() => setIsRestoreModalOpen(false)}
      />
    </article>
  );
}
<<<<<<< HEAD

export default memo(AdminItemCard);
=======
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
