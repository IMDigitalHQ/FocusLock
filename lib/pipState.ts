/**
 * Picture-in-Picture State Manager
 * Tracks whether a PiP window is open to prevent false breach detection
 */

// Global state to track if PiP is active
let isPiPActive = false;

export function setPiPActive(active: boolean): void {
    isPiPActive = active;
    console.log('[PiP State] PiP active:', active);
}

export function getIsPiPActive(): boolean {
    return isPiPActive;
}
