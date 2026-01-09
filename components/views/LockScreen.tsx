import React, { useState, useEffect } from 'react';
import { useStore } from '../../store';
import { HoldButton } from '../ui/HoldButton';
import { Lock, Zap, CheckCircle2, Unlock, AlertCircle, Layers, Shield } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLocale } from '../../hooks/useLocale';
import { requestFullscreen, exitFullscreen } from '../../lib/deviceIntegration';
import { getStrictnessConfig } from '../../lib/strictness';

const LockScreen: React.FC = () => {
  const {
    tasks,
    sessions,
    currentSessionId,
    focusIntegrityLevel,
    completeTask,
    enterEmergency,
    exitToDashboard
  } = useStore();
  const { t } = useLocale();

  // Find the first incomplete task to focus on
  const activeTask = tasks.find(t => !t.completedAt);
  const currentSession = sessions.find(s => s.id === currentSessionId);
  const [elapsedMs, setElapsedMs] = useState(0);

  // Get strictness configuration
  const strictnessConfig = getStrictnessConfig(focusIntegrityLevel, t);

  useEffect(() => {
    if (!currentSession) return;

    // Update ticker
    const update = () => setElapsedMs(Date.now() - currentSession.startTime);
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [currentSession]);

  // Auto-request fullscreen when LockScreen mounts
  useEffect(() => {
    // Request fullscreen when entering lock screen
    requestFullscreen().catch(err => {
      console.warn('[LockScreen] Fullscreen denied:', err);
    });

    // Cleanup: exit fullscreen when unmounting (leaving lock screen)
    return () => {
      exitFullscreen().catch(console.error);
    };
  }, []);

  // If no tasks available, auto-exit to dashboard after showing message briefly
  useEffect(() => {
    if (!activeTask) {
      const timer = setTimeout(() => {
        exitToDashboard();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [activeTask, exitToDashboard]);

  if (!activeTask) {
    return (
        <div className="h-full flex flex-col justify-between p-6 max-w-md mx-auto relative bg-zinc-950 text-zinc-50">
          {/* Ambient Background */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-zinc-800/20 via-zinc-950/80 to-zinc-950 pointer-events-none" />

          {/* Header */}
          <div className="pt-4 z-10 flex justify-center">
            <div className="flex items-center gap-2 text-zinc-600 text-xs uppercase tracking-widest font-mono">
              <span className="w-2 h-2 rounded-full bg-zinc-700" />
              {t.lockScreen.sessionStatus}
            </div>
          </div>

          {/* Center */}
          <div className="flex-1 flex flex-col justify-center items-center z-10 text-center">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5 }}
              className="mb-6 relative"
            >
              <div className="absolute inset-0 bg-zinc-800/20 blur-xl rounded-full" />
              <Layers size={48} className="text-zinc-500 relative z-10" strokeWidth={1} />
            </motion.div>

            <h2 className="text-3xl font-light text-zinc-100 mb-3 tracking-tight">{t.lockScreen.allTasksComplete}</h2>
            <p className="text-zinc-500 text-sm max-w-[260px] leading-relaxed font-light">
              {t.lockScreen.allTasksCompleteMessage}
            </p>
          </div>

          {/* Auto-exit message */}
          <div className="z-10 w-full pb-4 flex justify-center">
            <motion.div
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 1.5, repeat: Infinity }}
              className="text-xs text-zinc-700 uppercase tracking-widest font-mono"
            >
              {t.lockScreen.redirecting}
            </motion.div>
          </div>
        </div>
    );
  }

  // Time formatting
  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  // --- Logic Constants (based on strictness level) ---
  const THRESHOLD_MS = strictnessConfig.minFocusMinutes * 60 * 1000;
  const taskDurationMs = activeTask.durationMinutes * 60 * 1000;

  // Determine if this is a "Short Task" (No reward possible by design intent)
  const isShortTask = taskDurationMs < THRESHOLD_MS;

  // --- Dynamic Timeline Logic (Only used if !isShortTask) ---
  const maxScaleMs = Math.max(taskDurationMs, THRESHOLD_MS);
  const progressPercent = Math.min((elapsedMs / maxScaleMs) * 100, 100);
  const taskMarkerPercent = (taskDurationMs / maxScaleMs) * 100;
  const thresholdMarkerPercent = (THRESHOLD_MS / maxScaleMs) * 100;

  // Status flags
  const passedThreshold = elapsedMs >= THRESHOLD_MS;
  const passedTaskDuration = elapsedMs >= taskDurationMs;

  return (
    <div className="h-full flex flex-col justify-between p-6 max-w-md mx-auto relative bg-zinc-950">
      {/* Top Status */}
      <div className="flex justify-between items-center pt-4 z-10">
        <div className="flex items-center gap-2 text-zinc-500 text-xs uppercase tracking-widest font-mono">
            {!isShortTask && (
                <motion.div
                    animate={{ opacity: [1, 0.5, 1] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className={`w-2 h-2 rounded-full shadow-[0_0_10px_rgba(255,255,255,0.3)] ${passedThreshold ? 'bg-zinc-100' : 'bg-zinc-600'}`}
                />
            )}
            {isShortTask ? (
                <span className="text-zinc-600">{t.lockScreen.quickTask}</span>
            ) : (
                passedThreshold ? t.lockScreen.breakTimeEarned : t.lockScreen.focusModeActive
            )}
        </div>
        <Lock className="w-4 h-4 text-zinc-700" />
      </div>

      {/* Center Content */}
      <div className="flex-1 flex flex-col justify-center items-center z-10 w-full space-y-12">

        {/* Digital Clock */}
        <div className="flex flex-col items-center">
            <div className="text-7xl font-light font-mono text-zinc-100 tracking-tighter tabular-nums">
                {formatTime(elapsedMs)}
            </div>
            <h2 className="text-lg text-zinc-500 font-light mt-4 text-center max-w-[80%]">
                {activeTask.title}
            </h2>
        </div>

        {/* Simple Status Indicator */}
        <div className="flex flex-col items-center gap-3">
            {!isShortTask ? (
                // Show status based on threshold
                passedThreshold ? (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="flex items-center gap-2 text-zinc-400 text-sm"
                    >
                        <Zap size={16} className="text-zinc-100" />
                        <span>{t.lockScreen.earningBreakTime}</span>
                    </motion.div>
                ) : (
                    <div className="flex items-center gap-2 text-zinc-600 text-sm">
                        <Clock size={16} />
                        <span>{strictnessConfig.minFocusMinutes} min voor pauze</span>
                    </div>
                )
            ) : (
                // Short task indicator
                <div className="flex items-center gap-2 text-zinc-600 text-sm">
                    <AlertCircle size={16} />
                    <span>{strictnessConfig.minFocusMinutes} min nodig voor pauze</span>
                </div>
            )}
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="z-10 w-full space-y-4">
        {/* Only show 'Reward Active' text if we are NOT in a short task scenario */}
        {!isShortTask && passedThreshold && (
             <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center justify-center gap-2 text-zinc-500 text-xs mb-2"
             >
                <Zap size={12} className="text-zinc-100" />
                <span>{t.lockScreen.earningBreakTime}</span>
             </motion.div>
        )}

        {/* Adjust button styling based on 'short task' status to lower importance */}
        <HoldButton
          label={passedTaskDuration ? t.lockScreen.completeTask : t.lockScreen.finishEarly}
          onComplete={() => completeTask(activeTask.id)}
          className={passedTaskDuration ? "shadow-2xl shadow-zinc-900 border-zinc-700" : "opacity-80"}
        />

        <button
          type="button"
          onClick={enterEmergency}
          className="w-full text-center py-4 text-zinc-700 text-xs uppercase tracking-widest hover:text-zinc-500 transition-colors"
        >
          {t.lockScreen.emergencyExit}
        </button>
      </div>
    </div>
  );
};

export default LockScreen;