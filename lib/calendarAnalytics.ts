import { FocusSession } from '../types';

/**
 * Helper function: Get today's date in a specific timezone
 */
const getTodayInTimezone = (timezone: string): string => {
  const formatter = new Intl.DateTimeFormat('sv-SE', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  
  const parts = formatter.formatToParts(new Date());
  const year = parts.find(p => p.type === 'year')?.value;
  const month = parts.find(p => p.type === 'month')?.value;
  const day = parts.find(p => p.type === 'day')?.value;
  
  return `${year}-${month}-${day}`;
};

/**
 * Helper function: Get date in specific timezone
 */
const getDateInTimezone = (date: Date, timezone: string): string => {
  const formatter = new Intl.DateTimeFormat('sv-SE', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  
  const parts = formatter.formatToParts(date);
  const year = parts.find(p => p.type === 'year')?.value;
  const month = parts.find(p => p.type === 'month')?.value;
  const day = parts.find(p => p.type === 'day')?.value;
  
  return `${year}-${month}-${day}`;
};

/**
 * Calendar Day Data
 * Represents a single day's focus activity and goal progress
 */
export interface CalendarDayData {
  date: string; // YYYY-MM-DD format
  totalMinutes: number; // Total focused minutes for the day
  goalMinutes: number; // Daily goal in minutes
  percentage: number; // Progress percentage (0-100+)
  sessionsCount: number; // Number of completed sessions
  isToday: boolean;
  isComplete: boolean; // True if goal was met
}

/**
 * Calendar Month Data
 * Represents a full month view with all days
 */
export interface CalendarMonthData {
  year: number;
  month: number; // 0-11 (JavaScript month index)
  days: CalendarDayData[];
  totalMinutes: number;
  totalGoalMinutes: number;
  averagePercentage: number;
  daysCompleted: number; // Number of days where goal was met
}

/**
 * Generate calendar data for a specific month
 */
export const generateCalendarMonth = (
  year: number,
  month: number,
  sessions: FocusSession[],
  dailyGoalMinutes: number,
  userTimezone: string = Intl.DateTimeFormat().resolvedOptions().timeZone
): CalendarMonthData => {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // Use timezone-aware today
  const todayDateStr = getTodayInTimezone(userTimezone);

  const days: CalendarDayData[] = [];
  let totalMinutes = 0;
  let daysCompleted = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month, day);
    // Use timezone-aware date string
    const dateStr = getDateInTimezone(date, userTimezone);
    const isToday = dateStr === todayDateStr;

    // Filter sessions for this specific day
    const daySessions = sessions.filter((session) => {
      if (!session.endTime) return false;
      const sessionDate = new Date(session.startTime).toISOString().split('T')[0];
      return sessionDate === dateStr;
    });

    // Calculate total minutes for the day
    const dayMinutes = daySessions.reduce((total, session) => {
      if (session.endTime) {
        const durationMs = session.endTime - session.startTime;
        return total + Math.floor(durationMs / 1000 / 60);
      }
      return total;
    }, 0);

    const percentage = dailyGoalMinutes > 0 ? (dayMinutes / dailyGoalMinutes) * 100 : 0;
    const isComplete = percentage >= 100;

    if (isComplete) {
      daysCompleted++;
    }

    totalMinutes += dayMinutes;

    days.push({
      date: dateStr,
      totalMinutes: dayMinutes,
      goalMinutes: dailyGoalMinutes,
      percentage: Math.min(percentage, 200), // Cap at 200% for display
      sessionsCount: daySessions.length,
      isToday,
      isComplete,
    });
  }

  const totalGoalMinutes = daysInMonth * dailyGoalMinutes;
  const averagePercentage = totalGoalMinutes > 0 ? (totalMinutes / totalGoalMinutes) * 100 : 0;

  return {
    year,
    month,
    days,
    totalMinutes,
    totalGoalMinutes,
    averagePercentage,
    daysCompleted,
  };
};

/**
 * Get calendar data for the current month
 */
export const getCurrentMonthCalendar = (
  sessions: FocusSession[],
  dailyGoalMinutes: number
): CalendarMonthData => {
  const now = new Date();
  return generateCalendarMonth(now.getFullYear(), now.getMonth(), sessions, dailyGoalMinutes);
};

/**
 * Get the ring progress value (0-1) for a given percentage
 * This creates the Apple Activity ring effect
 */
export const getRingProgress = (percentage: number): number => {
  return Math.min(percentage / 100, 1);
};

/**
 * Get color for a day based on completion percentage
 * Matches Apple's Activity ring colors
 */
export const getDayColor = (percentage: number): string => {
  if (percentage >= 100) {
    return '#34d399'; // Green - goal complete
  } else if (percentage >= 50) {
    return '#fbbf24'; // Amber - halfway there
  } else if (percentage > 0) {
    return '#60a5fa'; // Blue - some progress
  }
  return '#3f3f46'; // Zinc-700 - no activity
};

/**
 * Get ring opacity based on percentage (for visual depth)
 */
export const getRingOpacity = (percentage: number): number => {
  if (percentage === 0) return 0.1;
  return Math.max(0.3, Math.min(percentage / 100, 1));
};

/**
 * Format minutes to human-readable string
 */
export const formatMinutes = (minutes: number): string => {
  if (minutes === 0) return '0m';

  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
};

/**
 * Get the first day of the month (0 = Sunday, 6 = Saturday)
 */
export const getFirstDayOfMonth = (year: number, month: number): number => {
  return new Date(year, month, 1).getDay();
};

/**
 * Get week day names (localized)
 */
export const getWeekDayNames = (locale: 'en' | 'nl'): string[] => {
  if (locale === 'nl') {
    return ['Zo', 'Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za'];
  }
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
};

/**
 * Get month names (localized)
 */
export const getMonthNames = (locale: 'en' | 'nl'): string[] => {
  if (locale === 'nl') {
    return [
      'Januari', 'Februari', 'Maart', 'April', 'Mei', 'Juni',
      'Juli', 'Augustus', 'September', 'Oktober', 'November', 'December'
    ];
  }
  return [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
};
