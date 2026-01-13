import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, Check, Trash2 } from 'lucide-react';
import { useStore } from '../../store';
import { useLocale } from '../../hooks/useLocale';
import type { ThoughtDump } from '../../types';

interface ThoughtDumpListProps {
    thoughts: ThoughtDump[];
    showClearButton?: boolean;
}

export const ThoughtDumpList: React.FC<ThoughtDumpListProps> = ({
    thoughts,
    showClearButton = true,
}) => {
    const { markThoughtReviewed, clearReviewedThoughts } = useStore();
    const { t } = useLocale();

    const unreviewedThoughts = thoughts.filter((t) => !t.reviewed);
    const hasReviewedThoughts = thoughts.some((t) => t.reviewed);

    if (thoughts.length === 0) {
        return null;
    }

    const formatTime = (timestamp: number) => {
        const date = new Date(timestamp);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-zinc-900/50 border border-zinc-800/50 rounded-2xl p-4"
        >
            {/* Header */}
            <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-500" />
                    <span className="text-xs text-zinc-500 uppercase tracking-wider font-mono">
                        {t?.thoughtDump?.title || 'Captured Thoughts'}
                    </span>
                    {unreviewedThoughts.length > 0 && (
                        <span className="text-xs text-amber-500/80 font-mono">
                            ({unreviewedThoughts.length})
                        </span>
                    )}
                </div>

                {showClearButton && hasReviewedThoughts && (
                    <button
                        onClick={clearReviewedThoughts}
                        className="flex items-center gap-1 text-xs text-zinc-600 hover:text-zinc-400 transition-colors"
                    >
                        <Trash2 size={12} />
                        <span>{t?.thoughtDump?.clearReviewed || 'Clear reviewed'}</span>
                    </button>
                )}
            </div>

            {/* Thoughts List */}
            <div className="space-y-2">
                <AnimatePresence mode="popLayout">
                    {thoughts.map((thought) => (
                        <motion.div
                            key={thought.id}
                            layout
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 10, height: 0 }}
                            className={`flex items-start gap-3 p-3 rounded-xl transition-colors ${thought.reviewed
                                    ? 'bg-zinc-800/30 opacity-50'
                                    : 'bg-zinc-800/50'
                                }`}
                        >
                            <button
                                onClick={() => markThoughtReviewed(thought.id)}
                                disabled={thought.reviewed}
                                className={`flex-shrink-0 w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${thought.reviewed
                                        ? 'bg-zinc-700 border-zinc-600 text-zinc-500'
                                        : 'border-zinc-600 hover:border-zinc-500 hover:bg-zinc-700/50 text-transparent hover:text-zinc-500'
                                    }`}
                            >
                                {thought.reviewed && <Check size={12} />}
                            </button>

                            <div className="flex-1 min-w-0">
                                <p
                                    className={`text-sm leading-relaxed ${thought.reviewed ? 'text-zinc-600 line-through' : 'text-zinc-300'
                                        }`}
                                >
                                    {thought.content}
                                </p>
                                <span className="text-[10px] text-zinc-600 font-mono mt-1 block">
                                    {formatTime(thought.capturedAt)}
                                </span>
                            </div>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>
        </motion.div>
    );
};

