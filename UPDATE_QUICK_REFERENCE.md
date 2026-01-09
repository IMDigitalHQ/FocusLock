# Update System - Quick Reference

## 🚀 Release New Version

### 1. Update Version Number

Edit `lib/version.ts`:

```typescript
export const APP_VERSION = '2.1.0';  // ← Change this
export const DB_VERSION = 2;          // ← Bump if DB schema changed
```

### 2. Sync Version Across Files

```bash
npm run sync-version
```

This updates: `package.json`, `service-worker.js`, `manifest.json`

### 3. Build & Deploy

```bash
npm run build
```

Deploy `dist/` folder.

---

## 🔍 Debug Commands

### Check Current Version
```javascript
// In browser console
localStorage.getItem('app-version')
```

### Force Update Check
```javascript
navigator.serviceWorker.getRegistration().then(reg => reg.update());
```

### Clear All Caches
```javascript
caches.keys().then(keys => keys.forEach(key => caches.delete(key)));
```

### Unregister Service Worker
```javascript
navigator.serviceWorker.getRegistration().then(reg => reg.unregister());
```

### Reset Everything
```javascript
// Clear caches
caches.keys().then(keys => keys.forEach(key => caches.delete(key)));

// Unregister SW
navigator.serviceWorker.getRegistration().then(reg => reg.unregister());

// Clear storage
localStorage.clear();

// Delete IndexedDB
indexedDB.deleteDatabase('focus-lock-db');

// Hard reload
location.reload(true);
```

---

## 📦 Files Modified by Update System

| File | Purpose | Auto-Synced? |
|------|---------|--------------|
| `lib/version.ts` | Source of truth | ❌ Manual |
| `package.json` | Package version | ✅ Auto |
| `public/service-worker.js` | Cache version | ✅ Auto |
| `manifest.json` | PWA version | ✅ Auto |
| `vite.config.ts` | Build timestamp | ❌ Static |

---

## ⚡ Testing Updates Locally

1. Run dev server: `npm run dev`
2. Open app in browser
3. Increment version in `lib/version.ts`
4. Run: `npm run sync-version`
5. Build: `npm run build`
6. Preview: `npm run preview` (different port)
7. Refresh original dev tab
8. Wait ~30s or force check (see above)
9. UpdateBanner should appear

---

## 🐛 Common Issues

### "Banner won't show"
- Check service worker registered: DevTools > Application > Service Workers
- Ensure version actually changed
- Try force update check

### "Old version still showing"
- Clear caches (see above)
- Check `APP_VERSION` in `service-worker.js` matches `version.ts`
- Verify `npm run sync-version` was run

### "IndexedDB error"
- Manually bump `DB_VERSION` in `version.ts`
- Delete DB in DevTools > Application > IndexedDB
- Refresh

---

## 📝 Update Checklist

Before every release:

- [ ] Bump `APP_VERSION` in `lib/version.ts`
- [ ] Bump `DB_VERSION` if schema changed
- [ ] Run `npm run sync-version`
- [ ] Test build: `npm run build`
- [ ] Preview: `npm run preview`
- [ ] Test update flow on staging
- [ ] Verify caches cleared
- [ ] Check IndexedDB migration works
- [ ] Deploy to production
- [ ] Monitor for errors

---

## 🎯 Key Principles

1. **Single Source of Truth:** `lib/version.ts`
2. **Always Sync:** Run `sync-version` before build
3. **Test First:** Use preview to verify updates
4. **Semantic Versioning:** `MAJOR.MINOR.PATCH`
5. **Cache Aggressively, Invalidate Completely**

---

## 📚 Full Documentation

See `UPDATE_SYSTEM.md` for complete technical details.
