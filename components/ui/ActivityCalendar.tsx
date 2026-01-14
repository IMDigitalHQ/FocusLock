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
          className="w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200"
          style={{
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-secondary)'
          }}
          aria-label={t.calendar?.previousMonth || 'Previous month'}
        >
          <ChevronLeft className="w-5 h-5" style={{ color: 'var(--text-secondary)' }} />
        </button>

        <div className="flex items-center gap-3">
          <h2 className="text-xl font-medium" style={{ color: 'var(--text-primary)' }}>
            {monthNames[month]}
          </h2>
          <span className="text-xl font-light" style={{ color: 'var(--text-tertiary)' }}>
            {year}
          </span>
          {!isCurrentMonth() && (
            <motion.button
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              type="button"
              onClick={goToCurrentMonth}
              className="ml-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200"
              style={{
                backgroundColor: 'var(--bg-tertiary)',
                color: 'var(--text-secondary)'
              }}
            >
              {t.calendar?.today || 'Today'}
            </motion.button>
          )}
        </div>

        <button
          type="button"
          onClick={goToNextMonth}
          disabled={isCurrentMonth()}
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 ${
            isCurrentMonth() ? 'opacity-30 cursor-not-allowed' : ''
          }`}
          style={{
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-secondary)'
          }}
          aria-label={t.calendar?.nextMonth || 'Next month'}
        >
          <ChevronRight className="w-5 h-5" style={{ color: 'var(--text-secondary)' }} />
        </button>
      </motion.div>

      {/* Calendar Grid */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="rounded-2xl p-4"
        style={{
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-secondary)'
        }}
      >
        {/* Week day headers */}
        <div className="grid grid-cols-7 mb-2">
          {weekDayNames.map((day, index) => (
            <div
              key={index}
              className="text-center text-[11px] font-medium py-2 uppercase tracking-wide"
              style={{ color: 'var(--text-tertiary)' }}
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
            className="rounded-2xl p-5"
            style={{
              backgroundColor: 'var(--bg-secondary)',
              border: '1px solid var(--border-secondary)'
            }}
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                {selectedDay.date}
              </span>
              <button
                onClick={() => setSelectedDay(null)}
                className="text-xs px-2 py-1 rounded-md transition-colors"
                style={{
                  backgroundColor: 'var(--bg-tertiary)',
                  color: 'var(--text-tertiary)'
                }}
              >
                {t.common?.close || 'Close'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="text-center p-3 rounded-xl" style={{ backgroundColor: 'var(--bg-tertiary)' }}>
                <Clock className="w-4 h-4 mx-auto mb-2" style={{ color: 'var(--text-tertiary)' }} />
                <div className="text-lg font-mono font-medium" style={{ color: 'var(--text-primary)' }}>
                  {formatMinutes(selectedDay.totalMinutes)}
                </div>
                <div className="text-[10px] uppercase tracking-wide mt-1" style={{ color: 'var(--text-tertiary)' }}>
                  {t.calendar?.focused || 'Focused'}
                </div>
              </div>

              <div className="text-center p-3 rounded-xl" style={{ backgroundColor: 'var(--bg-tertiary)' }}>
                <Target className="w-4 h-4 mx-auto mb-2" style={{ color: 'var(--text-tertiary)' }} />
                <div className="text-lg font-mono font-medium" style={{ color: 'var(--text-primary)' }}>
                  {Math.round(selectedDay.percentage)}%
                </div>
                <div className="text-[10px] uppercase tracking-wide mt-1" style={{ color: 'var(--text-tertiary)' }}>
                  {t.calendar?.ofGoal || 'Of goal'}
                </div>
              </div>

              <div className="text-center p-3 rounded-xl" style={{ backgroundColor: 'var(--bg-tertiary)' }}>
                <Flame className="w-4 h-4 mx-auto mb-2" style={{ color: 'var(--text-tertiary)' }} />
                <div className="text-lg font-mono font-medium" style={{ color: 'var(--text-primary)' }}>
                  {selectedDay.sessionsCount}
                </div>
                <div className="text-[10px] uppercase tracking-wide mt-1" style={{ color: 'var(--text-tertiary)' }}>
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
            <div
              className="rounded-2xl p-4 text-center"
              style={{
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--border-secondary)'
              }}
            >
              <Clock className="w-4 h-4 mx-auto mb-2" style={{ color: 'var(--text-tertiary)' }} />
              <div className="text-xl font-mono font-medium" style={{ color: 'var(--text-primary)' }}>
                {formatMinutes(calendarData.totalMinutes)}
              </div>
              <div className="text-[10px] uppercase tracking-wide mt-1" style={{ color: 'var(--text-tertiary)' }}>
                {t.calendar?.totalFocused || 'Total'}
              </div>
            </div>

            <div
              className="rounded-2xl p-4 text-center"
              style={{
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--border-secondary)'
              }}
            >
              <Target className="w-4 h-4 mx-auto mb-2" style={{ color: 'var(--text-tertiary)' }} />
              <div className="text-xl font-mono font-medium" style={{ color: 'var(--text-primary)' }}>
                {Math.round(calendarData.averagePercentage)}%
              </div>
              <div className="text-[10px] uppercase tracking-wide mt-1" style={{ color: 'var(--text-tertiary)' }}>
                {t.calendar?.average || 'Avg'}
              </div>
            </div>

            <div
              className="rounded-2xl p-4 text-center"
              style={{
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--border-secondary)'
              }}
            >
              <Flame className="w-4 h-4 mx-auto mb-2" style={{ color: 'var(--text-tertiary)' }} />
              <div className="text-xl font-mono font-medium" style={{ color: 'var(--text-primary)' }}>
                {calendarData.daysCompleted}
                <span style={{ color: 'var(--text-tertiary)' }}>/{calendarData.days.length}</span>
              </div>
              <div className="text-[10px] uppercase tracking-wide mt-1" style={{ color: 'var(--text-tertiary)' }}>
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
          <span className="text-[11px]" style={{ color: 'var(--text-tertiary)' }}>
            {t.calendar?.noActivity || 'No activity'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ActivityRing percentage={50} size={16} strokeWidth={2} />
          <span className="text-[11px]" style={{ color: 'var(--text-tertiary)' }}>
            {t.calendar?.partial || 'Partial'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <ActivityRing percentage={100} size={16} strokeWidth={2} />
          <span className="text-[11px]" style={{ color: 'var(--text-tertiary)' }}>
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
        ${isSelected ? 'ring-2 ring-offset-1' : ''}
      `}
      style={{
        backgroundColor: isSelected ? 'var(--bg-tertiary)' : 'transparent',
        ringColor: 'var(--text-tertiary)',
        ringOffsetColor: 'var(--bg-secondary)'
      }}
      whileHover={!isFuture ? { backgroundColor: 'var(--bg-tertiary)' } : {}}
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
            ${dayData.isToday ? 'font-bold' : ''}
          `}
          style={{
            color: dayData.isToday ? 'var(--text-primary)' : 'var(--text-secondary)',
          }}
        >
          {dayNumber}
        </span>
      </div>
    </motion.button>
  );
};
