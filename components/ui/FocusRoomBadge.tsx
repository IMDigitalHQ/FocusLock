import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Users } from 'lucide-react';
import { useLocale } from '../../hooks/useLocale';
import { Participant } from '../../lib/focusRooms';

interface FocusRoomBadgeProps {
    participants: Participant[];
    onClick: () => void;
}

export const FocusRoomBadge: React.FC<FocusRoomBadgeProps> = ({ participants, onClick }) => {
    const { t } = useLocale();
    const [now, setNow] = useState(Date.now());

    // Update every second to keep resting/focusing counts accurate
    useEffect(() => {
        const interval = setInterval(() => {
            setNow(Date.now());
        }, 1000);
        return () => clearInterval(interval);
    }, []);

    const focusingCount = participants.filter(p => p.isFocusing).length;
    const restingCount = participants.filter(p => !p.isFocusing && p.unlockEndTime && p.unlockEndTime > now).length;

    const getParticipantColor = (p: Participant) => {
        if (p.isFocusing) return '#22c55e'; // green for focusing
        if (p.unlockEndTime && p.unlockEndTime > now) return '#f97316'; // orange for resting
        return 'var(--bg-tertiary)'; // default for idle
    };

    const getParticipantTextColor = (p: Participant) => {
        if (p.isFocusing) return 'white';
        if (p.unlockEndTime && p.unlockEndTime > now) return 'white';
        return 'var(--text-secondary)';
    };

    return (
        <motion.button
            onClick={onClick}
            className="flex items-center gap-2 px-3 py-2 rounded-lg transition-colors"
            style={{
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--accent)',
                color: 'var(--text-primary)',
            }}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
        >
            <div
                className="flex items-center justify-center w-6 h-6 rounded-full"
                style={{ backgroundColor: 'var(--accent)', color: 'white' }}
            >
                <Users size={14} />
            </div>
            <div className="flex flex-col items-start">
                <span className="text-xs font-medium" style={{ color: 'var(--accent)' }}>
                    {t.focusRooms?.roomActive || 'Room Active'}
                </span>
                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {focusingCount > 0
                        ? (t.focusRooms?.focusingCount || '{n} focusing').replace('{n}', String(focusingCount))
                        : restingCount > 0
                            ? (t.focusRooms?.restingCount || '{n} resting').replace('{n}', String(restingCount))
                            : `${participants.length} ${t.focusRooms?.participants || 'participants'}`}
                </span>
            </div>
            {/* Participant Avatars - sorted: focusing first, then resting, then idle */}
            <div className="flex -space-x-2 ml-1">
                {[...participants]
                    .sort((a, b) => {
                        // Focusing participants first
                        if (a.isFocusing && !b.isFocusing) return -1;
                        if (!a.isFocusing && b.isFocusing) return 1;
                        // Then resting participants
                        const aResting = !a.isFocusing && a.unlockEndTime && a.unlockEndTime > now;
                        const bResting = !b.isFocusing && b.unlockEndTime && b.unlockEndTime > now;
                        if (aResting && !bResting) return -1;
                        if (!aResting && bResting) return 1;
                        return 0;
                    })
                    .slice(0, 3)
                    .map((p, i) => {
                    const isFocusing = p.isFocusing;

                    return (
                        <div
                            key={p.id}
                            className="relative"
                            style={{ zIndex: 3 - i }}
                        >
                            {/* Pulse ring for focusing participants */}
                            <AnimatePresence mode="wait">
                                {isFocusing && (
                                    <motion.div
                                        key={`pulse-${p.id}`}
                                        className="absolute inset-0 rounded-full"
                                        style={{
                                            backgroundColor: '#22c55e',
                                            margin: '-2px',
                                            width: 'calc(100% + 4px)',
                                            height: 'calc(100% + 4px)',
                                        }}
                                        initial={{ opacity: 0, scale: 1 }}
                                        animate={{
                                            opacity: [0.6, 0.2, 0.6],
                                            scale: [1, 1.15, 1],
                                        }}
                                        exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.3, repeat: 0 } }}
                                        transition={{
                                            duration: 2,
                                            repeat: Infinity,
                                            ease: 'easeInOut',
                                        }}
                                    />
                                )}
                            </AnimatePresence>
                            {/* Avatar circle */}
                            <div
                                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold border-2 relative"
                                style={{
                                    backgroundColor: getParticipantColor(p),
                                    color: getParticipantTextColor(p),
                                    borderColor: isFocusing ? '#22c55e' : 'var(--bg-secondary)',
                                    boxShadow: isFocusing ? '0 0 8px rgba(34, 197, 94, 0.5)' : 'none',
                                }}
                            >
                                {p.name.charAt(0).toUpperCase()}
                            </div>
                        </div>
                    );
                })}
                {participants.length > 3 && (
                    <div
                        className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium border-2 relative"
                        style={{
                            backgroundColor: 'var(--bg-tertiary)',
                            color: 'var(--text-secondary)',
                            borderColor: 'var(--bg-secondary)',
                            zIndex: 0,
                        }}
                    >
                        +{participants.length - 3}
                    </div>
                )}
            </div>
        </motion.button>
    );
};
