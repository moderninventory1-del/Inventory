"use client";
// src/components/shared/OfflineSyncProvider.tsx
// Global offline database state & automatic sync-on-reconnect coordinator

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  getAdminItemCount,
  getAdminSyncMeta,
  getPendingOfflineActivities,
  getPublicItemCount,
  getPublicSyncMeta,
  openOfflineDb,
} from "@/lib/offline-db";
import {
  processAdminOfflineQueue,
  syncAdminDatabase,
  syncPublicDatabase,
} from "@/lib/offline-sync";

interface OfflineSyncContextValue {
  isOnline: boolean;
  isSyncingPublic: boolean;
  isSyncingAdmin: boolean;
  isAdminOfflineLike: boolean;
  isPublicOfflineLike: boolean;
  publicItemCount: number;
  publicLastSyncedAt: string | null;
  publicSyncVersion: number;
  adminItemCount: number;
  adminLastSyncedAt: string | null;
  adminSyncVersion: number;
  adminActivityVersion: number;
  pendingAdminCount: number;
  syncPublicNow: (forceFull?: boolean) => Promise<void>;
  syncAdminNow: (forceFull?: boolean) => Promise<void>;
  syncAdminQueueNow: () => Promise<void>;
  bumpPublicSyncVersion: () => void;
  bumpAdminSyncVersion: () => void;
  bumpAdminActivityVersion: () => void;
}

const OfflineSyncContext = createContext<OfflineSyncContextValue | null>(null);

