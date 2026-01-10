import React, { useEffect, useState } from 'react';
import { useStore } from '../../store';
import { Button } from '../ui/Button';
import { Coffee, PlayCircle, Plus, PictureInPicture2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocale } from '../../hooks/useLocale';
import { usePictureInPicture } from '../../hooks/usePictureInPicture';
import { ThoughtDumpList } from '../ui/ThoughtDumpList';

const UnlockScreen: React.FC = () => {
  const { unlockEndTime, startFocus, tasks, exitToDashboard, lastFocusDuration, thoughtDumps } = useStore();
  const { t } = useLocale();
  const [timeLeft, setTimeLeft] = useState(0);

  // Picture-in-Picture
  const pip = usePictureInPicture();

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

  const formatTime = (ms: number) => {
    const min = Math.floor(ms / 60000);
    const sec = Math.floor((ms % 60000) / 1000);
    return `${min}:${sec.toString().padStart(2, '0')}`;
  };

  const hasMoreTasks = tasks.filter(t => !t.completedAt).length > 0;
  const focusMinutes = lastFocusDuration ? Math.floor(lastFocusDuration / 60000) : 0;
  const totalSeconds = Math.floor(timeLeft / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  const unreviewedThoughts = thoughtDumps.filter(t => !t.reviewed);

  return (
    <div className="h-full flex flex-col items-center justify-center p-6 bg-zinc-50 text-zinc-900">
      <div className="flex-1 flex flex-col items-center justify-center max-w-md w-full space-y-8">
        {/* Icon */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="w-24 h-24 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 relative"
        >
          <Coffee size={48} />
          {/* PiP Button */}
          {pip.isSupported && (
            <button
              onClick={() => pip.isOpen ? pip.close() : pip.open(null)}
              className={`absolute -top-1 -right-1 w-8 h-8 rounded-full flex items-center justify-center transition-colors shadow-md ${pip.isOpen ? 'bg-emerald-600 text-white' : 'bg-white text-zinc-600 hover:bg-zinc-100'}`}
              aria-label={pip.isOpen ? t?.pip?.closePip : t?.pip?.openPip}
              title={pip.isOpen ? t?.pip?.closePip : t?.pip?.openPip}
            >
              <PictureInPicture2 className="w-4 h-4" strokeWidth={2} />
            </button>
          )}
        </motion.div>

        {/* Title */}
        <div className="text-center space-y-2">
          <h2 className="text-3xl font-light text-zinc-900">{t.unlockScreen.breakTime}</h2>
          <p className="text-zinc-500 text-sm max-w-xs mx-auto leading-relaxed">
            {t.unlockScreen.breakMessage}
          </p>
        </div>

        {/* Stats */}
        <div className="flex items-center justify-center gap-6 text-sm text-zinc-500">
          <div className="flex flex-col items-center">
            <span className="font-mono font-medium text-zinc-900 text-2xl">{focusMinutes}m</span>
            <span className="text-[10px] uppercase tracking-wide text-zinc-400">{t.unlockScreen.focused}</span>
          </div>
          <div className="h-12 w-[1px] bg-zinc-300"></div>
          <div className="flex flex-col items-center">
            <span className="font-mono font-medium text-zinc-900 text-2xl">{Math.floor(focusMinutes * 0.3)}m</span>
            <span className="text-[10px] uppercase tracking-wide text-zinc-400">{t.unlockScreen.earned}</span>
          </div>
        </div>

        {/* Countdown Display */}
        <div className="relative w-full max-w-xs">
          <div className="bg-white border-2 border-zinc-200 rounded-3xl p-8 text-center shadow-sm">
            <div className="text-xs uppercase tracking-widest text-zinc-400 mb-3 font-mono">
              {t.unlockScreen.timeRemaining}
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={`${minutes}:${seconds}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3 }}
                className="font-mono text-6xl font-light text-zinc-900 tabular-nums"
              >
                {minutes}:{seconds.toString().padStart(2, '0')}
              </motion.div>
            </AnimatePresence>

            {timeLeft < 60000 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-xs text-amber-600 mt-3 font-medium"
              >
                {t.unlockScreen.breakEndingSoon}
              </motion.div>
            )}
          </div>
        </div>

        {/* Info Message */}
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-center">
          <p className="text-xs text-amber-800 leading-relaxed">
            {t.unlockScreen.stayInApp}
          </p>
        </div>
      </div>

      {/* Captured Thoughts Review */}
      {unreviewedThoughts.length > 0 && (
        <div className="w-full">
          <ThoughtDumpList thoughts={unreviewedThoughts} />
        </div>
      )}

      {/* Bottom Actions */}
      <div className="w-full max-w-md space-y-3">
        {hasMoreTasks ? (
          <Button fullWidth onClick={startFocus} className="bg-zinc-900 text-white hover:bg-zinc-800">
            <PlayCircle className="w-4 h-4 mr-2" />
            {t.unlockScreen.startNextTaskEarly}
          </Button>
        ) : (
          <button
            type="button"
            onClick={exitToDashboard}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-zinc-200 text-zinc-500 hover:text-zinc-900 hover:border-zinc-400 hover:bg-zinc-100 transition-all text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            {t.unlockScreen.addMoreTasks}
          </button>
        )}
      </div>
    </div >
  );
};

export default UnlockScreen;