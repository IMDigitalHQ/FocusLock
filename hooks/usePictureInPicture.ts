import { useState, useCallback, useRef, useEffect } from 'react';
import '../types/documentPip.d.ts';
import { setPiPActive } from '../lib/pipState';

export interface Subtask {
    id: string;
    title: string;
    completed: boolean;
}

interface PiPState {
    isSupported: boolean;
    isOpen: boolean;
    open: (contentElement: HTMLElement | null, onToggleSubtask?: (subtaskId: string) => void) => Promise<void>;
    close: () => void;
    updateContent: (time: string, title: string, isBreak?: boolean, subtasks?: Subtask[], breakLabel?: string) => void;
}

/**
 * Custom hook for managing Document Picture-in-Picture windows
 * Allows displaying a floating timer window on top of other content
 */
export function usePictureInPicture(): PiPState {
    const [isOpen, setIsOpen] = useState(false);
    const pipWindowRef = useRef<Window | null>(null);
    const timerIntervalRef = useRef<number | null>(null);
    const toggleSubtaskCallbackRef = useRef<((subtaskId: string) => void) | null>(null);

    // Check if Document PiP API is supported
    const isSupported = typeof window !== 'undefined' &&
        'documentPictureInPicture' in window;

    // Clean up function
    const cleanup = useCallback(() => {
        if (timerIntervalRef.current) {
            clearInterval(timerIntervalRef.current);
            timerIntervalRef.current = null;
        }
        pipWindowRef.current = null;
        setIsOpen(false);
        setPiPActive(false); // Notify integrity system
    }, []);

    // Close PiP window
    const close = useCallback(() => {
        if (pipWindowRef.current) {
            pipWindowRef.current.close();
        }
        cleanup();
    }, [cleanup]);

    // Update content in PiP window
    const updateContent = useCallback((time: string, title: string, isBreak: boolean = false, subtasks?: Subtask[], breakLabel?: string) => {
        if (!pipWindowRef.current) return;

        const doc = pipWindowRef.current.document;
        const timeEl = doc.getElementById('pip-time');
        const titleEl = doc.getElementById('pip-title');
        const statusEl = doc.getElementById('pip-status');
        const breakEl = doc.getElementById('pip-break');
        const subtasksEl = doc.getElementById('pip-subtasks');

        if (timeEl) timeEl.textContent = time;
        if (titleEl) titleEl.textContent = title;
        if (statusEl) {
            statusEl.textContent = isBreak ? 'Break Time' : 'Focus Session';
            statusEl.style.color = isBreak ? '#10b981' : '#f59e0b';
        }
        if (breakEl) {
            breakEl.textContent = breakLabel ?? '';
        }

        // Update subtasks if provided
        if (subtasksEl && subtasks) {
            const completedCount = subtasks.filter(st => st.completed).length;
            const totalCount = subtasks.length;

            subtasksEl.innerHTML = `
                <div class="pip-subtasks-header">
                    <span class="pip-subtasks-title">Subtasks</span>
                    <span class="pip-subtasks-count">${completedCount}/${totalCount}</span>
                </div>
                <div class="pip-subtasks-list">
                    ${subtasks.map(st => `
                        <label class="pip-subtask-item ${st.completed ? 'completed' : ''}">
                            <input
                                type="checkbox"
                                class="pip-subtask-checkbox"
                                ${st.completed ? 'checked' : ''}
                                data-subtask-id="${st.id}"
                            />
                            <span class="pip-subtask-title">${st.title}</span>
                        </label>
                    `).join('')}
                </div>
            `;

            // Add event listeners to checkboxes
            const checkboxes = subtasksEl.querySelectorAll('.pip-subtask-checkbox');
            checkboxes.forEach((checkbox) => {
                checkbox.addEventListener('change', (e) => {
                    const target = e.target as HTMLInputElement;
                    const subtaskId = target.getAttribute('data-subtask-id');
                    if (subtaskId && toggleSubtaskCallbackRef.current) {
                        toggleSubtaskCallbackRef.current(subtaskId);
                    }
                });
            });
        } else if (subtasksEl) {
            subtasksEl.innerHTML = '';
        }
    }, []);

    // Open PiP window
    const open = useCallback(async (contentElement: HTMLElement | null, onToggleSubtask?: (subtaskId: string) => void) => {
        if (!isSupported || !window.documentPictureInPicture) {
            console.warn('[PiP] Document Picture-in-Picture not supported');
            return;
        }

        // Store the callback
        toggleSubtaskCallbackRef.current = onToggleSubtask || null;

        // Close existing window if open
        if (pipWindowRef.current) {
            close();
        }

        // Flag as active before requesting window to avoid integrity false positives
        setPiPActive(true);

        try {
            // Request a new PiP window with larger height for subtasks
            const pipWindow = await window.documentPictureInPicture.requestWindow({
                width: 380,
                height: 480,
            });

            pipWindowRef.current = pipWindow;
            setIsOpen(true);

            // Copy styles to PiP window
            const styleSheets = [...document.styleSheets];
            for (const sheet of styleSheets) {
                try {
                    if (sheet.href) {
                        const link = pipWindow.document.createElement('link');
                        link.rel = 'stylesheet';
                        link.href = sheet.href;
                        pipWindow.document.head.appendChild(link);
                    } else if (sheet.cssRules) {
                        const style = pipWindow.document.createElement('style');
                        const rules = [...sheet.cssRules].map(r => r.cssText).join('\n');
                        style.textContent = rules;
                        pipWindow.document.head.appendChild(style);
                    }
                } catch (e) {
                    // CORS may block access to some stylesheets
                }
            }

            // Add custom PiP styles
            const pipStyles = pipWindow.document.createElement('style');
            pipStyles.textContent = `
        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }
        body {
          font-family: ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace;
          background: linear-gradient(145deg, #18181b 0%, #09090b 100%);
          color: #fafafa;
          height: 100vh;
          display: flex;
          flex-direction: column;
          padding: 20px;
          overflow-y: auto;
        }
        .pip-container {
          text-align: center;
          width: 100%;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .pip-status {
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 2px;
          color: #f59e0b;
        }
        .pip-time {
          font-size: 48px;
          font-weight: 300;
          letter-spacing: -2px;
          color: #fafafa;
          line-height: 1;
        }
        .pip-title {
          font-size: 12px;
          color: #71717a;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 340px;
          margin: 0 auto;
        }
                .pip-break {
                    font-size: 11px;
                    color: #a1a1aa;
                }
        .pip-subtasks {
          margin-top: 16px;
          text-align: left;
        }
        .pip-subtasks-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
          padding-bottom: 8px;
          border-bottom: 1px solid #27272a;
        }
        .pip-subtasks-title {
          font-size: 10px;
          text-transform: uppercase;
          letter-spacing: 2px;
          color: #71717a;
        }
        .pip-subtasks-count {
          font-size: 10px;
          font-family: ui-monospace, SFMono-Regular, monospace;
          color: #52525b;
        }
        .pip-subtasks-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .pip-subtask-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px;
          background: #18181b;
          border: 1px solid #27272a;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.2s;
        }
        .pip-subtask-item:hover {
          background: #27272a;
          border-color: #3f3f46;
        }
        .pip-subtask-item.completed {
          opacity: 0.5;
          background: #09090b;
        }
        .pip-subtask-checkbox {
          width: 16px;
          height: 16px;
          cursor: pointer;
          accent-color: #52525b;
        }
        .pip-subtask-title {
          font-size: 11px;
          color: #fafafa;
          flex: 1;
          line-height: 1.4;
        }
        .pip-subtask-item.completed .pip-subtask-title {
          text-decoration: line-through;
          color: #71717a;
        }
      `;
            pipWindow.document.head.appendChild(pipStyles);

            // Create PiP content
            const container = pipWindow.document.createElement('div');
            container.className = 'pip-container';
            container.innerHTML = `
        <div id="pip-status" class="pip-status">Focus Session</div>
        <div id="pip-time" class="pip-time">00:00</div>
        <div id="pip-title" class="pip-title">Focus Lock</div>
                <div id="pip-break" class="pip-break"></div>
        <div id="pip-subtasks" class="pip-subtasks"></div>
      `;
            pipWindow.document.body.appendChild(container);

            // Handle PiP window close
            pipWindow.addEventListener('pagehide', () => {
                cleanup();
            });

        } catch (error) {
            console.error('[PiP] Failed to open Picture-in-Picture window:', error);
            cleanup();
        }
    }, [isSupported, close, cleanup]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            close();
        };
    }, [close]);

    return {
        isSupported,
        isOpen,
        open,
        close,
        updateContent,
    };
}
