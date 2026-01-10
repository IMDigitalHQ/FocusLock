/**
 * Focus Integrity System
 * Prevents user from bypassing focus lock through various methods
 */

import { AppMode } from '../types';
import { getIsPiPActive } from './pipState';

/**
 * Integrity check result
 */
export interface IntegrityCheck {
  passed: boolean;
  violations: string[];
}

/**
 * Monitor for tab visibility changes (tab hidden, app backgrounded)
 */
export function monitorVisibility(
  onBreach: () => void,
  getCurrentMode: () => AppMode
): () => void {
  const handleVisibilityChange = () => {
    const currentMode = getCurrentMode();

    // Skip breach detection if PiP window is open (legitimate focus loss)
    if (getIsPiPActive()) {
      console.log('[Integrity] Visibility change ignored - PiP window active');
      return;
    }

    // Trigger breach if in LOCKED mode and tab/app is hidden
    if (document.hidden && currentMode === AppMode.LOCKED) {
      console.warn('[Integrity] Focus breach: Tab/app hidden or backgrounded');
      onBreach();
    }
  };

  document.addEventListener('visibilitychange', handleVisibilityChange);

  return () => {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  };
}

/**
 * Monitor for window blur events (user switches to another tab/app)
 */
export function monitorFocus(
  onBreach: () => void,
  getCurrentMode: () => AppMode
): () => void {
  const handleBlur = () => {
    const currentMode = getCurrentMode();

    // Skip breach detection if PiP window is open (legitimate focus loss)
    if (getIsPiPActive()) {
      console.log('[Integrity] Blur event ignored - PiP window active');
      return;
    }

    if (currentMode === AppMode.LOCKED) {
      console.warn('[Integrity] Focus breach: Window blur detected - user switched to another app/tab');
      onBreach();
    }
  };

  window.addEventListener('blur', handleBlur);

  return () => {
    window.removeEventListener('blur', handleBlur);
  };
}

/**
 * Monitor for page hide events (mobile app backgrounded, tab closed)
 */
export function monitorPageHide(
  onBreach: () => void,
  getCurrentMode: () => AppMode
): () => void {
  const handlePageHide = () => {
    const currentMode = getCurrentMode();

    // Skip breach detection if PiP window is open
    if (getIsPiPActive()) {
      console.log('[Integrity] Page hide ignored - PiP window active');
      return;
    }

    if (currentMode === AppMode.LOCKED) {
      console.warn('[Integrity] Focus breach: Page hidden - app backgrounded or tab closed');
      onBreach();
    }
  };

  window.addEventListener('pagehide', handlePageHide);

  return () => {
    window.removeEventListener('pagehide', handlePageHide);
  };
}

/**
 * Add friction to page unload
 */
export function preventUnload(
  getCurrentMode: () => AppMode
): () => void {
  const handleBeforeUnload = (e: BeforeUnloadEvent) => {
    const currentMode = getCurrentMode();

    if (currentMode === AppMode.LOCKED || currentMode === AppMode.EMERGENCY) {
      e.preventDefault();
      e.returnValue = '';
      return '';
    }
  };

  window.addEventListener('beforeunload', handleBeforeUnload);

  return () => {
    window.removeEventListener('beforeunload', handleBeforeUnload);
  };
}

/**
 * Detect developer tools opening
 */
export function monitorDevTools(onDetected: () => void): () => void {
  let devtoolsOpen = false;

  const detectDevTools = () => {
    const threshold = 160;
    const widthThreshold = window.outerWidth - window.innerWidth > threshold;
    const heightThreshold = window.outerHeight - window.innerHeight > threshold;

    if ((widthThreshold || heightThreshold) && !devtoolsOpen) {
      devtoolsOpen = true;
      console.warn('[Integrity] Developer tools detected');
      onDetected();
    } else if (!widthThreshold && !heightThreshold) {
      devtoolsOpen = false;
    }
  };

  const interval = setInterval(detectDevTools, 1000);

  return () => {
    clearInterval(interval);
  };
}

/**
 * Monitor for keyboard shortcuts that might bypass focus
 */