function subscribeOnlineStatus(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot(): boolean {
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

export function OfflineSyncProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { status: sessionStatus, update: updateSession } = useSession();
  const isAdminRoute = pathname?.startsWith("/admin") ?? false;

  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    () => true
  );
  const [isSyncingPublic, setIsSyncingPublic] = useState(false);
  const [isSyncingAdmin, setIsSyncingAdmin] = useState(false);

  const [publicItemCount, setPublicItemCount] = useState(0);
  const [publicLastSyncedAt, setPublicLastSyncedAt] = useState<string | null>(null);
  const [publicSyncVersion, setPublicSyncVersion] = useState(0);

  const [adminItemCount, setAdminItemCount] = useState(0);
  const [adminLastSyncedAt, setAdminLastSyncedAt] = useState<string | null>(null);
  const [adminSyncVersion, setAdminSyncVersion] = useState(0);
  const [adminActivityVersion, setAdminActivityVersion] = useState(0);
  const [pendingAdminCount, setPendingAdminCount] = useState(0);

  const lastPublicAttemptRef = useRef(0);
  const lastAdminAttemptRef = useRef(0);

  const refreshLocalCounts = useCallback(async () => {
    try {
      const [pubCount, pubMeta, admCount, admMeta, pendingActs] = await Promise.all([
        getPublicItemCount(),
        getPublicSyncMeta(),
        getAdminItemCount(),
        getAdminSyncMeta(),
        getPendingOfflineActivities(),
      ]);
      setPublicItemCount(pubCount);
      setPublicLastSyncedAt(pubMeta?.lastSyncedAt || null);
      setAdminItemCount(admCount);
      setAdminLastSyncedAt(admMeta?.lastSyncedAt || null);
      setPendingAdminCount(pendingActs.length);
    } catch {}
  }, []);

  const syncPublicNow = useCallback(async (forceFull = false) => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return;
    }

    lastPublicAttemptRef.current = Date.now();
    setIsSyncingPublic(true);
    try {
      const result = await syncPublicDatabase(forceFull);
      setPublicItemCount(result.itemCount);
      if (result.lastSyncedAt) {
        setPublicLastSyncedAt(result.lastSyncedAt);
      }
      if (result.success && result.changed) {
        setPublicSyncVersion((v) => v + 1);
      }
    } finally {
      setIsSyncingPublic(false);
    }
  }, []);

  const syncAdminNow = useCallback(async (forceFull = false) => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return;
    }

    lastAdminAttemptRef.current = Date.now();
    setIsSyncingAdmin(true);
    try {
      // Replay any queued offline mutations before pulling fresh server DB
      const replayed = await processAdminOfflineQueue(() => {
        setAdminActivityVersion((v) => v + 1);
        void refreshLocalCounts();
      });

      const result = await syncAdminDatabase(forceFull);
      setAdminItemCount(result.itemCount);
      if (result.lastSyncedAt) {
        setAdminLastSyncedAt(result.lastSyncedAt);
      }
      if ((result.success && result.changed) || replayed) {
        setAdminSyncVersion((v) => v + 1);
      }
      await refreshLocalCounts();
      if (typeof navigator !== "undefined" && navigator.onLine) {
        const remaining = await getPendingOfflineActivities();
        if (remaining.length > 0) {
          setTimeout(() => {
            void syncAdminQueueNow();
          }, 250);
        }
      }
    } finally {
      setIsSyncingAdmin(false);
    }
  }, [refreshLocalCounts]);

  const syncAdminQueueNow = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    setIsSyncingAdmin(true);
    try {
      const replayed = await processAdminOfflineQueue(() => {
        setAdminActivityVersion((v) => v + 1);
        void refreshLocalCounts();
      });
      if (replayed) {
        await syncAdminDatabase(false);
        await syncPublicDatabase(false);
        setAdminSyncVersion((v) => v + 1);
        setPublicSyncVersion((v) => v + 1);
      }
      await refreshLocalCounts();
    } finally {
      setIsSyncingAdmin(false);
    }
  }, [refreshLocalCounts]);

  const bumpPublicSyncVersion = useCallback(() => {
    refreshLocalCounts();
    setPublicSyncVersion((v) => v + 1);
  }, [refreshLocalCounts]);

  const bumpAdminSyncVersion = useCallback(() => {
    refreshLocalCounts();
    setAdminSyncVersion((v) => v + 1);
  }, [refreshLocalCounts]);

  const bumpAdminActivityVersion = useCallback(() => {
    refreshLocalCounts();
    setAdminActivityVersion((v) => v + 1);
    setAdminSyncVersion((v) => v + 1);
  }, [refreshLocalCounts]);

  // Verified online auth guard for /admin* routes (never trust stale offline sessionStatus)
  useEffect(() => {
    if (!isAdminRoute || !isOnline || sessionStatus !== "unauthenticated") return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/auth/session", {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (cancelled || !navigator.onLine || !res.ok) return;
        const data = (await res.json()) as { user?: { role?: string } } | null;
        if (cancelled || !navigator.onLine) return;
        if (data?.user) {
          await updateSession();
        } else {
          router.replace("/login");
        }
      } catch {
        // Transitional reconnect error — keep current cached session
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAdminRoute, isOnline, sessionStatus, router, updateSession]);

  // Initial DB setup, read local stats immediately, and defer background sync until after first paint
  useEffect(() => {
    if (typeof window === "undefined") return;
    let syncTimer: ReturnType<typeof setTimeout> | null = null;

    openOfflineDb()
      .then(() => refreshLocalCounts())
      .then(() => {
        if (!navigator.onLine) return;
        syncTimer = setTimeout(() => {
          if (!navigator.onLine) return;
          const now = Date.now();
          if (now - lastPublicAttemptRef.current > 30_000) {
            void syncPublicNow();
          }
          if (isAdminRoute) {
            if (now - lastAdminAttemptRef.current > 30_000) {
              void syncAdminNow();
            }
            router.prefetch("/admin/inventory");
            router.prefetch("/admin/item-view");
            router.prefetch("/admin/item-edit");
            if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
              try {
                navigator.serviceWorker.controller.postMessage({
                  type: "PRECACHE_ADMIN_ROUTES",
                  urls: ["/admin", "/admin/inventory", "/admin/item-view", "/admin/item-edit"],
                });
              } catch {}
            }
          }
        }, 150);
      })
      .catch(() => {});

    return () => {
      if (syncTimer) clearTimeout(syncTimer);
    };
  }, [isAdminRoute, refreshLocalCounts, router, syncAdminNow, syncPublicNow]);

  // Listen for online transitions and app resume (important for Safari & Android PWAs)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const precacheAdminRoutes = () => {
      if (!navigator.onLine || !window.location.pathname.startsWith("/admin")) return;
      if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
        try {
          navigator.serviceWorker.controller.postMessage({
            type: "PRECACHE_ADMIN_ROUTES",
            urls: ["/admin", "/admin/inventory", "/admin/item-view", "/admin/item-edit"],
          });
        } catch {}
      }
    };

    const handleOnline = () => {
      void syncPublicNow();
      if (window.location.pathname.startsWith("/admin")) {
        void syncAdminNow();
        precacheAdminRoutes();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      if (!navigator.onLine) return;

      const now = Date.now();
      if (now - lastPublicAttemptRef.current > 30_000) {
        void syncPublicNow();
      }
      if (
        window.location.pathname.startsWith("/admin") &&
        now - lastAdminAttemptRef.current > 30_000
      ) {
        void syncAdminNow();
      }
    };

    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("controllerchange", precacheAdminRoutes);
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("controllerchange", precacheAdminRoutes);
      }
    };
  }, [syncAdminNow, syncPublicNow]);

  // Auto-recover in place from ChunkLoadError / stale deployment script errors without losing URL/scroll
  useEffect(() => {
    if (typeof window === "undefined") return;

    const tryAutoReload = (msg: string) => {
      if (
        msg.includes("ChunkLoadError") ||
        msg.includes("Loading chunk") ||
        msg.includes("Failed to fetch dynamically imported module")
      ) {
        try {
          const last = Number(sessionStorage.getItem("app_auto_recover_ts") || "0");
          if (!last || Date.now() - last > 10_000) {
            sessionStorage.setItem("app_auto_recover_ts", String(Date.now()));
            window.location.reload();
          }
        } catch {}
      }
    };

    const handleError = (e: ErrorEvent) => {
      tryAutoReload(String(e?.message || e?.error?.message || ""));
    };
    const handleRejection = (e: PromiseRejectionEvent) => {
      const reason = e?.reason as { message?: string; name?: string } | undefined;
      tryAutoReload(String(reason?.message || reason?.name || e?.reason || ""));
    };

    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleRejection);
    return () => {
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleRejection);
    };
  }, []);

  const isAdminOfflineLike = !isOnline;
  const isPublicOfflineLike = !isOnline;

  const value = useMemo<OfflineSyncContextValue>(
    () => ({
      isOnline,
      isSyncingPublic,
      isSyncingAdmin,
      isAdminOfflineLike,
      isPublicOfflineLike,
      publicItemCount,
      publicLastSyncedAt,
      publicSyncVersion,
      adminItemCount,
      adminLastSyncedAt,
      adminSyncVersion,
      adminActivityVersion,
      pendingAdminCount,
      syncPublicNow,
      syncAdminNow,
      syncAdminQueueNow,
      bumpPublicSyncVersion,
      bumpAdminSyncVersion,
      bumpAdminActivityVersion,
    }),
    [
      isOnline,
      isSyncingPublic,
      isSyncingAdmin,
      isAdminOfflineLike,
      isPublicOfflineLike,
      publicItemCount,
      publicLastSyncedAt,
      publicSyncVersion,
      adminItemCount,
      adminLastSyncedAt,
      adminSyncVersion,
      adminActivityVersion,
      pendingAdminCount,
      syncPublicNow,
      syncAdminNow,
      syncAdminQueueNow,
      bumpPublicSyncVersion,
      bumpAdminSyncVersion,
      bumpAdminActivityVersion,
    ]
  );

  return (
    <OfflineSyncContext.Provider value={value}>
      {children}
    </OfflineSyncContext.Provider>
  );
}

export function useOfflineSync(): OfflineSyncContextValue {
  const ctx = useContext(OfflineSyncContext);
  if (!ctx) {
    throw new Error("useOfflineSync must be used within an OfflineSyncProvider");
  }
  return ctx;
}
