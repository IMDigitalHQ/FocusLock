/**
 * Weekly Focus Review System
 * Shows simple reflection prompt once per week
 * No mandatory fill-in, light and voluntary
 */

import { WeeklyReviewNote } from '../types';

/**
 * Get the start of the current week (Monday 00:00)
 */
export function getWeekStart(date: Date = new Date()): number {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust to Monday
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/**
 * Get the end of the current week (Sunday 23:59)
 */
export function getWeekEnd(date: Date = new Date()): number {
  const weekStart = getWeekStart(date);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  weekEnd.setHours(23, 59, 59, 999);
  return weekEnd.getTime();
}

/**
 * Check if user should see weekly review
 * Shows on Sunday or Monday if not yet completed for this week
 */
export function shouldShowWeeklyReview(
  lastReviewDate: number | null,
  currentDate: Date = new Date()
): boolean {
  const currentWeekStart = getWeekStart(currentDate);

  // If no review yet, show it
  if (!lastReviewDate) {
    // Only show on Sunday or Monday
    const day = currentDate.getDay();
    return day === 0 || day === 1;
  }

  // Check if last review was in a previous week
  const lastReviewWeekStart = getWeekStart(new Date(lastReviewDate));
  const isNewWeek = lastReviewWeekStart < currentWeekStart;

  // Show on Sunday or Monday of new week
  const day = currentDate.getDay();
  const isWeekendOrMonday = day === 0 || day === 1;

  return isNewWeek && isWeekendOrMonday;
}

/**
 * Create a new weekly review note
 */
export function createWeeklyReview(reflection?: string): WeeklyReviewNote {
  const now = new Date();
  return {
    id: `review-${now.getTime()}`,
    weekStart: getWeekStart(now),
    weekEnd: getWeekEnd(now),
    reflection,
    createdAt: now.getTime(),
  };
}

/**
 * Get week number for display
 */
export function getWeekNumber(date: Date = new Date()): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

/**
 * Format week range for display
 * e.g., "Week 42 (Oct 16 - Oct 22)"
 */
export function formatWeekRange(weekStart: number): string {
  const start = new Date(weekStart);
  const end = new Date(weekStart);
  end.setDate(end.getDate() + 6);

  const weekNum = getWeekNumber(start);
  const startMonth = start.toLocaleDateString('en-US', { month: 'short' });
  const startDay = start.getDate();
  const endMonth = end.toLocaleDateString('en-US', { month: 'short' });
  const endDay = end.getDate();

  if (startMonth === endMonth) {
    return `Week ${weekNum} (${startMonth} ${startDay} - ${endDay})`;
  } else {
    return `Week ${weekNum} (${startMonth} ${startDay} - ${endMonth} ${endDay})`;
  }
}
