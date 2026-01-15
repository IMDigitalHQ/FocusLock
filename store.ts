import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { AppMode, AppState, Task, FocusSession, CoachState } from './types';
import { v4 as uuidv4 } from 'uuid';
import { db } from './lib/db';
import {
  setupDeviceForFocus,
  cleanupDeviceAfterFocus,
  showNotification,
  getNotificationPermission,
  triggerHaptic,
  NOTIFICATIONS,
  HAPTIC_PATTERNS,
  NotificationOptions,
} from './lib/deviceIntegration';
import {
  getStrictnessConfig,
  calculateReward,
  isSessionSuccessful,
  calculateNewLevelAfterFailure,
  calculateNewLevelAfterSuccess,
  isInCooldown,
  calculateCooldownEndTime,
} from './lib/strictness';
import { generateInsights, shouldShowInsights, getTimeOfDay } from './lib/focusPatterns';
import { calculateSuggestedDuration, adjustForRecentPerformance } from './lib/dynamicFocusLength';
import { backgroundMusic } from './lib/backgroundMusic';
import { focusCoach } from './lib/focusCoach';
import { focusRoomService } from './lib/focusRooms';
import { FocusInsight, ThoughtDump } from './types';

const MIN_FOCUS_FOR_REWARD_MS = 15 * 60 * 1000; // 15 minutes
const REWARD_RATIO = 0.3; // 30%
const MAX_REWARD_MS = 20 * 60 * 1000; // 20 minutes max
const PERSIST_VERSION = 2; // Drop heavy history from localStorage
const PERSIST_KEY = 'focus-lock-storage';

/**
 * Helper: Check if there's a pending update and reload if focus session ended
 */
const checkPendingUpdate = (): void => {
  try {
    const pendingUpdate = localStorage.getItem('pending-update-reload');
    if (pendingUpdate === 'true') {
      localStorage.removeItem('pending-update-reload');
      // Small delay to allow cleanup to complete
      setTimeout(() => {
        window.location.reload();
      }, 500);
    }
  } catch (error) {
  }
};

/**
 * Helper: Get today's date in YYYY-MM-DD format
 */
const getTodayDate = (): string => {
  const now = new Date();
  return now.toISOString().split('T')[0];
};

/**
 * Helper: Calculate days between two dates
 */
