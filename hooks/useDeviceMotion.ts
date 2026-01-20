import { useState, useEffect, useCallback, useRef } from 'react';
import { useStore } from '../store';
import '../types/deviceMotion.d.ts';

interface DeviceMotionState {
    isSupported: boolean;
    hasPermission: boolean | null; // null = not yet requested
    permissionDenied: boolean;
    pickupCount: number;
    requestPermission: () => Promise<boolean>;
    resetCount: () => void;
    debug: {
        acc: number;
        beta: number;
        flat: boolean;
        upright: boolean;
    };
}

interface PickupCallback {
    (count: number): void;
}

// Detection thresholds
// Thresholds tuned to favor reliable detection when the phone goes from flat on a desk to being picked up
const ACCELERATION_THRESHOLD = 5; // Sum of axis acceleration needed to count as movement (lowered for better sensitivity)
const DEBOUNCE_MS = 2000; // Minimum time between detections (reduced to catch more pickups)
const DETECTION_WINDOW_MS = 12000; // How long after leaving flat we still consider it a pickup (increased for reliability)
const UPRIGHT_ANGLE_MIN = 20; // Minimum angle to consider "upright" (lowered to catch more angles)
const UPRIGHT_ANGLE_MAX = 160; // Maximum angle to consider "upright" (increased for more angles)

/**
 * Custom hook for detecting phone pickup during focus sessions
 * Uses DeviceMotion API to detect acceleration + orientation patterns
 */
