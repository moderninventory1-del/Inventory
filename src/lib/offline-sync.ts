// src/lib/offline-sync.ts
// Background synchronization engine between IndexedDB and server sync APIs

import type { InventoryItem, PublicInventoryItem } from "@/types";
import {
  applyAdminDelta,
  applyPublicDelta,
  ensureInitialTop10AdminCached,
  ensureInitialTop10Cached,
  getAdminItemCount,
  getAdminSyncMeta,
  getAllAdminItems,
  getAllPublicItems,
  getPendingOfflineActivities,
  getPublicItemCount,
  getPublicSyncMeta,
  replaceAdminDatabase,
  replacePublicDatabase,
  updateOfflineActivityStatus,
  upsertAdminItemLocally,
  type BrandRecord,
  type CategoryRecord,
} from "@/lib/offline-db";

interface PublicSyncApiResponse {
  fullSync: boolean;
  items: PublicInventoryItem[];
  deletedIds: string[];
  brands: BrandRecord[];
  categories: string[];
  totalActive: number;
  serverTime: string;
}

interface AdminSyncApiResponse {
  fullSync: boolean;
  items: InventoryItem[];
  brands: BrandRecord[];
  categories: CategoryRecord[];
  totalCount: number;
  serverTime: string;
}

export interface SyncResult {
  success: boolean;
  itemCount: number;
  lastSyncedAt: string | null;
  changed: boolean;
}

let publicSyncPromise: Promise<SyncResult> | null = null;
let adminSyncPromise: Promise<SyncResult> | null = null;
let adminQueuePromise: Promise<boolean> | null = null;

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Replays queued offline admin mutations sequentially (oldest-first).
 * Transitions each activity: pending -> syncing -> synced (or failed / reverted to pending on network error).
 */
export async function processAdminOfflineQueue(
  onProgress?: () => void
): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;
  if (adminQueuePromise) return adminQueuePromise;

  adminQueuePromise = (async (): Promise<boolean> => {
    let anySynced = false;
    try {
      const pending = await getPendingOfflineActivities();
      if (pending.length === 0) return false;

      for (const act of pending) {
        if (typeof navigator !== "undefined" && !navigator.onLine) break;

        await updateOfflineActivityStatus(act.id, "syncing");
        onProgress?.();

        try {
          const res = await fetchWithTimeout(
            "/api/admin/offline-mutations",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: act.action,
                itemId: act.itemId,
                payload: act.payload,
              }),
            },
            8000
          );

          if (res.status === 401) {
            await updateOfflineActivityStatus(act.id, "pending");
            onProgress?.();
            break;
          }

          if (!res.ok) {
            const errJson = (await res.json().catch(() => ({}))) as { error?: string };
            await updateOfflineActivityStatus(act.id, "failed", {
              errorMessage: errJson.error || `Server error (${res.status})`,
            });
            onProgress?.();
            continue;
          }

          const data = (await res.json()) as { success?: boolean; item?: InventoryItem };
          if (data.item) {
            await upsertAdminItemLocally(data.item);
          }

          await updateOfflineActivityStatus(act.id, "synced", {
            syncedAt: Date.now(),
            errorMessage: null,
          });
          anySynced = true;
          onProgress?.();
        } catch {
          // Network dropped mid-sync — revert to pending so it retries next time online
          await updateOfflineActivityStatus(act.id, "pending");
          onProgress?.();
          break;
        }
      }
      return anySynced;
    } finally {
      adminQueuePromise = null;
    }
  })();

  return adminQueuePromise;
}