const getDaysDifference = (date1: string, date2: string): number => {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  const diffTime = Math.abs(d2.getTime() - d1.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

/**
 * Helper: Update daily streak based on session completion
 */
const updateDailyStreak = (currentStreaks: any): any => {
  const today = getTodayDate();
  const lastDate = currentStreaks.lastSessionDate;

  if (!lastDate) {
    // First ever session
    return {
      ...currentStreaks,
      currentDailyStreak: 1,
      longestDailyStreak: Math.max(1, currentStreaks.longestDailyStreak),
      lastSessionDate: today,
    };
  }

  if (lastDate === today) {
    // Already logged a session today, no change to streak
    return currentStreaks;
  }

  const daysDiff = getDaysDifference(lastDate, today);

  if (daysDiff === 1) {
    // Consecutive day - increment streak
    const newStreak = currentStreaks.currentDailyStreak + 1;
    return {
      ...currentStreaks,
      currentDailyStreak: newStreak,
      longestDailyStreak: Math.max(newStreak, currentStreaks.longestDailyStreak),
      lastSessionDate: today,
    };
  } else {
    // Missed days - reset streak to 1
    return {
      ...currentStreaks,
      currentDailyStreak: 1,
      lastSessionDate: today,
    };
  }
};

/**
 * Helper: Increment clean session streak
 */
const incrementCleanStreak = (currentStreaks: any): any => {
  const newCleanStreak = currentStreaks.currentCleanStreak + 1;
  return {
    ...currentStreaks,
    currentCleanStreak: newCleanStreak,
    longestCleanStreak: Math.max(newCleanStreak, currentStreaks.longestCleanStreak),
  };
};

/**
 * Helper: Reset clean session streak to 0
 */
const resetCleanStreak = (currentStreaks: any): any => {
  return {
    ...currentStreaks,
    currentCleanStreak: 0,
  };
};

/**
 * Enhanced store with IndexedDB persistence
 * Uses localStorage as primary sync storage and IndexedDB for robust backup
 */
export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      // Helper: only send notifications when user enabled them and permission is granted
      notifyIfEnabled: async (options: NotificationOptions) => {
        const { notificationsEnabled } = get();
        if (!notificationsEnabled) {
          return false;
        }

        if (getNotificationPermission() !== 'granted') {
          return false;
        }

        return showNotification(options);
      },

      mode: AppMode.IDLE,
      tasks: [],
      sessions: [],
      currentSessionId: null,
      currentTaskId: null,
      unlockEndTime: null,
      lastFocusDuration: null,
      wakeLockEnabled: true, // Default: enabled
      showThoughtReview: false,
      sessionThoughtsToReview: [],
      breakClaimedDuringSession: false, // Track if user claimed their break mid-session

      // Progressive Strictness System
      focusIntegrityLevel: 0,
      consecutiveSuccesses: 0,
      cooldownEndTime: null,
      lastBreachTime: null,

      // Settings (existing + new)
      musicEnabled: false,
      musicVolume: 50,
      suggestedFocusDuration: null,
      pickupDetectionEnabled: false, // Disabled by default
      pickupDetectionPermissionGranted: false, // Track if device motion permission was granted
      notificationsEnabled: false, // Disabled by default - user must grant permission
      screenDimmerEnabled: true, // Default: enabled when wake lock is on
      dailyFocusGoalMinutes: 60, // Default: 1 hour daily goal
      userTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone, // Auto-detect user's timezone
      restModeEnabled: true, // Default: enabled - user can disable in settings

      // Focus Patterns
      dismissedInsights: [],
      lastInsightShownDate: null,

      // Task Chunking
      activeSubtaskId: null,

      // Capture & Release (Thought Dump)
      thoughtDumps: [],

      // Focus Coach
      coachState: {
        lastCoachMessageTime: null,
        coachMessagesToday: 0,
        lastCoachResetDate: null,
        sessionCoachShown: false,
      },
      currentCoachMessage: null,

      // Streaks
      streaks: {
        currentDailyStreak: 0,
        longestDailyStreak: 0,
        lastSessionDate: null,
        currentCleanStreak: 0,
        longestCleanStreak: 0,
      },

      addTask: (title, duration, parentTaskId, isUnlimited) => {
        const newTask: Task = {
          id: uuidv4(),
          title,
          durationMinutes: duration,
          isUnlimited: isUnlimited || false,
          createdAt: Date.now(),
        };

        set((state) => {
          const updatedTasks = [...state.tasks, newTask];
          // Persist to IndexedDB asynchronously
          db.saveTask(newTask).catch(() => { });
          return { tasks: updatedTasks };
        });
      },

      deleteTask: (id) => {
        set((state) => {
          const updatedTasks = state.tasks.filter((t) => t.id !== id);
          // Persist to IndexedDB asynchronously
          db.deleteTask(id).catch(() => { });
          return { tasks: updatedTasks };
        });
      },

      updateTaskDuration: (id, newDuration) => {
        set((state) => {
          const updatedTasks = state.tasks.map((t) =>
            t.id === id ? { ...t, durationMinutes: newDuration } : t
          );
          // Persist to IndexedDB asynchronously
          db.saveTasks(updatedTasks).catch(() => { });
          return { tasks: updatedTasks };
        });
      },

      restoreTask: (id) => {
        set((state) => {
          const updatedTasks = state.tasks.map((t) => {
            if (t.id === id) {
              // Remove completedAt to make it active again
              const { completedAt, ...taskWithoutCompletion } = t;
              return taskWithoutCompletion;
            }
            // Also restore subtasks if this is a parent task
            if (t.parentTaskId === id && t.completedAt) {
              const { completedAt, ...subtaskWithoutCompletion } = t;
              return subtaskWithoutCompletion;
            }
            return t;
          });

          // Persist to IndexedDB asynchronously
          db.saveTasks(updatedTasks).catch(() => { });

          // Show notification
          const task = state.tasks.find(t => t.id === id);
          if (task) {
            get().notifyIfEnabled({
              title: 'Task Restored',
              body: `"${task.title}" is back in your active tasks`,
              tag: 'task-restore',
            }).catch(() => { });
          }

          return { tasks: updatedTasks };
        });
      },

      completeTask: (id) => {
        const now = Date.now();
        const state = get();
        const currentSession = state.sessions.find(s => s.id === state.currentSessionId);
        const notify = get().notifyIfEnabled;

        // 1. Calculate Duration
        let sessionDurationMs = 0;
        if (currentSession) {
          sessionDurationMs = now - currentSession.startTime;
        }

        // 2. Update Task
        const updatedTasks = state.tasks.map((t) =>
          t.id === id ? { ...t, completedAt: now } : t
        );

        // 3. Get current strictness configuration
        const strictnessConfig = getStrictnessConfig(state.focusIntegrityLevel);

        // 4. Check if session was successful (based on strictness level)
        const wasSuccessful = isSessionSuccessful(sessionDurationMs, strictnessConfig);

        // 5. Update Session History with success tracking
        const updatedSessions = state.sessions.map(s =>
          s.id === state.currentSessionId
            ? {
              ...s,
              endTime: now,
              durationSeconds: Math.floor(sessionDurationMs / 1000),
              tasksCompleted: s.tasksCompleted + 1,
              wasSuccessful,
              integrityLevelAtStart: state.focusIntegrityLevel
            }
            : s
        );

        // 6. Calculate Reward using strictness-aware system
        let rewardMs = 0;

        // Only calculate reward if in LOCKED mode (prevent farming via debug/glitches)
        if (state.mode === AppMode.LOCKED && wasSuccessful) {
          rewardMs = calculateReward(sessionDurationMs, strictnessConfig);
        }

        // 7. Device Feedback - Task Complete
        triggerHaptic(HAPTIC_PATTERNS.TASK_COMPLETE);

        // 8. Update strictness level based on success
        let newIntegrityLevel = state.focusIntegrityLevel;
        let newConsecutiveSuccesses = state.consecutiveSuccesses;

        if (wasSuccessful) {
          // Successful session - increment consecutive successes
          newConsecutiveSuccesses += 1;
          // Reduce integrity level if we have enough successes
          newIntegrityLevel = calculateNewLevelAfterSuccess(
            state.focusIntegrityLevel,
            newConsecutiveSuccesses
          );
          // Reset consecutive successes if level changed
          if (newIntegrityLevel < state.focusIntegrityLevel) {
            newConsecutiveSuccesses = 0;
          }
        }

        // 9. Update Streaks (only for successful sessions)
        let updatedStreaks = state.streaks;
        if (wasSuccessful) {
          // Update daily streak
          updatedStreaks = updateDailyStreak(updatedStreaks);
          // Increment clean session streak
          updatedStreaks = incrementCleanStreak(updatedStreaks);
        }

        // 10. Determine Next State
        // Check if break was already claimed during this session
        const breakAlreadyClaimed = state.breakClaimedDuringSession;

        if (rewardMs > 0 && !breakAlreadyClaimed) {
          // Earned a break and hasn't claimed it yet - go to UNLOCKED

          // Check if there are unreviewed thoughts from this session
          const sessionThoughts = state.thoughtDumps.filter(
            (t) => t.sessionId === state.currentSessionId && !t.reviewed
          );

          console.log('[ThoughtReview] Session completed with break:', {
            sessionId: state.currentSessionId,
            totalThoughts: state.thoughtDumps.length,
            sessionThoughts: sessionThoughts.length,
            willShowPopup: sessionThoughts.length > 0
          });

          const newState = {
            tasks: updatedTasks,
            sessions: updatedSessions,
            mode: AppMode.UNLOCKED,
            unlockEndTime: now + rewardMs,
            lastFocusDuration: sessionDurationMs,
            currentSessionId: null,
            focusIntegrityLevel: newIntegrityLevel,
            consecutiveSuccesses: newConsecutiveSuccesses,
            streaks: updatedStreaks,
            showThoughtReview: sessionThoughts.length > 0,
            sessionThoughtsToReview: sessionThoughts,
            breakClaimedDuringSession: false, // Reset for next session
          };

          set(newState);

          // Device Feedback - Break Earned
          triggerHaptic(HAPTIC_PATTERNS.BREAK_EARNED);
          const durationMin = Math.floor(sessionDurationMs / 60000);
          const breakMin = Math.floor(rewardMs / 60000);
          notify(
            NOTIFICATIONS.TASK_COMPLETE(`${durationMin}m`, true)
          ).catch(() => { });
          notify(
            NOTIFICATIONS.BREAK_STARTED(`${breakMin}m`)
          ).catch(() => { });

          // Cleanup device features (wake lock, fullscreen) - with delay to ensure UI renders first
          setTimeout(() => {
            cleanupDeviceAfterFocus().catch(() => { });
          }, 100);

          // Persist to IndexedDB
          db.saveTasks(updatedTasks).catch(() => { });
          db.saveSessions(updatedSessions).catch(() => { });
          db.saveAppState({
            mode: newState.mode,
            currentSessionId: newState.currentSessionId,
            unlockEndTime: newState.unlockEndTime,
            lastFocusDuration: newState.lastFocusDuration,
            focusIntegrityLevel: newState.focusIntegrityLevel,
            consecutiveSuccesses: newState.consecutiveSuccesses,
          }).catch(() => { });

          // Update focus room if in a room
          if (focusRoomService.isInRoom()) {
            const tasksCompleted = currentSession ? currentSession.tasksCompleted + 1 : 1;
            focusRoomService.updateFocusState(false, null, tasksCompleted, newState.unlockEndTime, null);
            // Remove the completed task from shared tasks
            const completedTask = state.tasks.find(t => t.id === id);
            if (completedTask) {
              const sharedTasks = focusRoomService.getAllSharedTasks();
              const matchingSharedTask = sharedTasks.find(st =>
                st.title === completedTask.title &&
                st.assignedTo === focusRoomService.getLocalParticipant()?.id
              );
              if (matchingSharedTask) {
                focusRoomService.removeSharedTask(matchingSharedTask.id);
              }
            }
          }
        } else {
          // No break earned (too short) OR break was already claimed during session
          // Check if there are more tasks to do (exclude completed tasks and subtasks)
          const remainingTasks = updatedTasks.filter(t => !t.completedAt && !t.isSubtask);

          if (remainingTasks.length === 0) {
            // No more tasks - exit to dashboard

            // Check if there are unreviewed thoughts from this session
            const sessionThoughts = state.thoughtDumps.filter(
              (t) => t.sessionId === state.currentSessionId && !t.reviewed
            );

            console.log('[ThoughtReview] Session completed without break (or break already claimed):', {
              sessionId: state.currentSessionId,
              totalThoughts: state.thoughtDumps.length,
              sessionThoughts: sessionThoughts.length,
              willShowPopup: sessionThoughts.length > 0,
              breakAlreadyClaimed
            });

            const newState = {
              tasks: updatedTasks,
              sessions: updatedSessions,
              mode: AppMode.IDLE,
              currentSessionId: null,
              currentTaskId: null,
              lastFocusDuration: sessionDurationMs,
              focusIntegrityLevel: newIntegrityLevel,
              consecutiveSuccesses: newConsecutiveSuccesses,
              streaks: updatedStreaks,
              showThoughtReview: sessionThoughts.length > 0,
              sessionThoughtsToReview: sessionThoughts,
              breakClaimedDuringSession: false, // Reset for next session
            };

            set(newState);

            // Device Feedback - Task complete, no more tasks
            const durationMin = Math.floor(sessionDurationMs / 60000);
            notify(
              NOTIFICATIONS.TASK_COMPLETE(`${durationMin}m`, breakAlreadyClaimed)
            ).catch(() => { });

            // Cleanup device features (wake lock, fullscreen) - with delay to ensure UI renders first
            setTimeout(() => {
              cleanupDeviceAfterFocus().catch(() => { });
            }, 100);

            // Persist to IndexedDB
            db.saveTasks(updatedTasks).catch(() => { });
            db.saveSessions(updatedSessions).catch(() => { });
            db.saveAppState({
              mode: newState.mode,
              currentSessionId: newState.currentSessionId,
              currentTaskId: newState.currentTaskId,
              lastFocusDuration: newState.lastFocusDuration,
              focusIntegrityLevel: newState.focusIntegrityLevel,
              consecutiveSuccesses: newState.consecutiveSuccesses,
            }).catch(() => { });

            // Update focus room if in a room
            if (focusRoomService.isInRoom()) {
              const tasksCompleted = currentSession ? currentSession.tasksCompleted + 1 : 1;
              focusRoomService.updateFocusState(false, null, tasksCompleted, null, null);
              // Remove the completed task from shared tasks
              const completedTask = state.tasks.find(t => t.id === id);
              if (completedTask) {
                const sharedTasks = focusRoomService.getAllSharedTasks();
                const matchingSharedTask = sharedTasks.find(st =>
                  st.title === completedTask.title &&
                  st.assignedTo === focusRoomService.getLocalParticipant()?.id
                );
                if (matchingSharedTask) {
                  focusRoomService.removeSharedTask(matchingSharedTask.id);
                }
              }
            }

            // Check for pending updates
            checkPendingUpdate();
          } else {
            // More tasks available - keep locked, start new tracking session immediately
            const newSessionId = uuidv4();
            const newSession: FocusSession = {
              id: newSessionId,
              startTime: now,
              tasksCompleted: 0,
              durationSeconds: 0,
              integrityLevelAtStart: newIntegrityLevel,
            };

            const newState = {
              tasks: updatedTasks,
              sessions: [...updatedSessions, newSession],
              mode: AppMode.LOCKED,
              currentSessionId: newSessionId,
              currentTaskId: updatedTasks.find(t => !t.completedAt && !t.parentTaskId)?.id || null,
              lastFocusDuration: sessionDurationMs,
              focusIntegrityLevel: newIntegrityLevel,
              consecutiveSuccesses: newConsecutiveSuccesses,
              streaks: updatedStreaks,
            };

            set(newState);

            // Device Feedback - No break, stay locked
            const durationMin = Math.floor(sessionDurationMs / 60000);
            notify(
              NOTIFICATIONS.TASK_COMPLETE(`${durationMin}m`, false)
            ).catch(() => { });

            // Persist to IndexedDB
            db.saveTasks(updatedTasks).catch(() => { });
            db.saveSessions([...updatedSessions, newSession]).catch(() => { });
            db.saveAppState({
              mode: newState.mode,
              currentSessionId: newState.currentSessionId,
              lastFocusDuration: newState.lastFocusDuration,
              focusIntegrityLevel: newState.focusIntegrityLevel,
              consecutiveSuccesses: newState.consecutiveSuccesses,
            }).catch(() => { });

            // Update focus room if in a room - still locked, new session started
            if (focusRoomService.isInRoom()) {
              const tasksCompleted = currentSession ? currentSession.tasksCompleted + 1 : 1;
              const nextTask = updatedTasks.find(t => t.id === newState.currentTaskId);
              focusRoomService.updateFocusState(true, newSession.startTime, tasksCompleted, null, nextTask?.title || null);
              // Remove the completed task from shared tasks
              const completedTask = state.tasks.find(t => t.id === id);
              if (completedTask) {
                const sharedTasks = focusRoomService.getAllSharedTasks();
                const matchingSharedTask = sharedTasks.find(st =>
                  st.title === completedTask.title &&
                  st.assignedTo === focusRoomService.getLocalParticipant()?.id
                );
                if (matchingSharedTask) {
                  focusRoomService.removeSharedTask(matchingSharedTask.id);
                }
              }
            }
          }
        }
      },

      startFocus: () => {
        const state = get();

        // Check if in cooldown period
        if (isInCooldown(state.cooldownEndTime)) {
          // Silently prevent starting - UI should handle this
          return;
        }

        const sessionId = uuidv4();
        const newSession: FocusSession = {
          id: sessionId,
          startTime: Date.now(),
          tasksCompleted: 0,
          durationSeconds: 0,
          integrityLevelAtStart: state.focusIntegrityLevel,
        };

        // Find first incomplete task (exclude subtasks)
        const firstTask = state.tasks.find(t => !t.completedAt && !t.isSubtask);

        set(() => {
          const newState = {
            mode: AppMode.LOCKED,
            currentSessionId: sessionId,
            currentTaskId: firstTask?.id || null,
            sessions: [...state.sessions, newSession],
            breakClaimedDuringSession: false, // Reset break claim status for new session
          };

          // Setup device features for focus (pass wake lock preference)
          setupDeviceForFocus(state.wakeLockEnabled).catch(() => { });

          // Device Feedback - Session Start
          triggerHaptic(HAPTIC_PATTERNS.SESSION_START);
          if (firstTask) {
            get().notifyIfEnabled(
              NOTIFICATIONS.SESSION_START(firstTask.title)
            ).catch(() => { });
          }

          // Persist to IndexedDB
          db.saveSession(newSession).catch(() => { });
          db.saveAppState({
            mode: newState.mode,
            currentSessionId: newState.currentSessionId,
            currentTaskId: newState.currentTaskId,
          }).catch(() => { });

          // Update focus room if in a room
          if (focusRoomService.isInRoom()) {
            focusRoomService.updateFocusState(true, newSession.startTime, 0, null, firstTask?.title || null);
          }

          return newState;
        });
      },

      enterEmergency: () => {
        if (get().mode === AppMode.LOCKED) {
          set({ mode: AppMode.EMERGENCY });

          // Device Feedback - Emergency Warning
          triggerHaptic(HAPTIC_PATTERNS.EMERGENCY_WARNING);

          db.saveAppState({ mode: AppMode.EMERGENCY }).catch(() => { });
        }
      },

      cancelEmergency: () => {
        if (get().mode === AppMode.EMERGENCY) {
          set({ mode: AppMode.LOCKED });
          db.saveAppState({ mode: AppMode.LOCKED }).catch(() => { });
        }
      },

      breachSession: () => {
        if (get().mode === AppMode.LOCKED) {
          const now = Date.now();
          const state = get();
          const currentSession = state.sessions.find(s => s.id === state.currentSessionId);
          let updatedSessions = [...state.sessions];

          // Mark current session as breached
          if (currentSession) {
            updatedSessions = state.sessions.map(s =>
              s.id === state.currentSessionId
                ? {
                  ...s,
                  endTime: now,
                  durationSeconds: Math.floor((now - s.startTime) / 1000),
                  wasSuccessful: false,
                }
                : s
            );
          }

          // Increase integrity level due to breach (only if rest mode is enabled)
          const newIntegrityLevel = state.restModeEnabled
            ? calculateNewLevelAfterFailure(state.focusIntegrityLevel)
            : state.focusIntegrityLevel;
          const strictnessConfig = getStrictnessConfig(newIntegrityLevel);
          // Only apply cooldown if rest mode is enabled
          const cooldownEndTime = state.restModeEnabled
            ? calculateCooldownEndTime(strictnessConfig)
            : null;

          // Reset clean session streak (breach breaks the streak)
          const updatedStreaks = resetCleanStreak(state.streaks);

          // Check if there are unreviewed thoughts from this session
          const sessionThoughts = state.thoughtDumps.filter(
            (t) => t.sessionId === state.currentSessionId && !t.reviewed
          );

          console.log('[ThoughtReview] Session breached:', {
            sessionId: state.currentSessionId,
            totalThoughts: state.thoughtDumps.length,
            sessionThoughts: sessionThoughts.length,
            willShowPopup: sessionThoughts.length > 0
          });

          // Set state to BREACHED
          set({
            mode: AppMode.BREACHED,
            focusIntegrityLevel: newIntegrityLevel,
            consecutiveSuccesses: 0,
            cooldownEndTime,
            lastBreachTime: now,
            streaks: updatedStreaks,
            showThoughtReview: sessionThoughts.length > 0,
            sessionThoughtsToReview: sessionThoughts,
          });

          // Save updated sessions to database
          db.saveAppState({
            mode: AppMode.BREACHED,
            focusIntegrityLevel: newIntegrityLevel,
            consecutiveSuccesses: 0,
            cooldownEndTime,
            lastBreachTime: now,
            streaks: updatedStreaks,
          }).catch(() => { });

          // Device Feedback - Breach Detected
          triggerHaptic(HAPTIC_PATTERNS.BREACH_DETECTED);
          get().notifyIfEnabled(
            NOTIFICATIONS.BREACH_DETECTED()
          ).catch(() => { });

          // Notify Focus Room participants about the breach and update focus state
          if (focusRoomService.isInRoom()) {
            const tasksCompleted = currentSession ? currentSession.tasksCompleted : 0;
            focusRoomService.updateFocusState(false, null, tasksCompleted, null, null);
            focusRoomService.broadcastSessionBreached();
          }
        }
      },

      confirmEmergencyExit: (reason) => {
        const now = Date.now();
        const state = get();
        const currentSession = state.sessions.find(s => s.id === state.currentSessionId);
        let updatedSessions = state.sessions;

        if (currentSession) {
          updatedSessions = state.sessions.map(s =>
            s.id === state.currentSessionId
              ? {
                ...s,
                endTime: now,
                durationSeconds: Math.floor((now - s.startTime) / 1000),
                wasEmergencyExit: true,
                exitReason: reason,
                wasSuccessful: false, // Emergency exit is not a success
              }
              : s
          );
        }

        // Increase integrity level due to interrupted session (only if rest mode is enabled)
        const newIntegrityLevel = state.restModeEnabled
          ? calculateNewLevelAfterFailure(state.focusIntegrityLevel)
          : state.focusIntegrityLevel;
        const strictnessConfig = getStrictnessConfig(newIntegrityLevel);

        // Set cooldown if required by new strictness level (only if rest mode is enabled)
        const cooldownEndTime = state.restModeEnabled
          ? calculateCooldownEndTime(strictnessConfig)
          : null;

        // Check if there are unreviewed thoughts from this session
        const sessionThoughts = state.thoughtDumps.filter(
          (t) => t.sessionId === state.currentSessionId && !t.reviewed
        );

        console.log('[ThoughtReview] Emergency exit:', {
          sessionId: state.currentSessionId,
          totalThoughts: state.thoughtDumps.length,
          sessionThoughts: sessionThoughts.length,
          willShowPopup: sessionThoughts.length > 0
        });

        const newState = {
          sessions: updatedSessions,
          mode: AppMode.IDLE,
          currentSessionId: null,
          currentTaskId: null,
          unlockEndTime: null,
          focusIntegrityLevel: newIntegrityLevel,
          consecutiveSuccesses: 0, // Reset on failure
          cooldownEndTime,
          showThoughtReview: sessionThoughts.length > 0,
          sessionThoughtsToReview: sessionThoughts,
        };

        set(newState);

        // Update focus room - no longer focusing (emergency exit)
        if (focusRoomService.isInRoom()) {
          const tasksCompleted = currentSession ? currentSession.tasksCompleted : 0;
          focusRoomService.updateFocusState(false, null, tasksCompleted, null, null);
        }

        // Cleanup device features - with delay to ensure UI renders first
        setTimeout(() => {
          cleanupDeviceAfterFocus().catch(() => { });
        }, 100);

        // Persist to IndexedDB
        db.saveSessions(updatedSessions).catch(() => { });
        db.saveAppState({
          mode: newState.mode,
          currentSessionId: newState.currentSessionId,
          currentTaskId: newState.currentTaskId,
          unlockEndTime: newState.unlockEndTime,
          focusIntegrityLevel: newState.focusIntegrityLevel,
          consecutiveSuccesses: newState.consecutiveSuccesses,
          cooldownEndTime: newState.cooldownEndTime,
        }).catch(() => { });

        // Check for pending updates
        checkPendingUpdate();
      },

      checkUnlockStatus: () => {
        const { mode, unlockEndTime, startFocus, focusIntegrityLevel, cooldownEndTime } = get();
        if (mode === AppMode.UNLOCKED && unlockEndTime) {
          const now = Date.now();
          const timeLeft = unlockEndTime - now;
          const isVisible = document.visibilityState === 'visible';

          // Notify 1 minute before break ends (only if user is NOT in the app)
          if (timeLeft > 0 && timeLeft <= 60000 && timeLeft > 59000) {
            if (!isVisible) {
              get().notifyIfEnabled(
                NOTIFICATIONS.BREAK_ENDING('1 minute')
              ).catch(() => { });
            }
            triggerHaptic(HAPTIC_PATTERNS.BREAK_ENDING);
          }

          if (now > unlockEndTime) {
            // Break time is over
            if (isVisible) {
              // User is in the app - auto lock normally
              get().notifyIfEnabled(
                NOTIFICATIONS.BREAK_ENDED()
              ).catch(() => { });
              triggerHaptic(HAPTIC_PATTERNS.SESSION_START);
              startFocus();
            } else {
              // User is NOT in the app when break ends - BREACH!
              const { restModeEnabled } = get();
              const newIntegrityLevel = restModeEnabled
                ? calculateNewLevelAfterFailure(focusIntegrityLevel)
                : focusIntegrityLevel;
              const strictnessConfig = getStrictnessConfig(newIntegrityLevel);
              const newCooldownEndTime = restModeEnabled
                ? calculateCooldownEndTime(strictnessConfig)
                : null;

              // Reset clean session streak (breach breaks the streak)
              const updatedStreaks = resetCleanStreak(get().streaks);

              set({
                mode: AppMode.BREACHED,
                currentSessionId: null,
                unlockEndTime: null,
                focusIntegrityLevel: newIntegrityLevel,
                consecutiveSuccesses: 0,
                cooldownEndTime: newCooldownEndTime,
                lastBreachTime: now,
                streaks: updatedStreaks,
              });

              // Send critical notification
              get().notifyIfEnabled(
                NOTIFICATIONS.BREACH_DETECTED()
              ).catch(() => { });
              triggerHaptic(HAPTIC_PATTERNS.BREACH_DETECTED);

              // Persist to IndexedDB
              db.saveAppState({
                mode: AppMode.BREACHED,
                currentSessionId: null,
                unlockEndTime: null,
                focusIntegrityLevel: newIntegrityLevel,
                consecutiveSuccesses: 0,
                cooldownEndTime: newCooldownEndTime,
                lastBreachTime: now,
                streaks: updatedStreaks,
              }).catch(() => { });

              // Cleanup device features - with delay to ensure UI renders first
              setTimeout(() => {
                cleanupDeviceAfterFocus().catch(() => { });
              }, 100);
            }
          }
        }
      },

      reduceUnlockTime: (ms) => {
        const { unlockEndTime } = get();
        if (unlockEndTime) {
          const newTime = Math.max(Date.now(), unlockEndTime - ms);
          set({ unlockEndTime: newTime });
          db.saveAppState({ unlockEndTime: newTime }).catch(() => { });
        }
      },

      exitToDashboard: () => {
        const state = get();
        const currentSession = state.sessions.find(s => s.id === state.currentSessionId);

        const newState = {
          mode: AppMode.IDLE,
          currentSessionId: null,
          currentTaskId: null,
          unlockEndTime: null
        };

        set(newState);

        // Update focus room - no longer focusing
        if (focusRoomService.isInRoom()) {
          const tasksCompleted = currentSession ? currentSession.tasksCompleted : 0;
          focusRoomService.updateFocusState(false, null, tasksCompleted, null, null);
        }

        // Cleanup device features when exiting to dashboard - with delay to ensure UI renders first
        setTimeout(() => {
          cleanupDeviceAfterFocus().catch(() => { });
        }, 100);

        db.saveAppState({
          mode: newState.mode,
          currentSessionId: newState.currentSessionId,
          currentTaskId: newState.currentTaskId,
          unlockEndTime: newState.unlockEndTime,
        }).catch(() => { });

        // Check for pending updates
        checkPendingUpdate();
      },

      finishEarlyAndExit: (taskId) => {
        const now = Date.now();
        const state = get();
        const currentSession = state.sessions.find(s => s.id === state.currentSessionId);
        const notify = get().notifyIfEnabled;

        // 1. Calculate Duration
        let sessionDurationMs = 0;
        if (currentSession) {
          sessionDurationMs = now - currentSession.startTime;
        }

        // 2. Update Task as completed
        const updatedTasks = state.tasks.map((t) =>
          t.id === taskId ? { ...t, completedAt: now } : t
        );

        // 3. Get current strictness configuration and check if session was successful
        const strictnessConfig = getStrictnessConfig(state.focusIntegrityLevel);
        const wasSuccessful = isSessionSuccessful(sessionDurationMs, strictnessConfig);

        // 4. Update Session History - mark based on actual performance
        const updatedSessions = state.sessions.map(s =>
          s.id === state.currentSessionId
            ? {
              ...s,
              endTime: now,
              durationSeconds: Math.floor(sessionDurationMs / 1000),
              tasksCompleted: s.tasksCompleted + 1,
              wasSuccessful, // Success based on duration, not on early exit
              integrityLevelAtStart: state.focusIntegrityLevel
            }
            : s
        );

        // 5. Update strictness level based on success (but no penalty for early exit)
        let newIntegrityLevel = state.focusIntegrityLevel;
        let newConsecutiveSuccesses = state.consecutiveSuccesses;

        if (wasSuccessful) {
          // Successful session - increment consecutive successes
          newConsecutiveSuccesses += 1;
          // Reduce integrity level if we have enough successes
          newIntegrityLevel = calculateNewLevelAfterSuccess(
            state.focusIntegrityLevel,
            newConsecutiveSuccesses
          );
          // Reset consecutive successes if level changed
          if (newIntegrityLevel < state.focusIntegrityLevel) {
            newConsecutiveSuccesses = 0;
          }
        }
        // Note: If not successful, we don't increase strictness - early exit has no penalty

        // 6. Update Streaks (only for successful sessions)
        let updatedStreaks = state.streaks;
        if (wasSuccessful) {
          // Update daily streak
          updatedStreaks = updateDailyStreak(updatedStreaks);
          // Increment clean session streak
          updatedStreaks = incrementCleanStreak(updatedStreaks);
        }

        // 7. Exit to dashboard (no new session)
        const newState = {
          tasks: updatedTasks,
          sessions: updatedSessions,
          mode: AppMode.IDLE,
          currentSessionId: null,
          currentTaskId: null,
          unlockEndTime: null,
          lastFocusDuration: sessionDurationMs,
          focusIntegrityLevel: newIntegrityLevel,
          consecutiveSuccesses: newConsecutiveSuccesses,
          streaks: updatedStreaks,
        };

        set(newState);

        // Update focus room - no longer focusing, and notify about early finish
        if (focusRoomService.isInRoom()) {
          const tasksCompleted = currentSession ? currentSession.tasksCompleted + 1 : 1;
          focusRoomService.updateFocusState(false, null, tasksCompleted, null, null);
          focusRoomService.broadcastSessionFinishedEarly();
          // Remove the completed task from shared tasks
          const completedTask = state.tasks.find(t => t.id === taskId);
          if (completedTask) {
            const sharedTasks = focusRoomService.getAllSharedTasks();
            const matchingSharedTask = sharedTasks.find(st =>
              st.title === completedTask.title &&
              st.assignedTo === focusRoomService.getLocalParticipant()?.id
            );
            if (matchingSharedTask) {
              focusRoomService.removeSharedTask(matchingSharedTask.id);
            }
          }
        }

        // Device Feedback
        triggerHaptic(HAPTIC_PATTERNS.TASK_COMPLETE);
        const durationMin = Math.floor(sessionDurationMs / 60000);
        notify(
          NOTIFICATIONS.TASK_COMPLETE(`${durationMin}m`, false)
        ).catch(() => { });

        // Cleanup device features (wake lock, fullscreen) - with small delay to ensure UI renders first
        setTimeout(() => {
          cleanupDeviceAfterFocus().catch(() => { });
        }, 100);

        // Persist to IndexedDB
        db.saveTasks(updatedTasks).catch(() => { });
        db.saveSessions(updatedSessions).catch(() => { });
        db.saveAppState({
          mode: newState.mode,
          currentSessionId: newState.currentSessionId,
          currentTaskId: newState.currentTaskId,
          unlockEndTime: newState.unlockEndTime,
          lastFocusDuration: newState.lastFocusDuration,
          focusIntegrityLevel: newState.focusIntegrityLevel,
          consecutiveSuccesses: newState.consecutiveSuccesses,
        }).catch(() => { });

        // Check for pending updates
        checkPendingUpdate();
      },

      // --- Settings Actions ---

      setWakeLockEnabled: (enabled) => {
        set({ wakeLockEnabled: enabled });
      },

      // --- Integrity Checks ---

      initialize: () => {
        const state = get();

        // Load from IndexedDB and merge with localStorage state
        db.init().then(async () => {
          const [dbTasks, dbSessions, dbState] = await Promise.all([
            db.getAllTasks(),
            db.getAllSessions(),
            db.getAppState(),
          ]);

          // Merge IndexedDB data with current state (IndexedDB is source of truth for data)
          if (dbTasks.length > 0 || dbSessions.length > 0) {
            set((current) => ({
              ...current,
              tasks: dbTasks.length > 0 ? dbTasks : current.tasks,
              sessions: dbSessions.length > 0 ? dbSessions : current.sessions,
            }));
          }

        }).catch(() => { });

        // If the app loads and the state is LOCKED or EMERGENCY, it means the user
        // killed the app (closed tab/swipe away) instead of using the proper exit.
        // PUNISHMENT: Go to BREACHED mode + increase strictness (only if rest mode is enabled).
        if (state.mode === AppMode.LOCKED || state.mode === AppMode.EMERGENCY) {
          // Increase integrity level due to breach (only if rest mode is enabled)
          const newIntegrityLevel = state.restModeEnabled
            ? calculateNewLevelAfterFailure(state.focusIntegrityLevel)
            : state.focusIntegrityLevel;
          const strictnessConfig = getStrictnessConfig(newIntegrityLevel);
          // Only apply cooldown if rest mode is enabled
          const cooldownEndTime = state.restModeEnabled
            ? calculateCooldownEndTime(strictnessConfig)
            : null;

          // Reset clean session streak (breach breaks the streak)
          const updatedStreaks = resetCleanStreak(state.streaks);

          set({
            mode: AppMode.BREACHED,
            focusIntegrityLevel: newIntegrityLevel,
            consecutiveSuccesses: 0,
            cooldownEndTime,
            lastBreachTime: Date.now(),
            streaks: updatedStreaks,
          });

          // Device Feedback - Breach Detected
          triggerHaptic(HAPTIC_PATTERNS.BREACH_DETECTED);
          get().notifyIfEnabled(
            NOTIFICATIONS.BREACH_DETECTED()
          ).catch(() => { });

          db.saveAppState({
            mode: AppMode.BREACHED,
            focusIntegrityLevel: newIntegrityLevel,
            consecutiveSuccesses: 0,
            cooldownEndTime,
            lastBreachTime: Date.now(),
            streaks: updatedStreaks,
          }).catch(() => { });
        }
      },

      acknowledgeBreach: () => {
        const state = get();
        const newState = {
          mode: AppMode.IDLE,
          currentSessionId: null,
          currentTaskId: null,
          unlockEndTime: null
        };

        set(newState);
        db.saveAppState({
          mode: newState.mode,
          currentSessionId: newState.currentSessionId,
          currentTaskId: newState.currentTaskId,
          unlockEndTime: newState.unlockEndTime,
        }).catch(() => { });

        // Check for pending updates
        checkPendingUpdate();
      },

      // --- Strictness System Actions ---

      getStrictnessConfig: () => {
        const state = get();
        return getStrictnessConfig(state.focusIntegrityLevel);
      },

      recordSuccessfulSession: () => {
        const state = get();
        const newConsecutiveSuccesses = state.consecutiveSuccesses + 1;
        const newIntegrityLevel = calculateNewLevelAfterSuccess(
          state.focusIntegrityLevel,
          newConsecutiveSuccesses
        );

        set({
          focusIntegrityLevel: newIntegrityLevel,
          consecutiveSuccesses: newIntegrityLevel < state.focusIntegrityLevel ? 0 : newConsecutiveSuccesses,
        });

        db.saveAppState({
          focusIntegrityLevel: newIntegrityLevel,
          consecutiveSuccesses: newIntegrityLevel < state.focusIntegrityLevel ? 0 : newConsecutiveSuccesses,
        }).catch(() => { });
      },

      recordInterruptedSession: () => {
        const state = get();
        // Only increase strictness if rest mode is enabled
        const newIntegrityLevel = state.restModeEnabled
          ? calculateNewLevelAfterFailure(state.focusIntegrityLevel)
          : state.focusIntegrityLevel;
        const strictnessConfig = getStrictnessConfig(newIntegrityLevel);
        // Only apply cooldown if rest mode is enabled
        const cooldownEndTime = state.restModeEnabled
          ? calculateCooldownEndTime(strictnessConfig)
          : null;

        set({
          focusIntegrityLevel: newIntegrityLevel,
          consecutiveSuccesses: 0,
          cooldownEndTime,
        });

        db.saveAppState({
          focusIntegrityLevel: newIntegrityLevel,
          consecutiveSuccesses: 0,
          cooldownEndTime,
        }).catch(() => { });
      },

      checkCooldownStatus: () => {
        const state = get();
        return isInCooldown(state.cooldownEndTime);
      },

      // --- Music Settings Actions ---

      setMusicEnabled: (enabled) => {
        set({ musicEnabled: enabled });

        // If disabling, stop any playing music
        if (!enabled) {
          backgroundMusic.stop();
        }
      },

      setMusicVolume: (volume) => {
        set({ musicVolume: volume });
        backgroundMusic.setVolume(volume);
      },

      setPickupDetectionEnabled: (enabled) => {
        set({ pickupDetectionEnabled: enabled });
      },

      setPickupDetectionPermissionGranted: (granted) => {
        set({ pickupDetectionPermissionGranted: granted });
      },

      setNotificationsEnabled: (enabled) => {
        set({ notificationsEnabled: enabled });
      },

      setScreenDimmerEnabled: (enabled) => {
        set({ screenDimmerEnabled: enabled });
      },

      setDailyFocusGoalMinutes: (minutes) => {
        set({ dailyFocusGoalMinutes: minutes });
      },

      setUserTimezone: (timezone) => {
        set({ userTimezone: timezone });
      },

      setRestModeEnabled: (enabled) => {
        set({ restModeEnabled: enabled });
      },

      // --- Task Chunking Actions ---

      generateSubtasks: (taskId, subtaskTitles) => {
        const state = get();
        const parentTask = state.tasks.find((t) => t.id === taskId);
        if (!parentTask) return;

        // Create new subtasks
        const newSubtasks: Task[] = subtaskTitles.map((title) => ({
          id: uuidv4(),
          title,
          durationMinutes: Math.floor(parentTask.durationMinutes / Math.max(subtaskTitles.length, 1)),
          createdAt: Date.now(),
          parentTaskId: taskId,
          isSubtask: true,
        }));

        // Get existing subtask IDs (if any)
        const existingSubtaskIds = parentTask.subtasks || [];

        // Update parent task with all subtask references (existing + new)
        const updatedParentTask = {
          ...parentTask,
          subtasks: [...existingSubtaskIds, ...newSubtasks.map((s) => s.id)],
        };

        // Update tasks array: keep all tasks except parent, add updated parent + new subtasks
        const updatedTasks = [
          ...state.tasks.filter((t) => t.id !== taskId),
          updatedParentTask,
          ...newSubtasks,
        ];

        set({ tasks: updatedTasks });

        // Persist to IndexedDB
        db.saveTasks(updatedTasks).catch(() => { });
      },

      deleteSubtask: (subtaskId) => {
        const state = get();
        const subtask = state.tasks.find((t) => t.id === subtaskId);
        if (!subtask || !subtask.parentTaskId) return;

        // Remove subtask from parent's subtasks array
        const parentTask = state.tasks.find((t) => t.id === subtask.parentTaskId);
        if (!parentTask) return;

        const updatedParentTask = {
          ...parentTask,
          subtasks: (parentTask.subtasks || []).filter(id => id !== subtaskId),
        };

        // Remove subtask from tasks array and update parent
        const updatedTasks = [
          ...state.tasks.filter((t) => t.id !== subtaskId && t.id !== subtask.parentTaskId),
          updatedParentTask,
        ];

        set({ tasks: updatedTasks });

        // Persist to IndexedDB
        db.saveTasks(updatedTasks).catch(() => { });
        db.deleteTask(subtaskId).catch(() => { });
      },

      setActiveSubtask: (subtaskId) => {
        set({ activeSubtaskId: subtaskId });
      },

      completeSubtaskAndShowNext: (subtaskId) => {
        const state = get();
        const subtask = state.tasks.find((t) => t.id === subtaskId);
        if (!subtask || !subtask.parentTaskId) return;

        // Complete current subtask
        const now = Date.now();
        const updatedTasks = state.tasks.map((t) =>
          t.id === subtaskId ? { ...t, completedAt: now } : t
        );

        // Find next incomplete subtask
        const parentTask = state.tasks.find((t) => t.id === subtask.parentTaskId);
        if (!parentTask || !parentTask.subtasks) {
          set({ tasks: updatedTasks, activeSubtaskId: null });
          return;
        }

        const nextSubtaskId = parentTask.subtasks.find((sid) => {
          const task = updatedTasks.find((t) => t.id === sid);
          return task && !task.completedAt;
        });

        set({
          tasks: updatedTasks,
          activeSubtaskId: nextSubtaskId || null,
        });

        // Persist to IndexedDB
        db.saveTasks(updatedTasks).catch(() => { });

        // Device feedback
        triggerHaptic(HAPTIC_PATTERNS.TASK_COMPLETE);
      },

      toggleSubtask: (subtaskId) => {
        const state = get();
        const subtask = state.tasks.find((t) => t.id === subtaskId);
        if (!subtask || !subtask.isSubtask) return;

        const now = Date.now();
        const updatedTasks = state.tasks.map((t) =>
          t.id === subtaskId
            ? { ...t, completedAt: t.completedAt ? undefined : now }
            : t
        );

        // Check if this was the last subtask and auto-complete parent
        if (!subtask.completedAt && subtask.parentTaskId) {
          const parentTask = updatedTasks.find((t) => t.id === subtask.parentTaskId);
          if (parentTask && parentTask.subtasks) {
            const allSubtasksCompleted = parentTask.subtasks.every((sid) => {
              const st = updatedTasks.find((t) => t.id === sid);
              return st && st.completedAt;
            });

            if (allSubtasksCompleted) {
              // Auto-complete the parent task
              const finalTasks = updatedTasks.map((t) =>
                t.id === subtask.parentTaskId ? { ...t, completedAt: now } : t
              );

              set({ tasks: finalTasks });
              db.saveTasks(finalTasks).catch(() => { });

              // Show notification
              get().notifyIfEnabled({
                title: 'Task Complete!',
                body: `All subtasks finished for "${parentTask.title}"`,
                tag: 'task-auto-complete',
              }).catch(() => { });

              // Enhanced haptic feedback for task completion
              triggerHaptic(HAPTIC_PATTERNS.TASK_COMPLETE);
              return;
            }
          }
        }

        set({ tasks: updatedTasks });

        // Persist to IndexedDB
        db.saveTasks(updatedTasks).catch(() => { });

        // Device feedback - subtle haptic for checkbox toggle
        triggerHaptic(HAPTIC_PATTERNS.TASK_COMPLETE);
      },

      // --- Task Switching (during focus session) ---

      switchTask: (newTaskId) => {
        const state = get();

        // Can only switch tasks during LOCKED mode
        if (state.mode !== AppMode.LOCKED) {
          return;
        }

        const newTask = state.tasks.find((t) => t.id === newTaskId);

        // Validate new task exists, is not completed, and is not a subtask
        if (!newTask || newTask.completedAt || newTask.isSubtask) {
          return;
        }

        // Update currentTaskId - the timer keeps running!
        set({ currentTaskId: newTaskId });

        // Provide haptic feedback
        triggerHaptic(HAPTIC_PATTERNS.TASK_COMPLETE);

        // Show notification
        get().notifyIfEnabled({
          title: 'Task Switched',
          body: `Now focusing on: ${newTask.title}`,
          tag: 'task-switch',
        }).catch(() => { });

        // Persist to IndexedDB
        db.saveAppState({ currentTaskId: newTaskId }).catch(() => { });
      },

      // --- Focus Patterns Actions ---

      dismissInsight: (insightId) => {
        set((state) => ({
          dismissedInsights: [...state.dismissedInsights, insightId],
        }));
      },

      getActiveInsights: () => {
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

      // --- Dynamic Focus Length ---

      calculateSuggestedDuration: () => {
        const state = get();
        const baseDuration = calculateSuggestedDuration(state.sessions);
        const adjusted = adjustForRecentPerformance(baseDuration, state.sessions.slice(-10));

        set({ suggestedFocusDuration: adjusted });
        return adjusted;
      },

      // --- Capture & Release (Thought Dump) Actions ---

      addThoughtDump: (content) => {
        const state = get();
        if (!content.trim() || !state.currentSessionId) return;

        const newThought: ThoughtDump = {
          id: uuidv4(),
          content: content.trim(),
          capturedAt: Date.now(),
          sessionId: state.currentSessionId,
          reviewed: false,
        };

        set((state) => ({
          thoughtDumps: [...state.thoughtDumps, newThought],
        }));

        // Subtle haptic feedback
        triggerHaptic(HAPTIC_PATTERNS.TASK_COMPLETE);
      },

      markThoughtReviewed: (id) => {
        set((state) => ({
          thoughtDumps: state.thoughtDumps.map((t) =>
            t.id === id ? { ...t, reviewed: true } : t
          ),
        }));
      },

      clearReviewedThoughts: () => {
        set((state) => ({
          thoughtDumps: state.thoughtDumps.filter((t) => !t.reviewed),
        }));
      },

      getSessionThoughts: (sessionId) => {
        const state = get();
        const targetSession = sessionId || state.currentSessionId;
        if (!targetSession) return [];
        return state.thoughtDumps.filter((t) => t.sessionId === targetSession);
      },

      dismissThoughtReview: () => {
        set({ showThoughtReview: false, sessionThoughtsToReview: [] });
      },

      // --- Break Claiming Actions ---

      claimBreak: () => {
        const state = get();
        const notify = get().notifyIfEnabled;

        // Only allow claiming if in LOCKED mode and break hasn't been claimed yet
        if (state.mode !== AppMode.LOCKED || state.breakClaimedDuringSession) {
          return;
        }

        const currentSession = state.sessions.find(s => s.id === state.currentSessionId);
        if (!currentSession) return;

        const now = Date.now();
        const sessionDurationMs = now - currentSession.startTime;

        // Get strictness config to check if user has earned a break
        const strictnessConfig = getStrictnessConfig(state.focusIntegrityLevel);
        const wasSuccessful = isSessionSuccessful(sessionDurationMs, strictnessConfig);

        if (!wasSuccessful) {
          // Not enough time focused yet
          return;
        }

        // Calculate reward
        const rewardMs = calculateReward(sessionDurationMs, strictnessConfig);
        if (rewardMs <= 0) return;

        // Mark break as claimed
        set({ breakClaimedDuringSession: true });

        // Switch to UNLOCKED mode with the earned break time
        const newState = {
          mode: AppMode.UNLOCKED,
          unlockEndTime: now + rewardMs,
          lastFocusDuration: sessionDurationMs,
          // Keep session running - don't end it yet
        };

        set(newState);

        // Device Feedback - Break Earned
        triggerHaptic(HAPTIC_PATTERNS.BREAK_EARNED);
        const breakMin = Math.floor(rewardMs / 60000);
        notify(NOTIFICATIONS.BREAK_STARTED(`${breakMin}m`)).catch(() => { });

        // Cleanup device features for break
        setTimeout(() => {
          cleanupDeviceAfterFocus().catch(() => { });
        }, 100);

        // Persist to IndexedDB
        db.saveAppState({
          mode: newState.mode,
          unlockEndTime: newState.unlockEndTime,
          lastFocusDuration: newState.lastFocusDuration,
        }).catch(() => { });

        // Update focus room if in a room
        if (focusRoomService.isInRoom()) {
          const tasksCompleted = currentSession ? currentSession.tasksCompleted : 0;
          focusRoomService.updateFocusState(false, null, tasksCompleted, newState.unlockEndTime, null);
        }
      },

      // --- Focus Coach Actions ---

      showCoachMessage: async (moment) => {
        const state = get();
        const today = new Date().toISOString().split('T')[0];

        // Reset daily counter if new day
        let coachState = { ...state.coachState };
        if (coachState.lastCoachResetDate !== today) {
          coachState = {
            ...coachState,
            coachMessagesToday: 0,
            lastCoachResetDate: today,
          };
        }

        // Check cooldowns
        if (!focusCoach.canShowMessage(coachState)) {
          return;
        }

        // Get current session
        const currentSession = state.sessions.find((s) => s.id === state.currentSessionId);
        const currentDurationMs = currentSession
          ? Date.now() - currentSession.startTime
          : 0;

        // Get active task duration estimate
        const activeTask = state.tasks.find((t) => !t.completedAt);
        const estimatedDurationMs = activeTask
          ? activeTask.durationMinutes * 60 * 1000
          : 25 * 60 * 1000; // Default 25 min

        // Check if user had a breach recently (in last 24 hours)
        const hadRecentBreach = state.lastBreachTime
          ? Date.now() - state.lastBreachTime < 24 * 60 * 60 * 1000
          : false;

        // Build context
        const context = focusCoach.buildContext(
          currentSession || null,
          state.sessions,
          currentDurationMs,
          estimatedDurationMs,
          state.consecutiveSuccesses,
          hadRecentBreach
        );

        // Get user's language preference from locale store
        let language: 'en' | 'nl' = 'nl';
        try {
          const localeData = localStorage.getItem('focus-lock-locale');
          if (localeData) {
            const parsed = JSON.parse(localeData);
            if (parsed?.state?.locale === 'en') {
              language = 'en';
            }
          }
        } catch {
          // Ignore parse errors, default to nl
        }

        // Get coach message
        const result = await focusCoach.getMessage(moment, context, coachState, language);

        if (result) {
          // Update coach state
          set({
            currentCoachMessage: result.message,
            coachState: {
              ...coachState,
              lastCoachMessageTime: Date.now(),
              coachMessagesToday: coachState.coachMessagesToday + 1,
              sessionCoachShown: true,
            },
          });
        }
      },

      dismissCoachMessage: () => {
        set({ currentCoachMessage: null });
      },

      resetSessionCoach: () => {
        set((state) => ({
          coachState: {
            ...state.coachState,
            sessionCoachShown: false,
          },
          currentCoachMessage: null,
        }));
      },

      // Development helpers
      setDevMode: (mode: AppMode) => {
        set({ mode });
      },
    }),
    {
      name: PERSIST_KEY,
      version: PERSIST_VERSION,
      storage: createJSONStorage(() => localStorage),
      // Persist only light, real-time state; history stays in IndexedDB to avoid blocking rehydration
      partialize: (state) => ({
        mode: state.mode,
        currentSessionId: state.currentSessionId,
        currentTaskId: state.currentTaskId,
        unlockEndTime: state.unlockEndTime,
        lastFocusDuration: state.lastFocusDuration,
        focusIntegrityLevel: state.focusIntegrityLevel,
        consecutiveSuccesses: state.consecutiveSuccesses,
        cooldownEndTime: state.cooldownEndTime,
        lastBreachTime: state.lastBreachTime,
        streaks: state.streaks,
        tasks: state.tasks,
        wakeLockEnabled: state.wakeLockEnabled,
        musicEnabled: state.musicEnabled,
        musicVolume: state.musicVolume,
        suggestedFocusDuration: state.suggestedFocusDuration,
        pickupDetectionEnabled: state.pickupDetectionEnabled,
        pickupDetectionPermissionGranted: state.pickupDetectionPermissionGranted,
        notificationsEnabled: state.notificationsEnabled,
        screenDimmerEnabled: state.screenDimmerEnabled,
        dailyFocusGoalMinutes: state.dailyFocusGoalMinutes,
        userTimezone: state.userTimezone,
        restModeEnabled: state.restModeEnabled,
        dismissedInsights: state.dismissedInsights,
        lastInsightShownDate: state.lastInsightShownDate,
        activeSubtaskId: state.activeSubtaskId,
        coachState: state.coachState,
      }),
      migrate: (persistedState, version) => {
        if (!persistedState || version >= PERSIST_VERSION) {
          return persistedState as any;
        }

        const {
          sessions,
          thoughtDumps,
          sessionThoughtsToReview,
          currentCoachMessage,
          showThoughtReview,
          breakClaimedDuringSession,
          ...lightState
        } = persistedState as any;

        return { ...lightState, version: PERSIST_VERSION };
      },
    }
  )
);
