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
  hasOfflineThumb?: boolean;
}

export default function ItemCard({
  item,
  priority = false,
  isOffline = false,
  hasOfflineThumb = false,
}: ItemCardProps) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [offlineThumbUrl, setOfflineThumbUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!imgError && !(isOffline && hasOfflineThumb)) return;
    let active = true;
    let cleanup = () => {};

    getOfflineThumbnailObjectUrl(item.id).then(async (thumbRes) => {
      if (!active) {
        thumbRes.revoke();
        return;
      }
      if (thumbRes.url) {
        cleanup = thumbRes.revoke;
        setOfflineThumbUrl(thumbRes.url);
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
      if (fallback) {
        setOfflineThumbUrl(fallback);
        setImgError(false);
      }
    });

    return () => {
      active = false;
      cleanup();
    };
  }, [imgError, isOffline, hasOfflineThumb, item.id]);

  const skipImageOffline = isOffline && !hasOfflineThumb;
  const networkThumbUrl = getOptimizedImageUrl(item.frontImage, {
    width: 500,
    quality: "auto:good",
  });
  const imageSrc = offlineThumbUrl || networkThumbUrl;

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
          {!skipImageOffline && !imgLoaded && !imgError && (
            <div
              className="skeleton"
              style={{
                position: "absolute",
                inset: 0,
                zIndex: 1,
              }}
            />
          )}
          {skipImageOffline || imgError ? (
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
              <span>{skipImageOffline ? "Offline • Tap for details" : "Photo cached online"}</span>
            </div>
          ) : (
            <Image
              src={imageSrc}
              alt={`${item.brand.name} ${item.modelNumber}`}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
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
                if (!isOffline && networkThumbUrl) {
                  void saveItemThumbnail(item.id, networkThumbUrl);
                }
              }}
              onError={() => {
                setImgError(true);
                setImgLoaded(true);
              }}
            />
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
