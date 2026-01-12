import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Clock } from 'lucide-react';
import type { FocusSession } from '../../types';
import { analyzeBestHours } from '../../lib/focusAnalytics';

interface BestTimesChartProps {
    sessions: FocusSession[];
}

/**
 * Horizontal bar chart showing best performing hours
 */
export const BestTimesChart: React.FC<BestTimesChartProps> = ({ sessions }) => {
    const bestHours = useMemo(() => {
        return analyzeBestHours(sessions).slice(0, 5); // Top 5
    }, [sessions]);

    if (bestHours.length < 2) {
        return (
            <div className="text-center py-6 text-zinc-600 text-sm">
                Need more varied session times
            </div>
        );
    }

    const maxRate = Math.max(...bestHours.map(h => h.successRate), 1);

    const formatHour = (hour: number): string => {
        if (hour === 0) return '12AM';
        if (hour === 12) return '12PM';
        return hour < 12 ? `${hour}AM` : `${hour - 12}PM`;
    };

    return (
        <div className="space-y-3">
            {bestHours.map((hourStats, idx) => (
                <motion.div
                    key={hourStats.hour}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className="flex items-center gap-3"
                >
                    <div className="w-12 text-xs text-zinc-500 font-mono text-right">
                        {formatHour(hourStats.hour)}
                    </div>
                    <div className="flex-1 h-6 bg-zinc-900 rounded-lg overflow-hidden relative">
                        <motion.div
                            className="h-full rounded-lg"
                            style={{
                                background: idx === 0
                                    ? 'linear-gradient(90deg, #3b82f6, #8b5cf6)'
                                    : '#3b82f6',
                                opacity: idx === 0 ? 1 : 0.6,
                            }}
                            initial={{ width: 0 }}
                            animate={{ width: `${(hourStats.successRate / maxRate) * 100}%` }}
                            transition={{ delay: idx * 0.1 + 0.2, duration: 0.5 }}
                        />
                        <div className="absolute inset-0 flex items-center justify-end pr-2">
                            <span className="text-[10px] font-mono text-zinc-300">
                                {hourStats.successRate}%
                            </span>
                        </div>
                    </div>
                    <div className="w-16 text-[10px] text-zinc-600 font-mono">
                        {hourStats.totalCount} sess
                    </div>
                </motion.div>
            ))}

            {bestHours.length > 0 && (
                <div className="flex items-center gap-2 mt-4 text-xs text-zinc-500">
                    <Clock size={12} />
                    <span>
                        Best time: <span className="text-zinc-300">{formatHour(bestHours[0].hour)}</span>
                    </span>
                </div>
            )}
        </div>
    );
};
