import React from 'react';
import { ArrowLeft, Calendar as CalendarIcon } from 'lucide-react';
import { motion } from 'framer-motion';
import { useStore } from '../../store';
import { useLocale } from '../../hooks/useLocale';
import { ActivityCalendar } from '../ui/ActivityCalendar';

interface CalendarViewProps {
  onBack: () => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({ onBack }) => {
  const { t } = useLocale();
  const { dailyFocusGoalMinutes } = useStore();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.4 }}
      className="fixed inset-0 bg-white dark:bg-zinc-950 overflow-y-auto"
    >
      <div className="h-full flex flex-col p-6 max-w-md mx-auto w-full">
        {/* Header */}
        <header className="flex items-center justify-between mb-8 pt-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="w-9 h-9 flex items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-all"
              aria-label={t.common?.back || 'Back'}
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <h1 className="text-2xl font-light tracking-tight text-zinc-900 dark:text-white">
                {t.calendar?.title || 'Calendar'}
              </h1>
              <p className="text-zinc-500 dark:text-zinc-600 text-xs">
                {t.calendar?.goalLabel || 'Daily Goal:'} {dailyFocusGoalMinutes}{t.common?.minutes || 'min'}
              </p>
            </div>
          </div>
        </header>

        {/* Content - Scrollable */}
        <div className="flex-1 pb-8 overflow-y-auto">
          <ActivityCalendar />
        </div>
      </div>
    </motion.div>
  );
};
