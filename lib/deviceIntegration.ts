/**
 * Device Integration Module
 *
 * Provides device-level features to enhance focus sessions:
 * - Wake Lock (prevent screen sleep)
 * - Fullscreen mode (immersive experience)
 * - Haptic feedback (vibrations)
 * - Notifications (session events)
 */

// ============================================================================
// Wake Lock API - Prevents screen from sleeping during focus
// ============================================================================

let wakeLock: WakeLockSentinel | null = null;

export async function requestWakeLock(): Promise<boolean> {
  if (!('wakeLock' in navigator)) {
    console.warn('[WakeLock] Not supported on this device');
    return false;
  }

  try {
    wakeLock = await navigator.wakeLock.request('screen');
    console.log('[WakeLock] Acquired successfully');

    // Re-acquire wake lock when returning from background
    wakeLock.addEventListener('release', () => {
      console.log('[WakeLock] Released');
    });

    return true;
  } catch (err) {
    console.error('[WakeLock] Failed to acquire:', err);
    return false;
  }
}

export function releaseWakeLock(): void {
  if (wakeLock) {
    wakeLock.release();
    wakeLock = null;
    console.log('[WakeLock] Manually released');
  }
}

export function isWakeLockActive(): boolean {
  return wakeLock !== null && !wakeLock.released;
}

// Re-acquire wake lock when tab becomes visible again
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', async () => {
    if (wakeLock !== null && document.visibilityState === 'visible') {
      try {
        wakeLock = await navigator.wakeLock.request('screen');
        console.log('[WakeLock] Re-acquired after visibility change');
      } catch (err) {
        console.error('[WakeLock] Failed to re-acquire:', err);
      }
    }
  });
}

// ============================================================================
// Fullscreen API - Immersive focus mode
// ============================================================================

export async function requestFullscreen(): Promise<boolean> {
  if (!document.fullscreenEnabled) {
    console.warn('[Fullscreen] Not supported or not allowed');
    return false;
  }

  try {
    await document.documentElement.requestFullscreen();
    console.log('[Fullscreen] Entered fullscreen mode');
    return true;
  } catch (err) {
    console.error('[Fullscreen] Failed to enter:', err);
    return false;
  }
}

export async function exitFullscreen(): Promise<void> {
  if (document.fullscreenElement) {
    try {
      await document.exitFullscreen();
      console.log('[Fullscreen] Exited fullscreen mode');
    } catch (err) {
      console.error('[Fullscreen] Failed to exit:', err);
    }
  }
}

export function isFullscreen(): boolean {
  return document.fullscreenElement !== null;
}

// Listen for fullscreen changes (user pressing ESC)
if (typeof document !== 'undefined') {
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) {
      console.log('[Fullscreen] User exited fullscreen');
    }
  });
}

// ============================================================================
// Haptic Feedback - Vibrations for key moments
// ============================================================================

export interface HapticPattern {
  pattern: number | readonly number[];
  description: string;
}

export const HAPTIC_PATTERNS = {
  SESSION_START: { pattern: [200, 100, 200], description: 'Focus session started' },
  TASK_COMPLETE: { pattern: [100, 50, 100, 50, 100], description: 'Task completed' },
  BREAK_EARNED: { pattern: [300, 100, 300], description: 'Break time earned' },
  BREAK_ENDING: { pattern: [100, 100, 100, 100, 100], description: 'Break ending soon' },
  EMERGENCY_WARNING: { pattern: [500], description: 'Emergency exit warning' },
  BREACH_DETECTED: { pattern: [200, 100, 200, 100, 200], description: 'Breach detected' },
} as const;

export function triggerHaptic(pattern: HapticPattern): boolean {
  if (!('vibrate' in navigator)) {
    console.warn('[Haptic] Vibration not supported');
    return false;
  }

  try {
    // Convert readonly array to mutable for vibrate API
    const vibratePattern = typeof pattern.pattern === 'number'
      ? pattern.pattern
      : [...pattern.pattern];
    const success = navigator.vibrate(vibratePattern);
    if (success) {
      console.log(`[Haptic] ${pattern.description}`);
    }
    return success;
  } catch (err) {
    console.error('[Haptic] Failed:', err);
    return false;
  }
}

// ============================================================================
// Notifications API - Session event alerts
// ============================================================================

let notificationPermission: NotificationPermission = 'default';

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!('Notification' in window)) {
    console.warn('[Notifications] Not supported');
    return 'denied';
  }

  if (Notification.permission !== 'default') {
    notificationPermission = Notification.permission;
    return notificationPermission;
  }

  try {
    const permission = await Notification.requestPermission();
    notificationPermission = permission;
    console.log(`[Notifications] Permission: ${permission}`);
    return permission;
  } catch (err) {
    console.error('[Notifications] Failed to request permission:', err);
    return 'denied';
  }
}

export function getNotificationPermission(): NotificationPermission {
  if ('Notification' in window) {
    return Notification.permission;
  }
  return 'denied';
}

export interface NotificationOptions {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  requireInteraction?: boolean;
  silent?: boolean;
}

export async function showNotification(options: NotificationOptions): Promise<boolean> {
  if (!('Notification' in window)) {
    console.warn('[Notifications] Not supported');
    return false;
  }

  if (Notification.permission !== 'granted') {
    console.warn('[Notifications] Permission not granted');
    return false;
  }

  try {
    // If service worker is available, use it for persistent notifications
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.ready;
      const notificationOptions: Omit<NotificationOptions, 'title'> & { vibrate?: VibratePattern } = {
        body: options.body,
        icon: options.icon || '/icons/icon-192.png',
        badge: options.badge || '/icons/icon-192.png',
        tag: options.tag,
        requireInteraction: options.requireInteraction || false,
        silent: options.silent || false,
        vibrate: [200, 100, 200], // Default vibration pattern (non-standard but widely supported)
      };
      await registration.showNotification(options.title, notificationOptions);
    } else {
      // Fallback to basic notification (browser-level, no vibrate support)
      new Notification(options.title, {
        body: options.body,
        icon: options.icon || '/icons/icon-192.png',
      });
    }

    console.log(`[Notifications] Shown: ${options.title}`);
    return true;
  } catch (err) {
    console.error('[Notifications] Failed to show:', err);
    return false;
  }
}

