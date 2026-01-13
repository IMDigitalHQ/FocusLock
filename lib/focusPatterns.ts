/**
 * Focus Patterns Analysis Engine
 * Analyzes historical focus behavior to provide qualitative insights
 * NO scores, NO rankings, NO numbers - just gentle observations
 * Privacy-first: all analysis happens locally
 */

import { FocusSession, FocusInsight } from '../types';

// Minimum sessions required before generating insights
const MIN_SESSIONS_FOR_INSIGHTS = 5;

// Time of day thresholds (hours)
const TIME_OF_DAY = {
  MORNING: { start: 6, end: 12 },
  AFTERNOON: { start: 12, end: 18 },
  EVENING: { start: 18, end: 22 },
  NIGHT: { start: 22, end: 6 }, // wraps around midnight
} as const;

/**
 * Determine time of day from timestamp
 */
export function getTimeOfDay(
  timestamp: number
): 'morning' | 'afternoon' | 'evening' | 'night' {
  const hour = new Date(timestamp).getHours();

  if (hour >= TIME_OF_DAY.MORNING.start && hour < TIME_OF_DAY.MORNING.end) {
    return 'morning';
  }
  if (hour >= TIME_OF_DAY.AFTERNOON.start && hour < TIME_OF_DAY.AFTERNOON.end) {
    return 'afternoon';
  }
  if (hour >= TIME_OF_DAY.EVENING.start && hour < TIME_OF_DAY.EVENING.end) {
    return 'evening';
  }
  return 'night';
}

/**
 * Calculate success rate by time of day
 * Success = session completed without emergency exit and > 15 min
 */
function analyzeTimeOfDayPatterns(sessions: FocusSession[]): FocusInsight | null {
  if (sessions.length < MIN_SESSIONS_FOR_INSIGHTS) return null;

  const successByTimeOfDay: Record<string, { success: number; total: number }> = {
    morning: { success: 0, total: 0 },
    afternoon: { success: 0, total: 0 },
    evening: { success: 0, total: 0 },
    night: { success: 0, total: 0 },
  };

  sessions.forEach((session) => {
    const timeOfDay = getTimeOfDay(session.startTime);
    const isSuccess = !session.wasEmergencyExit && session.durationSeconds >= 15 * 60;

    successByTimeOfDay[timeOfDay].total++;
    if (isSuccess) {
      successByTimeOfDay[timeOfDay].success++;
    }
  });

  // Find time of day with highest success rate (if enough data)
  let bestTime: string | null = null;
  let bestRate = 0;

  Object.entries(successByTimeOfDay).forEach(([time, stats]) => {
    if (stats.total >= 3) {
      // Need at least 3 sessions in this time slot
      const rate = stats.success / stats.total;
      if (rate > bestRate && rate >= 0.7) {
        // 70% threshold
        bestRate = rate;
        bestTime = time;
      }
    }
  });

  if (!bestTime) return null;

  // Qualitative messages (NO percentages)
  const messages: Record<string, string> = {
    morning: 'You tend to focus better in the morning.',
    afternoon: 'Your focus seems strongest in the afternoon.',
    evening: 'Evening sessions work well for you.',
    night: 'Late night seems to be your productive time.',
  };

  return {
    id: `time-of-day-${Date.now()}`,
    type: 'time_of_day',
    message: messages[bestTime],
    generatedAt: Date.now(),
    priority: 'high',
  };
}

/**
 * Analyze duration patterns
 * Identifies if user tends to quit longer sessions
 */
function analyzeDurationPatterns(sessions: FocusSession[]): FocusInsight | null {
  if (sessions.length < MIN_SESSIONS_FOR_INSIGHTS) return null;

  // Separate short vs long sessions (threshold: 45 minutes)
  const shortSessions = sessions.filter((s) => s.durationSeconds < 45 * 60);
  const longSessions = sessions.filter((s) => s.durationSeconds >= 45 * 60);

  if (longSessions.length < 3) return null; // Need enough long sessions

  // Count emergency exits in long sessions
  const longEmergencyExits = longSessions.filter((s) => s.wasEmergencyExit).length;
  const longExitRate = longEmergencyExits / longSessions.length;

  // Count emergency exits in short sessions
  const shortEmergencyExits = shortSessions.filter((s) => s.wasEmergencyExit).length;
  const shortExitRate = shortSessions.length > 0 ? shortEmergencyExits / shortSessions.length : 0;

  // If long sessions have significantly higher exit rate
  if (longExitRate > shortExitRate * 1.5 && longExitRate > 0.4) {
    return {
      id: `duration-pattern-${Date.now()}`,
      type: 'duration_pattern',
      message: 'Shorter sessions seem to work better for you than longer ones.',
      generatedAt: Date.now(),
      priority: 'medium',
    };
  }

  return null;
}

/**
 * Analyze completion consistency
 * Identifies if user has built a consistent habit
 */
function analyzeConsistency(sessions: FocusSession[]): FocusInsight | null {
  if (sessions.length < 10) return null; // Need more data for consistency analysis

  // Look at last 7 days
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recentSessions = sessions.filter((s) => s.startTime >= sevenDaysAgo);

  // Count days with at least one session
  const daysWithSessions = new Set(
    recentSessions.map((s) => new Date(s.startTime).toDateString())
  ).size;

  if (daysWithSessions >= 5) {
    // Focused 5+ days in the last week
    return {
      id: `consistency-${Date.now()}`,
      type: 'consistency',
      message: "You're building a consistent focus habit.",
      generatedAt: Date.now(),
      priority: 'low',
    };
  }

  return null;
}

/**
 * Analyze completion rate (without showing numbers)
 */
function analyzeCompletionRate(sessions: FocusSession[]): FocusInsight | null {
  if (sessions.length < MIN_SESSIONS_FOR_INSIGHTS) return null;

  const emergencyExits = sessions.filter((s) => s.wasEmergencyExit).length;
  const exitRate = emergencyExits / sessions.length;

  // If user rarely exits early, praise them
  if (exitRate < 0.2 && sessions.length >= 10) {
    return {
      id: `completion-rate-${Date.now()}`,
      type: 'completion_rate',
      message: "You rarely need emergency exits. That's great.",
      generatedAt: Date.now(),
      priority: 'low',
    };
  }

  return null;
}

/**
 * Generate all possible insights from session history
 * Returns up to 2 insights, prioritized
 */
export function generateInsights(
  sessions: FocusSession[],
  dismissedInsightIds: string[]
): FocusInsight[] {
  const allInsights: (FocusInsight | null)[] = [
    analyzeTimeOfDayPatterns(sessions),
    analyzeDurationPatterns(sessions),
    analyzeConsistency(sessions),
    analyzeCompletionRate(sessions),
  ];

  // Filter out nulls and dismissed insights
  const validInsights = allInsights
    .filter((insight): insight is FocusInsight => insight !== null)
    .filter((insight) => !dismissedInsightIds.includes(insight.id));

  // Sort by priority (high > medium > low)
  const priorityOrder = { high: 3, medium: 2, low: 1 };
  validInsights.sort((a, b) => priorityOrder[b.priority] - priorityOrder[a.priority]);

  // Return max 2 insights
  return validInsights.slice(0, 2);
}

/**
 * Check if enough time has passed to show insights again
 * Show insights max once per day
 */
export function shouldShowInsights(lastShownDate: number | null): boolean {
  if (!lastShownDate) return true;

  const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
  return lastShownDate < oneDayAgo;
}

