import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Smartphone } from 'lucide-react';
import { useLocale } from '../../hooks/useLocale';

interface PickupReminderProps {
    visible: boolean;
    onDismiss?: () => void;
    isFlat?: boolean; // Dismiss when phone is put back down
}

/**
 * Gentle, non-intrusive overlay shown when phone pickup is detected
 * Auto-dismisses after 3 seconds
 */
export const PickupReminder: React.FC<PickupReminderProps> = ({ visible, onDismiss, isFlat }) => {
    const { t } = useLocale();
    const [show, setShow] = useState(false);

    useEffect(() => {
        if (visible) {
            setShow(true);

            // Auto-dismiss after 2 seconds (faster)
            const timer = setTimeout(() => {
                setShow(false);
                onDismiss?.();
            }, 2000);

            return () => clearTimeout(timer);
        }
    }, [visible, onDismiss]);

    // Dismiss immediately when phone goes back to flat
    useEffect(() => {
        if (show && isFlat) {
            setShow(false);
            onDismiss?.();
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
                    <div className="absolute inset-0 bg-zinc-950/60 backdrop-blur-sm" />

                    {/* Reminder content */}
                    <motion.div
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.95, opacity: 0 }}
                        transition={{ duration: 0.2, delay: 0.1 }}
                        className="relative z-10 flex flex-col items-center gap-4 px-8 py-6"
                    >
                        {/* Icon with pulse animation */}
                        <motion.div
                            animate={{
                                scale: [1, 1.1, 1],
                                opacity: [0.7, 1, 0.7]
                            }}
                            transition={{
                                duration: 2,
                                repeat: Infinity,
                                ease: "easeInOut"
                            }}
                            className="w-16 h-16 rounded-full bg-zinc-800/80 flex items-center justify-center"
                        >
                            <Smartphone className="w-8 h-8 text-zinc-400" strokeWidth={1.5} />
                        </motion.div>

                        {/* Message */}
                        <p className="text-zinc-300 text-lg font-light tracking-wide">
                            {t?.pickupDetection?.reminder || 'Still in focus mode...'}
                        </p>

                        {/* Subtle progress bar showing auto-dismiss */}
                        <motion.div
                            className="w-32 h-0.5 bg-zinc-700 rounded-full overflow-hidden"
                        >
                            <motion.div
                                initial={{ width: '100%' }}
                                animate={{ width: '0%' }}
                                transition={{ duration: 3, ease: 'linear' }}
                                className="h-full bg-zinc-500"
                            />
                        </motion.div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default PickupReminder;
