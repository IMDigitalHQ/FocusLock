import React, { useMemo, useState, useEffect } from 'react';
import { useStore } from '../../store';
import { Button } from '../ui/Button';
import { ArrowLeft, TrendingUp, Clock, Target, Calendar, Zap, AlertCircle, Frown, Grid3X3, Timer, Flame } from 'lucide-react';
import { motion } from 'framer-motion';
import { InsightCard } from '../ui/InsightCard';
import { FocusHeatmap } from '../ui/FocusHeatmap';
import { BestTimesChart } from '../ui/BestTimesChart';
import { DurationInsight } from '../ui/DurationInsight';
import { StreakDisplay } from '../ui/StreakDisplay';
import type { FocusInsight } from '../../types';
import { useLocale } from '../../hooks/useLocale';

interface DayStats {
  date: string;
  totalMinutes: number;
  sessionsCount: number;
  tasksCompleted: number;
}

const InsightsScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { t } = useLocale();
  const { tasks, sessions, getActiveInsights, dismissInsight, streaks } = useStore();
  const [insights, setInsights] = useState<FocusInsight[]>([]);

  // Load insights on mount
  useEffect(() => {
    const activeInsights = getActiveInsights();
    setInsights(activeInsights);
  }, [getActiveInsights]);

  const stats = useMemo(() => {
    const now = Date.now();
    const oneDayMs = 24 * 60 * 60 * 1000;
    const oneWeekMs = 7 * oneDayMs;

    // Completed tasks
    const completedTasks = tasks.filter(t => t.completedAt);
    const totalTasksCompleted = completedTasks.length;

    // Completed sessions (those with endTime)
    const completedSessions = sessions.filter(s => s.endTime);

    // Total focus time (in minutes)
    const totalFocusMinutes = Math.floor(
      completedSessions.reduce((acc, s) => {
        return acc + (s.endTime ? (s.endTime - s.startTime) : 0);
      }, 0) / 1000 / 60
    );

    // Today's stats
    const todayStart = new Date().setHours(0, 0, 0, 0);
    const todaySessions = completedSessions.filter(s => s.startTime >= todayStart);
    const todayMinutes = Math.floor(
      todaySessions.reduce((acc, s) => {
        return acc + (s.endTime ? (s.endTime - s.startTime) : 0);
      }, 0) / 1000 / 60
    );
    const todayTasks = completedTasks.filter(t => t.completedAt && t.completedAt >= todayStart).length;

    // This week's stats
    const weekStart = now - oneWeekMs;
    const weekSessions = completedSessions.filter(s => s.startTime >= weekStart);
    const weekMinutes = Math.floor(
      weekSessions.reduce((acc, s) => {
        return acc + (s.endTime ? (s.endTime - s.startTime) : 0);
      }, 0) / 1000 / 60
    );

    // Current streak (consecutive days with sessions)
    let streak = 0;
    let checkDate = new Date();
    checkDate.setHours(0, 0, 0, 0);

    while (true) {
      const dayStart = checkDate.getTime();
      const dayEnd = dayStart + oneDayMs;

      const hasSessionThisDay = completedSessions.some(
        s => s.startTime >= dayStart && s.startTime < dayEnd
      );

      if (hasSessionThisDay) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else if (streak === 0 && checkDate.getTime() === new Date().setHours(0, 0, 0, 0)) {
        // Today hasn't had a session yet, check yesterday
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }

      // Safety: max 365 days
      if (streak > 365) break;
    }

    // Last 7 days breakdown
    const last7Days: DayStats[] = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date(now - i * oneDayMs);
      date.setHours(0, 0, 0, 0);
      const dayStart = date.getTime();
      const dayEnd = dayStart + oneDayMs;

      const daySessions = completedSessions.filter(
        s => s.startTime >= dayStart && s.startTime < dayEnd
      );
      const dayMinutes = Math.floor(
        daySessions.reduce((acc, s) => {
          return acc + (s.endTime ? (s.endTime - s.startTime) : 0);
        }, 0) / 1000 / 60
      );
      const dayTasks = completedTasks.filter(
        t => t.completedAt && t.completedAt >= dayStart && t.completedAt < dayEnd
      ).length;

      last7Days.push({
        date: date.toLocaleDateString('en-US', { weekday: 'short' }),
        totalMinutes: dayMinutes,
        sessionsCount: daySessions.length,
        tasksCompleted: dayTasks,
      });
    }

    // Average session duration
    const avgSessionMinutes = completedSessions.length > 0
      ? Math.floor(totalFocusMinutes / completedSessions.length)
      : 0;

    // "Bad" stats
    const emergencyExits = sessions.filter(s => s.wasEmergencyExit).length;
    const interruptedSessions = sessions.filter(s => s.wasSuccessful === false).length;
    const successfulSessions = sessions.filter(s => s.wasSuccessful === true).length;
    const failureRate = completedSessions.length > 0
      ? Math.round((interruptedSessions / completedSessions.length) * 100)
      : 0;

    return {
      totalTasksCompleted,
      totalFocusMinutes,
      totalSessions: completedSessions.length,
      todayMinutes,
      todayTasks,
      weekMinutes,
      streak,
      last7Days,
      avgSessionMinutes,
      // Bad stats
      emergencyExits,
      interruptedSessions,
      successfulSessions,
      failureRate,
    };
  }, [tasks, sessions]);

  const maxMinutes = Math.max(...stats.last7Days.map(d => d.totalMinutes), 1);

  return (
    <div className="h-full flex flex-col p-6 max-w-md mx-auto w-full overflow-y-auto bg-zinc-950">
      {/* Header */}
      <header className="flex items-center justify-between mb-8 pt-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="w-9 h-9 flex items-center justify-center rounded-full bg-zinc-900 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition-all"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-2xl font-light tracking-tight text-white">{t.insightsScreen.title}</h1>
            <p className="text-zinc-600 text-xs">{t.insightsScreen.subtitle}</p>
          </div>
        </div>
      </header>

      {/* Streaks Section */}
      {(streaks.currentDailyStreak > 0 || streaks.currentCleanStreak > 0 || streaks.longestDailyStreak > 0) && (
        <div className="mb-8">
          <h2 className="text-zinc-600 text-xs uppercase tracking-widest font-semibold mb-4">{t.streaks.currentStreak}</h2>
          <StreakDisplay
            dailyStreak={streaks.currentDailyStreak}
            cleanStreak={streaks.currentCleanStreak}
            variant="full"
            showLabels={true}
          />

          {/* Longest Streaks */}
          {(streaks.longestDailyStreak > streaks.currentDailyStreak || streaks.longestCleanStreak > streaks.currentCleanStreak) && (
            <>
              <h2 className="text-zinc-600 text-xs uppercase tracking-widest font-semibold mb-4 mt-8">{t.streaks.longestDailyStreak}</h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 rounded-2xl p-4 hover:border-zinc-700/50 transition-colors">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="text-zinc-500">
                      <Flame size={16} />
                    </div>
                    <span className="text-zinc-500 text-[10px] uppercase tracking-widest font-mono">
                      {t.streaks.dailyStreak}
                    </span>
                  </div>
                  <div className="text-3xl font-light font-mono tabular-nums text-zinc-100">
                    {streaks.longestDailyStreak}
                  </div>
                  <div className="text-xs text-zinc-600 mt-1">{t.streaks.daysInARow}</div>
                </div>
                <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 rounded-2xl p-4 hover:border-zinc-700/50 transition-colors">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="text-zinc-500">
                      <Zap size={16} />
                    </div>
                    <span className="text-zinc-500 text-[10px] uppercase tracking-widest font-mono">
                      {t.streaks.cleanSessionStreak}
                    </span>
                  </div>
                  <div className="text-3xl font-light font-mono tabular-nums text-zinc-100">
                    {streaks.longestCleanStreak}
                  </div>
                  <div className="text-xs text-zinc-600 mt-1">{t.streaks.sessionsInARow}</div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Focus Patterns Insights */}
      {insights.length > 0 && (
        <div className="space-y-3 mb-8">
          <h2 className="text-zinc-600 text-xs uppercase tracking-widest font-semibold mb-4">{t.insightsScreen.focusPatterns}</h2>
          {insights.map((insight) => (
            <InsightCard
              key={insight.id}
              insight={insight}
              onDismiss={(id) => {
                dismissInsight(id);
                setInsights(insights.filter(i => i.id !== id));
              }}
            />
          ))}
        </div>
      )}

      {/* Empty State */}
      {stats.totalSessions === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex-1 flex flex-col items-center justify-center text-center py-12"
        >
          <TrendingUp size={40} className="text-zinc-800 mb-4" strokeWidth={1.5} />
          <p className="text-zinc-600 text-sm mb-2">{t.insightsScreen.noSessionsYet}</p>
          <p className="text-zinc-700 text-xs">{t.insightsScreen.noSessionsDescription}</p>
        </motion.div>
      ) : (
        <>
          <div className="mb-8">
            <h2 className="text-zinc-600 text-xs uppercase tracking-widest font-semibold mb-4">{t.insightsScreen.performance}</h2>
            <div className="grid grid-cols-2 gap-3">
              <StatCard
                icon={<TrendingUp size={16} />}
                label={t.insightsScreen.streak}
                value={`${stats.streak}d`}
              />
              <StatCard
                icon={<Clock size={16} />}
                label={t.insightsScreen.totalTime}
                value={`${Math.floor(stats.totalFocusMinutes / 60)}h`}
              />
              <StatCard
                icon={<Target size={16} />}
                label={t.insightsScreen.tasksDone}
                value={stats.totalTasksCompleted.toString()}
              />
              <StatCard
                icon={<Zap size={16} />}
                label={t.insightsScreen.avgSession}
                value={`${stats.avgSessionMinutes}m`}
              />
            </div>
          </div>

          {/* AI Duration Insight */}
          <div className="mb-8">
            <DurationInsight sessions={sessions} />
          </div>

          {/* Best Times Chart */}
          <div className="mb-8">
            <h2 className="text-zinc-600 text-xs uppercase tracking-widest font-semibold mb-4 flex items-center gap-2">
              <Timer size={12} />
              {t.insightsScreen.bestFocusHours}
            </h2>
            <div className="bg-zinc-900/30 border border-zinc-800/50 rounded-2xl p-5">
              <BestTimesChart sessions={sessions} />
            </div>
          </div>

          {/* Focus Heatmap */}
          <div className="mb-8">
            <h2 className="text-zinc-600 text-xs uppercase tracking-widest font-semibold mb-4 flex items-center gap-2">
              <Grid3X3 size={12} />
              {t.insightsScreen.focusHeatmap}
            </h2>
            <div className="bg-zinc-900/30 border border-zinc-800/50 rounded-2xl p-5">
              <FocusHeatmap sessions={sessions} />
            </div>
          </div>

          {/* Today & This Week Section */}
          <div className="mb-8">
            <h2 className="text-zinc-600 text-xs uppercase tracking-widest font-semibold mb-4">{t.insightsScreen.thisPeriod}</h2>
            <div className="space-y-3">
              <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 rounded-2xl p-5">
                <div className="flex items-center gap-2 text-zinc-500 text-xs uppercase tracking-widest font-mono mb-3">
                  <Calendar size={12} />
                  {t.insightsScreen.today}
                </div>
                <div className="flex justify-between items-end">
                  <div>
                    <div className="text-4xl font-light text-zinc-100 font-mono tabular-nums">
                      {stats.todayMinutes}
                    </div>
                    <div className="text-xs text-zinc-600 mt-1">{t.insightsScreen.min}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-light text-zinc-200 font-mono">
                      {stats.todayTasks}
                    </div>
                    <div className="text-xs text-zinc-600">{t.insightsScreen.tasks}</div>
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 rounded-2xl p-5">
                <div className="flex items-center gap-2 text-zinc-500 text-xs uppercase tracking-widest font-mono mb-3">
                  <Calendar size={12} />
                  {t.insightsScreen.thisWeek}
                </div>
                <div className="text-4xl font-light text-zinc-100 font-mono tabular-nums">
                  {stats.weekMinutes}
                </div>
                <div className="text-xs text-zinc-600 mt-1">{t.insightsScreen.minutesFocused}</div>
              </div>
            </div>
          </div>

          {/* 7-Day Chart */}
          <div className="mb-8">
            <h2 className="text-zinc-600 text-xs uppercase tracking-widest font-semibold mb-4">
              {t.insightsScreen.last7Days}
            </h2>
            <div className="bg-zinc-900/30 border border-zinc-800/50 rounded-2xl p-6">
              {stats.last7Days.every(day => day.totalMinutes === 0) ? (
                <div className="flex flex-col items-center justify-center h-40 text-center">
                  <Calendar size={24} className="text-zinc-700 mb-2" />
                  <p className="text-zinc-600 text-sm">{t.insightsScreen.noRecentSessions}</p>
                </div>
              ) : (
                <div className="flex items-end justify-between gap-2 h-40">
                  {stats.last7Days.map((day, idx) => {
                    const heightPercent = maxMinutes > 0 ? (day.totalMinutes / maxMinutes) * 100 : 0;
                    return (
                      <motion.div
                        key={idx}
                        className="flex-1 flex flex-col items-center gap-2"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.05 }}
                      >
                        <div className="w-full relative" style={{ height: '100px' }}>
                          <div
                            className="absolute bottom-0 w-full bg-zinc-600 rounded-t-lg hover:bg-zinc-500 transition-colors cursor-pointer"
                            style={{ height: `${heightPercent}%`, minHeight: day.totalMinutes > 0 ? '4px' : '0' }}
                            title={`${day.totalMinutes} minutes`}
                          />
                        </div>
                        <div className="text-[10px] text-zinc-600 font-mono w-full text-center truncate">{day.date}</div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div>
            <h2 className="text-zinc-600 text-xs uppercase tracking-widest font-semibold mb-4">{t.insightsScreen.areasToImprove}</h2>
            <div className="grid grid-cols-2 gap-3">
              <StatCard
                icon={<AlertCircle size={16} />}
                label={t.insightsScreen.emergencyExits}
                value={stats.emergencyExits.toString()}
              />
              <StatCard
                icon={<Frown size={16} />}
                label={t.insightsScreen.interrupted}
                value={stats.interruptedSessions.toString()}
              />
              <StatCard
                icon={<TrendingUp size={16} className="rotate-180" />}
                label={t.insightsScreen.failureRate}
                value={`${stats.failureRate}%`}
              />
              <StatCard
                icon={<Zap size={16} />}
                label={t.insightsScreen.successRate}
                value={`${100 - stats.failureRate}%`}
              />
            </div>
          </div>

          <div className="h-4" />
        </>
      )}
    </div>
  );
};

const StatCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
}> = ({ icon, label, value }) => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 rounded-2xl p-4 hover:border-zinc-700/50 transition-colors"
    >
      <div className="flex items-center gap-2 mb-3">
        <div className="text-zinc-500">{icon}</div>
        <span className="text-zinc-500 text-[10px] uppercase tracking-widest font-mono">{label}</span>
      </div>
      <div className="text-3xl font-light font-mono tabular-nums text-zinc-100">{value}</div>
    </motion.div>
  );
};

export default InsightsScreen;

