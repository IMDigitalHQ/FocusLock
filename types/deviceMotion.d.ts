// DeviceMotion API type declarations
// Extended for iOS permission handling (iOS 13+)

interface DeviceMotionEventAcceleration {
    x: number | null;
    y: number | null;
    z: number | null;
}

interface DeviceMotionEventRotationRate {
    alpha: number | null;
    beta: number | null;
    gamma: number | null;
}

// Extend the DeviceMotionEvent interface for iOS permission
interface DeviceMotionEventStatic {
    requestPermission?: () => Promise<'granted' | 'denied'>;
}

// Extend the DeviceOrientationEvent interface for iOS permission
interface DeviceOrientationEventStatic {
    requestPermission?: () => Promise<'granted' | 'denied'>;
}

declare global {
    interface Window {
        DeviceMotionEvent: typeof DeviceMotionEvent & DeviceMotionEventStatic;
        DeviceOrientationEvent: typeof DeviceOrientationEvent & DeviceOrientationEventStatic;
    }
}

export { };
