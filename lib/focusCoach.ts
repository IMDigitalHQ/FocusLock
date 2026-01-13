/**
 * Focus Coach Engine
 * Rule-based triggering + LLM-generated messages for personalized coaching
 * Privacy-first: all processing happens locally
 *
 * NOTE: LLM features are lazy-loaded to reduce bundle size.
 * The Local LLM (~21MB) is only loaded when actually needed.
 */

import { FocusSession } from '../types';
import { loadLocalLLM, isLocalLLMLoaded } from './lazyAI';
import { getTimeOfDay } from './focusPatterns';

// ==================== TYPES ====================

export type TriggerMoment = 'start' | 'during' | 'end' | 'break';

export interface CoachContext {
    // Current session
    session: FocusSession | null;
    currentDurationMs: number;
    tasksCompletedToday: number;
    estimatedTaskDurationMs: number;

    // Historical data
    sessions: FocusSession[];
    consecutiveSuccesses: number;
    totalSessionsEver: number;

    // Time context
    timeOfDay: 'morning' | 'afternoon' | 'evening' | 'night';
    dayOfWeek: string;

    // Pattern insights
    bestTimeOfDay: string | null;
    avgSessionLengthMs: number;
    daysActiveThisWeek: number;

    // Coach state
    hadRecentBreach: boolean;
}

export interface CoachRule {
    id: string;
    triggerMoment: TriggerMoment;
    condition: (ctx: CoachContext) => boolean;
    priority: number;
    promptHint: string; // Hint for LLM about what kind of message to generate
}

export interface CoachState {
    lastCoachMessageTime: number | null;
    coachMessagesToday: number;
    lastCoachResetDate: string | null;
    sessionCoachShown: boolean;
}

// ==================== COACH RULES ====================

const COACH_RULES: CoachRule[] = [
    // HIGH PRIORITY (80-100)
    {
        id: 'first-session',
        triggerMoment: 'start',
        priority: 100,
        condition: (ctx) => ctx.totalSessionsEver === 0,
        promptHint: 'Dit is de allereerste focussessie. Heet welkom, kort en warm.',
    },
    {
        id: 'back-on-track',
        triggerMoment: 'start',
        priority: 90,
        condition: (ctx) => ctx.hadRecentBreach && ctx.consecutiveSuccesses === 0,
        promptHint: 'Gebruiker begint weer na een eerdere onderbreking. Moedig aan zonder te veroordelen.',
    },
    {
        id: 'streak-3',
        triggerMoment: 'start',
        priority: 85,
        condition: (ctx) => ctx.consecutiveSuccesses >= 3,
        promptHint: 'Gebruiker heeft 3+ succesvolle sessies. Benoem het momentum.',
    },
    {
        id: 'streak-7',
        triggerMoment: 'start',
        priority: 88,
        condition: (ctx) => ctx.consecutiveSuccesses >= 7,
        promptHint: 'Gebruiker heeft 7+ succesvolle sessies. Erken hun consistentie.',
    },

    // MEDIUM PRIORITY (50-79)
    {
        id: 'quick-win',
        triggerMoment: 'end',
        priority: 75,
        condition: (ctx) => ctx.currentDurationMs < 15 * 60 * 1000 && ctx.tasksCompletedToday > 0,
        promptHint: 'Korte maar voltooide sessie. Kleine overwinning, waardeer het.',
    },
    {
        id: 'task-done',
        triggerMoment: 'end',
        priority: 70,
        condition: (ctx) => ctx.currentDurationMs >= 15 * 60 * 1000,
        promptHint: 'Taak afgerond na goede focustijd. Erken het werk.',
    },
    {
        id: 'halfway',
        triggerMoment: 'during',
        priority: 65,
        condition: (ctx) => {
            const halfwayPoint = ctx.estimatedTaskDurationMs / 2;
            const tolerance = 60 * 1000; // 1 minute tolerance
            return Math.abs(ctx.currentDurationMs - halfwayPoint) < tolerance;
        },
        promptHint: 'Halverwege de geschatte taakduur. Korte aanmoediging.',
    },
    {
        id: 'break-earned',
        triggerMoment: 'break',
        priority: 60,
        condition: () => true, // Always triggers on break
        promptHint: 'Pauze verdiend. Moedig rust aan.',
    },
    {
        id: 'consistent-week',
        triggerMoment: 'end',
        priority: 55,
        condition: (ctx) => ctx.daysActiveThisWeek >= 5,
        promptHint: 'Gebruiker was 5+ dagen actief deze week. Benoem consistentie.',
    },
    {
        id: 'morning-start',
        triggerMoment: 'start',
        priority: 50,
        condition: (ctx) => ctx.timeOfDay === 'morning' && ctx.tasksCompletedToday === 0,
        promptHint: 'Ochtend, eerste sessie van de dag. Fris begin.',
    },

    // LOW PRIORITY (30-49)
    {
        id: 'evening-end',
        triggerMoment: 'end',
        priority: 45,
        condition: (ctx) => ctx.timeOfDay === 'evening',
        promptHint: 'Avondsessie afgesloten. Wens rust.',
    },
    {
        id: 'long-focus',
        triggerMoment: 'during',
        priority: 40,
        condition: (ctx) => ctx.currentDurationMs > 30 * 60 * 1000,
        promptHint: 'Al 30+ minuten gefocust. Korte erkenning.',
    },
    {
        id: 'best-time',
        triggerMoment: 'start',
        priority: 35,
        condition: (ctx) => ctx.bestTimeOfDay === ctx.timeOfDay,
        promptHint: 'Gebruiker focust op hun beste tijdstip. Subtiel benoemen.',
    },
];

