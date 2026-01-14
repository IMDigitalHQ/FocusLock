import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '../../store';
import { useLocale } from '../../hooks/useLocale';
import {
  generateCalendarMonth,
  getFirstDayOfMonth,
  getWeekDayNames,
  getMonthNames,
  formatMinutes,
  CalendarDayData,
} from '../../lib/calendarAnalytics';
import { ActivityRing } from './ActivityRing';

export const ActivityCalendar = () => {
  const { t } = useLocale();
  const { sessions, dailyFocusGoalMinutes, userTimezone } = useStore();
  const { locale } = useLocale();

  const [currentDate, setCurrentDate] = useState(new Date());
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const calendarData = useMemo(() => {
    return generateCalendarMonth(year, month, sessions, dailyFocusGoalMinutes, userTimezone);
  }, [year, month, sessions, dailyFocusGoalMinutes, userTimezone]);

  const weekDayNames = getWeekDayNames(locale);
  const monthNames = getMonthNames(locale);
  const firstDayOfMonth = getFirstDayOfMonth(year, month);

  // Create array of empty cells for days before the first day of month
  const emptyDays = Array.from({ length: firstDayOfMonth }, (_, i) => i);

  const goToPreviousMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const goToNextMonth = () => {
    const now = new Date();
    // Prevent going beyond current month
    if (year === now.getFullYear() && month === now.getMonth()) {
      return;
    }
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const goToCurrentMonth = () => {
    setCurrentDate(new Date());
  };

  const isCurrentMonth = () => {
    const now = new Date();
    return year === now.getFullYear() && month === now.getMonth();
  };

  return (
    <div className="max-w-md mx-auto w-full space-y-8">
      {/* Month stats - Moved to top for better hierarchy */}
      <div className="grid grid-cols-3 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-zinc-900 rounded-2xl border border-zinc-800 p-5"
        >
          <div className="text-3xl font-light text-zinc-50 font-mono mb-1">
            {formatMinutes(calendarData.totalMinutes)}
          </div>
          <div className="text-sm text-zinc-500 font-light">
            {t.calendar?.totalFocused || 'Total focused'}
          </div>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="bg-zinc-900 rounded-2xl border border-zinc-800 p-5"
        >
          <div className="text-3xl font-light text-zinc-50 font-mono mb-1">
            {Math.round(calendarData.averagePercentage)}%
          </div>
          <div className="text-sm text-zinc-500 font-light">
            {t.calendar?.goalCompletion || 'Goal completion'}
          </div>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-zinc-900 rounded-2xl border border-zinc-800 p-5"
        >
          <div className="text-3xl font-light text-zinc-50 font-mono mb-1">
            {calendarData.daysCompleted}<span className="text-zinc-600">/{calendarData.days.length}</span>
          </div>
          <div className="text-sm text-zinc-500 font-light">
            {t.calendar?.daysCompleted || 'days completed'}
          </div>
        </motion.div>
      </div>

      {/* Calendar card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
        className="bg-zinc-900 rounded-3xl border border-zinc-800 p-6 space-y-6"
      >
        {/* Header with navigation */}
        <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
          <div>
            <h2 className="text-2xl font-light text-zinc-50 tracking-tight">
              {monthNames[month]} {year}
            </h2>
            <p className="text-xs text-zinc-600 mt-1 font-light">
              {calendarData.daysCompleted} {t.calendar?.daysCompleted || 'days completed'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goToPreviousMonth}
              className="p-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 transition-all duration-300 border border-zinc-700"
              aria-label={t.calendar?.previousMonth || 'Previous month'}
            >
              <ChevronLeft className="w-5 h-5 text-zinc-400" />
            </button>
            {!isCurrentMonth() && (
              <motion.button
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                type="button"
                onClick={goToCurrentMonth}
                className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 transition-all duration-300 text-sm text-zinc-400 border border-zinc-700 font-light"
              >
                {t.calendar?.today || 'Today'}
              </motion.button>
            )}
            <button
              type="button"
              onClick={goToNextMonth}
              disabled={isCurrentMonth()}
              className={`p-2.5 rounded-xl transition-all duration-300 border border-zinc-700 ${
                isCurrentMonth()
                  ? 'bg-zinc-800 opacity-20 cursor-not-allowed'
                  : 'bg-zinc-800 hover:bg-zinc-700'
              }`}
              aria-label={t.calendar?.nextMonth || 'Next month'}
            >
              <ChevronRight className="w-5 h-5 text-zinc-400" />
            </button>
          </div>
        </div>

        {/* Week day headers */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2 md:gap-3">
          {weekDayNames.map((day, index) => (
            <div
              key={index}
              className="text-center text-xs font-medium text-zinc-600 py-2 uppercase tracking-wider"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar grid */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`${year}-${month}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="grid grid-cols-7 gap-1 sm:gap-2 md:gap-3"
          >
            {/* Empty cells before first day */}
            {emptyDays.map((i) => (
              <div key={`empty-${i}`} className="aspect-square" />
            ))}

            {/* Day cells */}
            {calendarData.days.map((dayData, index) => (
              <DayCell dayData={dayData} dayNumber={index + 1} key={dayData.date} />
            ))}
          </motion.div>
        </AnimatePresence>

      </motion.div>
    </div>
  );
};

interface DayCellProps {
  dayData: CalendarDayData;
  dayNumber: number;
}

const DayCell: React.FC<DayCellProps> = ({ dayData, dayNumber }) => {
  const { t } = useLocale();
  const [showTooltip, setShowTooltip] = useState(false);

  const hasActivity = dayData.totalMinutes > 0;
  const isFuture = new Date(dayData.date) > new Date();

  return (
    <div className="relative aspect-square flex flex-col items-center pt-0.5 sm:pt-1">
      {/* Day number - only highlighted for today */}
      <div className={`flex items-center justify-center flex-shrink-0 mb-0.5 sm:mb-1 ${
        dayData.isToday
          ? 'w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-white dark:bg-white text-zinc-900'
          : ''
      }`}>
        <span className={`text-xs font-medium tabular-nums ${
          dayData.isToday ? '' : 'text-zinc-600'
        }`}>
          {dayNumber}
        </span>
      </div>

      {/* Activity ring container - separate from number */}
      <motion.div
        className={`flex-1 flex items-center justify-center transition-all duration-300 ${
          hasActivity
            ? 'cursor-pointer'
            : isFuture
            ? 'opacity-20'
            : 'opacity-40'
        }`}
        onMouseEnter={() => hasActivity && setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
        whileHover={hasActivity ? { scale: 1.08 } : {}}
        whileTap={hasActivity ? { scale: 0.98 } : {}}
      >
        <ActivityRing percentage={dayData.percentage} size={32} responsiveSize={{ sm: 40, md: 45 }} />

        {/* Tooltip - responsive positioning */}
        {showTooltip && hasActivity && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.2 }}
            className="absolute top-full left-1/2 transform -translate-x-1/2 mt-3 z-20 bg-zinc-800 border border-zinc-700 rounded-2xl p-4 shadow-2xl backdrop-blur-sm min-w-max"
            style={{
              maxWidth: 'calc(100vw - 32px)',
            }}
          >
            <div className="text-xs text-zinc-500 mb-2 font-light whitespace-nowrap">{dayData.date}</div>
            <div className="text-base font-light text-zinc-50 mb-2">
              <span className="font-mono">{formatMinutes(dayData.totalMinutes)}</span>
              {' '}
              <span className="text-zinc-600">
                / {formatMinutes(dayData.goalMinutes)}
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-zinc-500">
              <div className="whitespace-nowrap">
                <span className="font-mono">{dayData.sessionsCount}</span> {t.calendar?.sessions || 'sessions'}
              </div>
              <div className="w-1 h-1 rounded-full bg-zinc-700 flex-shrink-0" />
              <div className="whitespace-nowrap">
                <span className="font-mono">{Math.round(dayData.percentage)}%</span> {t.calendar?.complete || 'complete'}
              </div>
            </div>
            {/* Arrow */}
            <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-b-[6px] border-b-zinc-800" />
          </motion.div>
        )}
      </motion.div>
    </div>
  );
};
