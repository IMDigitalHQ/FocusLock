import { useState, useEffect, useCallback, useRef } from 'react';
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
// Detection thresholds
const ACCELERATION_THRESHOLD = 11; // Total acceleration to trigger detection (relaxed from 12)
const ORIENTATION_CHANGE_THRESHOLD = 45; // Degrees change from flat
const DEBOUNCE_MS = 5000; // Minimum time between detections
const DETECTION_WINDOW_MS = 2000; // Time window for pickup pattern (increased from 800)

/**
 * Custom hook for detecting phone pickup during focus sessions
 * Uses DeviceMotion API to detect acceleration + orientation patterns
 */
export function useDeviceMotion(
    isEnabled: boolean = false,
    onPickup?: PickupCallback
): DeviceMotionState {
    const [isSupported, setIsSupported] = useState(false);
    const [hasPermission, setHasPermission] = useState<boolean | null>(null);
    const [permissionDenied, setPermissionDenied] = useState(false);
    const [pickupCount, setPickupCount] = useState(0);

    const lastPickupTime = useRef<number>(0);
    const lastFlatTime = useRef<number>(0);
    const wasFlat = useRef<boolean>(false);
    const orientationBeta = useRef<number>(0);

    // Debug state
    const [debugValues, setDebugValues] = useState({ acc: 0, beta: 0, flat: false, upright: false });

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
        }
    }, []);

    // When enabled, try to detect if permission was already granted
    // This handles the case where permission was granted in Settings but hook was mounted after
    useEffect(() => {
        if (!isEnabled || !isSupported) return;

        // For iOS, we need to test by adding a listener
        // If permission wasn't granted, the events won't fire
        if (typeof (window.DeviceMotionEvent as any).requestPermission === 'function') {
            // iOS - test if events fire
            let eventFired = false;
            const testHandler = () => {
                eventFired = true;
                setHasPermission(true);
            };

            window.addEventListener('devicemotion', testHandler, { once: true });

            // If no event fires within 500ms, assume permission not granted yet
            const timeout = setTimeout(() => {
                if (!eventFired) {
                    window.removeEventListener('devicemotion', testHandler);
                    // Permission might be null (not requested) or denied
                }
            }, 500);

            return () => {
                clearTimeout(timeout);
                window.removeEventListener('devicemotion', testHandler);
            };
        }
    }, [isEnabled, isSupported]);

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
                return granted;
            } catch (error) {
                console.error('[DeviceMotion] Permission request failed:', error);
                setPermissionDenied(true);
                return false;
            }
        }

        // No permission needed (Android or older iOS)
        setHasPermission(true);
        return true;
    }, [isSupported]);

    // Reset pickup count
    const resetCount = useCallback(() => {
        setPickupCount(0);
    }, []);

    // Handle device orientation (to detect flat vs upright)
    useEffect(() => {
        if (!isEnabled || !isSupported || hasPermission !== true) return;

        const handleOrientation = (event: DeviceOrientationEvent) => {
            const beta = event.beta || 0; // -180 to 180, 0 = flat face up
            orientationBeta.current = beta;

            // Check if phone is relatively flat (face up or down)
            const isFlat = Math.abs(beta) < 30 || Math.abs(beta) > 150;

            if (isFlat && !wasFlat.current) {
                lastFlatTime.current = Date.now();
            }
            wasFlat.current = isFlat;

            // limiting updates for performance
            if (Math.random() > 0.9) {
                setDebugValues(d => ({ ...d, beta, flat: isFlat }));
            }
        };

        window.addEventListener('deviceorientation', handleOrientation);
        return () => window.removeEventListener('deviceorientation', handleOrientation);
    }, [isEnabled, isSupported, hasPermission]);

    // Handle device motion (to detect pickup acceleration)
    useEffect(() => {
        if (!isEnabled || !isSupported || hasPermission !== true) return;

        const handleMotion = (event: DeviceMotionEvent) => {
            const acc = event.accelerationIncludingGravity;
            if (!acc || acc.x === null || acc.y === null || acc.z === null) return;

            const now = Date.now();

            // Calculate total acceleration magnitude
            const totalAcceleration = Math.abs(acc.x) + Math.abs(acc.y) + Math.abs(acc.z);

            // Check for pickup pattern:
            // 1. Significant acceleration spike
            // 2. Phone was recently flat
            // 3. Phone is now more upright (beta closer to 90 degrees)
            // 4. Debounce - not too recent
            const isSignificantMovement = totalAcceleration > ACCELERATION_THRESHOLD;
            const wasRecentlyFlat = (now - lastFlatTime.current) < DETECTION_WINDOW_MS;
            const isNowUpright = Math.abs(orientationBeta.current) > ORIENTATION_CHANGE_THRESHOLD &&
                Math.abs(orientationBeta.current) < 135;
            const notDebounced = (now - lastPickupTime.current) > DEBOUNCE_MS;

            if (isSignificantMovement) {
                // Debug logging to understand why pickup might not trigger
                if (!wasRecentlyFlat || !isNowUpright || !notDebounced) {
                    console.log('[DeviceMotion] Movement detected but ignored:', {
                        acc: totalAcceleration.toFixed(1),
                        wasFlat: wasRecentlyFlat,
                        isUpright: isNowUpright,
                        debounced: notDebounced,
                        beta: orientationBeta.current.toFixed(0),
                        msSinceFlat: (now - lastFlatTime.current)
                    });
                }
            }

            if (isSignificantMovement && wasRecentlyFlat && isNowUpright && notDebounced) {
                lastPickupTime.current = now;
                const newCount = pickupCount + 1;
                setPickupCount(newCount);

                console.log('[DeviceMotion] Phone pickup detected!', {
                    acceleration: totalAcceleration.toFixed(1),
                    beta: orientationBeta.current.toFixed(1),
                    count: newCount
                });

                if (onPickup) {
                    onPickup(newCount);
                }
            }

            // Update debug values (throttled)
            if (Math.random() > 0.8) {
                setDebugValues(d => ({
                    ...d,
                    acc: totalAcceleration,
                    upright: isNowUpright
                }));
            }
        };

        window.addEventListener('devicemotion', handleMotion);
        return () => window.removeEventListener('devicemotion', handleMotion);
    }, [isEnabled, isSupported, hasPermission, pickupCount, onPickup]);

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
