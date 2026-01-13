/**
 * Subtask View Component
 * Shows only ONE subtask at a time during focus
 * Prevents cognitive overload
 */

import { motion } from 'framer-motion';
import { CheckCircle2, Circle } from 'lucide-react';
import { Task } from '../../types';
import { useLocale } from '../../hooks/useLocale';

interface SubtaskViewProps {
  subtask: Task;
  currentIndex: number;
  totalSubtasks: number;
  onComplete: (subtaskId: string) => void;
}

export function SubtaskView({
  subtask,
  currentIndex,
  totalSubtasks,
  onComplete,
}: SubtaskViewProps) {
  const { t } = useLocale();

  return (
    <motion.div
      key={subtask.id}
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.3 }}
      className="space-y-4"
    >
      {/* Progress indicator */}
      <div className="flex items-center gap-2">
        <div className="flex-1 h-1 bg-zinc-800 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${((currentIndex + 1) / totalSubtasks) * 100}%` }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="h-full bg-zinc-600"
          />
        </div>
        <span className="text-xs font-mono text-zinc-500">
          {currentIndex + 1}/{totalSubtasks}
        </span>
      </div>

      {/* Current subtask */}
      <div className="bg-zinc-800/50 border border-zinc-700 rounded-2xl p-5">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 mt-1">
            {subtask.completedAt ? (
              <CheckCircle2 className="w-5 h-5 text-zinc-500" />
            ) : (
              <Circle className="w-5 h-5 text-zinc-600" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-light text-zinc-200 leading-relaxed">
              {subtask.title}
            </h3>
            {subtask.description && (
              <p className="text-sm text-zinc-500 mt-1">{subtask.description}</p>
            )}
          </div>
        </div>

        {/* Complete button */}
        {!subtask.completedAt && (
          <button
            type="button"
            onClick={() => onComplete(subtask.id)}
            className="mt-4 w-full py-2.5 bg-zinc-700 hover:bg-zinc-600 text-zinc-200 text-sm rounded-xl transition-colors duration-200"
          >
            {t?.subtasks?.complete || 'Complete Subtask'}
          </button>
        )}
      </div>

      {/* Encouragement */}
      {currentIndex === totalSubtasks - 1 && !subtask.completedAt && (
        <p className="text-xs text-zinc-600 text-center">
          {t?.subtasks?.lastOne || "Last one! You're almost there."}
        </p>
      )}
    </motion.div>
  );
}

