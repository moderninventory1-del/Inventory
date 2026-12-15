"use client";
// src/components/public/ItemCard.tsx
// Public inventory card — no box location exposed

import { memo, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Tv2 } from "lucide-react";
import type { PublicInventoryItem } from "@/types";
import { formatDate, getOptimizedImageUrl } from "@/lib/utils";
import {
  getOfflinePhotoObjectUrls,
  getOfflineThumbnailObjectUrl,
  saveItemThumbnail,
} from "@/lib/offline-db";

interface ItemCardProps {
  item: PublicInventoryItem;
  priority?: boolean;
  isOffline?: boolean;
}

function ItemCard({
  item,
  priority = false,
  isOffline = false,
}: ItemCardProps) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [offlineThumbState, setOfflineThumbState] = useState<{
    checked: boolean;
    url: string | null;
  }>({ checked: false, url: null });
  const imgLoadedRef = useRef(false);

  const networkThumbUrl = getOptimizedImageUrl(item.frontImage, {
    width: 400,
    quality: "auto:eco",
  });

  // Reset image states if item changes
  useEffect(() => {
    imgLoadedRef.current = false;
    setImgLoaded(false);
    setImgError(false);
    setRetryCount(0);
    setOfflineThumbState({ checked: false, url: null });
  }, [item.id]);

  // Always check local IndexedDB thumbnail on mount for 0ms instant display (both online & offline)
  useEffect(() => {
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
    });

    return () => {
      active = false;
      cleanup();
    };
  }, [item.id]);

  // Auto-retry failed network image online (short backoff + immediate retry when network reconnects)
  useEffect(() => {
    if (!imgError || !networkThumbUrl) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const isOnlineNow = typeof navigator === "undefined" || navigator.onLine;

    if (!isOffline && isOnlineNow && retryCount < 2) {
      timer = setTimeout(() => {
        setImgError(false);
        setImgLoaded(false);
        setRetryCount((c) => c + 1);
      }, retryCount === 0 ? 700 : 1800);
    }

    const handleOnline = () => {
      setImgError(false);
      setImgLoaded(false);
      setRetryCount((c) => c + 1);
    };

    window.addEventListener("online", handleOnline);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("online", handleOnline);
    };
  }, [imgError, isOffline, networkThumbUrl, retryCount]);

  const href = isOffline ? `/item-view?id=${encodeURIComponent(item.id)}` : `/item/${item.id}`;

  return (
    <Link
      href={href}
      prefetch={!isOffline}
      style={{ textDecoration: "none", display: "block" }}
    >
      <article
        className="card"
        style={{
          overflow: "hidden",
          cursor: "pointer",
          height: "100%",
          display: "flex",
          flexDirection: "column",
        }}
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
          {offlineThumbState.url && (!imgLoaded || isOffline || imgError) ? (
            // Instant 0ms local IndexedDB thumbnail (no skeleton wait & works offline/online seamlessly)
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={offlineThumbState.url}
              alt={`${item.brand?.name || "Unknown"} ${item.modelNumber}`}
              decoding="async"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "contain",
                padding: "16px",
              }}
            />
          ) : imgError || !networkThumbUrl ? (
            !offlineThumbState.checked ? (
              <div
                className="skeleton"
                style={{
                  position: "absolute",
                  inset: 0,
                  zIndex: 1,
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
                <span>{isOffline ? "Offline • Tap for details" : "Photo unavailable"}</span>
              </div>
            )
          ) : (
            <>
              {!imgLoaded && (
                <div
                  className="skeleton"
                  style={{
                    position: "absolute",
                    inset: 0,
                    zIndex: 1,
                  }}
                />
              )}
              <Image
                key={`${item.id}-${retryCount}`}
                src={networkThumbUrl}
                alt={`${item.brand?.name || "Unknown"} ${item.modelNumber}`}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                style={{
                  objectFit: "contain",
                  padding: "16px",
                  opacity: imgLoaded ? 1 : 0,
                  transition: "opacity 200ms ease-out",
                }}
                loading={priority ? "eager" : "lazy"}
                decoding="async"
                priority={priority}
                unoptimized
                onLoad={() => {
                  imgLoadedRef.current = true;
                  setImgLoaded(true);
                  setImgError(false);
                  if (networkThumbUrl) {
                    void saveItemThumbnail(item.id, networkThumbUrl);
                  }
                }}
                onError={() => {
                  setImgError(true);
                  setImgLoaded(false);
                }}
              />
            </>
          )}
          {/* Category badge overlay */}
          <div
            style={{
              position: "absolute",
              top: "10px",
              left: "10px",
            }}
          >
            <span className="badge badge-accent">{item.category}</span>
          </div>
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
                {item.brand?.name || "Unknown"}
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
          </div>

          {item.description && (
            <p
              style={{
                fontSize: "13.5px",
                color: "var(--color-text-secondary)",
                lineHeight: 1.55,
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {item.description}
            </p>
          )}

          <div
            style={{
              marginTop: "auto",
              paddingTop: "8px",
              borderTop: "1px solid var(--color-border)",
              fontSize: "11.5px",
              fontWeight: 500,
              color: "var(--color-text-muted)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            Added {formatDate(item.createdAt)}
          </div>
        </div>
      </article>
    </Link>
  );
}

export default memo(ItemCard);