// ==================== FALLBACK MESSAGES ====================

const FALLBACK_MESSAGES_NL: Record<string, string[]> = {
    'first-session': ['Welkom.', 'Fijn dat je begint.', 'Laten we focussen.'],
    'back-on-track': ['Welkom terug.', 'Mooi dat je er bent.', 'Nieuwe start.'],
    'streak-3': ['Je bouwt ritme.', 'Momentum groeit.', 'Lekker bezig.'],
    'streak-7': ['Sterke week.', 'Indrukwekkend.', 'Blijf zo doorgaan.'],
    'quick-win': ['Kleine stap telt.', 'Gedaan is gedaan.', 'Elke sessie helpt.'],
    'task-done': ['Goed gedaan.', 'Klaar.', 'Voltooid.'],
    'halfway': ['Halverwege.', 'Blijf erbij.', 'Je kunt dit.'],
    'break-earned': ['Pauze verdiend.', 'Neem afstand.', 'Even rust.'],
    'consistent-week': ['Consistentie loont.', 'Sterke week.', 'Goed volgehouden.'],
    'morning-start': ['Goedemorgen.', 'Frisse start.', 'Nieuwe dag.'],
    'evening-end': ['Rust nu.', 'Morgen weer.', 'Goed afgesloten.'],
    'long-focus': ['Goed bezig.', 'Doorzetten.', 'Sterk.'],
    'best-time': ['Je beste tijd.', 'Optimale focus.', 'Goed getimed.'],
    'generic': ['Focus begint hier.', 'Tijd voor focus.', 'Rustig aan de slag.', 'Eén ding tegelijk.', 'Hier en nu.'],
};

const FALLBACK_MESSAGES_EN: Record<string, string[]> = {
    'first-session': ['Welcome.', 'Nice to meet you.', 'Let\'s focus.'],
    'back-on-track': ['Welcome back.', 'Good to see you.', 'Fresh start.'],
    'streak-3': ['Building rhythm.', 'Momentum grows.', 'Going strong.'],
    'streak-7': ['Strong week.', 'Impressive.', 'Keep it up.'],
    'quick-win': ['Small step counts.', 'Done is done.', 'Every session helps.'],
    'task-done': ['Well done.', 'Completed.', 'Finished.'],
    'halfway': ['Halfway there.', 'Stay with it.', 'You got this.'],
    'break-earned': ['Break earned.', 'Take a step back.', 'Rest now.'],
    'consistent-week': ['Consistency pays.', 'Strong week.', 'Well kept.'],
    'morning-start': ['Good morning.', 'Fresh start.', 'New day.'],
    'evening-end': ['Rest now.', 'Tomorrow again.', 'Well closed.'],
    'long-focus': ['Going strong.', 'Keep it up.', 'Strong.'],
    'best-time': ['Your best time.', 'Optimal focus.', 'Well timed.'],
    'generic': ['Focus starts here.', 'Time to focus.', 'One thing at a time.', 'Here and now.', 'Let\'s begin.'],
};

