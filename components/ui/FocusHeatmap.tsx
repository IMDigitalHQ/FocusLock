import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import type { FocusSession } from '../../types';
import { generateHeatmapData } from '../../lib/focusAnalytics';

interface FocusHeatmapProps {
    sessions: FocusSession[];
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = [0, 6, 12, 18]; // Show labels at these hours

/**
 * Focus Heatmap - 7×24 grid showing focus intensity
 * Vanilla SVG for minimal bundle size
 */
export const FocusHeatmap: React.FC<FocusHeatmapProps> = ({ sessions }) => {
    const { grid, maxMinutes } = useMemo(() => {
        const data = generateHeatmapData(sessions);
        let max = 0;

        data.forEach(row => {
            row.forEach(cell => {
                if (cell.minutes > max) max = cell.minutes;
            });
        });

        return { grid: data, maxMinutes: max || 1 };
    }, [sessions]);

    if (sessions.length < 3) {
        return (
            <div className="text-center py-8 text-zinc-600 text-sm">
                Need more sessions to show heatmap
            </div>
        );
    }

    const cellSize = 14;
    const gap = 2;
    const labelWidth = 32;
    const labelHeight = 20;
    const width = labelWidth + 24 * (cellSize + gap);
    const height = labelHeight + 7 * (cellSize + gap);

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="overflow-x-auto"
        >
            <svg width={width} height={height} className="block mx-auto">
                {/* Hour labels */}
                {HOURS.map(hour => (
                    <text
                        key={hour}
                        x={labelWidth + hour * (cellSize + gap) + cellSize / 2}
                        y={12}
                        textAnchor="middle"
                        className="fill-zinc-600 text-[9px] font-mono"
                    >
                        {hour}h
                    </text>
                ))}

                {/* Grid */}
                {grid.map((row, dayIndex) => (
                    <g key={dayIndex}>
                        {/* Day label */}
                        <text
                            x={labelWidth - 6}
                            y={labelHeight + dayIndex * (cellSize + gap) + cellSize / 2 + 4}
                            textAnchor="end"
                            className="fill-zinc-600 text-[9px] font-mono"
                        >
                            {DAYS[dayIndex]}
                        </text>

                        {/* Hour cells */}
                        {row.map((cell, hourIndex) => {
                            const intensity = cell.minutes / maxMinutes;
                            const opacity = intensity > 0 ? Math.max(0.15, intensity) : 0.05;

                            return (
                                <motion.rect
                                    key={hourIndex}
                                    x={labelWidth + hourIndex * (cellSize + gap)}
                                    y={labelHeight + dayIndex * (cellSize + gap)}
                                    width={cellSize}
                                    height={cellSize}
                                    rx={2}
                                    fill={cell.minutes > 0 ? '#3b82f6' : '#27272a'}
                                    fillOpacity={opacity}
                                    className="cursor-pointer hover:stroke-zinc-500 hover:stroke-1"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ delay: (dayIndex * 24 + hourIndex) * 0.002 }}
                                >
                                    <title>
                                        {DAYS[dayIndex]} {hourIndex}:00 - {Math.round(cell.minutes)} min ({cell.sessions} sessions)
                                    </title>
                                </motion.rect>
                            );
                        })}
                    </g>
                ))}
            </svg>

            {/* Legend */}
            <div className="flex items-center justify-center gap-2 mt-3 text-[10px] text-zinc-600 font-mono">
                <span>Less</span>
                {[0.1, 0.3, 0.5, 0.7, 1].map((opacity, i) => (
                    <div
                        key={i}
                        className="w-3 h-3 rounded-sm"
                        style={{ backgroundColor: `rgba(59, 130, 246, ${opacity})` }}
                    />
                ))}
                <span>More</span>
            </div>
        </motion.div>
    );
};
