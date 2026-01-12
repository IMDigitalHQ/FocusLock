import React from 'react';
import { motion } from 'framer-motion';
import { Users } from 'lucide-react';
import { useLocale } from '../../hooks/useLocale';
import { Participant } from '../../lib/focusRooms';

interface FocusRoomBadgeProps {
    participants: Participant[];
    onClick: () => void;
}

export const FocusRoomBadge: React.FC<FocusRoomBadgeProps> = ({ participants, onClick }) => {
    const { t } = useLocale();

    const focusingCount = participants.filter(p => p.isFocusing).length;
    const restingCount = participants.filter(p => !p.isFocusing && p.unlockEndTime && p.unlockEndTime > Date.now()).length;

    const getParticipantColor = (p: Participant) => {
        if (p.isFocusing) return 'var(--accent)'; // green for focusing
        if (p.unlockEndTime && p.unlockEndTime > Date.now()) return '#3b82f6'; // blue for resting
        return 'var(--bg-tertiary)'; // default for idle
    };

    const getParticipantTextColor = (p: Participant) => {
        if (p.isFocusing) return 'white';
        if (p.unlockEndTime && p.unlockEndTime > Date.now()) return 'white';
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
            {/* Participant Avatars */}
            <div className="flex -space-x-2 ml-1">
                {participants.slice(0, 3).map((p, i) => (
                    <div
                        key={p.id}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold border-2"
                        style={{
                            backgroundColor: getParticipantColor(p),
                            color: getParticipantTextColor(p),
                            borderColor: 'var(--bg-secondary)',
                            zIndex: 3 - i,
                        }}
                    >
                        {p.name.charAt(0).toUpperCase()}
                    </div>
                ))}
                {participants.length > 3 && (
                    <div
                        className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium border-2"
                        style={{
                            backgroundColor: 'var(--bg-tertiary)',
                            color: 'var(--text-secondary)',
                            borderColor: 'var(--bg-secondary)',
                        }}
                    >
                        +{participants.length - 3}
                    </div>
                )}
            </div>
        </motion.button>
    );
};
