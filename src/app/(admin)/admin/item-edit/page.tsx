"use client";
// src/app/(admin)/admin/item-edit/page.tsx
// Pre-cached static admin edit/restore route inside /admin PWA scope (?id=<itemId>&restore=true)

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, RotateCcw, WifiOff } from "lucide-react";
import MobileMenuButton from "@/components/admin/MobileMenuButton";
import InventoryForm from "@/components/admin/InventoryForm";
import { ITEM_CATEGORIES, type InventoryItem } from "@/types";
import {
  getAdminItemById,
  getAdminSyncMeta,
  type BrandRecord,
  type CategoryRecord,
} from "@/lib/offline-db";

function OfflineAdminEditInner() {
  const searchParams = useSearchParams();
  const id = searchParams?.get("id") || "";
  const restoreParam = searchParams?.get("restore") === "true";

  const [item, setItem] = useState<InventoryItem | null>(null);
  const [brands, setBrands] = useState<BrandRecord[]>([]);
  const [categories, setCategories] = useState<CategoryRecord[]>(
    ITEM_CATEGORIES.map((c) => ({ id: c, name: c }))
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) {
        if (active) setLoading(false);
        return;
      }

      const [localItem, meta] = await Promise.all([
        getAdminItemById(id),
        getAdminSyncMeta(),
      ]);

      if (!active) return;
      if (localItem) setItem(localItem);
      if (meta?.brands && meta.brands.length > 0) setBrands(meta.brands);
      if (meta?.categories && meta.categories.length > 0) setCategories(meta.categories);

      if (!localItem && typeof navigator !== "undefined" && navigator.onLine) {
        try {
          const res = await fetch(`/api/admin/inventory/${encodeURIComponent(id)}`, {
            cache: "no-store",
          });
          if (res.ok) {
            const data = (await res.json()) as { item?: InventoryItem };
            if (active && data.item) setItem(data.item);
          }
        } catch {}
      }

      if (active) setLoading(false);
    }

    load();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div style={{ maxWidth: "800px", display: "flex", flexDirection: "column", gap: "16px" }}>
        <div className="skeleton" style={{ height: "38px", width: "160px", borderRadius: "8px" }} />
        <div className="skeleton" style={{ height: "280px", width: "100%", borderRadius: "16px" }} />
      </div>
    );
  }

  if (!item) {
    return (
      <div style={{ maxWidth: "500px", margin: "24px auto", textAlign: "center" }}>
        <div className="card" style={{ padding: "32px 24px", display: "flex", flexDirection: "column", alignItems: "center", gap: "12px" }}>
          <WifiOff size={28} color="#d97706" />
          <h1 style={{ fontSize: "18px", fontWeight: 800, margin: 0 }}>Item Not Available Offline</h1>
          <p style={{ fontSize: "13px", color: "var(--color-text-muted)" }}>
            This item is not stored in your offline admin database yet.
          </p>
          <Link href="/admin/inventory" className="btn-primary" style={{ borderRadius: "100px" }}>
            Back to Inventory
          </Link>
        </div>
      </div>
    );
  }

  const isRestoring = Boolean(item.isDeleted || restoreParam);

  return (
    <div style={{ maxWidth: "800px" }}>
      <div style={{ marginBottom: "28px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "16px" }}>
          <MobileMenuButton />
          <Link
            href="/admin/inventory"
            onClick={(e) => {
              if (typeof navigator !== "undefined" && !navigator.onLine) {
                e.preventDefault();
                window.location.assign("/admin/inventory");
              }
            }}
            className="btn-secondary"
            style={{ display: "inline-flex", fontSize: "13px" }}
          >
            <ArrowLeft size={14} />
            Back to inventory
          </Link>
        </div>
        <h1 style={{ fontSize: "22px", fontWeight: 800, letterSpacing: "-0.03em" }}>
          {isRestoring ? "Edit & Restore Item" : "Edit Item"}
        </h1>
        <p style={{ fontSize: "14px", color: "var(--color-text-muted)", marginTop: "4px" }}>
          {item.brand.name} — {item.modelNumber} {isRestoring ? "• (Deleted Item)" : ""}
        </p>
      </div>

      {isRestoring && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "14px",
            padding: "16px 20px",
            borderRadius: "var(--radius-md)",
            background: "rgba(34, 197, 94, 0.08)",
            border: "1px solid rgba(34, 197, 94, 0.28)",
            marginBottom: "24px",
          }}
        >
          <div
            style={{
              width: "38px",
              height: "38px",
              borderRadius: "50%",
              background: "rgba(34, 197, 94, 0.16)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <RotateCcw size={18} color="#16a34a" />
          </div>
          <div>
            <p style={{ fontSize: "14.5px", fontWeight: 700, color: "#15803d", margin: 0 }}>
              Restoring Deleted Item
            </p>
            <p style={{ fontSize: "13px", color: "var(--color-text-secondary)", margin: "3px 0 0", lineHeight: 1.4 }}>
              Review or edit details (e.g. Box Location or Description). Click <strong>Save &amp; Restore to Inventory</strong> below.
            </p>
          </div>
        </div>
      )}

      <InventoryForm
        item={item}
        brands={brands}
        categories={categories}
        action={async () => ({ success: false, error: "Offline mode" })}
        isRestoring={isRestoring}
      />
    </div>
  );
}

export default function AdminItemEditPage() {
  return (
    <Suspense fallback={<div className="skeleton" style={{ height: "300px", borderRadius: "16px" }} />}>
      <OfflineAdminEditInner />
    </Suspense>
  );
}
