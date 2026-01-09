/**
 * Duration Suggestion Component
 * Shows suggested focus duration with gentle copy
 * No numbers shown to user unless they expand
 */

import { motion } from 'framer-motion';
import { Clock, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { useLocale } from '../../hooks/useLocale';
import { generateSuggestionCopy } from '../../lib/dynamicFocusLength';

interface DurationSuggestionProps {
  suggestedMinutes: number;
  onAccept: () => void;
  onCustom: () => void;
}

export function DurationSuggestion({
  suggestedMinutes,
  onAccept,
  onCustom,
}: DurationSuggestionProps) {
  const { t, locale } = useLocale();
  const [showDetails, setShowDetails] = useState(false);

  const suggestionCopy = generateSuggestionCopy(suggestedMinutes, locale);

  return (
    <div className="bg-zinc-800/50 border border-zinc-700 rounded-2xl p-4">
      {/* Main suggestion */}
      <div className="flex items-center gap-3 mb-3">
        <div className="w-8 h-8 rounded-full bg-zinc-700 flex items-center justify-center">
          <Clock className="w-4 h-4 text-zinc-400" />
        </div>
        <p className="flex-1 text-sm text-zinc-300">{suggestionCopy}</p>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={onAccept}
          className="flex-1 py-2 bg-zinc-700 hover:bg-zinc-600 text-zinc-200 text-sm rounded-xl transition-colors"
        >
          {t?.focusDuration?.accept || 'Start Session'}
        </button>
        <button
          onClick={onCustom}
          className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 text-sm rounded-xl border border-zinc-700 transition-colors"
        >
          {t?.focusDuration?.custom || 'Custom'}
        </button>
      </div>

      {/* Optional details toggle */}
      <button
        onClick={() => setShowDetails(!showDetails)}
        className="w-full mt-2 flex items-center justify-center gap-1 text-xs text-zinc-600 hover:text-zinc-500 transition-colors"
      >
        <span>{showDetails ? t?.focusDuration?.hideDetails || 'Hide details' : t?.focusDuration?.showDetails || 'Show details'}</span>
        {showDetails ? (
          <ChevronUp className="w-3 h-3" />
        ) : (
          <ChevronDown className="w-3 h-3" />
        )}
      </button>

      {/* Details panel */}
      {showDetails && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="mt-3 pt-3 border-t border-zinc-700"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-500">
              {t?.focusDuration?.suggested || 'Suggested duration'}
            </span>
            <span className="font-mono text-zinc-400">
              {suggestedMinutes} {t?.common?.minutes || 'min'}
            </span>
          </div>
          <p className="text-xs text-zinc-600 mt-2">
            {t?.focusDuration?.basedOn ||
              'Based on your recent focus patterns and current time of day.'}
          </p>
        </motion.div>
      )}
    </div>
  );
}