export function monitorKeyboard(
  onSuspiciousActivity: () => void,
  getCurrentMode: () => AppMode
): () => void {
  const handleKeyDown = (e: KeyboardEvent) => {
    const currentMode = getCurrentMode();

    if (currentMode !== AppMode.LOCKED) return;

    // Detect common bypass attempts
    const isCmdOrCtrl = e.metaKey || e.ctrlKey;

    // Prevent: Cmd/Ctrl + W (close tab)
    if (isCmdOrCtrl && e.key === 'w') {
      e.preventDefault();
      console.warn('[Integrity] Attempted to close tab');
      onSuspiciousActivity();
    }

    // Prevent: Cmd/Ctrl + Q (quit app)
    if (isCmdOrCtrl && e.key === 'q') {
      e.preventDefault();
      console.warn('[Integrity] Attempted to quit');
      onSuspiciousActivity();
    }

    // Prevent: Cmd/Ctrl + R (reload)
    if (isCmdOrCtrl && e.key === 'r') {
      e.preventDefault();
      console.warn('[Integrity] Attempted to reload');
      onSuspiciousActivity();
    }

    // Prevent: F5 (reload)
    if (e.key === 'F5') {
      e.preventDefault();
      console.warn('[Integrity] Attempted to reload');
      onSuspiciousActivity();
    }

    // Prevent: Alt + F4 (close window on Windows)
    if (e.altKey && e.key === 'F4') {
      e.preventDefault();
      console.warn('[Integrity] Attempted to close window');
      onSuspiciousActivity();
    }

    // Prevent: Cmd + Tab / Alt + Tab (switch apps) - can't prevent but can detect
    if ((e.metaKey && e.key === 'Tab') || (e.altKey && e.key === 'Tab')) {
      console.warn('[Integrity] App switching detected');
      // Don't prevent, but log for awareness
    }
  };

  document.addEventListener('keydown', handleKeyDown);

  return () => {
    document.removeEventListener('keydown', handleKeyDown);
  };
}

/**
 * Monitor right-click / context menu
 */
export function preventContextMenu(): () => void {
  const handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  document.addEventListener('contextmenu', handleContextMenu);

  return () => {
    document.removeEventListener('contextmenu', handleContextMenu);
  };
}

/**
 * Monitor fullscreen changes - detect if user exits fullscreen during focus
 */
export function monitorFullscreen(
  onBreach: () => void,
  getCurrentMode: () => AppMode
): () => void {
  let wasInLockMode = false;

  const handleFullscreenChange = () => {
    const currentMode = getCurrentMode();
    const isInFullscreen = !!document.fullscreenElement;

    // Skip breach detection if PiP window is open (legitimate fullscreen change)
    if (getIsPiPActive()) {
      console.log('[Integrity] Fullscreen change ignored - PiP window active');
      wasInLockMode = false; // clear latch so it won't trip after PiP
      return;
    }

    // Track if we were in LOCKED mode when fullscreen was active
    if (currentMode === AppMode.LOCKED && isInFullscreen) {
      wasInLockMode = true;
    }

    // If we exit fullscreen while LOCKED mode is still active, it's a breach
    // (legitimate exit happens via unmount cleanup AFTER mode change)
    if (wasInLockMode && !isInFullscreen && currentMode === AppMode.LOCKED) {
      console.warn('[Integrity] Focus breach: Fullscreen exited during lock');
      onBreach();
      wasInLockMode = false;
    }

    // Reset flag when leaving LOCKED mode properly
    if (currentMode !== AppMode.LOCKED) {
      wasInLockMode = false;
    }
  };

  document.addEventListener('fullscreenchange', handleFullscreenChange);

  return () => {
    document.removeEventListener('fullscreenchange', handleFullscreenChange);
  };
}

/**
 * Initialize all integrity monitors
 */
export function initializeIntegrityMonitoring(
  getCurrentMode: () => AppMode,
  onBreach: () => void,
  onSuspiciousActivity: () => void
): () => void {
  const cleanupFunctions: Array<() => void> = [];

  // Add all monitors
  cleanupFunctions.push(monitorVisibility(onBreach, getCurrentMode));
  cleanupFunctions.push(monitorFocus(onBreach, getCurrentMode));
  cleanupFunctions.push(monitorPageHide(onBreach, getCurrentMode));
  cleanupFunctions.push(monitorFullscreen(onBreach, getCurrentMode));
  cleanupFunctions.push(preventUnload(getCurrentMode));
  cleanupFunctions.push(monitorKeyboard(onSuspiciousActivity, getCurrentMode));
  cleanupFunctions.push(preventContextMenu());

  // Return cleanup function
  return () => {
    cleanupFunctions.forEach(cleanup => cleanup());
  };
}
