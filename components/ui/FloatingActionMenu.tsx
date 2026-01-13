import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Plus, Sparkles, Bell, Users, X, LayoutGrid } from 'lucide-react';

interface FloatingActionMenuProps {
    onStartFocus: () => void;
    onAddTask: () => void;
    onVoiceAssistant: () => void;
    onNotifications: () => void;
    onFocusRoom: () => void;
    isInCooldown?: boolean;
    hasNotifications?: boolean;
    voiceSupported?: boolean;
    isRoomHost?: boolean;
    isInFocusRoom?: boolean;
    waitingForHost?: boolean;
    canStartFocus?: boolean;
    startTogetherLabel?: string;
    waitingLabel?: string;
    startFocusLabel?: string;
    cooldownLabel?: string;
    noTasksLabel?: string;
    addTaskLabel?: string;
    voiceLabel?: string;
    alertsLabel?: string;
    roomLabel?: string;
    menuLabel?: string;
    closeLabel?: string;
}

export const FloatingActionMenu: React.FC<FloatingActionMenuProps> = ({
    onStartFocus,
    onAddTask,
    onVoiceAssistant,
    onNotifications,
    onFocusRoom,
    isInCooldown = false,
    hasNotifications = false,
    voiceSupported = true,
    isRoomHost = false,
    isInFocusRoom = false,
    waitingForHost = false,
    canStartFocus = true,
    startTogetherLabel = 'Start Together',
    waitingLabel = 'Waiting...',
    startFocusLabel = 'Start Focus',
    cooldownLabel = 'Resting...',
    noTasksLabel = 'Add a task first',
    addTaskLabel = 'Task',
    voiceLabel = 'Voice',
    alertsLabel = 'Alerts',
    roomLabel = 'Room',
    menuLabel = 'Menu',
    closeLabel = 'Close',
}) => {
    const [isExpanded, setIsExpanded] = useState(false);

    // Determine if start focus is disabled
    const isStartDisabled = isInCooldown || waitingForHost || !canStartFocus;

    // Get start focus button text
    const getStartButtonLabel = () => {
        if (isInCooldown) return cooldownLabel;
        if (waitingForHost) return waitingLabel;
        if (!canStartFocus) return noTasksLabel;
        if (isInFocusRoom && isRoomHost) return startTogetherLabel;
        return startFocusLabel;
    };

    const handleStartFocus = () => {
        if (!isStartDisabled) {
            setIsExpanded(false);
            onStartFocus();
        }
    };

    return (
        <>
            {/* Backdrop when expanded */}
            <AnimatePresence>
                {isExpanded && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
                        onClick={() => setIsExpanded(false)}
                    />
                )}
            </AnimatePresence>

            {/* Main container - stacked vertically */}
            <div className="flex flex-col items-center gap-4 z-50">
                {/* Expanded content - appears above toggle */}
                <AnimatePresence>
                    {isExpanded && (
                        <motion.div
                            initial={{ opacity: 0, y: 30, scale: 0.9 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 30, scale: 0.9 }}
                            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                            className="flex flex-col items-center gap-4"
                        >
                            {/* Horizontal Action Buttons */}
                            <div className="flex items-center gap-2 bg-zinc-900/95 backdrop-blur-xl rounded-2xl px-3 py-2 border border-zinc-800/50 shadow-2xl">
                                {/* Task */}
                                <button
                                    onClick={() => { setIsExpanded(false); onAddTask(); }}
                                    className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-zinc-800 transition-colors"
                                >
                                    <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-300 hover:bg-zinc-700 transition-colors">
                                        <Plus size={22} />
                                    </div>
                                    <span className="text-[10px] text-zinc-500 uppercase tracking-wide font-medium">{addTaskLabel}</span>
                                </button>

                                {/* Voice */}
                                {voiceSupported && (
                                    <button
                                        onClick={() => { setIsExpanded(false); onVoiceAssistant(); }}
                                        className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-zinc-800 transition-colors"
                                    >
                                        <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-300 hover:bg-zinc-700 transition-colors">
                                            <Sparkles size={22} />
                                        </div>
                                        <span className="text-[10px] text-zinc-500 uppercase tracking-wide font-medium">{voiceLabel}</span>
                                    </button>
                                )}

                                {/* Main Start Focus Button - In the middle, bigger */}
                                <button
                                    type="button"
                                    onClick={handleStartFocus}
                                    disabled={isStartDisabled}
                                    className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-zinc-800 transition-colors"
                                >
                                    <motion.div
                                        className={`w-16 h-16 rounded-full flex items-center justify-center transition-all shadow-lg ${isStartDisabled
                                                ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                                                : 'bg-white text-zinc-900 shadow-[0_0_30px_-5px_rgba(255,255,255,0.4)]'
                                            }`}
                                        whileHover={isStartDisabled ? {} : { scale: 1.1 }}
                                        whileTap={isStartDisabled ? {} : { scale: 0.95 }}
                                    >
                                        <Play size={28} className={isStartDisabled ? '' : 'fill-current'} />
                                    </motion.div>
                                    <span className="text-[10px] text-zinc-500 uppercase tracking-wide font-medium">
                                        {getStartButtonLabel().length > 12 ? 'Start' : getStartButtonLabel()}
                                    </span>
                                </button>

                                {/* Alerts */}
                                <button
                                    type="button"
                                    onClick={() => { setIsExpanded(false); onNotifications(); }}
                                    className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-zinc-800 transition-colors"
                                >
                                    <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-300 hover:bg-zinc-700 transition-colors relative">
                                        <Bell size={22} />
                                        {hasNotifications && (
                                            <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-orange-500 rounded-full border-2 border-zinc-900" />
                                        )}
                                    </div>
                                    <span className="text-[10px] text-zinc-500 uppercase tracking-wide font-medium">{alertsLabel}</span>
                                </button>

                                {/* Room */}
                                <button
                                    type="button"
                                    onClick={() => { setIsExpanded(false); onFocusRoom(); }}
                                    className="flex flex-col items-center gap-1 p-2 rounded-xl hover:bg-zinc-800 transition-colors"
                                >
                                    <div className="w-12 h-12 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-300 hover:bg-zinc-700 transition-colors">
                                        <Users size={22} />
                                    </div>
                                    <span className="text-[10px] text-zinc-500 uppercase tracking-wide font-medium">{roomLabel}</span>
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Toggle Button - Always at bottom */}
                <div className="flex flex-col items-center gap-1">
                    <motion.button
                        onClick={() => setIsExpanded(!isExpanded)}
                        className={`w-14 h-14 rounded-full flex items-center justify-center shadow-xl transition-all ${isExpanded
                                ? 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                                : 'bg-white text-zinc-900 shadow-[0_0_30px_-5px_rgba(255,255,255,0.3)]'
                            }`}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                    >
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={isExpanded ? 'close' : 'menu'}
                                initial={{ opacity: 0, rotate: -90 }}
                                animate={{ opacity: 1, rotate: 0 }}
                                exit={{ opacity: 0, rotate: 90 }}
                                transition={{ duration: 0.15 }}
                            >
                                {isExpanded ? <X size={24} /> : <LayoutGrid size={24} />}
                            </motion.div>
                        </AnimatePresence>
                    </motion.button>
                    <span className="text-xs text-zinc-500 font-medium">
                        {isExpanded ? closeLabel : menuLabel}
                    </span>
                </div>
            </div>
        </>
    );
};

export default FloatingActionMenu;
