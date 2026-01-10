/**
 * Insight Card Component
 * Displays focus pattern insights in a calm, non-intrusive way
 * No numbers, no scores - just gentle observations
 */

import React from 'react';
import { motion } from 'framer-motion';
import { Lightbulb, X } from 'lucide-react';
import { FocusInsight } from '../../types';

interface InsightCardProps {
  insight: FocusInsight;
  onDismiss: (insightId: string) => void;
}

export const InsightCard: React.FC<InsightCardProps> = ({ insight, onDismiss }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="relative bg-zinc-800 border border-zinc-700 rounded-2xl p-4 sm:p-5"
    >
      {/* Icon */}
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 mt-0.5">
          <div className="w-8 h-8 rounded-full bg-zinc-700 flex items-center justify-center">
            <Lightbulb className="w-4 h-4 text-zinc-400" />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
            {insight.message}
          </p>
        </div>

        {/* Dismiss button */}
        <button
          onClick={() => onDismiss(insight.id)}
          className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center hover:bg-zinc-700 transition-colors duration-200"
          aria-label="Dismiss insight"
        >
          <X className="w-4 h-4 text-zinc-500" />
        </button>
      </div>
    </motion.div>
  );
};
