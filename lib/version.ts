/**
 * Version Management System
 * Handles app versioning and update detection
 */

export const APP_VERSION = '2.0.24';
export const DB_VERSION = 2;
export const CACHE_VERSION = 'v2.0.24';

export interface VersionInfo {
  version: string;
  dbVersion: number;
  cacheVersion: string;
  buildTime: string;
}

/**
 * Get current version information
 */
export function getVersionInfo(): VersionInfo {
  return {
    version: APP_VERSION,
    dbVersion: DB_VERSION,
    cacheVersion: CACHE_VERSION,
    buildTime: __BUILD_TIME__,
  };
}

/**
 * Compare two semantic versions
 * Returns: 1 if v1 > v2, -1 if v1 < v2, 0 if equal
 */
export function compareVersions(v1: string, v2: string): number {
  const parts1 = v1.split('.').map(Number);
  const parts2 = v2.split('.').map(Number);

  for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
    const p1 = parts1[i] || 0;
    const p2 = parts2[i] || 0;

    if (p1 > p2) return 1;
    if (p1 < p2) return -1;
  }

  return 0;
}

/**
 * Check if a new version is available
 */
export function isNewerVersion(currentVersion: string, newVersion: string): boolean {
  return compareVersions(newVersion, currentVersion) > 0;
}

/**
 * Store version in localStorage for update detection
 */
export function storeCurrentVersion(): void {
  try {
    localStorage.setItem('app-version', APP_VERSION);
    localStorage.setItem('app-version-timestamp', Date.now().toString());
  } catch (error) {
    console.error('Failed to store version:', error);
  }
}

/**
 * Get stored version from localStorage
 */
export function getStoredVersion(): string | null {
  try {
    return localStorage.getItem('app-version');
  } catch (error) {
    console.error('Failed to get stored version:', error);
    return null;
  }
}

/**
 * Check if app was just updated
 */
export function wasJustUpdated(): boolean {
  const storedVersion = getStoredVersion();
  if (!storedVersion) {
    storeCurrentVersion();
    return false;
  }

  const isNewer = isNewerVersion(storedVersion, APP_VERSION);
  if (isNewer) {
    storeCurrentVersion();
  }

  return isNewer;
}

/**
 * Clear version cache (for debugging)
 */
export function clearVersionCache(): void {
  try {
    localStorage.removeItem('app-version');
    localStorage.removeItem('app-version-timestamp');
  } catch (error) {
    console.error('Failed to clear version cache:', error);
  }
}

// Global declaration for build time injection
declare const __BUILD_TIME__: string;
