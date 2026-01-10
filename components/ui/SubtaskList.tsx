/**
 * Subtask List Component
 * Shows ALL subtasks with checkboxes for tracking progress
 */

import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, Circle } from 'lucide-react';
import { Task } from '../../types';
import { useLocale } from '../../hooks/useLocale';

interface SubtaskListProps {
  parentTask: Task;
  subtasks: Task[];
  onToggleSubtask: (subtaskId: string) => void;
}

export function SubtaskList({
  parentTask,
  subtasks,
  onToggleSubtask,
}: SubtaskListProps) {
  const { t } = useLocale();

  const completedCount = subtasks.filter(st => st.completedAt).length;
  const totalCount = subtasks.length;
  const progressPercent = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="w-full space-y-3"
    >
      {/* Progress Header */}
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-wider text-zinc-500 font-mono">
          {t?.subtasks?.progress || 'Progress'}
        </span>
        <span className="text-xs font-mono text-zinc-500">
          {completedCount}/{totalCount}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progressPercent}%` }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="h-full bg-zinc-600"
        />
      </div>

      {/* Subtasks List */}
      <div className="space-y-2 mt-4">
        <AnimatePresence mode="popLayout">
          {subtasks.map((subtask, index) => (
            <motion.button
              key={subtask.id}
              type="button"
              onClick={() => onToggleSubtask(subtask.id)}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.2, delay: index * 0.05 }}
              className={`w-full flex items-start gap-3 p-3 rounded-xl border transition-all duration-200 ${
                subtask.completedAt
                  ? 'bg-zinc-800/30 border-zinc-800 opacity-60'
                  : 'bg-zinc-800/50 border-zinc-700 hover:bg-zinc-800 hover:border-zinc-600'
              }`}
            >
              {/* Checkbox Icon */}
              <div className="flex-shrink-0 mt-0.5">
                {subtask.completedAt ? (
                  <CheckCircle2 className="w-5 h-5 text-zinc-500" />
                ) : (
                  <Circle className="w-5 h-5 text-zinc-600" />
                )}
              </div>

              {/* Subtask Content */}
              <div className="flex-1 text-left min-w-0">
                <h4
                  className={`text-sm font-light leading-relaxed ${
                    subtask.completedAt
                      ? 'text-zinc-500 line-through'
                      : 'text-zinc-200'
                  }`}
                >
                  {subtask.title}
                </h4>
                {subtask.description && (
                  <p
                    className={`text-xs mt-1 ${
                      subtask.completedAt ? 'text-zinc-600' : 'text-zinc-500'
                    }`}
                  >
                    {subtask.description}
                  </p>
                )}
              </div>
            </motion.button>
          ))}
        </AnimatePresence>
      </div>

      {/* Encouragement Message */}
      {completedCount === totalCount && totalCount > 0 && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          className="mt-4 p-3 bg-zinc-800/30 border border-zinc-700 rounded-xl text-center"
        >
          <p className="text-sm text-zinc-400">
            {t?.subtasks?.allComplete || 'All subtasks complete! 🎉'}
          </p>
        </motion.div>
      )}
    </motion.div>
  );
}
