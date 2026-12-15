// public/sw.js
// Offline-First Service Worker for Modern Electronics (Safari iOS/macOS + Chrome Android/Desktop)
// Caches App Shell, static assets, general product photos, and the Last 10 Opened Item pages & photos.

<<<<<<< HEAD
const CACHE_VERSION = "modern-electronics-v17";
=======
const CACHE_VERSION = "modern-electronics-v16";
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
const STATIC_CACHE = `static-${CACHE_VERSION}`;
const OPENED_PAGES_CACHE = `opened-pages-${CACHE_VERSION}`;
const OPENED_IMAGE_CACHE = `opened-images-${CACHE_VERSION}`;
const IMAGE_CACHE = `images-${CACHE_VERSION}`;
const DATA_CACHE = `data-${CACHE_VERSION}`;

const VALID_CACHES = new Set([
  STATIC_CACHE,
  OPENED_PAGES_CACHE,
  OPENED_IMAGE_CACHE,
  IMAGE_CACHE,
  DATA_CACHE,
]);

<<<<<<< HEAD
const MAX_CACHED_IMAGES = 400;
=======
const MAX_CACHED_IMAGES = 1000;
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
const MAX_OPENED_IMAGES = 40; // Up to 10 items x (front/back x detail/full)
const MAX_OPENED_PAGES_PER_SCOPE = 10;
const NETWORK_TIMEOUT_MS = 3500;
const RSC_NETWORK_TIMEOUT_MS = 4500;

const PRECACHE_ASSETS = [
  "/",
  "/item-view",
  "/offline/admin-item",
  "/offline/admin-inventory",
  "/offline/admin-dashboard",
  "/manifest.webmanifest",
  "/manifest-admin.webmanifest",
  "/icon.svg",
  "/icon-192x192.png",
  "/icon-512x512.png",
  "/apple-touch-icon.png",
  "/favicon.ico",
];

const INSTANT_SHELL_ROUTES = new Set([
  "/",
  "/item-view",
  "/admin",
  "/admin/inventory",
  "/admin/item-view",
  "/admin/item-edit",
]);

function isPublicItemRoute(pathname) {
  return /^\/item\/[^/]+$/.test(pathname);
}

function isAdminItemRoute(pathname) {
  return (
    /^\/admin\/inventory\/[^/]+$/.test(pathname) &&
    pathname !== "/admin/inventory/new"
  );
}

async function fetchWithTimeout(request, timeoutMs = NETWORK_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(request, { signal: controller.signal });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

async function trimCache(cacheName, maxItems) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxItems) {
      const overflow = keys.length - maxItems;
      for (let i = 0; i < overflow; i++) {
        await cache.delete(keys[i]);
      }
    }
  } catch {}
}

<<<<<<< HEAD
async function safeCachePut(cache, request, response) {
  try {
    await cache.put(request, response);
  } catch (err) {
    if (err && (err.name === "QuotaExceededError" || err.code === 22)) {
      try {
        const imgCache = await caches.open(IMAGE_CACHE);
        const keys = await imgCache.keys();
        const deleteCount = Math.max(1, Math.ceil(keys.length * 0.3));
        for (let i = 0; i < deleteCount && i < keys.length; i++) {
          await imgCache.delete(keys[i]);
        }
        await cache.put(request, response);
      } catch {}
    }
  }
}

=======
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
async function trimOpenedPagesForScope(scopePrefix) {
  try {
    const cache = await caches.open(OPENED_PAGES_CACHE);
    const keys = await cache.keys();
    // Group by pathname (ignoring ?__rsc=1) preserving insertion order (oldest first)
    const orderedPathnames = [];
    for (const req of keys) {
      const u = new URL(req.url);
      if (u.pathname.startsWith(scopePrefix)) {
        if (!orderedPathnames.includes(u.pathname)) {
          orderedPathnames.push(u.pathname);
        }
      }
    }

    if (orderedPathnames.length > MAX_OPENED_PAGES_PER_SCOPE) {
      const toRemove = new Set(
        orderedPathnames.slice(0, orderedPathnames.length - MAX_OPENED_PAGES_PER_SCOPE)
      );
      for (const req of keys) {
        const u = new URL(req.url);
        if (toRemove.has(u.pathname)) {
          await cache.delete(req);
        }
      }
    }
  } catch {}
}

