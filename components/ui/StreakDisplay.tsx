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

  // Full variant - two separate cards matching StatCard style
  return (
    <div className="grid grid-cols-2 gap-3">
      {/* Daily Streak Card */}
      <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 rounded-2xl p-4 hover:border-zinc-700/50 transition-colors">
        <div className="flex items-center gap-2 mb-3">
          <div className="text-zinc-500">
            <Flame className="w-4 h-4" />
          </div>
          <span className="text-zinc-500 text-[10px] uppercase tracking-widest font-mono">
            {t.streaks.dailyStreak}
          </span>
        </div>
        <div className="text-3xl font-light font-mono tabular-nums text-zinc-100">
          {dailyStreak}
        </div>
        {showLabels && (
          <div className="text-xs text-zinc-600 mt-1">
            {dailyStreak > 0 ? t.streaks.daysInARow : t.streaks.startYourStreak}
          </div>
        )}
      </div>

      {/* Clean Session Streak Card */}
      <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 rounded-2xl p-4 hover:border-zinc-700/50 transition-colors">
        <div className="flex items-center gap-2 mb-3">
          <div className="text-zinc-500">
            <Zap className="w-4 h-4" />
          </div>
          <span className="text-zinc-500 text-[10px] uppercase tracking-widest font-mono">
            {t.streaks.cleanSessionStreak}
          </span>
        </div>
        <div className="text-3xl font-light font-mono tabular-nums text-zinc-100">
          {cleanStreak}
        </div>
        {showLabels && (
          <div className="text-xs text-zinc-600 mt-1">
            {cleanStreak > 0 ? t.streaks.sessionsInARow : t.streaks.buildMomentum}
          </div>
        )}
      </div>
    </div>
  );
}

