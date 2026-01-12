import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, TrendingUp } from 'lucide-react';
import type { FocusSession } from '../../types';
import { generateDurationSuggestion, analyzeDurationSuccess } from '../../lib/focusAnalytics';

interface DurationInsightProps {
    sessions: FocusSession[];
}

/**
 * AI-like suggestion card for optimal duration
 */
export const DurationInsight: React.FC<DurationInsightProps> = ({ sessions }) => {
    const { suggestion, ranges } = useMemo(() => {
        return {
            suggestion: generateDurationSuggestion(sessions),
            ranges: analyzeDurationSuccess(sessions),
        };
    }, [sessions]);

    if (!suggestion && ranges.length < 2) {
        return null; // Not enough data
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-br from-blue-950/30 to-purple-950/30 border border-blue-900/30 rounded-2xl p-5"
        >
            {suggestion && (
                <div className="flex items-start gap-3 mb-4">
                    <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                        <Sparkles size={16} className="text-blue-400" />
                    </div>
                    <div>
                        <div className="text-[10px] uppercase tracking-wider text-blue-400/70 font-mono mb-1">
                            Insight
                        </div>
                        <p className="text-zinc-200 text-sm font-light">
                            {suggestion}
                        </p>
                    </div>
                </div>
            )}

            {/* Duration breakdown */}
            {ranges.length >= 2 && (
                <div className="space-y-2 mt-3">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-mono flex items-center gap-2">
                        <TrendingUp size={10} />
                        Duration vs Success
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        {ranges.slice(0, 4).map((range, idx) => (
                            <div
                                key={range.label}
                                className={`px-3 py-2 rounded-xl text-xs ${idx === 0 && range.successRate >= 70
                                        ? 'bg-blue-500/20 border border-blue-500/30'
                                        : 'bg-zinc-900/50'
                                    }`}
                            >
                                <div className="font-mono text-zinc-400">{range.label}</div>
                                <div className="flex items-center justify-between mt-1">
                                    <span className={`font-mono ${range.successRate >= 70 ? 'text-blue-400' : 'text-zinc-500'
                                        }`}>
                                        {range.successRate}%
                                    </span>
                                    <span className="text-[10px] text-zinc-600">
                                        {range.totalCount} sess
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </motion.div>
    );
};