async function putOpenedPage(cacheKeyUrl, response) {
  try {
    const cache = await caches.open(OPENED_PAGES_CACHE);
    // Delete & re-put so key moves to the end (most recently opened)
    await cache.delete(cacheKeyUrl);
    await cache.put(cacheKeyUrl, response);
    const u = new URL(cacheKeyUrl);
    if (isPublicItemRoute(u.pathname)) {
      await trimOpenedPagesForScope("/item/");
    } else if (isAdminItemRoute(u.pathname)) {
      await trimOpenedPagesForScope("/admin/inventory/");
    }
  } catch {}
}

// 1. Install: Pre-cache app shell, /item-view, static chunks, icons, and manifests
self.addEventListener("install", (event) => {
<<<<<<< HEAD
=======
  self.skipWaiting();
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
  event.waitUntil(
    caches.open(STATIC_CACHE).then(async (cache) => {
      const chunkUrls = new Set();

      await Promise.allSettled(
        PRECACHE_ASSETS.map(async (assetUrl) => {
          try {
            const res = await fetch(assetUrl, { cache: "reload" });
            if (res && res.ok && !res.redirected) {
              if (assetUrl === "/" || assetUrl === "/item-view") {
                try {
                  const html = await res.clone().text();
                  const matches = html.match(/\/_next\/static\/[^"'\s)<>]+/g);
                  if (matches) {
                    for (const m of matches) chunkUrls.add(m);
                  }
                } catch {}
              }
              await cache.put(assetUrl, res);
            }
          } catch (err) {
            console.warn("[SW] Precache skipped for:", assetUrl, err);
          }
        })
      );

      // Pre-cache all JS/CSS chunks referenced by / and /item-view so /item-view works offline immediately
      await Promise.allSettled(
        Array.from(chunkUrls).map(async (chunkUrl) => {
          try {
            const existing = await cache.match(chunkUrl);
            if (existing) return;
            const res = await fetch(chunkUrl);
            if (res && res.ok) {
              await cache.put(chunkUrl, res);
            }
          } catch {}
        })
      );
    })
  );
});

// 2. Activate: Clean up old caches and claim clients immediately
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames.map((name) => {
            if (!VALID_CACHES.has(name)) {
              return caches.delete(name);
            }
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

// 3. Messages from client (cache last 10 opened item photos & prune pages)
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  if (data.type === "PRECACHE_ADMIN_ROUTES" && Array.isArray(data.urls)) {
    event.waitUntil(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const chunkUrls = new Set();
        await Promise.allSettled(
          data.urls.map(async (routeUrl) => {
            try {
              const res = await fetch(routeUrl, { cache: "reload" });
              if (res && res.ok && !res.redirected) {
                try {
                  const html = await res.clone().text();
                  const matches = html.match(/\/_next\/static\/[^"'\s)<>]+/g);
                  if (matches) {
                    for (const m of matches) chunkUrls.add(m);
                  }
                } catch {}
                await cache.put(`${self.location.origin}${routeUrl}`, res);
              }
            } catch {}
          })
        );
        await Promise.allSettled(
          Array.from(chunkUrls).map(async (chunkUrl) => {
            try {
              const existing = await cache.match(chunkUrl);
              if (existing) return;
              const res = await fetch(chunkUrl);
              if (res && res.ok) await cache.put(chunkUrl, res);
            } catch {}
          })
        );
      })
    );
    return;
  }

  if (data.type === "CACHE_OPENED_ITEM") {
    event.waitUntil(
      (async () => {
        // 1. Cache opened item image URLs into dedicated OPENED_IMAGE_CACHE
        if (Array.isArray(data.imageUrls) && data.imageUrls.length > 0) {
          const imgCache = await caches.open(OPENED_IMAGE_CACHE);
          await Promise.allSettled(
            data.imageUrls.map(async (imgUrl) => {
              if (!imgUrl) return;
              const existing = await imgCache.match(imgUrl);
              if (existing) return;
              try {
                const res = await fetch(imgUrl, { mode: "cors" });
                if (res && (res.ok || res.type === "opaque")) {
                  await imgCache.put(imgUrl, res);
                }
              } catch {}
            })
          );
          await trimCache(OPENED_IMAGE_CACHE, MAX_OPENED_IMAGES);

          // Strictly prune any HD image in OPENED_IMAGE_CACHE not belonging to the 10 kept items
          if (Array.isArray(data.keepImageUrls) && data.keepImageUrls.length > 0) {
            const keepImageSet = new Set(data.keepImageUrls);
            const existingKeys = await imgCache.keys();
            for (const req of existingKeys) {
              if (!keepImageSet.has(req.url)) {
                await imgCache.delete(req);
              }
            }
          }
        }

        // 2. Prune OPENED_PAGES_CACHE to match the kept 10 URLs for this scope
        if (Array.isArray(data.keepUrls) && data.keepUrls.length > 0) {
          const scopePrefix = data.scope === "admin" ? "/admin/inventory/" : "/item/";
          const keepSet = new Set(data.keepUrls);
          const pageCache = await caches.open(OPENED_PAGES_CACHE);
          const keys = await pageCache.keys();
          for (const req of keys) {
            const u = new URL(req.url);
            if (u.pathname.startsWith(scopePrefix) && !keepSet.has(u.pathname)) {
              await pageCache.delete(req);
            }
          }
        }
      })()
    );
  }
});

// 4. Fetch handler
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (
    request.method !== "GET" ||
    !url.protocol.startsWith("http") ||
    url.pathname.startsWith("/api/auth") ||
    url.pathname.startsWith("/api/inventory/sync") ||
    url.pathname.startsWith("/api/admin/inventory/sync") ||
    url.pathname.startsWith("/api/admin/offline-mutations")
  ) {
    return;
  }

  // A. Next.js content-hashed static JS/CSS chunks -> Cache-First (0ms offline & online)
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.ok) {
          cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      })
    );
    return;
  }

  // B. Immutable icons, fonts, and webmanifests -> Cache-First
  if (
    url.pathname.endsWith(".svg") ||
    url.pathname.endsWith(".png") ||
    url.pathname.endsWith(".ico") ||
    url.pathname.endsWith(".woff2") ||
    url.pathname.endsWith(".webmanifest")
  ) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const clone = networkResponse.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // C. Cloudinary Product Photos -> Check OPENED_IMAGE_CACHE + IMAGE_CACHE first
  if (url.hostname === "res.cloudinary.com") {
    event.respondWith(
      (async () => {
        const openedHit = await caches.open(OPENED_IMAGE_CACHE).then((c) => c.match(request));
        if (openedHit) return openedHit;

        const imgHit = await caches.open(IMAGE_CACHE).then((c) => c.match(request));
        if (imgHit) return imgHit;

        try {
          const networkResponse = await fetch(request);
          if (networkResponse && (networkResponse.ok || networkResponse.type === "opaque")) {
            const clone = networkResponse.clone();
<<<<<<< HEAD
            caches.open(IMAGE_CACHE).then(async (cache) => {
              await safeCachePut(cache, request, clone);
              await trimCache(IMAGE_CACHE, MAX_CACHED_IMAGES);
=======
            caches.open(IMAGE_CACHE).then((cache) => {
              cache.put(request, clone);
              trimCache(IMAGE_CACHE, MAX_CACHED_IMAGES);
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
            });
          }
          return networkResponse;
        } catch {
          return Response.error();
        }
      })()
    );
    return;
  }

  // D. Fallback Inventory APIs -> Network-First (with timeout) + Data Cache fallback
  if (
    url.pathname.startsWith("/api/inventory") ||
    url.pathname.startsWith("/api/admin/inventory") ||
    url.pathname.startsWith("/api/admin/boxes")
  ) {
    event.respondWith(
      fetchWithTimeout(request, RSC_NETWORK_TIMEOUT_MS)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.ok) {
            const clone = networkResponse.clone();
            caches.open(DATA_CACHE).then((cache) => cache.put(request, clone));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return cached || Response.error();
        })
    );
    return;
  }

