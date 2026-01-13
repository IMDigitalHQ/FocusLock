/**
 * Progressive Strictness System
 *
 * Provides supportive structure by temporarily increasing focus requirements
 * when users repeatedly interrupt sessions, and gradually restoring freedom
 * as they demonstrate consistent focus.
 */

import { StrictnessConfig } from '../types';
import type { Translation } from './i18n/en';

/**
 * Get strictness configuration for a given integrity level
 *
 * Philosophy: Levels provide structure, not punishment
 * - Temporary (can be recovered)
 * - Predictable (clear requirements)
 * - Supportive (helpful messaging)
 */
export function getStrictnessConfig(level: number, t?: Translation): StrictnessConfig {
  // Clamp level between 0-3
  const clampedLevel = Math.max(0, Math.min(3, level));

  const configs: Record<number, StrictnessConfig> = {
    0: {
      level: 0,
      minFocusMinutes: 15,
      rewardRatio: 0.30, // 30%
      cooldownMinutes: 0,
      requiresReflection: false,
      levelName: t?.strictness.levels.normal.name ?? 'Normal',
      supportiveMessage: t?.strictness.levels.normal.message ?? 'You have full freedom. Start whenever you want.',
    },
    1: {
      level: 1,
      minFocusMinutes: 20,
      rewardRatio: 0.25, // 25%
      cooldownMinutes: 0,
      requiresReflection: false,
      levelName: t?.strictness.levels.lightlyStricter.name ?? 'Lightly Stricter',
      supportiveMessage: t?.strictness.levels.lightlyStricter.message ?? "We're tightening focus slightly to help you stay committed.",
    },
    2: {
      level: 2,
      minFocusMinutes: 25,
      rewardRatio: 0.20, // 20%
      cooldownMinutes: 5,
      requiresReflection: false,
      levelName: t?.strictness.levels.clearlyStricter.name ?? 'Clearly Stricter',
      supportiveMessage: t?.strictness.levels.clearlyStricter.message ?? 'Temporary added structure. You can handle this.',
    },
    3: {
      level: 3,
      minFocusMinutes: 30,
      rewardRatio: 0.15, // 15%
      cooldownMinutes: 15,
      requiresReflection: true,
      levelName: t?.strictness.levels.maximumSupport.name ?? 'Maximum Support',
      supportiveMessage: t?.strictness.levels.maximumSupport.message ?? 'Extra structure to get you back on track. Each session brings you closer to freedom.',
    },
  };

  return configs[clampedLevel];
}

/**
 * Calculate reward time in milliseconds based on focus duration and strictness level
 */
export function calculateReward(
  focusDurationMs: number,
  strictnessConfig: StrictnessConfig
): number {
  const minFocusMs = strictnessConfig.minFocusMinutes * 60 * 1000;

  // No reward if below minimum threshold
  if (focusDurationMs < minFocusMs) {
    return 0;
  }

  // Calculate reward based on ratio
  const calculatedReward = focusDurationMs * strictnessConfig.rewardRatio;

  // Cap at 20 minutes max (same as original system)
  const MAX_REWARD_MS = 20 * 60 * 1000;
  return Math.min(calculatedReward, MAX_REWARD_MS);
}

/**
 * Determine if a session was successful (earned reward)
 */
export function isSessionSuccessful(
  focusDurationMs: number,
  strictnessConfig: StrictnessConfig
): boolean {
  const minFocusMs = strictnessConfig.minFocusMinutes * 60 * 1000;
  return focusDurationMs >= minFocusMs;
}

/**
 * Calculate new integrity level after a failed/interrupted session
 * Maximum is 3, increases by 1 per failure
 */
export function calculateNewLevelAfterFailure(currentLevel: number): number {
  return Math.min(3, currentLevel + 1);
}

/**
 * Calculate new integrity level after a successful session
 * Decreases by 1 per success, minimum is 0
 */
export function calculateNewLevelAfterSuccess(
  currentLevel: number,
  consecutiveSuccesses: number
): number {
  // After 1 successful session at any level above 0, drop one level
  if (currentLevel > 0 && consecutiveSuccesses >= 1) {
    return Math.max(0, currentLevel - 1);
  }

  return currentLevel;
}

/**
 * Check if user is currently in cooldown period
 */
export function isInCooldown(cooldownEndTime: number | null): boolean {
  if (!cooldownEndTime) return false;
  return Date.now() < cooldownEndTime;
}

/**
 * Calculate cooldown end time after an interrupted session
 */
export function calculateCooldownEndTime(strictnessConfig: StrictnessConfig): number | null {
  if (strictnessConfig.cooldownMinutes === 0) {
    return null;
  }

  return Date.now() + (strictnessConfig.cooldownMinutes * 60 * 1000);
}

/**
 * Get time remaining in cooldown (in milliseconds)
 */
export function getCooldownTimeRemaining(cooldownEndTime: number | null): number {
  if (!cooldownEndTime) return 0;

  const remaining = cooldownEndTime - Date.now();
  return Math.max(0, remaining);
}

/**
 * Format cooldown time for display
 */
export function formatCooldownTime(cooldownEndTime: number | null): string {
  const remaining = getCooldownTimeRemaining(cooldownEndTime);

  if (remaining === 0) return '';

  const minutes = Math.ceil(remaining / 60000);

  if (minutes === 1) return '1 minuut';
  return `${minutes} minuten`;
}

/**
 * Get supportive message for entering cooldown
 */
export function getCooldownMessage(strictnessConfig: StrictnessConfig): string {
  if (strictnessConfig.cooldownMinutes === 0) {
    return '';
  }

  const minutes = strictnessConfig.cooldownMinutes;
  return `Neem ${minutes} ${minutes === 1 ? 'minuut' : 'minuten'} rust voordat je opnieuw begint.`;
}

/**
 * Estimate path back to normal (level 0)
 * Returns the minimum number of successful sessions required and
 * the total focus minutes needed if each session meets its level's minimum.
 */
export function getReturnToNormalEstimate(level: number): { sessionsToNormal: number; focusMinutesToNormal: number } {
  const clampedLevel = Math.max(0, Math.min(3, level));

  let focusMinutesToNormal = 0;
  for (let current = clampedLevel; current > 0; current -= 1) {
    focusMinutesToNormal += getStrictnessConfig(current).minFocusMinutes;
  }

  return {
    sessionsToNormal: clampedLevel,
    focusMinutesToNormal,
  };
}

/**
 * Get color theme for strictness level (for UI hints)
 */
export function getStrictnessColor(level: number): string {
  const colors: Record<number, string> = {
    0: 'zinc', // Neutral
    1: 'amber', // Slight warning
    2: 'orange', // Noticeable
    3: 'red', // Maximum structure
  };

  return colors[Math.max(0, Math.min(3, level))] || 'zinc';
}