// Predefined notifications for common events
export const NOTIFICATIONS = {
  SESSION_START: (taskName: string): NotificationOptions => ({
    title: '🔒 Focus Session Started',
    body: `Now focusing on: ${taskName}`,
    tag: 'session-start',
    requireInteraction: false,
  }),

  TASK_COMPLETE: (duration: string, breakEarned: boolean): NotificationOptions => ({
    title: '✅ Task Completed',
    body: breakEarned
      ? `Focused for ${duration}. Break time earned!`
      : `Completed in ${duration}. Keep going!`,
    tag: 'task-complete',
    requireInteraction: false,
  }),

  BREAK_STARTED: (breakDuration: string): NotificationOptions => ({
    title: '☕ Break Time',
    body: `You earned ${breakDuration} of break time. Enjoy!`,
    tag: 'break-start',
    requireInteraction: false,
  }),

  BREAK_ENDING: (timeLeft: string): NotificationOptions => ({
    title: '⏰ Break Ending Soon',
    body: `${timeLeft} remaining. Prepare to refocus.`,
    tag: 'break-warning',
    requireInteraction: true,
  }),

  BREAK_ENDED: (): NotificationOptions => ({
    title: '🔒 Back to Focus',
    body: 'Break time is over. Returning to focus mode.',
    tag: 'break-end',
    requireInteraction: true,
  }),

  BREACH_DETECTED: (): NotificationOptions => ({
    title: '⚠️ Session Interrupted',
    body: 'Focus session was force-closed. Please acknowledge.',
    tag: 'breach',
    requireInteraction: true,
  }),
} as const;

// ============================================================================
// Combined Device Setup - Initialize all features for focus session
// ============================================================================

export interface DeviceSetupResult {
  wakeLock: boolean;
  fullscreen: boolean;
  haptics: boolean;
  notifications: boolean;
}

export async function setupDeviceForFocus(wakeLockEnabled: boolean = true): Promise<DeviceSetupResult> {
  console.log('[DeviceIntegration] Setting up device for focus session...');

  const result: DeviceSetupResult = {
    wakeLock: false,
    fullscreen: false,
    haptics: false,
    notifications: false,
  };

  // 1. Request Wake Lock (only if enabled by user)
  if (wakeLockEnabled) {
    result.wakeLock = await requestWakeLock();
  } else {
    console.log('[WakeLock] Disabled by user preference');
  }

  // 2. Request Fullscreen (optional, user might prefer not to)
  // Don't auto-request, let user trigger via button
  result.fullscreen = document.fullscreenEnabled;

  // 3. Check Haptics support
  result.haptics = 'vibrate' in navigator;

  // 4. Check Notifications permission
  result.notifications = getNotificationPermission() === 'granted';

  console.log('[DeviceIntegration] Setup complete:', result);
  return result;
}

export async function cleanupDeviceAfterFocus(): Promise<void> {
  console.log('[DeviceIntegration] Cleaning up device features...');

  // Release wake lock
  releaseWakeLock();

  // Exit fullscreen if active
  await exitFullscreen();

  console.log('[DeviceIntegration] Cleanup complete');
}

// ============================================================================
// Focus Mode Instructions - Device-specific guidance
// ============================================================================

export interface FocusModeInstructions {
  platform: string;
  instructions: string[];
  supportLevel: 'full' | 'partial' | 'manual';
}

export function getFocusModeInstructions(): FocusModeInstructions {
  const userAgent = navigator.userAgent.toLowerCase();
  const platform = navigator.platform.toLowerCase();

  // iOS
  if (/iphone|ipad|ipod/.test(userAgent)) {
    return {
      platform: 'iOS',
      instructions: [
        'Open Control Center (swipe down from top-right)',
        'Tap "Focus" button',
        'Select "Do Not Disturb" or create a custom Focus',
        'Return to Focus Lock app',
      ],
      supportLevel: 'manual',
    };
  }

  // Android
  if (/android/.test(userAgent)) {
    return {
      platform: 'Android',
      instructions: [
        'Swipe down to open Quick Settings',
        'Tap "Do Not Disturb" or "Focus Mode"',
        'Select apps to pause (optional)',
        'Return to Focus Lock app',
      ],
      supportLevel: 'manual',
    };
  }

  // macOS
  if (/mac/.test(platform)) {
    return {
      platform: 'macOS',
      instructions: [
        'Open Control Center (top-right corner)',
        'Click "Focus" button',
        'Select "Do Not Disturb" or custom Focus mode',
      ],
      supportLevel: 'manual',
    };
  }

  // Windows
  if (/win/.test(platform)) {
    return {
      platform: 'Windows',
      instructions: [
        'Open Action Center (Win + A)',
        'Click "Focus assist"',
        'Select "Priority only" or "Alarms only"',
      ],
      supportLevel: 'manual',
    };
  }

  // Generic
  return {
    platform: 'Desktop',
    instructions: [
      'Enable Do Not Disturb in your system settings',
      'Close unnecessary applications',
      'Disable notifications if possible',
    ],
    supportLevel: 'manual',
  };
}
