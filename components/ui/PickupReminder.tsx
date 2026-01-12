import React, { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Smartphone } from 'lucide-react';
import { useLocale } from '../../hooks/useLocale';

interface PickupReminderProps {
    visible: boolean;
    pickupCount?: number; // Counter to force re-trigger on each pickup
    onDismiss?: () => void;
    isFlat?: boolean; // Dismiss when phone is put back down
}

// Minimum time the reminder should be visible before isFlat can dismiss it
const MIN_DISPLAY_TIME_MS = 1500;

/**
 * Prominent overlay shown when phone pickup is detected
 * Auto-dismisses after 4 seconds
 */
export const PickupReminder: React.FC<PickupReminderProps> = ({ visible, pickupCount = 0, onDismiss, isFlat }) => {
    const { t } = useLocale();
    const [show, setShow] = useState(false);
    const showStartTimeRef = useRef<number>(0);
    const lastPickupCountRef = useRef<number>(0);

    // Track pickup count changes to detect new pickup events
    useEffect(() => {
        // Check if this is a new pickup event (pickupCount increased)
        const isNewPickup = pickupCount > lastPickupCountRef.current;

        if (isNewPickup) {
            console.log('[PickupReminder] New pickup detected, pickupCount:', pickupCount, 'previous:', lastPickupCountRef.current);

            // Update the ref BEFORE triggering the show
            lastPickupCountRef.current = pickupCount;

            // Always show and reset the timer on new pickup
            setShow(true);
            showStartTimeRef.current = Date.now();

            // Trigger vibration to get attention
            if ('vibrate' in navigator) {
                // Pattern: vibrate 300ms, pause 100ms, vibrate 300ms
                navigator.vibrate([300, 100, 300]);
            }

            // Auto-dismiss after 4 seconds
            const timer = setTimeout(() => {
                console.log('[PickupReminder] Auto-dismissing after timeout');
                setShow(false);
                onDismiss?.();
            }, 4000);

            return () => clearTimeout(timer);
        }
    }, [pickupCount, onDismiss]);

    // Separate effect for visibility-controlled show (e.g., initial mount with visible=true)
    useEffect(() => {
        if (visible && !show && lastPickupCountRef.current === 0) {
            setShow(true);
            showStartTimeRef.current = Date.now();

            console.log('[PickupReminder] Showing reminder via visible prop');

            // Auto-dismiss after 4 seconds
            const timer = setTimeout(() => {
                console.log('[PickupReminder] Auto-dismissing after timeout');
                setShow(false);
                onDismiss?.();
            }, 4000);

            return () => clearTimeout(timer);
        }
    }, [visible, show, onDismiss]);

    // Dismiss when phone goes back to flat, but only after minimum display time
    useEffect(() => {
        if (show && isFlat) {
            const timeSinceShow = Date.now() - showStartTimeRef.current;
            if (timeSinceShow >= MIN_DISPLAY_TIME_MS) {
                console.log('[PickupReminder] Dismissing because phone is flat');
                setShow(false);
                onDismiss?.();
            }
        }
    }, [isFlat, show, onDismiss]);

    return (
        <AnimatePresence>
            {show && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
                >
                    {/* Backdrop blur */}
                    <div className="absolute inset-0 bg-zinc-950/80 backdrop-blur-md" />

                    {/* Reminder content */}
                    <motion.div
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.95, opacity: 0 }}
                        transition={{ duration: 0.2, delay: 0.1 }}
                        className="relative z-10 flex flex-col items-center gap-6 px-8 py-8"
                    >
                        {/* Icon with pulse animation */}
                        <motion.div
                            animate={{
                                scale: [1, 1.2, 1],
                                opacity: [0.8, 1, 0.8]
                            }}
                            transition={{
                                duration: 1.5,
                                repeat: Infinity,
                                ease: "easeInOut"
                            }}
                            className="w-20 h-20 rounded-full bg-red-900/30 flex items-center justify-center border-2 border-red-800/50"
                        >
                            <Smartphone className="w-10 h-10 text-red-400" strokeWidth={1.5} />
                        </motion.div>

                        {/* Message */}
                        <div className="flex flex-col items-center gap-2">
                            <p className="text-zinc-100 text-2xl font-light tracking-wide text-center">
                                {t?.pickupDetection?.reminder || 'Je bent nog in focus mode!'}
                            </p>
                            <p className="text-zinc-400 text-sm font-light text-center max-w-xs">
                                {t?.pickupDetection?.reminderSubtext || 'Leg je telefoon terug en blijf gefocust'}
                            </p>
                        </div>

                        {/* Progress bar showing auto-dismiss */}
                        <motion.div
                            className="w-48 h-1 bg-zinc-800 rounded-full overflow-hidden"
                        >
                            <motion.div
                                initial={{ width: '100%' }}
                                animate={{ width: '0%' }}
                                transition={{ duration: 4, ease: 'linear' }}
                                className="h-full bg-red-600"
                            />
                        </motion.div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default PickupReminder;
