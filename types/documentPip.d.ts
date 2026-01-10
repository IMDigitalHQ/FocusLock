// Document Picture-in-Picture API type declarations
// This API is only supported in Chromium browsers (Chrome 116+, Edge)

interface DocumentPictureInPictureOptions {
    width?: number;
    height?: number;
    disallowReturnToOpener?: boolean;
}

interface DocumentPictureInPicture extends EventTarget {
    requestWindow(options?: DocumentPictureInPictureOptions): Promise<Window>;
    window: Window | null;
}

interface DocumentPictureInPictureEvent extends Event {
    window: Window;
}

declare global {
    interface Window {
        documentPictureInPicture?: DocumentPictureInPicture;
    }
    interface WindowEventMap {
        'pagehide': PageTransitionEvent;
    }
}

export { };
