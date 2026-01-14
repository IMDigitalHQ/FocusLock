import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Flame, Target, Clock } from 'lucide-react';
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
  const [selectedDay, setSelectedDay] = useState<CalendarDayData | null>(null);
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const calendarData = useMemo(() => {
    return generateCalendarMonth(year, month, sessions, dailyFocusGoalMinutes, userTimezone);
  }, [year, month, sessions, dailyFocusGoalMinutes, userTimezone]);

  const weekDayNames = getWeekDayNames(locale);
  const monthNames = getMonthNames(locale);
  const firstDayOfMonth = getFirstDayOfMonth(year, month);

  const emptyDays = Array.from({ length: firstDayOfMonth }, (_, i) => i);

  const goToPreviousMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
    setSelectedDay(null);
  };

  const goToNextMonth = () => {
    const now = new Date();
    if (year === now.getFullYear() && month === now.getMonth()) {
      return;
    }
    setCurrentDate(new Date(year, month + 1, 1));
    setSelectedDay(null);
  };

  const goToCurrentMonth = () => {
    setCurrentDate(new Date());
    setSelectedDay(null);
  };

  const isCurrentMonth = () => {
    const now = new Date();
    return year === now.getFullYear() && month === now.getMonth();
  };

  return (
    <div className="w-full space-y-5">
      {/* Month Navigation - Clean inline design */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <button
          type="button"
          onClick={goToPreviousMonth}
          className="w-10 h-10 rounded-full flex items-center justify-center transition-colors bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50"
          aria-label={t.calendar?.previousMonth || 'Previous month'}
        >
          <ChevronLeft className="w-5 h-5 text-zinc-600 dark:text-zinc-400" />
        </button>

        <div className="flex items-center gap-3">
          <h2 className="text-xl font-medium text-zinc-900 dark:text-white">
            {monthNames[month]}
          </h2>
          <span className="text-xl font-light text-zinc-500 dark:text-zinc-600">
            {year}
          </span>
          {!isCurrentMonth() && (
            <motion.button
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              type="button"
              onClick={goToCurrentMonth}
              className="ml-2 px-3 py-1.5 rounded-full text-xs font-medium transition-colors bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 text-zinc-600 dark:text-zinc-400"
            >
              {t.calendar?.today || 'Today'}
            </motion.button>
          )}
        </div>

        <button
          type="button"
          onClick={goToNextMonth}
          disabled={isCurrentMonth()}
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 ${
            isCurrentMonth() ? 'opacity-30 cursor-not-allowed' : ''
          }`}
          aria-label={t.calendar?.nextMonth || 'Next month'}
        >
          <ChevronRight className="w-5 h-5 text-zinc-600 dark:text-zinc-400" />
        </button>
      </motion.div>

      {/* Calendar Grid */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="rounded-2xl p-4 bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50"
      >
        {/* Week day headers */}
        <div className="grid grid-cols-7 mb-2">
          {weekDayNames.map((day, index) => (
            <div
              key={index}
              className="text-center text-[11px] font-medium py-2 uppercase tracking-wide text-zinc-500 dark:text-zinc-600"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar days */}
        <AnimatePresence mode="wait">
          <motion.div
            key={`${year}-${month}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="grid grid-cols-7 gap-1"
          >
            {emptyDays.map((i) => (
              <div key={`empty-${i}`} className="aspect-square" />
            ))}

            {calendarData.days.map((dayData, index) => (
              <DayCell
                key={dayData.date}
                dayData={dayData}
                dayNumber={index + 1}
                isSelected={selectedDay?.date === dayData.date}
                onSelect={() => setSelectedDay(dayData.totalMinutes > 0 ? dayData : null)}
              />
            ))}
          </motion.div>
        </AnimatePresence>
      </motion.div>

      {/* Selected Day Detail or Month Stats */}
      <AnimatePresence mode="wait">
        {selectedDay && selectedDay.totalMinutes > 0 ? (
          <motion.div
            key="selected"
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="rounded-2xl p-5 bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50"
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                {selectedDay.date}
              </span>
              <button
                onClick={() => setSelectedDay(null)}
                className="text-xs px-2 py-1 rounded-md transition-colors bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 text-zinc-500 dark:text-zinc-400"
              >
                {t.common?.close || 'Close'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="text-center p-3 rounded-xl bg-gradient-to-br from-zinc-800 to-zinc-900 border border-zinc-700/50">
                <Clock className="w-4 h-4 mx-auto mb-2 text-zinc-500 dark:text-zinc-500" />
                <div className="text-lg font-light font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                  {formatMinutes(selectedDay.totalMinutes)}
                </div>
                <div className="text-[10px] uppercase tracking-widest mt-1 text-zinc-500 dark:text-zinc-600 font-mono">
                  {t.calendar?.focused || 'Focused'}
                </div>
              </div>

              <div className="text-center p-3 rounded-xl bg-gradient-to-br from-zinc-800 to-zinc-900 border border-zinc-700/50">
                <Target className="w-4 h-4 mx-auto mb-2 text-zinc-500 dark:text-zinc-500" />
                <div className="text-lg font-light font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                  {Math.round(selectedDay.percentage)}%
                </div>
                <div className="text-[10px] uppercase tracking-widest mt-1 text-zinc-500 dark:text-zinc-600 font-mono">
                  {t.calendar?.ofGoal || 'Of goal'}
                </div>
              </div>

              <div className="text-center p-3 rounded-xl bg-gradient-to-br from-zinc-800 to-zinc-900 border border-zinc-700/50">
                <Flame className="w-4 h-4 mx-auto mb-2 text-zinc-500 dark:text-zinc-500" />
                <div className="text-lg font-light font-mono tabular-nums text-zinc-900 dark:text-zinc-100">
                  {selectedDay.sessionsCount}
                </div>
                <div className="text-[10px] uppercase tracking-widest mt-1 text-zinc-500 dark:text-zinc-600 font-mono">
                  {t.calendar?.sessions || 'Sessions'}
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="stats"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ delay: 0.15, duration: 0.2 }}
            className="grid grid-cols-3 gap-3"
          >
            <div className="rounded-2xl p-4 text-center bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors">
              <Clock className="w-4 h-4 mx-auto mb-2 text-zinc-400 dark:text-zinc-500" />
              <div className="text-xl font-mono font-medium text-zinc-900 dark:text-white">
                {formatMinutes(calendarData.totalMinutes)}
              </div>
              <div className="text-[10px] uppercase tracking-wide mt-1 text-zinc-500 dark:text-zinc-600">
                {t.calendar?.totalFocused || 'Total'}
              </div>
            </div>

            <div className="rounded-2xl p-4 text-center bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors">
              <Target className="w-4 h-4 mx-auto mb-2 text-zinc-400 dark:text-zinc-500" />
              <div className="text-xl font-mono font-medium text-zinc-900 dark:text-white">
                {Math.round(calendarData.averagePercentage)}%
              </div>
              <div className="text-[10px] uppercase tracking-wide mt-1 text-zinc-500 dark:text-zinc-600">
                {t.calendar?.average || 'Avg'}
              </div>
            </div>

            <div className="rounded-2xl p-4 text-center bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors">
              <Flame className="w-4 h-4 mx-auto mb-2 text-zinc-400 dark:text-zinc-500" />
              <div className="text-xl font-mono font-medium text-zinc-900 dark:text-white">
                {calendarData.daysCompleted}
                <span className="text-zinc-500 dark:text-zinc-600">/{calendarData.days.length}</span>
              </div>
              <div className="text-[10px] uppercase tracking-wide mt-1 text-zinc-500 dark:text-zinc-600">
                {t.calendar?.daysLabel || 'Days'}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Legend */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.25 }}
        className="flex items-center justify-center gap-5 pt-2"
      >
        <div className="flex items-center gap-2">
          <ActivityRing percentage={0} size={16} strokeWidth={2} />
          <span className="text-[11px] text-zinc-500 dark:text-zinc-600">
            {t.calendar?.noActivity || 'No activity'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ActivityRing percentage={50} size={16} strokeWidth={2} />
          <span className="text-[11px] text-zinc-500 dark:text-zinc-600">
            {t.calendar?.partial || 'Partial'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ActivityRing percentage={100} size={16} strokeWidth={2} />
          <span className="text-[11px] text-zinc-500 dark:text-zinc-600">
            {t.calendar?.goalReached || '100%+'}
          </span>
        </div>
      </motion.div>
    </div>
  );
};

interface DayCellProps {
  dayData: CalendarDayData;
  dayNumber: number;
  isSelected: boolean;
  onSelect: () => void;
}

const DayCell: React.FC<DayCellProps> = ({ dayData, dayNumber, isSelected, onSelect }) => {
  const hasActivity = dayData.totalMinutes > 0;
  const isFuture = new Date(dayData.date) > new Date();

  return (
    <motion.button
      type="button"
      onClick={onSelect}
      disabled={isFuture}
      className={`
        relative aspect-square rounded-xl flex flex-col items-center justify-center
        transition-all duration-200 outline-none
        ${hasActivity ? 'cursor-pointer' : ''}
        ${isFuture ? 'opacity-30 cursor-default' : ''}
        ${isSelected ? 'ring-2 ring-offset-1 bg-zinc-200 dark:bg-zinc-800 ring-zinc-400 dark:ring-zinc-600 ring-offset-zinc-50 dark:ring-offset-zinc-900' : ''}
        hover:bg-zinc-100 dark:hover:bg-zinc-800
      `}
      whileTap={!isFuture ? { scale: 0.95 } : {}}
    >
      {/* Ring with day number inside */}
      <div className="relative flex items-center justify-center">
        <ActivityRing
          percentage={dayData.percentage}
          size={36}
          strokeWidth={3}
        />
        {/* Day number centered inside ring */}
        <span
          className={`
            absolute text-[11px] font-medium tabular-nums leading-none
            ${dayData.isToday ? 'font-bold text-zinc-900 dark:text-white' : 'text-zinc-600 dark:text-zinc-400'}
          `}
        >
          {dayNumber}
        </span>
      </div>
    </motion.button>
  );
};
