"use client";
// src/components/public/ItemCard.tsx
// Public inventory card — no box location exposed

import { useEffect, useState } from "react";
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

export default function ItemCard({
  item,
  priority = false,
  isOffline = false,
}: ItemCardProps) {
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
        {/* Image Well (Claymorphism Inset Photo Frame) */}
        <div
          className="aspect-inventory"
          style={{
            position: "relative",
            overflow: "hidden",
            margin: "12px 12px 0",
            borderRadius: "18px",
            background: "var(--clay-inset-surface)",
            border: "1px solid rgba(255, 255, 255, 0.82)",
            boxShadow: "var(--shadow-clay-inset)",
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
                alt={`${item.brand.name} ${item.modelNumber}`}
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
                  alt={`${item.brand.name} ${item.modelNumber}`}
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
                width: "36px",
                height: "36px",
                borderRadius: "12px",
                background: "linear-gradient(145deg, #eff6ff 0%, #dbeafe 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid rgba(255, 255, 255, 0.9)",
                boxShadow:
                  "3px 4px 8px rgba(37, 99, 235, 0.14), -2px -2px 6px rgba(255, 255, 255, 0.9), inset 1.5px 1.5px 3px rgba(255, 255, 255, 0.9)",
              }}
            >
              <Tv2 size={17} color="var(--color-accent-text)" />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <span
                style={{
                  display: "block",
                  fontSize: "11.5px",
                  fontWeight: 700,
                  color: "var(--color-text-secondary)",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  lineHeight: 1.2,
                  marginBottom: "2px",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {item.brand.name}
              </span>
              <h3
                style={{
                  fontSize: "15.5px",
                  fontWeight: 700,
                  color: "var(--color-text-primary)",
                  fontFamily: "var(--font-mono)",
                  lineHeight: 1.3,
                  letterSpacing: "-0.015em",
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
