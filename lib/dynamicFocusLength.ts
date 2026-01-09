/**
 * Dynamic Focus Length Calculator
 * Suggests optimal focus duration based on:
 * - Time of day
 * - Historical success patterns
 * - Recent session performance
 */

import { FocusSession } from '../types';
import { getTimeOfDay } from './focusPatterns';

// Default durations by time of day (minutes)
const DEFAULT_DURATIONS = {
  morning: 45,
  afternoon: 30,
  evening: 35,
  night: 25,
};

/**
 * Calculate suggested focus duration (in minutes)
 */
export function calculateSuggestedDuration(sessions: FocusSession[]): number {
  const now = Date.now();
  const currentTimeOfDay = getTimeOfDay(now);

  // If no history, use time-of-day defaults
  if (sessions.length === 0) {
    return DEFAULT_DURATIONS[currentTimeOfDay];
  }

  // Get recent sessions (last 2 weeks)
  const twoWeeksAgo = now - 14 * 24 * 60 * 60 * 1000;
  const recentSessions = sessions.filter((s) => s.startTime >= twoWeeksAgo);

  if (recentSessions.length === 0) {
    return DEFAULT_DURATIONS[currentTimeOfDay];
  }

  // Filter sessions by current time of day
  const sessionsInSameTimeOfDay = recentSessions.filter(
    (s) => getTimeOfDay(s.startTime) === currentTimeOfDay
  );

  // If we have data for this time of day, analyze it
  if (sessionsInSameTimeOfDay.length >= 3) {
    const avgSuccessfulDuration = calculateAverageSuccessfulDuration(sessionsInSameTimeOfDay);
    if (avgSuccessfulDuration > 0) {
      return Math.round(avgSuccessfulDuration / 60); // Convert seconds to minutes
    }
  }

  // Fall back to overall recent average
  const avgDuration = calculateAverageSuccessfulDuration(recentSessions);
  if (avgDuration > 0) {
    return Math.round(avgDuration / 60);
  }

  // Final fallback: time-of-day default
  return DEFAULT_DURATIONS[currentTimeOfDay];
}

/**
 * Calculate average duration of successful sessions (no emergency exits)
 */
function calculateAverageSuccessfulDuration(sessions: FocusSession[]): number {
  const successfulSessions = sessions.filter((s) => !s.wasEmergencyExit && s.durationSeconds >= 15 * 60);

  if (successfulSessions.length === 0) return 0;

  const totalDuration = successfulSessions.reduce((sum, s) => sum + s.durationSeconds, 0);
  return totalDuration / successfulSessions.length;
}

/**
 * Generate friendly copy for the suggestion
 * No numbers, just gentle guidance
 */
export function generateSuggestionCopy(durationMinutes: number, locale: 'en' | 'nl' = 'en'): string {
  const timeOfDay = getTimeOfDay(Date.now());

  const copies: Record<'en' | 'nl', Record<string, string>> = {
    en: {
      morning: `This looks like a good time for a focus session.`,
      afternoon: `Ready for an afternoon focus session?`,
      evening: `Time to wind down with some focused work.`,
      night: `A short late-night session might work well.`,
    },
    nl: {
      morning: `Dit lijkt een goed moment voor een focussessie.`,
      afternoon: `Klaar voor een focussessie in de middag?`,
      evening: `Tijd om af te sluiten met gericht werk.`,
      night: `Een korte late sessie kan goed werken.`,
    },
  };

  return copies[locale][timeOfDay];
}

/**
 * Check if suggested duration should be adjusted based on recent failures
 * If user has failed multiple long sessions, suggest shorter ones
 */
export function adjustForRecentPerformance(
  baseDuration: number,
  recentSessions: FocusSession[]
): number {
  if (recentSessions.length < 3) return baseDuration;

  // Get last 5 sessions
  const lastFiveSessions = recentSessions.slice(-5);

  // Count long session failures (>45 min with emergency exit)
  const longFailures = lastFiveSessions.filter(
    (s) => s.durationSeconds >= 45 * 60 && s.wasEmergencyExit
  ).length;

  // If 3+ failures in last 5 sessions, reduce suggested duration
  if (longFailures >= 3) {
    return Math.max(20, Math.floor(baseDuration * 0.7)); // Reduce by 30%, min 20 minutes
  }

  return baseDuration;
}