<<<<<<< HEAD
  // E. Next.js App Router RSC navigation requests — Network-First, never replay stale cross-build RSC
=======
  // E. Next.js App Router RSC navigation requests
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
  const isRsc = request.headers.get("RSC") === "1";
  const isPrefetch =
    request.headers.get("Next-Router-Prefetch") === "1" ||
    Boolean(request.headers.get("Next-Router-Segment-Prefetch"));

  if (isRsc && !isPrefetch) {
<<<<<<< HEAD
    event.respondWith(
      fetchWithTimeout(request, RSC_NETWORK_TIMEOUT_MS).catch(() => {
        // Returning error lets Next.js immediately fall back to document navigation -> offline shell
        return Response.error();
      })
=======
    const rscKey = `${url.origin}${url.pathname}?__rsc=1`;

    event.respondWith(
      fetchWithTimeout(request, RSC_NETWORK_TIMEOUT_MS)
        .then((networkResponse) => {
          if (
            networkResponse &&
            networkResponse.ok &&
            !networkResponse.redirected
          ) {
            if (isPublicItemRoute(url.pathname) || isAdminItemRoute(url.pathname)) {
              putOpenedPage(rscKey, networkResponse.clone());
            }
          }
          return networkResponse;
        })
        .catch(async () => {
          const openedRsc = await caches
            .open(OPENED_PAGES_CACHE)
            .then((c) => c.match(rscKey));
          if (openedRsc) return openedRsc;

          const staticRsc = await caches
            .open(STATIC_CACHE)
            .then((c) => c.match(rscKey));
          if (staticRsc) return staticRsc;

          // Returning error lets Next.js immediately fall back to document navigation -> offline shell
          return Response.error();
        })
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
    );
    return;
  }

<<<<<<< HEAD
  // F. HTML Document Page Navigations -> Network-First for all routes (with offline shell fallback)
  if (request.mode === "navigate") {
    const pageKey = `${url.origin}${url.pathname}${url.search}`;
=======
  // F. HTML Document Page Navigations -> Instant Stale-While-Revalidate for shell routes, Network-First for others
  if (request.mode === "navigate") {
    const pageKey = `${url.origin}${url.pathname}`;
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a

    if (INSTANT_SHELL_ROUTES.has(url.pathname)) {
      event.respondWith(
        caches.open(STATIC_CACHE).then(async (cache) => {
<<<<<<< HEAD
          const shellKey = `${url.origin}${url.pathname}`;
          const cachedHtml =
            (await cache.match(shellKey)) || (await caches.match(url.pathname));

          const networkPromise = fetchWithTimeout(request, NETWORK_TIMEOUT_MS)
            .then(async (networkResponse) => {
              if (networkResponse && networkResponse.ok && !networkResponse.redirected) {
                if (!url.search) {
                  await safeCachePut(cache, shellKey, networkResponse.clone());
                }
=======
          const cachedHtml =
            (await cache.match(pageKey)) || (await caches.match(url.pathname));

          const networkPromise = fetchWithTimeout(request, NETWORK_TIMEOUT_MS)
            .then((networkResponse) => {
              if (networkResponse && networkResponse.ok && !networkResponse.redirected) {
                cache.put(pageKey, networkResponse.clone());
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
              } else if (
                url.pathname.startsWith("/admin") &&
                networkResponse &&
                (networkResponse.redirected || networkResponse.status === 401)
              ) {
<<<<<<< HEAD
                await cache.delete(shellKey);
=======
                cache.delete(pageKey);
                cache.delete(`${url.origin}${url.pathname}?__rsc=1`);
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
              }
              return networkResponse;
            })
            .catch(() => null);

          if (cachedHtml) {
            event.waitUntil(networkPromise);
            return cachedHtml;
          }

          const netRes = await networkPromise;
          if (netRes) return netRes;
<<<<<<< HEAD

=======
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
          if (url.pathname === "/admin") {
            return (
              (await caches.match("/offline/admin-dashboard")) ||
              Response.error()
            );
          }
          if (url.pathname === "/admin/inventory") {
            return (
              (await caches.match("/offline/admin-inventory")) ||
              (await caches.match("/offline/admin-dashboard")) ||
              (await caches.match("/admin")) ||
              Response.error()
            );
          }
          if (url.pathname === "/admin/item-view") {
            return (
              (await caches.match("/offline/admin-item")) ||
              (await caches.match("/admin")) ||
              Response.error()
            );
          }
          return (
            (await caches.match(url.pathname.startsWith("/admin") ? "/admin" : "/")) ||
            Response.error()
          );
        })
      );
      return;
    }

    event.respondWith(
      fetchWithTimeout(request, RSC_NETWORK_TIMEOUT_MS)
        .then((networkResponse) => {
          if (
            networkResponse &&
            networkResponse.ok &&
            !networkResponse.redirected
          ) {
            if (isPublicItemRoute(url.pathname) || isAdminItemRoute(url.pathname)) {
              putOpenedPage(pageKey, networkResponse.clone());
            } else if (
              url.pathname === "/" ||
              url.pathname === "/item-view" ||
              url.pathname === "/admin" ||
              url.pathname === "/admin/inventory" ||
              url.pathname === "/admin/item-view" ||
              url.pathname === "/admin/item-edit" ||
              url.pathname === "/offline/admin-item"
            ) {
              caches
                .open(STATIC_CACHE)
                .then((c) => c.put(pageKey, networkResponse.clone()));
            }
          }
          return networkResponse;
        })
        .catch(async () => {
          // 1. Check Last 10 Opened Pages Cache
          const openedPage = await caches
            .open(OPENED_PAGES_CACHE)
            .then((c) => c.match(pageKey));
          if (openedPage) return openedPage;

          // 2. Check Static / Shell Cache for exact route
          const exactStatic =
            (await caches.open(STATIC_CACHE).then((c) => c.match(pageKey))) ||
            (await caches.match(request));
          if (exactStatic) return exactStatic;

<<<<<<< HEAD
          // 3. Dedicated static route for dynamic item detail routes (served directly without SW redirect)
          if (isPublicItemRoute(url.pathname)) {
            const itemView = await caches.match("/item-view");
            if (itemView) return itemView;
=======
          // 3. Dedicated static route for dynamic item detail routes
          if (isPublicItemRoute(url.pathname)) {
            const itemId = url.pathname.slice("/item/".length);
            return Response.redirect(
              new URL(`/item-view?id=${encodeURIComponent(itemId)}`, url.origin),
              302
            );
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
          }

          const editMatch = url.pathname.match(/^\/admin\/inventory\/([^/]+)\/edit$/);
          if (editMatch?.[1]) {
<<<<<<< HEAD
            const editView = await caches.match("/admin/item-edit");
            if (editView) return editView;
          }

          if (isAdminItemRoute(url.pathname)) {
            const adminView =
              (await caches.match("/admin/item-view")) ||
              (await caches.match("/offline/admin-item"));
            if (adminView) return adminView;
=======
            const restoreParam = url.searchParams.get("restore") === "true" ? "&restore=true" : "";
            return Response.redirect(
              new URL(
                `/admin/item-edit?id=${encodeURIComponent(editMatch[1])}${restoreParam}`,
                url.origin
              ),
              302
            );
          }

          if (isAdminItemRoute(url.pathname)) {
            const adminId = url.pathname.slice("/admin/inventory/".length);
            return Response.redirect(
              new URL(`/admin/item-view?id=${encodeURIComponent(adminId)}`, url.origin),
              302
            );
>>>>>>> 8ff17e1962f627b9f7ead2a6b440b82132f8710a
          }

          // 4. Admin fallback
          if (url.pathname.startsWith("/admin")) {
            return (
              (await caches.match("/admin/inventory")) ||
              (await caches.match("/admin")) ||
              (await caches.match("/"))
            );
          }

          // 5. Public root fallback
          return caches.match("/");
        })
    );
  }
});
