import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Clock } from 'lucide-react';
import type { FocusSession } from '../../types';
import { analyzeBestHours } from '../../lib/focusAnalytics';
import { useLocale } from '../../hooks/useLocale';

interface BestTimesChartProps {
    sessions: FocusSession[];
}

/**
 * Horizontal bar chart showing best performing hours
 */
export const BestTimesChart: React.FC<BestTimesChartProps> = ({ sessions }) => {
    const { t } = useLocale();
    const bestHours = useMemo(() => {
        return analyzeBestHours(sessions).slice(0, 5); // Top 5
    }, [sessions]);

    if (bestHours.length < 2) {
        return (
            <div className="text-center py-6 text-zinc-600 text-sm">
                {t.insightsScreen.needMoreData}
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
        <div className="space-y-2.5">
            {bestHours.map((hourStats, idx) => (
                <motion.div
                    key={hourStats.hour}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className="flex items-center gap-2.5"
                >
                    <div className="w-14 text-xs text-zinc-500 font-mono text-right flex-shrink-0">
                        {formatHour(hourStats.hour)}
                    </div>
                    <div className="flex-1 h-7 bg-zinc-800/50 rounded-lg overflow-hidden relative border border-zinc-800">
                        <motion.div
                            className="h-full rounded-lg"
                            style={{
                                background: idx === 0
                                    ? 'linear-gradient(90deg, #f97316, #fb923c)'
                                    : 'linear-gradient(90deg, #52525b, #71717a)',
                                opacity: idx === 0 ? 1 : 0.8,
                            }}
                            initial={{ width: 0 }}
                            animate={{ width: `${(hourStats.successRate / maxRate) * 100}%` }}
                            transition={{ delay: idx * 0.1 + 0.2, duration: 0.5 }}
                        />
                        <div className="absolute inset-0 flex items-center justify-between px-2.5">
                            <span className="text-[10px] font-mono text-zinc-400">
                                {hourStats.totalCount} {hourStats.totalCount === 1 ? 'session' : 'sessions'}
                            </span>
                            <span className="text-xs font-mono text-zinc-100 font-medium">
                                {hourStats.successRate}%
                            </span>
                        </div>
                    </div>
                </motion.div>
            ))}

            {bestHours.length > 0 && (
                <div className="flex items-center gap-2 mt-4 pt-3 border-t border-zinc-800/50 text-xs text-zinc-500">
                    <Clock size={12} />
                    <span>
                        {t.insightsScreen.bestTime}: <span className="text-orange-500 font-medium">{formatHour(bestHours[0].hour)}</span>
                    </span>
                </div>
            )}
        </div>
    );
};

