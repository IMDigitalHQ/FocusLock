/**
 * Completed Tasks List Component
 * Shows recently completed tasks with option to restore them
 */

import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, RotateCcw, ChevronDown, ChevronUp, Clock } from 'lucide-react';
import { Task } from '../../types';
import { useLocale } from '../../hooks/useLocale';
import { useState } from 'react';

interface CompletedTasksListProps {
  completedTasks: Task[];
  onRestoreTask: (taskId: string) => void;
  maxDays?: number; // Default: 30 days
}

export function CompletedTasksList({
  completedTasks,
  onRestoreTask,
  maxDays = 30,
}: CompletedTasksListProps) {
  const { t } = useLocale();
  const [isExpanded, setIsExpanded] = useState(false);

  // Filter tasks completed within the last N days
  const now = Date.now();
  const cutoffTime = now - maxDays * 24 * 60 * 60 * 1000;
  const recentlyCompleted = completedTasks
    .filter((task) => task.completedAt && task.completedAt > cutoffTime)
    .filter((task) => !task.isSubtask) // Don't show subtasks, only parent tasks
    .sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0)); // Most recent first

  if (recentlyCompleted.length === 0) {
    return null;
  }

  const formatRelativeTime = (timestamp: number): string => {
    const diff = now - timestamp;
    const minutes = Math.floor(diff / (60 * 1000));
    const hours = Math.floor(diff / (60 * 60 * 1000));
    const days = Math.floor(diff / (24 * 60 * 60 * 1000));

    if (minutes < 60) {
      return t?.completedTasks?.minutesAgo?.replace('{n}', minutes.toString()) || `${minutes}m ago`;
    }
    if (hours < 24) {
      return t?.completedTasks?.hoursAgo?.replace('{n}', hours.toString()) || `${hours}h ago`;
    }
    if (days === 1) {
      return t?.completedTasks?.yesterday || 'Yesterday';
    }
    return t?.completedTasks?.daysAgo?.replace('{n}', days.toString()) || `${days}d ago`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="w-full"
    >
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between p-4 bg-zinc-900/50 border border-zinc-800 rounded-2xl hover:bg-zinc-900/70 transition-colors"
      >
        <div className="flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-zinc-600" strokeWidth={1.5} />
          <div className="text-left">
            <h3 className="text-sm font-light text-zinc-400">
              {t?.completedTasks?.title || 'Recently Completed'}
            </h3>
            <p className="text-xs text-zinc-600 font-mono">
              {recentlyCompleted.length} {recentlyCompleted.length === 1 ? 'task' : 'tasks'}
            </p>
          </div>
        </div>
        {isExpanded ? (
          <ChevronUp className="w-4 h-4 text-zinc-600" />
        ) : (
          <ChevronDown className="w-4 h-4 text-zinc-600" />
        )}
      </button>

      {/* Expandable List */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="mt-3 bg-zinc-950 border border-zinc-800 rounded-2xl p-4 overflow-hidden relative z-10"
          >
            <div className="space-y-2 max-h-[40vh] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-zinc-900">
              {recentlyCompleted.map((task, index) => (
                <motion.div
                  key={task.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.2, delay: index * 0.05 }}
                  className="group flex items-center justify-between p-4 bg-zinc-900/50 border border-zinc-800/50 rounded-xl hover:bg-zinc-900/80 hover:border-zinc-700 transition-all"
                >
                  {/* Task Info */}
                  <div className="flex-1 min-w-0 mr-4">
                    <h4 className="text-sm font-light text-zinc-400 truncate">
                      {task.title}
                    </h4>
                    <div className="flex items-center gap-2 mt-1">
                      <Clock className="w-3 h-3 text-zinc-700" />
                      <span className="text-xs text-zinc-600 font-mono">
                        {formatRelativeTime(task.completedAt!)}
                      </span>
                      {task.subtasks && task.subtasks.length > 0 && (
                        <>
                          <span className="text-zinc-800">•</span>
                          <span className="text-xs text-zinc-600">
                            {task.subtasks.length} subtask{task.subtasks.length !== 1 ? 's' : ''}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Restore Button */}
                  <button
                    onClick={() => onRestoreTask(task.id)}
                    className="flex items-center gap-2 px-3 py-2 text-xs text-zinc-600 hover:text-zinc-400 bg-zinc-800/50 hover:bg-zinc-800 border border-zinc-700/50 hover:border-zinc-600 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                    title={t?.completedTasks?.restore || 'Restore task'}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">
                      {t?.completedTasks?.restore || 'Restore'}
                    </span>
                  </button>
                </motion.div>
              ))}
            </div>

            {/* Footer Note */}
            <p className="mt-3 text-xs text-zinc-700 text-center">
              {t?.completedTasks?.showingLast?.replace('{n}', maxDays.toString()) ||
                `Showing last ${maxDays} days`}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