export function useDeviceMotion(
    isEnabled: boolean = false,
    onPickup?: PickupCallback
): DeviceMotionState {
    const { pickupDetectionPermissionGranted, setPickupDetectionPermissionGranted } = useStore();
    const [isSupported, setIsSupported] = useState(false);
    // Initialize hasPermission based on stored permission state
    const [hasPermission, setHasPermission] = useState<boolean | null>(() => {
        // If we previously granted permission, assume it's still valid
        if (pickupDetectionPermissionGranted) return true;
        return null;
    });
    const [permissionDenied, setPermissionDenied] = useState(false);
    const [pickupCount, setPickupCount] = useState(0);
    // Track if we've confirmed permission works via received events
    const permissionConfirmed = useRef<boolean>(pickupDetectionPermissionGranted);

    const lastPickupTime = useRef<number>(0);
    const lastFlatTime = useRef<number>(0);
    const lastFlatExitTime = useRef<number>(0);
    const wasFlat = useRef<boolean>(false);
    const orientationBeta = useRef<number>(0);
    const lastDebugUpdate = useRef<number>(0);

    // Debug state
    const [debugValues, setDebugValues] = useState({ acc: 0, beta: 0, flat: false, upright: false });

    // Sync permissionConfirmed ref when store value changes (handles hydration from localStorage)
    useEffect(() => {
        if (pickupDetectionPermissionGranted) {
            permissionConfirmed.current = true;
            // Also update hasPermission state if it wasn't set yet
            setHasPermission(prev => prev === null ? true : prev);
        }
    }, [pickupDetectionPermissionGranted]);

    // Check if API is supported
    useEffect(() => {
        const supported = typeof window !== 'undefined' &&
            'DeviceMotionEvent' in window &&
            'DeviceOrientationEvent' in window;
        setIsSupported(supported);

        // Check if we need permission (iOS 13+)
        if (supported && typeof (window.DeviceMotionEvent as any).requestPermission !== 'function') {
            // Android or older iOS - permission not needed
            setHasPermission(true);
            setPickupDetectionPermissionGranted(true);
        }
    }, [setPickupDetectionPermissionGranted]);

    // When enabled, try to detect if permission was already granted
    // This handles the case where permission was granted in Settings but hook was mounted after
    useEffect(() => {
        if (!isEnabled || !isSupported) return;

        // For iOS, we need to test by adding a listener
        // If permission wasn't granted, the events won't fire
        if (typeof (window.DeviceMotionEvent as any).requestPermission === 'function') {
            // iOS - test if events fire by listening for any motion event
            let hasReceivedEvent = false;

            const testMotionHandler = () => {
                if (!hasReceivedEvent) {
                    hasReceivedEvent = true;
                    permissionConfirmed.current = true;
                    setHasPermission(true);
                    setPickupDetectionPermissionGranted(true);
                }
            };

            const testOrientationHandler = () => {
                if (!hasReceivedEvent) {
                    hasReceivedEvent = true;
                    permissionConfirmed.current = true;
                    setHasPermission(true);
                    setPickupDetectionPermissionGranted(true);
                }
            };

            window.addEventListener('devicemotion', testMotionHandler);
            window.addEventListener('deviceorientation', testOrientationHandler);

            // Give it a longer window since phone might be stationary
            const timeout = setTimeout(() => {
                // After 3 seconds, if no events received AND we don't have stored permission,
                // permission is likely NOT granted. Don't auto-grant permission.
                // IMPORTANT: If pickupDetectionPermissionGranted is true (from localStorage),
                // we trust it and don't reset - the phone might just be stationary.
                if (!hasReceivedEvent && !permissionConfirmed.current && !pickupDetectionPermissionGranted) {
                    setHasPermission(false);
                    setPermissionDenied(true);
                    setPickupDetectionPermissionGranted(false);
                }
            }, 3000);

            return () => {
                clearTimeout(timeout);
                window.removeEventListener('devicemotion', testMotionHandler);
                window.removeEventListener('deviceorientation', testOrientationHandler);
            };
        }
    }, [isEnabled, isSupported, pickupDetectionPermissionGranted, setPickupDetectionPermissionGranted]);

    // Request permission (iOS 13+)
    const requestPermission = useCallback(async (): Promise<boolean> => {
        if (!isSupported) return false;

        // Check if permission API exists (iOS 13+)
        if (typeof (window.DeviceMotionEvent as any).requestPermission === 'function') {
            try {
                const motionPermission = await (window.DeviceMotionEvent as any).requestPermission();
                const orientationPermission = await (window.DeviceOrientationEvent as any).requestPermission();

                const granted = motionPermission === 'granted' && orientationPermission === 'granted';
                setHasPermission(granted);
                setPermissionDenied(!granted);
                setPickupDetectionPermissionGranted(granted);
                return granted;
            } catch (error) {
                setPermissionDenied(true);
                return false;
            }
        }

        // No permission needed (Android or older iOS)
        setHasPermission(true);
        setPickupDetectionPermissionGranted(true);
        return true;
    }, [isSupported, setPickupDetectionPermissionGranted]);

    // Reset pickup count
    const resetCount = useCallback(() => {
        setPickupCount(0);
    }, []);

    // Handle device orientation (to detect flat vs upright)
    useEffect(() => {
        // Allow running even if hasPermission is null - events simply won't fire if not permitted
        // This fixes the race condition where we need events to confirm permission
        if (!isEnabled || !isSupported || hasPermission === false) return;
        const handleOrientation = (event: DeviceOrientationEvent) => {
            const beta = event.beta || 0; // -180 to 180, 0 = flat face up
            orientationBeta.current = beta;
            const now = Date.now();

            // Check if phone is relatively flat (face up or down)
            const isFlat = Math.abs(beta) < 30 || Math.abs(beta) > 150;
            const wasFlatBefore = wasFlat.current;

            if (isFlat && !wasFlatBefore) {
                lastFlatTime.current = now;
            } else if (!isFlat && wasFlatBefore) {
                // Leaving flat position – remember when this happened so we can detect a gentle pickup
                lastFlatExitTime.current = now;
            }
            wasFlat.current = isFlat;

            // Throttled debug updates so dismissal logic can rely on fresh flat state
            const shouldUpdateDebug = (now - lastDebugUpdate.current) > 150 || wasFlatBefore !== isFlat;
            if (shouldUpdateDebug) {
                lastDebugUpdate.current = now;
                setDebugValues(d => ({ ...d, beta, flat: isFlat }));
            }
        };

        window.addEventListener('deviceorientation', handleOrientation);
        return () => window.removeEventListener('deviceorientation', handleOrientation);
    }, [isEnabled, isSupported, hasPermission]);

    // Handle device motion (to detect pickup acceleration)
    useEffect(() => {
        // Allow running even if hasPermission is null - events simply won't fire if not permitted
        // This fixes the race condition where we need events to confirm permission
        if (!isEnabled || !isSupported || hasPermission === false) return;
        const handleMotion = (event: DeviceMotionEvent) => {
            const acc = event.accelerationIncludingGravity;
            if (!acc || acc.x === null || acc.y === null || acc.z === null) return;

            const now = Date.now();

            // Calculate total acceleration magnitude
            const totalAcceleration = Math.abs(acc.x) + Math.abs(acc.y) + Math.abs(acc.z);

            // IMPROVED PICKUP DETECTION:
            // Detect phone pickup by checking if:
            // 1. Phone is currently upright (being held)
            // 2. There is movement OR phone was recently flat (pickup action)
            // 3. Enough time has passed since last detection (debounce)

            const isSignificantMovement = totalAcceleration > ACCELERATION_THRESHOLD;
            const recentlyLeftFlat = (now - lastFlatExitTime.current) < DETECTION_WINDOW_MS;
            const wasRecentlyFlat = (now - lastFlatTime.current) < DETECTION_WINDOW_MS;
            const isNowUpright = Math.abs(orientationBeta.current) > UPRIGHT_ANGLE_MIN &&
                Math.abs(orientationBeta.current) < UPRIGHT_ANGLE_MAX;
            const notDebounced = (now - lastPickupTime.current) > DEBOUNCE_MS;

            // Trigger when the phone just left a flat surface and is now upright (even with gentle movement)
            const orientationPickup = recentlyLeftFlat && isNowUpright;
            // Or when there is notable motion while moving from flat towards upright
            const motionPickup = isNowUpright && isSignificantMovement && (recentlyLeftFlat || wasRecentlyFlat);

            if (notDebounced && (orientationPickup || motionPickup)) {
                lastPickupTime.current = now;
                // Reset lastFlatExitTime so next pickup from flat works correctly
                lastFlatExitTime.current = 0;
                setPickupCount(prev => {
                    const newCount = prev + 1;
                    if (onPickup) {
                        onPickup(newCount);
                    }
                    return newCount;
                });
            }

            // Update debug values (throttled)
            if (Math.random() > 0.7) {
                setDebugValues(d => ({
                    ...d,
                    acc: totalAcceleration,
                    upright: isNowUpright
                }));
            }
        };

        window.addEventListener('devicemotion', handleMotion);
        return () => window.removeEventListener('devicemotion', handleMotion);
    }, [isEnabled, isSupported, hasPermission, onPickup]);

    return {
        isSupported,
        hasPermission,
        permissionDenied,
        pickupCount,
        requestPermission,
        resetCount,
        debug: debugValues,
    };
}

