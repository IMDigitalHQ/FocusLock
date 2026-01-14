/**
 * Focus Lock Service Worker
 * Implements offline-first caching strategy for PWA functionality
 * Version-aware cache invalidation for seamless updates
 */

const APP_VERSION = '2.0.31';
const CACHE_VERSION = `v${APP_VERSION}`;
const CACHE_NAME = `focus-lock-${CACHE_VERSION}`;

// Assets to cache immediately on install
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.svg',
];

// Runtime caching patterns (versioned)
const RUNTIME_CACHE = {
  fonts: `fonts-cache-${CACHE_VERSION}`,
  images: `images-cache-${CACHE_VERSION}`,
  scripts: `scripts-cache-${CACHE_VERSION}`,
  styles: `styles-cache-${CACHE_VERSION}`,
};

/**
 * Install event - precache critical assets and all bundled JS/CSS
 */
self.addEventListener('install', (event) => {
  console.log('[SW] Installing service worker...');

  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        console.log('[SW] Precaching app shell');
        await cache.addAll(PRECACHE_ASSETS);
        
        // Cache all assets from index.html for full offline support
        try {
          const response = await fetch('/');
          const html = await response.text();
          
          // Extract all JS and CSS links from the HTML
          const jsMatches = html.match(/src="(\/assets\/[^"]+\.js)"/g) || [];
          const cssMatches = html.match(/href="(\/assets\/[^"]+\.css)"/g) || [];
          
          const assetUrls = [
            ...jsMatches.map(m => m.match(/src="([^"]+)"/)?.[1]).filter(Boolean),
            ...cssMatches.map(m => m.match(/href="([^"]+)"/)?.[1]).filter(Boolean),
          ];
          
          console.log('[SW] Caching', assetUrls.length, 'build assets');
          
          for (const url of assetUrls) {
            try {
              await cache.add(url);
            } catch (e) {
              console.warn('[SW] Failed to cache:', url);
            }
          }
        } catch (e) {
          console.warn('[SW] Failed to parse index.html for assets');
        }
      })
      // Don't auto-activate - wait for manual trigger to avoid interrupting focus sessions
      .then(() => {
        console.log('[SW] Install complete, waiting for activation');
      })
  );
});

/**
 * Activate event - clean up old caches
 */
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating service worker version:', APP_VERSION);

  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        // Get all valid cache names for current version
        const validCaches = [CACHE_NAME, ...Object.values(RUNTIME_CACHE)];

        return Promise.all(
          cacheNames.map((cacheName) => {
            // Delete any cache that doesn't match current version
            if (!validCaches.includes(cacheName)) {
              console.log('[SW] Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        console.log('[SW] Cache cleanup complete, taking control');
        return self.clients.claim(); // Take control immediately
      })
      .then(() => {
        // Notify all clients about the new version
        return self.clients.matchAll().then(clients => {
          clients.forEach(client => {
            client.postMessage({
              type: 'VERSION_UPDATE',
              version: APP_VERSION
            });
          });
        });
      })
  );
});

/**
 * Fetch event - implement caching strategies
 */
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Skip chrome-extension and other non-http(s) requests
  if (!url.protocol.startsWith('http')) {
    return;
  }

  event.respondWith(
    handleFetch(request)
  );
});

/**
 * Handle fetch with appropriate caching strategy
 */
async function handleFetch(request) {
  const url = new URL(request.url);

  // Strategy 1: Network-first for HTML (always fresh content)
  if (request.headers.get('accept')?.includes('text/html')) {
    return networkFirst(request, CACHE_NAME);
  }

  // Strategy 2: Cache-first for fonts (never change)
  if (url.href.match(/\.(woff2|woff|ttf|otf)$/)) {
    return cacheFirst(request, RUNTIME_CACHE.fonts);
  }

  // Strategy 3: Cache-first for images
  if (url.href.match(/\.(png|jpg|jpeg|svg|gif|webp|ico)$/)) {
    return cacheFirst(request, RUNTIME_CACHE.images);
  }

  // Strategy 4: Network-first for scripts and styles (ensure updates)
  // Changed from stale-while-revalidate to network-first for guaranteed freshness
  if (url.href.match(/\.(js|jsx|ts|tsx|css)$/)) {
    return networkFirstWithVersion(request, RUNTIME_CACHE.scripts);
  }

  // Strategy 5: Network-first for API calls and external resources
  if (url.origin !== self.location.origin) {
    return networkFirst(request, CACHE_NAME);
  }

  // Default: Network-first (safer for updates)
  return networkFirst(request, CACHE_NAME);
}

/**
 * Cache-first strategy: check cache, fallback to network
 * Best for: static assets that don't change often
 */
async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  if (cached) {
    return cached;
  }

  try {
    const response = await fetch(request);
    if (response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    console.error('[SW] Cache-first fetch failed:', error);
    throw error;
  }
}

/**
 * Network-first strategy: try network, fallback to cache
 * Best for: HTML and dynamic content
 */
async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);

  try {
    const response = await fetch(request);
    if (response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    if (cached) {
      console.log('[SW] Network failed, serving from cache');
      return cached;
    }
    throw error;
  }
}

/**
 * Network-first with version check: always fetch fresh, cache for offline
 * Best for: scripts and styles that need guaranteed freshness
 */
async function networkFirstWithVersion(request, cacheName) {
  const cache = await caches.open(cacheName);

  try {
    // Always try network first with cache-busting
    const response = await fetch(request, {
      cache: 'no-cache', // Force revalidation
    });

    if (response.ok) {
      // Clone and cache the fresh response
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    console.error('[SW] Network fetch failed, trying cache:', error);
    const cached = await cache.match(request);

    if (cached) {
      console.log('[SW] Serving stale cached version');
      return cached;
    }

    throw error;
  }
}

/**
 * Stale-while-revalidate: serve cache immediately, update in background
 * Best for: non-critical assets
 */
async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  // Fetch in background
  const fetchPromise = fetch(request)
    .then((response) => {
      if (response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    })
    .catch((error) => {
      console.error('[SW] Background fetch failed:', error);
    });

  // Return cached version immediately if available
  return cached || fetchPromise;
}

/**
 * Handle messages from clients
 */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data && event.data.type === 'CACHE_URLS') {
    const urlsToCache = event.data.urls;
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) => {
        return cache.addAll(urlsToCache);
      })
    );
  }
});

/**
 * Push notification event handler
 */
self.addEventListener('push', (event) => {
  console.log('[SW] Push notification received');

  const defaultOptions = {
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    vibrate: [200, 100, 200],
  };

  if (event.data) {
    const data = event.data.json();
    const { title, body, ...options } = data;

    event.waitUntil(
      self.registration.showNotification(title, {
        body,
        ...defaultOptions,
        ...options,
      })
    );
  }
});

/**
 * Notification click event handler
 */
self.addEventListener('notificationclick', (event) => {
  console.log('[SW] Notification clicked');

  event.notification.close();

  // Open or focus the app window
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        // If app is already open, focus it
        for (const client of clientList) {
          if (client.url === self.location.origin + '/' && 'focus' in client) {
            return client.focus();
          }
        }

        // Otherwise, open a new window
        if (clients.openWindow) {
          return clients.openWindow('/');
        }
      })
  );
});

/**
 * Background sync (for future enhancement)
 */
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-focus-data') {
    event.waitUntil(syncFocusData());
  }
});

async function syncFocusData() {
  // Placeholder for future sync functionality
  console.log('[SW] Syncing focus data...');
}

console.log('[SW] Service Worker loaded');
