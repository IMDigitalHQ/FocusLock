import React from 'react';
import { ArrowLeft } from 'lucide-react';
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
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 overflow-y-auto"
      style={{ backgroundColor: 'var(--bg-primary)' }}
    >
      <div className="min-h-full flex flex-col p-5 max-w-md mx-auto w-full">
        {/* Header */}
        <header className="flex items-center gap-4 mb-6 pt-2">
          <button
            type="button"
            onClick={onBack}
            className="w-10 h-10 flex items-center justify-center rounded-full transition-all"
            style={{
              backgroundColor: 'var(--bg-secondary)',
              border: '1px solid var(--border-secondary)'
            }}
            aria-label="Back"
          >
            <ArrowLeft size={18} style={{ color: 'var(--text-secondary)' }} />
          </button>
          <div>
            <h1 className="text-xl font-medium" style={{ color: 'var(--text-primary)' }}>
              {t.calendar?.title || 'Calendar'}
            </h1>
            <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
              {t.calendar?.goalLabel || 'Daily Goal:'} {dailyFocusGoalMinutes}{t.common?.minutes || 'min'}
            </p>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 pb-8">
          <ActivityCalendar />
        </div>
      </div>
    </motion.div>
  );
};
