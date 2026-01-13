import type { FocusSession } from '../types';

/**
 * Focus Analytics - Local-first pattern analysis
 * All calculations run client-side for privacy + speed
 */

interface HourStats {
    hour: number;
    successCount: number;
    totalCount: number;
    successRate: number;
    totalMinutes: number;
}

interface DurationRange {
    label: string;
    min: number;
    max: number;
    successCount: number;
    totalCount: number;
    successRate: number;
}

interface HeatmapCell {
    day: number; // 0 = Sunday, 6 = Saturday
    hour: number; // 0-23
    minutes: number;
    sessions: number;
}

/**
 * Analyze best performing hours of the day
 * Returns hours sorted by success rate (min 2 sessions required)
 */
export function analyzeBestHours(sessions: FocusSession[]): HourStats[] {
    const hourMap = new Map<number, { success: number; total: number; minutes: number }>();

    // Initialize all hours
    for (let h = 0; h < 24; h++) {
        hourMap.set(h, { success: 0, total: 0, minutes: 0 });
    }

    sessions.forEach(session => {
        if (!session.endTime) return;

        const hour = new Date(session.startTime).getHours();
        const stats = hourMap.get(hour)!;
        const durationMin = (session.endTime - session.startTime) / 1000 / 60;

        stats.total++;
        stats.minutes += durationMin;
        if (session.wasSuccessful) {
            stats.success++;
        }
    });

    return Array.from(hourMap.entries())
        .map(([hour, stats]) => ({
            hour,
            successCount: stats.success,
            totalCount: stats.total,
            successRate: stats.total > 0 ? Math.round((stats.success / stats.total) * 100) : 0,
            totalMinutes: Math.round(stats.minutes),
        }))
        .filter(h => h.totalCount >= 2) // Need min 2 sessions for meaningful data
        .sort((a, b) => b.successRate - a.successRate);
}

/**
 * Analyze session duration vs success correlation
 */
export function analyzeDurationSuccess(sessions: FocusSession[]): DurationRange[] {
    const ranges: DurationRange[] = [
        { label: '15-25 min', min: 15, max: 25, successCount: 0, totalCount: 0, successRate: 0 },
        { label: '25-35 min', min: 25, max: 35, successCount: 0, totalCount: 0, successRate: 0 },
        { label: '35-45 min', min: 35, max: 45, successCount: 0, totalCount: 0, successRate: 0 },
        { label: '45-60 min', min: 45, max: 60, successCount: 0, totalCount: 0, successRate: 0 },
        { label: '60+ min', min: 60, max: Infinity, successCount: 0, totalCount: 0, successRate: 0 },
    ];

    sessions.forEach(session => {
        if (!session.endTime) return;

        const durationMin = (session.endTime - session.startTime) / 1000 / 60;
        const range = ranges.find(r => durationMin >= r.min && durationMin < r.max);

        if (range) {
            range.totalCount++;
            if (session.wasSuccessful) {
                range.successCount++;
            }
        }
    });

    // Calculate success rates
    ranges.forEach(r => {
        r.successRate = r.totalCount > 0 ? Math.round((r.successCount / r.totalCount) * 100) : 0;
    });

    return ranges.filter(r => r.totalCount >= 2); // Min 2 sessions
}

/**
 * Generate AI-like duration suggestion based on patterns
 */
export function generateDurationSuggestion(sessions: FocusSession[]): string | null {
    const ranges = analyzeDurationSuccess(sessions);

    if (ranges.length < 2) {
        return null; // Not enough data
    }

    // Find best performing range with at least 3 sessions
    const bestRange = ranges
        .filter(r => r.totalCount >= 3)
        .sort((a, b) => b.successRate - a.successRate)[0];

    if (!bestRange || bestRange.successRate < 60) {
        return null; // No clear winner
    }

    // Check if it's significantly better than average
    const avgSuccessRate = ranges.reduce((sum, r) => sum + r.successRate, 0) / ranges.length;

    if (bestRange.successRate > avgSuccessRate + 10) {
        return `You perform better with ${bestRange.label} sessions`;
    }

    return null;
}

/**
 * Generate heatmap data: 7 days × 24 hours grid
 * Returns intensity (minutes) for each cell
 */
export function generateHeatmapData(sessions: FocusSession[]): HeatmapCell[][] {
    // Initialize 7×24 grid
    const grid: HeatmapCell[][] = Array.from({ length: 7 }, (_, day) =>
        Array.from({ length: 24 }, (_, hour) => ({
            day,
            hour,
            minutes: 0,
            sessions: 0,
        }))
    );

    sessions.forEach(session => {
        if (!session.endTime) return;

        const date = new Date(session.startTime);
        const day = date.getDay(); // 0 = Sunday
        const hour = date.getHours();
        const durationMin = (session.endTime - session.startTime) / 1000 / 60;

        grid[day][hour].minutes += durationMin;
        grid[day][hour].sessions++;
    });

    return grid;
}

/**
 * Get the best time slot (day + hour) for focus
 */
export function getBestTimeSlot(sessions: FocusSession[]): { day: string; hour: string } | null {
    const heatmap = generateHeatmapData(sessions);
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    let maxMinutes = 0;
    let bestSlot: { day: number; hour: number } | null = null;

    heatmap.forEach((dayData, day) => {
        dayData.forEach((cell, hour) => {
            if (cell.minutes > maxMinutes && cell.sessions >= 2) {
                maxMinutes = cell.minutes;
                bestSlot = { day, hour };
            }
        });
    });

    if (!bestSlot) return null;

    const hourStr = bestSlot.hour < 12
        ? `${bestSlot.hour || 12}AM`
        : `${bestSlot.hour === 12 ? 12 : bestSlot.hour - 12}PM`;

    return {
        day: days[bestSlot.day],
        hour: hourStr,
    };
}

