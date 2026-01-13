/**
 * Additional store actions for new features
 * This file contains action implementations that can be integrated into the main store
 */

import { v4 as uuidv4 } from 'uuid';
import { Task, FocusInsight } from '../types';
import { db } from './db';
import { backgroundMusic } from './backgroundMusic';
import { generateInsights, shouldShowInsights } from './focusPatterns';
import { calculateSuggestedDuration, adjustForRecentPerformance } from './dynamicFocusLength';
import { triggerHaptic, HAPTIC_PATTERNS } from './deviceIntegration';

/**
 * Music Settings Actions
 */
export const musicActions = {
  setMusicEnabled: (set: any, get: any) => (enabled: boolean) => {
    set({ musicEnabled: enabled });

    // If disabling, stop any playing music
    if (!enabled) {
      backgroundMusic.stop();
    }
  },

  setMusicVolume: (set: any) => (volume: number) => {
    set({ musicVolume: volume });
    backgroundMusic.setVolume(volume);
  },
};

/**
 * Task Chunking Actions
 */
export const taskChunkingActions = {
  generateSubtasks: (set: any, get: any) => (taskId: string, subtaskTitles: string[]) => {
    const state = get();
    const parentTask = state.tasks.find((t: Task) => t.id === taskId);
    if (!parentTask) return;

    // Create subtasks
    const subtasks: Task[] = subtaskTitles.map((title) => ({
      id: uuidv4(),
      title,
      durationMinutes: Math.floor(parentTask.durationMinutes / subtaskTitles.length),
      createdAt: Date.now(),
      parentTaskId: taskId,
      isSubtask: true,
    }));

    // Update parent task with subtask references
    const updatedParentTask = {
      ...parentTask,
      subtasks: subtasks.map((s) => s.id),
    };

    const updatedTasks = [
      ...state.tasks.filter((t: Task) => t.id !== taskId),
      updatedParentTask,
      ...subtasks,
    ];

    set({ tasks: updatedTasks });

    // Persist to IndexedDB
    db.saveTasks(updatedTasks).catch(console.error);
  },

  setActiveSubtask: (set: any) => (subtaskId: string | null) => {
    set({ activeSubtaskId: subtaskId });
  },

  completeSubtaskAndShowNext: (set: any, get: any) => (subtaskId: string) => {
    const state = get();
    const subtask = state.tasks.find((t: Task) => t.id === subtaskId);
    if (!subtask || !subtask.parentTaskId) return;

    // Complete current subtask
    const now = Date.now();
    const updatedTasks = state.tasks.map((t: Task) =>
      t.id === subtaskId ? { ...t, completedAt: now } : t
    );

    // Find next incomplete subtask
    const parentTask = state.tasks.find((t: Task) => t.id === subtask.parentTaskId);
    if (!parentTask || !parentTask.subtasks) {
      set({ tasks: updatedTasks, activeSubtaskId: null });
      return;
    }

    const nextSubtaskId = parentTask.subtasks.find((sid) => {
      const task = updatedTasks.find((t: Task) => t.id === sid);
      return task && !task.completedAt;
    });

    set({
      tasks: updatedTasks,
      activeSubtaskId: nextSubtaskId || null,
    });

    // Persist to IndexedDB
    db.saveTasks(updatedTasks).catch(console.error);

    // Device feedback
    triggerHaptic(HAPTIC_PATTERNS.TASK_COMPLETE);
  },
};

/**
 * Weekly Review Actions
 * TODO: Implement WeeklyReviewNote type and weeklyReview module
 */
// export const weeklyReviewActions = {
//   saveWeeklyReview: (set: any) => (note: WeeklyReviewNote) => {
//     set((state: any) => ({
//       weeklyReviewNotes: [...state.weeklyReviewNotes, note],
//       lastWeeklyReviewDate: Date.now(),
//     }));
//
//     // Persist to IndexedDB
//     db.saveWeeklyReview(note).catch(console.error);
//   },
//
//   shouldShowWeeklyReview: (get: any) => () => {
//     const state = get();
//     return shouldShowWeeklyReview(state.lastWeeklyReviewDate);
//   },
// };

/**
 * Focus Patterns Actions
 */
export const focusPatternsActions = {
  dismissInsight: (set: any) => (insightId: string) => {
    set((state: any) => ({
      dismissedInsights: [...state.dismissedInsights, insightId],
    }));
  },

  getActiveInsights: (set: any, get: any) => (): FocusInsight[] => {
    const state = get();

    // Check if we should show insights (max once per day)
    if (!shouldShowInsights(state.lastInsightShownDate)) {
      return [];
    }

    // Generate insights based on sessions
    const insights = generateInsights(state.sessions, state.dismissedInsights);

    // Update last shown date if we have insights
    if (insights.length > 0) {
      set({ lastInsightShownDate: Date.now() });
    }

    return insights;
  },
};

/**
 * Dynamic Focus Length Actions
 */
export const dynamicFocusActions = {
  calculateSuggestedDuration: (set: any, get: any) => (): number => {
    const state = get();
    const baseDuration = calculateSuggestedDuration(state.sessions);
    const adjusted = adjustForRecentPerformance(baseDuration, state.sessions.slice(-10));

    set({ suggestedFocusDuration: adjusted });
    return adjusted;
  },
};