// ==================== SYSTEM PROMPT ====================

const SYSTEM_PROMPT = `Je bent een rustige focus coach voor een productiviteitsapp.

STRIKTE REGELS:
- Maximaal 6 woorden
- Nederlands
- Geen uitroeptekens
- Geen "je moet", "probeer", of "vergeet niet"
- Geen vragen stellen
- Warm maar niet opdringerig
- Geen clichés zoals "goed bezig" of "zet hem op"

GOEDE VOORBEELDEN:
- "Mooi dat je er bent."
- "Je bent goed op weg."
- "Rust nu even."
- "Momentum bouwt zich op."
- "Welkom terug."`;

// ==================== COACH ENGINE ====================

class FocusCoachEngine {
    private recentMessages: string[] = [];

    /**
     * Initialize the LLM (call this early, e.g., on app load)
     * Lazy loads the LLM only when called
     */
    async initLLM(onProgress?: (percent: number, status: string) => void): Promise<void> {
        await loadLocalLLM(onProgress ? (progress) => {
            onProgress(progress.percent, progress.message);
        } : undefined);
    }

    /**
     * Check if the coach should show a message
     */
    canShowMessage(state: CoachState): boolean {
        const today = new Date().toISOString().split('T')[0];

        // Reset daily counter if new day
        if (state.lastCoachResetDate !== today) {
            return true;
        }

        // Max 3 messages per day
        if (state.coachMessagesToday >= 3) {
            return false;
        }

        // Max 1 per session
        if (state.sessionCoachShown) {
            return false;
        }

        return true;
    }

    /**
     * Get a coach message for the given moment
     * Returns null if no message should be shown
     */
    async getMessage(
        moment: TriggerMoment,
        context: CoachContext,
        state: CoachState,
        language: 'en' | 'nl' = 'nl'
    ): Promise<{ message: string; ruleId: string } | null> {
        // Check cooldowns
        if (!this.canShowMessage(state)) {
            return null;
        }

        // Find matching rules for this moment
        const matchingRules = COACH_RULES
            .filter(rule => rule.triggerMoment === moment)
            .filter(rule => rule.condition(context))
            .sort((a, b) => b.priority - a.priority);

        // If no rules match, use a generic message
        if (matchingRules.length === 0) {
            const message = this.getFallbackMessage('generic', language);
            return { message, ruleId: 'generic' };
        }

        // Take highest priority rule
        const rule = matchingRules[0];

        // Try LLM generation (only for Dutch - LLM is trained on Dutch prompts)
        if (language === 'nl' && isLocalLLMLoaded()) {
            const message = await this.generateWithLLM(rule, context);
            if (message) {
                return { message, ruleId: rule.id };
            }
        }

        // Fallback to templates
        const message = this.getFallbackMessage(rule.id, language);
        return { message, ruleId: rule.id };
    }

    /**
     * Generate a message using the local LLM
     * Loads LLM if not already loaded
     */
    private async generateWithLLM(rule: CoachRule, context: CoachContext): Promise<string | null> {
        const userPrompt = this.buildUserPrompt(rule, context);

        // Lazy load LLM if needed
        const llm = await loadLocalLLM();

        let attempts = 0;
        while (attempts < 3) {
            const message = await llm.generate(SYSTEM_PROMPT, userPrompt);

            if (message && !this.isTooSimilar(message)) {
                this.recentMessages.push(message);
                if (this.recentMessages.length > 10) {
                    this.recentMessages.shift();
                }
                return message;
            }

            attempts++;
        }

        return null;
    }

    /**
     * Build the user prompt for the LLM
     */
    private buildUserPrompt(rule: CoachRule, context: CoachContext): string {
        const dayNames: Record<string, string> = {
            'Sunday': 'zondag', 'Monday': 'maandag', 'Tuesday': 'dinsdag',
            'Wednesday': 'woensdag', 'Thursday': 'donderdag', 'Friday': 'vrijdag',
            'Saturday': 'zaterdag'
        };

        const timeNames: Record<string, string> = {
            'morning': 'ochtend', 'afternoon': 'middag',
            'evening': 'avond', 'night': 'nacht'
        };

        return `Situatie: ${rule.promptHint}

Context:
- Moment: ${rule.triggerMoment}
- Tijd: ${timeNames[context.timeOfDay]}, ${dayNames[context.dayOfWeek] || context.dayOfWeek}
- Sessies vandaag: ${context.tasksCompletedToday}
- Succesreeks: ${context.consecutiveSuccesses}
- Focusduur: ${Math.round(context.currentDurationMs / 60000)} minuten

Geef één rustige zin (max 6 woorden).`;
    }

