import React, { useMemo, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';
import type { FocusSession } from '../../types';
import { generateHeatmapData } from '../../lib/focusAnalytics';
import { useLocale } from '../../hooks/useLocale';

interface FocusHeatmapProps {
    sessions: FocusSession[];
}

interface TooltipData {
    day: string;
    hour: number;
    minutes: number;
    sessions: number;
    screenX: number;
    screenY: number;
}

const HOURS = [0, 6, 12, 18]; // Show labels at these hours

/**
 * Focus Heatmap - 7×24 grid showing focus intensity
 * Vanilla SVG for minimal bundle size
 */
export const FocusHeatmap: React.FC<FocusHeatmapProps> = ({ sessions }) => {
    const { t } = useLocale();
    const [tooltip, setTooltip] = useState<TooltipData | null>(null);

    // Weekday abbreviations from translations
    const DAYS = [
        t.weekdays.short.sunday,
        t.weekdays.short.monday,
        t.weekdays.short.tuesday,
        t.weekdays.short.wednesday,
        t.weekdays.short.thursday,
        t.weekdays.short.friday,
        t.weekdays.short.saturday,
    ];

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
                {t.focusHeatmap.needMoreSessions}
            </div>
        );
    }

    const cellSize = 14;
    const gap = 2;
    const labelWidth = 32;
    const labelHeight = 20;
    const width = labelWidth + 24 * (cellSize + gap);
    const height = labelHeight + 7 * (cellSize + gap);

    const handleCellClick = (
        e: React.MouseEvent,
        dayIndex: number,
        hourIndex: number,
        cell: { minutes: number; sessions: number }
    ) => {
        const rect = (e.target as SVGRectElement).getBoundingClientRect();

        setTooltip({
            day: DAYS[dayIndex],
            hour: hourIndex,
            minutes: cell.minutes > 0 ? Math.max(1, Math.round(cell.minutes)) : 0,
            sessions: cell.sessions,
            screenX: rect.left + rect.width / 2,
            screenY: rect.top,
        });
    };

    // Close tooltip when clicking anywhere outside
    useEffect(() => {
        if (!tooltip) return;

        const handleClickOutside = () => setTooltip(null);
        document.addEventListener('click', handleClickOutside);

        return () => document.removeEventListener('click', handleClickOutside);
    }, [tooltip]);

    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="relative"
            onClick={() => setTooltip(null)}
        >
            <svg viewBox={`0 0 ${width} ${height}`} className="block mx-auto w-full max-w-full" preserveAspectRatio="xMidYMid meet">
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
                                    fill={cell.minutes > 0 ? '#fafafa' : '#27272a'}
                                    fillOpacity={opacity}
                                    className="cursor-pointer hover:stroke-zinc-500 hover:stroke-1"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ delay: (dayIndex * 24 + hourIndex) * 0.002 }}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleCellClick(e, dayIndex, hourIndex, cell);
                                    }}
                                />
                            );
                        })}
                    </g>
                ))}
            </svg>

            {/* Tooltip via Portal */}
            {tooltip && createPortal(
                <AnimatePresence>
                    <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 4 }}
                        className="fixed bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-3 text-xs font-mono shadow-xl z-[9999] pointer-events-none whitespace-nowrap"
                        style={{
                            left: tooltip.screenX,
                            top: tooltip.screenY - 60,
                            transform: 'translateX(-50%)',
                        }}
                    >
                        <div className="text-zinc-100 font-medium text-sm">
                            {tooltip.day} {tooltip.hour}:00
                        </div>
                        <div className="text-zinc-400 mt-1">
                            {tooltip.minutes} {t.focusHeatmap.minutes} · {tooltip.sessions} {t.focusHeatmap.sessions}
                        </div>
                    </motion.div>
                </AnimatePresence>,
                document.body
            )}

            {/* Legend */}
            <div className="flex items-center justify-center gap-2 mt-3 text-[10px] text-zinc-600 font-mono">
                <span>{t.focusHeatmap.less}</span>
                {[0.1, 0.3, 0.5, 0.7, 1].map((opacity, i) => (
                    <div
                        key={i}
                        className="w-3 h-3 rounded-sm"
                        style={{ backgroundColor: `rgba(250, 250, 250, ${opacity})` }}
                    />
                ))}
                <span>{t.focusHeatmap.more}</span>
            </div>
        </motion.div>
    );
};