export async function syncPublicDatabase(forceFull = false): Promise<SyncResult> {
  if (typeof window === "undefined") {
    return { success: false, itemCount: 0, lastSyncedAt: null, changed: false };
  }
  if (publicSyncPromise) return publicSyncPromise;

  publicSyncPromise = (async (): Promise<SyncResult> => {
    try {
      const [meta, localCount] = await Promise.all([
        getPublicSyncMeta(),
        getPublicItemCount(),
      ]);

      const canDelta = Boolean(!forceFull && meta?.lastSyncedAt && localCount > 0);
      const url = canDelta
        ? `/api/inventory/sync?since=${encodeURIComponent(meta!.lastSyncedAt)}`
        : "/api/inventory/sync";

      const res = await fetchWithTimeout(url, { cache: "no-store" }, 12000);
      if (!res.ok) {
        throw new Error(`Sync HTTP ${res.status}`);
      }

      const data = (await res.json()) as PublicSyncApiResponse;

      if (data.fullSync || !canDelta) {
        await replacePublicDatabase(
          data.items,
          data.brands,
          data.categories,
          data.serverTime
        );
        setTimeout(() => {
          void ensureInitialTop10Cached(data.items);
        }, 1500);
        return {
          success: true,
          itemCount: data.items.length,
          lastSyncedAt: data.serverTime,
          changed: true,
        };
      }

      await applyPublicDelta(
        data.items,
        data.deletedIds,
        data.brands,
        data.categories,
        data.serverTime,
        data.totalActive
      );

      const newCount = await getPublicItemCount();

      // Integrity guard: if server totalActive differs from local count (e.g. hard delete), do full sync
      if (newCount !== data.totalActive) {
        const fullRes = await fetch("/api/inventory/sync", { cache: "no-store" });
        if (fullRes.ok) {
          const fullData = (await fullRes.json()) as PublicSyncApiResponse;
          await replacePublicDatabase(
            fullData.items,
            fullData.brands,
            fullData.categories,
            fullData.serverTime
          );
          return {
            success: true,
            itemCount: fullData.items.length,
            lastSyncedAt: fullData.serverTime,
            changed: true,
          };
        }
      }

      const hadChanges =
        data.items.length > 0 ||
        data.deletedIds.length > 0 ||
        JSON.stringify(meta?.brands ?? []) !== JSON.stringify(data.brands) ||
        JSON.stringify(meta?.categories ?? []) !== JSON.stringify(data.categories);

      // Ensure at least 10 items have offline photos if user hasn't opened 10 yet
      setTimeout(() => {
        void getAllPublicItems().then((all) => ensureInitialTop10Cached(all));
      }, 1500);

      return {
        success: true,
        itemCount: newCount,
        lastSyncedAt: data.serverTime,
        changed: hadChanges,
      };
    } catch (err) {
      console.debug("[OfflineSync] Public sync skipped/failed:", err);
      const [meta, count] = await Promise.all([
        getPublicSyncMeta(),
        getPublicItemCount(),
      ]);
      return {
        success: false,
        itemCount: count,
        lastSyncedAt: meta?.lastSyncedAt || null,
        changed: false,
      };
    } finally {
      publicSyncPromise = null;
    }
  })();

  return publicSyncPromise;
}

export async function syncAdminDatabase(forceFull = false): Promise<SyncResult> {
  if (typeof window === "undefined") {
    return { success: false, itemCount: 0, lastSyncedAt: null, changed: false };
  }
  if (adminSyncPromise) return adminSyncPromise;

  adminSyncPromise = (async (): Promise<SyncResult> => {
    try {
      const [meta, localCount] = await Promise.all([
        getAdminSyncMeta(),
        getAdminItemCount(),
      ]);

      const canDelta = Boolean(!forceFull && meta?.lastSyncedAt && localCount > 0);
      const url = canDelta
        ? `/api/admin/inventory/sync?since=${encodeURIComponent(meta!.lastSyncedAt)}`
        : "/api/admin/inventory/sync";

      const res = await fetchWithTimeout(url, { cache: "no-store" }, 12000);
      if (res.status === 401) {
        return { success: false, itemCount: localCount, lastSyncedAt: meta?.lastSyncedAt || null, changed: false };
      }
      if (!res.ok) {
        throw new Error(`Admin sync HTTP ${res.status}`);
      }

      const data = (await res.json()) as AdminSyncApiResponse;

      if (data.fullSync || !canDelta) {
        await replaceAdminDatabase(
          data.items,
          data.brands,
          data.categories,
          data.serverTime
        );
        setTimeout(() => {
          void ensureInitialTop10AdminCached(data.items);
        }, 1500);
        return {
          success: true,
          itemCount: data.items.length,
          lastSyncedAt: data.serverTime,
          changed: true,
        };
      }

      await applyAdminDelta(
        data.items,
        data.brands,
        data.categories,
        data.serverTime,
        data.totalCount
      );

      const newCount = await getAdminItemCount();

      if (newCount !== data.totalCount) {
        const fullRes = await fetch("/api/admin/inventory/sync", { cache: "no-store" });
        if (fullRes.ok) {
          const fullData = (await fullRes.json()) as AdminSyncApiResponse;
          await replaceAdminDatabase(
            fullData.items,
            fullData.brands,
            fullData.categories,
            fullData.serverTime
          );
          return {
            success: true,
            itemCount: fullData.items.length,
            lastSyncedAt: fullData.serverTime,
            changed: true,
          };
        }
      }

      const hadChanges =
        data.items.length > 0 ||
        JSON.stringify(meta?.brands ?? []) !== JSON.stringify(data.brands) ||
        JSON.stringify(meta?.categories ?? []) !== JSON.stringify(data.categories);

      setTimeout(() => {
        void getAllAdminItems().then((all) => ensureInitialTop10AdminCached(all));
      }, 1500);

      return {
        success: true,
        itemCount: newCount,
        lastSyncedAt: data.serverTime,
        changed: hadChanges,
      };
    } catch (err) {
      console.debug("[OfflineSync] Admin sync skipped/failed:", err);
      const [meta, count] = await Promise.all([
        getAdminSyncMeta(),
        getAdminItemCount(),
      ]);
      return {
        success: false,
        itemCount: count,
        lastSyncedAt: meta?.lastSyncedAt || null,
        changed: false,
      };
    } finally {
      adminSyncPromise = null;
    }
  })();

  return adminSyncPromise;
}
