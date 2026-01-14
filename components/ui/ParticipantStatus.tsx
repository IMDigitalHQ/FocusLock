import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, Zap, Coffee } from 'lucide-react';
import { Participant } from '../../lib/focusRooms';
import { useLocale } from '../../hooks/useLocale';

interface ParticipantStatusProps {
  participants: Participant[];
  localParticipantId: string;
}

export const ParticipantStatus: React.FC<ParticipantStatusProps> = ({
  participants,
  localParticipantId
}) => {
  const { t } = useLocale();
  const [now, setNow] = useState(Date.now());

  // Update time every second for accurate elapsed time display
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Filter out local participant and sort: focusing first, then resting, then idle
  const otherParticipants = participants
    .filter(p => p.id !== localParticipantId)
    .sort((a, b) => {
      // Focusing participants first
      if (a.isFocusing && !b.isFocusing) return -1;
      if (!a.isFocusing && b.isFocusing) return 1;

      // Then resting participants
      const aResting = a.unlockEndTime && a.unlockEndTime > now;
      const bResting = b.unlockEndTime && b.unlockEndTime > now;
      if (aResting && !bResting) return -1;
      if (!aResting && bResting) return 1;

      // Then by name
      return a.name.localeCompare(b.name);
    });

  if (otherParticipants.length === 0) {
    return null;
  }

  const formatDuration = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <div className="w-full space-y-2">
      {/* Compact list - always visible, matching app's minimalist style */}
      {otherParticipants.map((participant) => {
        const isFocusing = participant.isFocusing && participant.focusStartTime;
        const isResting = participant.unlockEndTime && participant.unlockEndTime > now;

        let statusLabel = t.focusRooms?.idle || 'Idle';
        let statusColor = 'text-zinc-700';
        let StatusIcon = null;

        if (isFocusing && participant.focusStartTime) {
          const elapsed = now - participant.focusStartTime;
          statusLabel = formatDuration(elapsed);
          statusColor = 'text-green-400';
          StatusIcon = Zap;
        } else if (isResting && participant.unlockEndTime) {
          const remaining = participant.unlockEndTime - now;
          statusLabel = formatDuration(remaining);
          statusColor = 'text-orange-500';
          StatusIcon = Coffee;
        }

        return (
          <motion.div
            key={participant.id}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center justify-between py-2"
          >
            <div className="flex items-center gap-3">
              {/* Minimalist avatar */}
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-light border ${
                isFocusing
                  ? 'border-green-500/30 bg-green-500/10 text-green-400'
                  : isResting
                  ? 'border-orange-500/30 bg-orange-500/10 text-orange-500'
                  : 'border-zinc-800 bg-zinc-900/50 text-zinc-600'
              }`}>
                {participant.name.charAt(0).toUpperCase()}
              </div>

              {/* Name - minimal */}
              <span className="text-sm font-light text-zinc-400">
                {participant.name}
              </span>
            </div>

            {/* Status - compact and minimal */}
            <div className="flex items-center gap-2">
              {StatusIcon && (
                <StatusIcon className={`w-3.5 h-3.5 ${statusColor}`} strokeWidth={1.5} />
              )}
              <span className={`text-xs font-mono font-light tabular-nums ${statusColor}`}>
                {statusLabel}
              </span>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
};
