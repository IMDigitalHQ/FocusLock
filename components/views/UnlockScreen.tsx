import React, { useEffect, useState } from 'react';
import { useStore } from '../../store';
import { Button } from '../ui/Button';
import { Coffee, PlayCircle, Plus, PictureInPicture2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLocale } from '../../hooks/useLocale';
import { usePictureInPicture } from '../../hooks/usePictureInPicture';
import { ThoughtDumpList } from '../ui/ThoughtDumpList';
import { requestWakeLock, releaseWakeLock } from '../../lib/deviceIntegration';

const UnlockScreen: React.FC = () => {
  const { unlockEndTime, startFocus, tasks, exitToDashboard, lastFocusDuration, thoughtDumps, wakeLockEnabled } = useStore();
  const { t } = useLocale();
  const [timeLeft, setTimeLeft] = useState(0);

  // Picture-in-Picture
  const pip = usePictureInPicture();

  // WakeLock management
  useEffect(() => {
    if (wakeLockEnabled) {
      requestWakeLock();
    }
    return () => {
      if (wakeLockEnabled) {
        releaseWakeLock();
      }
    };
  }, [wakeLockEnabled]);

  useEffect(() => {
    const update = () => {
      if (unlockEndTime) {
        const remaining = Math.max(0, unlockEndTime - Date.now());
        setTimeLeft(remaining);

        // Update PiP window if open
        if (pip.isOpen) {
          const min = Math.floor(remaining / 60000);
          const sec = Math.floor((remaining % 60000) / 1000);
          const timeStr = `${min}:${sec.toString().padStart(2, '0')}`;
          pip.updateContent(timeStr, t?.unlockScreen?.breakTime || 'Break Time', true);
        }
      }
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [unlockEndTime, pip.isOpen, pip.updateContent, t]);

  const hasMoreTasks = tasks.filter(t => !t.completedAt).length > 0;
  const focusMinutes = lastFocusDuration ? Math.floor(lastFocusDuration / 60000) : 0;
  const totalSeconds = Math.floor(timeLeft / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  const unreviewedThoughts = thoughtDumps.filter(t => !t.reviewed);

  return (
    <div className="h-full flex flex-col justify-between p-6 max-w-md mx-auto relative isolate bg-zinc-950 text-zinc-50">
      {/* Ambient Background */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-emerald-900/10 via-zinc-950/80 to-zinc-950 pointer-events-none" />

      {/* Header */}
      <div className="pt-4 z-10 flex justify-between items-center">
        <div className="flex items-center gap-2 text-emerald-500/70 text-xs uppercase tracking-widest font-mono">
          <motion.div
            animate={{ opacity: [1, 0.5, 1] }}
            transition={{ duration: 2, repeat: Infinity }}
            className="w-2 h-2 rounded-full bg-emerald-500"
          />
          {t.unlockScreen.breakTime}
        </div>

        {/* PiP Button */}
        {pip.isSupported && (
          <button
            type="button"
            onClick={() => pip.isOpen ? pip.close() : pip.open(null)}
            className={`transition-colors ${pip.isOpen ? 'text-emerald-500' : 'text-zinc-700 hover:text-zinc-500'}`}
            aria-label={pip.isOpen ? t?.pip?.closePip : t?.pip?.openPip}
            title={pip.isOpen ? t?.pip?.closePip : t?.pip?.openPip}
          >
            <PictureInPicture2 className="w-4 h-4" strokeWidth={1.5} />
          </button>
        )}
      </div>

      {/* Center Content */}
      <div className="flex-1 flex flex-col justify-center items-center z-10 w-full space-y-8">
        {/* Icon */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="relative"
        >
          <div className="absolute inset-0 bg-emerald-500/20 blur-xl rounded-full" />
          <div className="w-20 h-20 bg-zinc-900 border border-zinc-800 rounded-full flex items-center justify-center text-emerald-500 relative z-10">
            <Coffee size={36} strokeWidth={1.5} />
          </div>
        </motion.div>

        {/* Stats */}
        <div className="flex items-center justify-center gap-8 text-sm">
          <div className="flex flex-col items-center">
            <span className="font-mono font-light text-zinc-100 text-3xl tabular-nums">{focusMinutes}</span>
            <span className="text-[10px] uppercase tracking-widest text-zinc-600 mt-1">{t.unlockScreen.focused}</span>
          </div>
          <div className="h-12 w-[1px] bg-zinc-800"></div>
          <div className="flex flex-col items-center">
            <span className="font-mono font-light text-emerald-500 text-3xl tabular-nums">{Math.floor(focusMinutes * 0.3)}</span>
            <span className="text-[10px] uppercase tracking-widest text-zinc-600 mt-1">{t.unlockScreen.earned}</span>
          </div>
        </div>

        {/* Countdown Display - No flicker animation */}
        <div className="relative w-full max-w-xs">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 text-center">
            <div className="text-xs uppercase tracking-widest text-zinc-600 mb-4 font-mono">
              {t.unlockScreen.timeRemaining}
            </div>
            {/* Simple time display without AnimatePresence to prevent flickering */}
            <div className="font-mono text-7xl font-light text-zinc-100 tabular-nums">
              {minutes}:{seconds.toString().padStart(2, '0')}
            </div>

            {timeLeft < 60000 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-xs text-amber-500 mt-4 font-medium"
              >
                {t.unlockScreen.breakEndingSoon}
              </motion.div>
            )}
          </div>
        </div>

        {/* Info Message */}
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-4 text-center max-w-xs">
          <p className="text-xs text-zinc-500 leading-relaxed">
            {t.unlockScreen.breakMessage}
          </p>
        </div>
      </div>

      {/* Captured Thoughts Review */}
      {unreviewedThoughts.length > 0 && (
        <div className="w-full z-10 mb-4">
          <ThoughtDumpList thoughts={unreviewedThoughts} />
        </div>
      )}

      {/* Bottom Actions */}
      <div className="w-full space-y-3 z-10">
        {hasMoreTasks ? (
          <Button
            fullWidth
            onClick={startFocus}
            className="bg-zinc-100 text-zinc-900 hover:bg-white border border-zinc-800"
          >
            <PlayCircle className="w-4 h-4 mr-2" />
            {t.unlockScreen.startNextTaskEarly}
          </Button>
        ) : (
          <button
            type="button"
            onClick={exitToDashboard}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-zinc-800 text-zinc-500 hover:text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900 transition-all text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            {t.unlockScreen.addMoreTasks}
          </button>
        )}
      </div>
    </div>
  );
};

export default UnlockScreen;