    /**
     * Check if a message is too similar to recent ones
     */
    private isTooSimilar(message: string): boolean {
        const normalized = message.toLowerCase().trim();

        for (const recent of this.recentMessages) {
            const recentNorm = recent.toLowerCase().trim();

            // Exact match
            if (normalized === recentNorm) return true;

            // High similarity (shared words)
            const words1 = new Set(normalized.split(/\s+/));
            const words2 = new Set(recentNorm.split(/\s+/));
            const intersection = [...words1].filter(w => words2.has(w));
            const similarity = intersection.length / Math.max(words1.size, words2.size);

            if (similarity > 0.7) return true;
        }

        return false;
    }

    /**
     * Get a random fallback message for a rule
     */
    private getFallbackMessage(ruleId: string, language: 'en' | 'nl' = 'nl'): string {
        const messages = language === 'en' ? FALLBACK_MESSAGES_EN : FALLBACK_MESSAGES_NL;
        const options = messages[ruleId] || messages['generic'] || ['Focus.'];
        return options[Math.floor(Math.random() * options.length)];
    }

    /**
     * Build context from app state
     */
    buildContext(
        session: FocusSession | null,
        sessions: FocusSession[],
        currentDurationMs: number,
        estimatedDurationMs: number,
        consecutiveSuccesses: number,
        hadRecentBreach: boolean
    ): CoachContext {
        const now = Date.now();
        const today = new Date();
        const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();

        // Count tasks completed today
        const tasksCompletedToday = sessions.filter(
            s => s.startTime >= todayStart && s.endTime && !s.wasEmergencyExit
        ).length;

        // Calculate days active this week
        const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
        const daysActiveThisWeek = new Set(
            sessions
                .filter(s => s.startTime >= weekAgo)
                .map(s => new Date(s.startTime).toDateString())
        ).size;

        // Calculate average session length
        const completedSessions = sessions.filter(s => s.endTime && !s.wasEmergencyExit);
        const avgSessionLengthMs = completedSessions.length > 0
            ? completedSessions.reduce((sum, s) => sum + s.durationSeconds * 1000, 0) / completedSessions.length
            : 0;

        // Find best time of day
        const bestTimeOfDay = this.findBestTimeOfDay(sessions);

        return {
            session,
            currentDurationMs,
            tasksCompletedToday,
            estimatedTaskDurationMs: estimatedDurationMs,
            sessions,
            consecutiveSuccesses,
            totalSessionsEver: sessions.length,
            timeOfDay: getTimeOfDay(now),
            dayOfWeek: today.toLocaleDateString('en-US', { weekday: 'long' }),
            bestTimeOfDay,
            avgSessionLengthMs,
            daysActiveThisWeek,
            hadRecentBreach,
        };
    }

    /**
     * Analyze sessions to find best time of day
     */
    private findBestTimeOfDay(sessions: FocusSession[]): string | null {
        if (sessions.length < 5) return null;

        const stats: Record<string, { success: number; total: number }> = {
            morning: { success: 0, total: 0 },
            afternoon: { success: 0, total: 0 },
            evening: { success: 0, total: 0 },
            night: { success: 0, total: 0 },
        };

        for (const session of sessions) {
            const timeOfDay = getTimeOfDay(session.startTime);
            stats[timeOfDay].total++;
            if (!session.wasEmergencyExit && session.durationSeconds >= 15 * 60) {
                stats[timeOfDay].success++;
            }
        }

        let bestTime: string | null = null;
        let bestRate = 0;

        for (const [time, { success, total }] of Object.entries(stats)) {
            if (total >= 3) {
                const rate = success / total;
                if (rate > bestRate && rate >= 0.7) {
                    bestRate = rate;
                    bestTime = time;
                }
            }
        }

        return bestTime;
    }
}

export const focusCoach = new FocusCoachEngine();

