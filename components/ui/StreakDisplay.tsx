import React from 'react';
import { Flame, Zap } from 'lucide-react';
import { useLocale } from '../../hooks/useLocale';

interface StreakDisplayProps {
  dailyStreak: number;
  cleanStreak: number;
  variant?: 'compact' | 'full';
  showLabels?: boolean;
}

/**
 * StreakDisplay Component
 *
 * Displays user's current streaks with fire and lightning icons
 * - Daily streak: consecutive days with successful sessions
 * - Clean streak: consecutive sessions without breach
 */
export function StreakDisplay({
  dailyStreak,
  cleanStreak,
  variant = 'compact',
  showLabels = true
}: StreakDisplayProps) {
  const { t } = useLocale();

  if (variant === 'compact') {
    return (
      <div className="flex items-center gap-4">
        {/* Daily Streak */}
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-orange-500/10">
            <Flame className="w-4 h-4 text-orange-500" />
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-light tabular-nums text-zinc-50">
              {dailyStreak}
            </span>
            {showLabels && (
              <span className="text-xs text-zinc-500">
                {t.streaks.daysInARow}
              </span>
            )}
          </div>
        </div>

        {/* Clean Session Streak */}
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-500/10">
            <Zap className="w-4 h-4 text-blue-500" />
          </div>
          <div className="flex flex-col">
            <span className="text-lg font-light tabular-nums text-zinc-50">
              {cleanStreak}
            </span>
            {showLabels && (
              <span className="text-xs text-zinc-500">
                {t.streaks.sessionsInARow}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Full variant - more detailed
  return (
    <div className="grid grid-cols-2 gap-4">
      {/* Daily Streak Card */}
      <div className="p-4 border rounded-2xl bg-zinc-900/50 border-zinc-800">
        <div className="flex items-center gap-3 mb-2">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-orange-500/10">
            <Flame className="w-5 h-5 text-orange-500" />
          </div>
          <div className="flex-1">
            <div className="text-sm text-zinc-500">
              {t.streaks.dailyStreak}
            </div>
            <div className="text-2xl font-light tabular-nums text-zinc-50">
              {dailyStreak}
            </div>
          </div>
        </div>
        <div className="text-xs text-zinc-600">
          {dailyStreak > 0 ? t.streaks.daysInARow : t.streaks.startYourStreak}
        </div>
      </div>

      {/* Clean Session Streak Card */}
      <div className="p-4 border rounded-2xl bg-zinc-900/50 border-zinc-800">
        <div className="flex items-center gap-3 mb-2">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-blue-500/10">
            <Zap className="w-5 h-5 text-blue-500" />
          </div>
          <div className="flex-1">
            <div className="text-sm text-zinc-500">
              {t.streaks.cleanSessionStreak}
            </div>
            <div className="text-2xl font-light tabular-nums text-zinc-50">
              {cleanStreak}
            </div>
          </div>
        </div>
        <div className="text-xs text-zinc-600">
          {cleanStreak > 0 ? t.streaks.sessionsInARow : t.streaks.buildMomentum}
        </div>
      </div>
    </div>
  );
}
