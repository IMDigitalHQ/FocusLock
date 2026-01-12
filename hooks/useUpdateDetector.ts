/**
 * Update Detection Hook
 * Detects service worker updates and prompts user to reload
 */

import { useEffect, useState } from 'react';
import { wasJustUpdated } from '../lib/version';

export interface UpdateState {
  updateAvailable: boolean;
  isCheckingForUpdate: boolean;
  hasJustUpdated: boolean;
  applyUpdate: () => void;
}

export function useUpdateDetector(): UpdateState {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isCheckingForUpdate, setIsCheckingForUpdate] = useState(false);
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [hasJustUpdated] = useState(() => wasJustUpdated());

  useEffect(() => {
    // Check if service worker is supported
    if (!('serviceWorker' in navigator)) {
      return;
    }

    // Get current registration
    navigator.serviceWorker.ready.then((reg) => {
      setRegistration(reg);

      // Check for updates immediately
      setIsCheckingForUpdate(true);
      reg.update().finally(() => {
        setIsCheckingForUpdate(false);
      });
    });

    // Listen for service worker updates
    const handleUpdateFound = (reg: ServiceWorkerRegistration) => {
      const newWorker = reg.installing;
      if (!newWorker) return;

      newWorker.addEventListener('statechange', () => {
        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
          // New service worker is ready to take over
          console.log('[Update] New version available');
          setUpdateAvailable(true);
        }
      });
    };

    // Check for existing registration
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (reg) {
        handleUpdateFound(reg);

        // Set up listener for future updates
        reg.addEventListener('updatefound', () => {
          handleUpdateFound(reg);
        });
      }
    });

    // Listen for controller change (service worker took over)
    const handleControllerChange = () => {
      console.log('[Update] New service worker activated');
      
      // Check if user is in a focus session before reloading
      try {
        const storedState = localStorage.getItem('focus-lock-storage');
        if (storedState) {
          const state = JSON.parse(storedState);
          const appMode = state?.state?.mode;
          
          // If in FOCUS mode, defer reload until session ends
          if (appMode === 'FOCUS') {
            console.log('[Update] User is in focus session, deferring reload');
            localStorage.setItem('pending-update-reload', 'true');
            return;
          }
        }
      } catch (error) {
        console.error('[Update] Error checking focus state:', error);
      }
      
      console.log('[Update] Reloading page');
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    // Check for updates every 30 minutes
    const updateInterval = setInterval(() => {
      if (registration) {
        setIsCheckingForUpdate(true);
        registration.update().finally(() => {
          setIsCheckingForUpdate(false);
        });
      }
    }, 30 * 60 * 1000); // 30 minutes

    return () => {
      clearInterval(updateInterval);
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
    };
  }, [registration]);

  const applyUpdate = () => {
    if (!registration || !registration.waiting) return;

    // Tell the service worker to skip waiting and activate immediately
    registration.waiting.postMessage({ type: 'SKIP_WAITING' });

    // The controllerchange event will trigger a reload
  };

  return {
    updateAvailable,
    isCheckingForUpdate,
    hasJustUpdated,
    applyUpdate,
  };
}
