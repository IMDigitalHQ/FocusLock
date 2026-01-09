/**
 * Weekly Review Modal
 * Simple, voluntary reflection prompt shown once per week
 * No mandatory input, light and unobtrusive
 */

import { motion, AnimatePresence } from 'framer-motion';
import { Calendar, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from './Button';
import { useLocale } from '../../hooks/useLocale';

interface WeeklyReviewModalProps {
  isOpen: boolean;
  weekRange: string; // e.g., "Week 42 (Oct 16 - Oct 22)"
  onSave: (reflection?: string) => void;
  onSkip: () => void;
}

export function WeeklyReviewModal({
  isOpen,
  weekRange,
  onSave,
  onSkip,
}: WeeklyReviewModalProps) {
  const { t } = useLocale();
  const [reflection, setReflection] = useState('');

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-md bg-zinc-900 border border-zinc-700 rounded-3xl p-6 shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center">
                <Calendar className="w-5 h-5 text-zinc-400" />
              </div>
              <div>
                <h2 className="text-lg font-light text-zinc-50">
                  {t?.weeklyReview?.title || 'Weekly Reflection'}
                </h2>
                <p className="text-sm text-zinc-500">{weekRange}</p>
              </div>
            </div>
            <button
              onClick={onSkip}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-zinc-800 transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5 text-zinc-500" />
            </button>
          </div>

          {/* Prompts */}
          <div className="space-y-4 mb-6">
            <div>
              <p className="text-sm text-zinc-400 mb-2">
                {t?.weeklyReview?.promptGood || 'What went well this week?'}
              </p>
              <p className="text-sm text-zinc-400">
                {t?.weeklyReview?.promptDifficult || 'What was difficult?'}
              </p>
            </div>

            {/* Optional text input */}
            <textarea
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder={t?.weeklyReview?.placeholder || 'Your thoughts (optional)...'}
              className="w-full h-32 bg-zinc-800 border border-zinc-700 rounded-xl p-3 text-sm text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-zinc-600 resize-none"
              maxLength={500}
            />
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <Button variant="secondary" onClick={onSkip} className="flex-1">
              {t?.weeklyReview?.skip || 'Skip'}
            </Button>
            <Button
              variant="primary"
              onClick={() => onSave(reflection || undefined)}
              className="flex-1"
            >
              {t?.weeklyReview?.save || 'Save'}
            </Button>
          </div>

          {/* Subtle note */}
          <p className="text-xs text-zinc-600 text-center mt-4">
            {t?.weeklyReview?.note || 'Reflection is voluntary and private.'}
          </p>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
