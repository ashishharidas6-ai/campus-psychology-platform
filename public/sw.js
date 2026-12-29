/**
 * Campus Psychology Platform — Service Worker
 * Handles caching, offline support, and push notifications.
 */

const CACHE_NAME = "campus-care-v2";
const STATIC_CACHE = "campus-care-static-v2";
const API_CACHE = "campus-care-api-v2";

// Static assets to cache aggressively (cache-first)
const STATIC_ASSETS = [
  "/",
  "/offline.html",
  "/manifest.json",
  "/icon-72.png",
    "/icon-96.png",
    "/icon-128.png",
    "/icon-144.png",
    "/icon-152.png",
    "/icon-192.png",
    "/icon-384.png",
    "/icon-512.png",
    "/icon-192-maskable.png",
    "/icon-512-maskable.png",
  "/favicon.ico",
  "/placeholder.svg",
  "/robots.txt",
];

// API routes that are network-only (auth-dependent, should not be cached)
const NETWORK_ONLY_ROUTES = [
  "/rest/v1/",
  "/functions/v1/",
  "/auth/",
];

// API routes that can be cached with staleness-revalidation (network-first)
const CACHEABLE_API_ROUTES = [
  "/rest/v1/resources",
  "/rest/v1/bookings",
  "/rest/v1/conversations",
  "/rest/v1/notifications",
];

const API_CACHE_MAX_AGE = 60 * 60 * 1000; // 1 hour
const STATIC_CACHE_MAX_AGE = 24 * 60 * 60 * 1000; // 24 hours

function isNetworkOnly(url) {
  return NETWORK_ONLY_ROUTES.some((route) => url.pathname.startsWith(route));
}

function isCacheableAPI(url) {
  return CACHEABLE_API_ROUTES.some((route) => url.pathname.startsWith(route));
}

function isViteDevRequest(url) {
  return (
    url.pathname.startsWith("/src/") ||
    url.pathname.startsWith("/node_modules/") ||
    url.pathname.startsWith("/@vite/") ||
    url.pathname.startsWith("/@react-refresh") ||
    url.pathname.startsWith("/@fs/") ||
    url.pathname.startsWith("/@id/") ||
    url.searchParams.has("t")
  );
}

function isStaticAsset(url) {
  return (
    url.origin === self.location.origin &&
    !isViteDevRequest(url) &&
    (url.pathname.startsWith("/assets/") ||
      url.pathname.endsWith(".svg") ||
      url.pathname.endsWith(".png") ||
      url.pathname.endsWith(".ico") ||
      STATIC_ASSETS.includes(url.pathname))
  );
}

// Install event: cache static assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// Activate event: clean up old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME && name !== STATIC_CACHE && name !== API_CACHE)
          .map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

// Fetch event: serve from cache or network
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== "GET") {
    return;
  }

  // Skip chrome-extension and other non-http schemes
  if (!url.protocol.startsWith("http")) {
    return;
  }

  // Never intercept Vite dev server modules or pre-bundled dependencies
  if (url.origin === self.location.origin && isViteDevRequest(url)) {
    return;
  }

  // Static assets: cache-first
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) {
          return cached;
        }
        return fetch(request).then((response) => {
          if (response.ok) {
            const responseClone = response.clone();
            caches.open(STATIC_CACHE).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return response;
        });
      })
    );
    return;
  }

  // API calls: network-first with cache fallback
  if (url.origin === self.location.origin && isCacheableAPI(url)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const responseClone = response.clone();
            caches.open(API_CACHE).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return response;
        })
        .catch(() => {
          return caches.match(request).then((cached) => {
            if (cached) {
              return cached;
            }
            return new Response(
              JSON.stringify({ error: "Offline", message: "You are offline and this data is not cached." }),
              { status: 503, headers: { "Content-Type": "application/json" } }
            );
          });
        })
    );
    return;
  }

  // Network-only routes: always try network, fail gracefully
  if (isNetworkOnly(url)) {
    event.respondWith(
      fetch(request).catch(() => {
        return new Response(
          JSON.stringify({ error: "Offline", message: "This feature requires an internet connection." }),
          { status: 503, headers: { "Content-Type": "application/json" } }
        );
      })
    );
    return;
  }

  // Default: network-first, fallback to cache or offline page
  event.respondWith(
    fetch(request)
      .then((response) => {
        return response;
      })
      .catch(() => {
        return caches.match(request).then((cached) => {
          if (cached) {
            return cached;
          }
          if (request.mode === "navigate") {
            return caches.match("/offline.html");
          }
          return new Response("Network error happened", {
            status: 404,
            headers: { "Content-Type": "text/plain" },
          });
        });
      })
  );
});

// Push event: show notification when push received
self.addEventListener("push", (event) => {
  let data = { title: "Campus Care", body: "You have a new notification.", icon: "/icon-192.png", tag: "default" };

  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch {
      data = { ...data, body: event.data.text() || data.body };
    }
  }

  const options = {
    body: data.body,
    icon: data.icon || "/icon-192.png",
    badge: "/icon-72.png",
    tag: data.tag || "default",
    data: data.data || {},
    actions: data.actions || [],
    requireInteraction: data.requireInteraction || false,
    silent: data.silent || false,
    timestamp: data.timestamp || Date.now(),
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

// Notification click handler
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const url = event.notification.data && event.notification.data.url ? event.notification.data.url : "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      // If a window is already open, focus it
      for (const client of clients) {
        if (client.url.includes(self.location.origin) && "focus" in client) {
          return client.focus();
        }
      }
      // Otherwise open a new window
      if (self.clients.openWindow) {
        return self.clients.openWindow(url);
      }
    })
  );
});

// Background sync for offline actions
self.addEventListener("sync", (event) => {
  if (event.tag === "background-sync") {
    event.waitUntil(
      // Retry any queued offline actions
      Promise.resolve()
    );
  }
});
