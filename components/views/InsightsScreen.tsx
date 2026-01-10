import React, { useMemo, useState, useEffect } from 'react';
import { useStore } from '../../store';
import { Button } from '../ui/Button';
import { ArrowLeft, TrendingUp, Clock, Target, Calendar, Zap } from 'lucide-react';
import { motion } from 'framer-motion';
import { InsightCard } from '../ui/InsightCard';
import type { FocusInsight } from '../../types';

interface DayStats {
  date: string;
  totalMinutes: number;
  sessionsCount: number;
  tasksCompleted: number;
}

const InsightsScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { tasks, sessions, getActiveInsights, dismissInsight } = useStore();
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
    };
  }, [tasks, sessions]);

  const maxMinutes = Math.max(...stats.last7Days.map(d => d.totalMinutes), 1);

  return (
    <div className="h-full flex flex-col p-6 max-w-md mx-auto w-full overflow-y-auto">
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
            <h1 className="text-2xl font-light tracking-tight text-white">Insights</h1>
            <p className="text-zinc-600 text-xs">Performance metrics</p>
          </div>
        </div>
      </header>

      {/* Focus Patterns Insights */}
      {insights.length > 0 && (
        <div className="space-y-3 mb-8">
          <h2 className="text-zinc-600 text-xs uppercase tracking-widest font-semibold mb-4">Focus Patterns</h2>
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

      {/* Key Stats Grid */}
      <div className="grid grid-cols-2 gap-3 mb-8">
        <StatCard
          icon={<TrendingUp size={16} />}
          label="Streak"
          value={`${stats.streak}d`}
          color="text-zinc-100"
        />
        <StatCard
          icon={<Clock size={16} />}
          label="Total Time"
          value={`${Math.floor(stats.totalFocusMinutes / 60)}h ${stats.totalFocusMinutes % 60}m`}
          color="text-zinc-100"
        />
        <StatCard
          icon={<Target size={16} />}
          label="Tasks Done"
          value={stats.totalTasksCompleted.toString()}
          color="text-zinc-100"
        />
        <StatCard
          icon={<Zap size={16} />}
          label="Avg Session"
          value={`${stats.avgSessionMinutes}m`}
          color="text-zinc-100"
        />
      </div>

      {/* Today & This Week */}
      <div className="space-y-4 mb-8">
        <div className="bg-zinc-900/50 border border-zinc-800/50 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-zinc-500 text-xs uppercase tracking-widest font-mono mb-4">
            <Calendar size={12} />
            Today
          </div>
          <div className="flex justify-between items-end">
            <div>
              <div className="text-3xl font-light text-zinc-100 font-mono tabular-nums">
                {stats.todayMinutes}
              </div>
              <div className="text-xs text-zinc-600 mt-1">minutes focused</div>
            </div>
            <div className="text-right">
              <div className="text-lg font-medium text-zinc-300 font-mono">
                {stats.todayTasks}
              </div>
              <div className="text-xs text-zinc-600">tasks</div>
            </div>
          </div>
        </div>

        <div className="bg-zinc-900/50 border border-zinc-800/50 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-zinc-500 text-xs uppercase tracking-widest font-mono mb-4">
            <Calendar size={12} />
            This Week
          </div>
          <div className="text-3xl font-light text-zinc-100 font-mono tabular-nums">
            {stats.weekMinutes}
          </div>
          <div className="text-xs text-zinc-600 mt-1">minutes focused</div>
        </div>
      </div>

      {/* 7-Day Chart */}
      <div className="mb-8">
        <h3 className="text-zinc-600 text-xs uppercase tracking-widest font-semibold mb-4">
          Last 7 Days
        </h3>
        <div className="flex items-end justify-between gap-2 h-32">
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
                    className="absolute bottom-0 w-full bg-zinc-700 rounded-t-lg hover:bg-zinc-600 transition-colors"
                    style={{ height: `${heightPercent}%`, minHeight: day.totalMinutes > 0 ? '4px' : '0' }}
                    title={`${day.totalMinutes} minutes`}
                  />
                </div>
                <div className="text-[10px] text-zinc-600 font-mono">{day.date}</div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {stats.totalSessions === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex-1 flex flex-col items-center justify-center text-center py-12 border border-dashed border-zinc-800 rounded-2xl"
        >
          <TrendingUp size={32} className="text-zinc-800 mb-3" strokeWidth={1.5} />
          <p className="text-zinc-600 text-sm">No sessions completed yet.</p>
          <p className="text-zinc-700 text-xs mt-2">Complete your first focus session to see stats.</p>
        </motion.div>
      )}
    </div>
  );
};

const StatCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}> = ({ icon, label, value, color }) => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-zinc-900/50 border border-zinc-800/50 rounded-2xl p-4"
    >
      <div className="flex items-center gap-2 text-zinc-600 mb-3">
        {icon}
        <span className="text-[10px] uppercase tracking-widest font-mono">{label}</span>
      </div>
      <div className={`text-2xl font-light font-mono tabular-nums ${color}`}>
        {value}
      </div>
    </motion.div>
  );
};

export default InsightsScreen;
