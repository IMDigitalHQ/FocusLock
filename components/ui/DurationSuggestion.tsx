/**
 * Duration Suggestion Component
 * Shows suggested focus duration with prominent display
 */

import { Clock, X } from 'lucide-react';
import { useLocale } from '../../hooks/useLocale';
import { generateSuggestionCopy } from '../../lib/dynamicFocusLength';

interface DurationSuggestionProps {
  suggestedMinutes: number;
  onAccept: () => void;
  onDismiss: () => void;
}

export function DurationSuggestion({
  suggestedMinutes,
  onAccept,
  onDismiss,
}: DurationSuggestionProps) {
  const { t, locale } = useLocale();

  const suggestionCopy = generateSuggestionCopy(suggestedMinutes, locale);

  return (
    <div className="bg-zinc-900/50 border border-zinc-800/50 rounded-2xl p-4 relative">
      {/* Close button */}
      <button
        type="button"
        onClick={onDismiss}
        className="absolute top-3 right-3 w-6 h-6 flex items-center justify-center rounded-lg text-zinc-600 hover:text-zinc-400 hover:bg-zinc-800 transition-colors"
        aria-label="Dismiss suggestion"
      >
        <X className="w-4 h-4" />
      </button>

      {/* Main suggestion with duration */}
      <div className="flex items-center gap-3 mb-3 pr-6">
        <div className="w-9 h-9 rounded-xl bg-zinc-800/50 flex items-center justify-center flex-shrink-0">
          <Clock className="w-4 h-4 text-zinc-400" />
        </div>
        <div className="flex-1">
          <p className="text-sm text-zinc-300">
            {suggestionCopy.before}
            <span className="font-semibold text-zinc-100">{suggestionCopy.duration}</span>
            {suggestionCopy.after}
          </p>
        </div>
      </div>

      {/* Accept button */}
      <button
        type="button"
        onClick={onAccept}
        className="w-full py-2.5 bg-zinc-700 hover:bg-zinc-600 text-zinc-200 text-sm rounded-xl transition-colors"
      >
        {t?.focusDuration?.accept || 'Start Session'}
      </button>
    </div>
  );
}
