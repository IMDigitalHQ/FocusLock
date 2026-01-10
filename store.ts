import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { AppMode, AppState, Task, FocusSession } from './types';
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
import { shouldShowWeeklyReview, createWeeklyReview } from './lib/weeklyReview';
import { calculateSuggestedDuration, adjustForRecentPerformance } from './lib/dynamicFocusLength';
import { backgroundMusic } from './lib/backgroundMusic';
import { WeeklyReviewNote, FocusInsight, ThoughtDump } from './types';

const MIN_FOCUS_FOR_REWARD_MS = 15 * 60 * 1000; // 15 minutes
const REWARD_RATIO = 0.3; // 30%
const MAX_REWARD_MS = 20 * 60 * 1000; // 20 minutes max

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
          console.log('[Notifications] Skipped (disabled in settings)');
          return false;
        }

        if (getNotificationPermission() !== 'granted') {
          console.warn('[Notifications] Permission not granted; skipping');
          return false;
        }

        return showNotification(options);
      },

      mode: AppMode.IDLE,
      tasks: [],
      sessions: [],
      currentSessionId: null,
      unlockEndTime: null,
      lastFocusDuration: null,
      wakeLockEnabled: true, // Default: enabled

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
      notificationsEnabled: false, // Disabled by default - user must grant permission

      // Weekly Review
      lastWeeklyReviewDate: null,
      weeklyReviewNotes: [],

      // Focus Patterns
      dismissedInsights: [],
      lastInsightShownDate: null,

      // Task Chunking
      activeSubtaskId: null,

      // Capture & Release (Thought Dump)
      thoughtDumps: [],

      addTask: (title, duration) => {
        const newTask: Task = {
          id: uuidv4(),
          title,
          durationMinutes: duration,
          createdAt: Date.now(),
        };

        set((state) => {
          const updatedTasks = [...state.tasks, newTask];
          // Persist to IndexedDB asynchronously
          db.saveTask(newTask).catch(console.error);
          return { tasks: updatedTasks };
        });
      },

      deleteTask: (id) => {
        set((state) => {
          const updatedTasks = state.tasks.filter((t) => t.id !== id);
          // Persist to IndexedDB asynchronously
          db.deleteTask(id).catch(console.error);
          return { tasks: updatedTasks };
        });
      },

      updateTaskDuration: (id, newDuration) => {
        set((state) => {
          const updatedTasks = state.tasks.map((t) =>
            t.id === id ? { ...t, durationMinutes: newDuration } : t
          );
          // Persist to IndexedDB asynchronously
          db.saveTasks(updatedTasks).catch(console.error);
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
          db.saveTasks(updatedTasks).catch(console.error);

          // Show notification
          const task = state.tasks.find(t => t.id === id);
          if (task) {
            get().notifyIfEnabled({
              title: 'Task Restored',
              body: `"${task.title}" is back in your active tasks`,
              tag: 'task-restore',
            }).catch(console.error);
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

        // 9. Determine Next State
        if (rewardMs > 0) {
          // Earned a break
          const newState = {
            tasks: updatedTasks,
            sessions: updatedSessions,
            mode: AppMode.UNLOCKED,
            unlockEndTime: now + rewardMs,
            lastFocusDuration: sessionDurationMs,
            currentSessionId: null,
            focusIntegrityLevel: newIntegrityLevel,
            consecutiveSuccesses: newConsecutiveSuccesses,
          };

          set(newState);

          // Device Feedback - Break Earned
          triggerHaptic(HAPTIC_PATTERNS.BREAK_EARNED);
          const durationMin = Math.floor(sessionDurationMs / 60000);
          const breakMin = Math.floor(rewardMs / 60000);
          notify(
            NOTIFICATIONS.TASK_COMPLETE(`${durationMin}m`, true)
          ).catch(console.error);
          notify(
            NOTIFICATIONS.BREAK_STARTED(`${breakMin}m`)
          ).catch(console.error);

          // Cleanup device features (wake lock, fullscreen)
          cleanupDeviceAfterFocus().catch(console.error);

          // Persist to IndexedDB
          db.saveTasks(updatedTasks).catch(console.error);
          db.saveSessions(updatedSessions).catch(console.error);
          db.saveAppState({
            mode: newState.mode,
            currentSessionId: newState.currentSessionId,
            unlockEndTime: newState.unlockEndTime,
            lastFocusDuration: newState.lastFocusDuration,
            focusIntegrityLevel: newState.focusIntegrityLevel,
            consecutiveSuccesses: newState.consecutiveSuccesses,
          }).catch(console.error);
        } else {
          // No break earned (too short), keep locked, start new tracking session immediately.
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
            lastFocusDuration: sessionDurationMs,
            focusIntegrityLevel: newIntegrityLevel,
            consecutiveSuccesses: newConsecutiveSuccesses,
          };

          set(newState);

          // Device Feedback - No break, stay locked
          const durationMin = Math.floor(sessionDurationMs / 60000);
          notify(
            NOTIFICATIONS.TASK_COMPLETE(`${durationMin}m`, false)
          ).catch(console.error);

          // Persist to IndexedDB
          db.saveTasks(updatedTasks).catch(console.error);
          db.saveSessions([...updatedSessions, newSession]).catch(console.error);
          db.saveAppState({
            mode: newState.mode,
            currentSessionId: newState.currentSessionId,
            lastFocusDuration: newState.lastFocusDuration,
            focusIntegrityLevel: newState.focusIntegrityLevel,
            consecutiveSuccesses: newState.consecutiveSuccesses,
          }).catch(console.error);
        }
      },

      startFocus: () => {
        const state = get();

        // Check if in cooldown period
        if (isInCooldown(state.cooldownEndTime)) {
          // Silently prevent starting - UI should handle this
          console.warn('Cannot start focus session: in cooldown period');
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

        set(() => {
          const newState = {
            mode: AppMode.LOCKED,
            currentSessionId: sessionId,
            sessions: [...state.sessions, newSession],
          };

          // Setup device features for focus (pass wake lock preference)
          setupDeviceForFocus(state.wakeLockEnabled).catch(console.error);

          // Device Feedback - Session Start
          triggerHaptic(HAPTIC_PATTERNS.SESSION_START);
          const activeTask = state.tasks.find(t => !t.completedAt);
          if (activeTask) {
            get().notifyIfEnabled(
              NOTIFICATIONS.SESSION_START(activeTask.title)
            ).catch(console.error);
          }

          // Persist to IndexedDB
          db.saveSession(newSession).catch(console.error);
          db.saveAppState({
            mode: newState.mode,
            currentSessionId: newState.currentSessionId,
          }).catch(console.error);

          return newState;
        });
      },

      enterEmergency: () => {
        if (get().mode === AppMode.LOCKED) {
          set({ mode: AppMode.EMERGENCY });

          // Device Feedback - Emergency Warning
          triggerHaptic(HAPTIC_PATTERNS.EMERGENCY_WARNING);

          db.saveAppState({ mode: AppMode.EMERGENCY }).catch(console.error);
        }
      },

      cancelEmergency: () => {
        if (get().mode === AppMode.EMERGENCY) {
          set({ mode: AppMode.LOCKED });
          db.saveAppState({ mode: AppMode.LOCKED }).catch(console.error);
        }
      },

      breachSession: () => {
        if (get().mode === AppMode.LOCKED) {
          const now = Date.now();
          const state = get();
          const currentSession = state.sessions.find(s => s.id === state.currentSessionId);
          let updatedSessions = state.sessions;

          // Mark current session as breached
          if (currentSession) {
            updatedSessions = state.sessions.map(s =>
              s.id === state.currentSessionId
                ? {
                  ...s,
                  endTime: now,
                  durationSeconds: Math.floor((now - s.startTime) / 1000),
                  wasSuccessful: false,
                  breachReason: 'User switched away from app',
                }
                : s
            );
          }

          // Increase integrity level due to breach
          const newIntegrityLevel = calculateNewLevelAfterFailure(state.focusIntegrityLevel);
          const strictnessConfig = getStrictnessConfig(newIntegrityLevel);
          const cooldownEndTime = calculateCooldownEndTime(strictnessConfig);

          // Set state to BREACHED
          set({
            sessions: updatedSessions,
            mode: AppMode.BREACHED,
            focusIntegrityLevel: newIntegrityLevel,
            consecutiveSuccesses: 0,
            cooldownEndTime,
            lastBreachTime: now,
          });

          // Device Feedback - Breach Detected
          triggerHaptic(HAPTIC_PATTERNS.BREACH_DETECTED);
          get().notifyIfEnabled(
            NOTIFICATIONS.BREACH_DETECTED()
          ).catch(console.error);

          db.saveAppState({
            sessions: updatedSessions,
            mode: AppMode.BREACHED,
            focusIntegrityLevel: newIntegrityLevel,
            consecutiveSuccesses: 0,
            cooldownEndTime,
            lastBreachTime: now,
          }).catch(console.error);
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

        // Increase integrity level due to interrupted session
        const newIntegrityLevel = calculateNewLevelAfterFailure(state.focusIntegrityLevel);
        const strictnessConfig = getStrictnessConfig(newIntegrityLevel);

        // Set cooldown if required by new strictness level
        const cooldownEndTime = calculateCooldownEndTime(strictnessConfig);

        const newState = {
          sessions: updatedSessions,
          mode: AppMode.IDLE,
          currentSessionId: null,
          unlockEndTime: null,
          focusIntegrityLevel: newIntegrityLevel,
          consecutiveSuccesses: 0, // Reset on failure
          cooldownEndTime,
        };

        set(newState);

        // Cleanup device features
        cleanupDeviceAfterFocus().catch(console.error);

        // Persist to IndexedDB
        db.saveSessions(updatedSessions).catch(console.error);
        db.saveAppState({
          mode: newState.mode,
          currentSessionId: newState.currentSessionId,
          unlockEndTime: newState.unlockEndTime,
          focusIntegrityLevel: newState.focusIntegrityLevel,
          consecutiveSuccesses: newState.consecutiveSuccesses,
          cooldownEndTime: newState.cooldownEndTime,
        }).catch(console.error);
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
              ).catch(console.error);
            }
            triggerHaptic(HAPTIC_PATTERNS.BREAK_ENDING);
          }

          if (now > unlockEndTime) {
            // Break time is over
            if (isVisible) {
              // User is in the app - auto lock normally
              get().notifyIfEnabled(
                NOTIFICATIONS.BREAK_ENDED()
              ).catch(console.error);
              triggerHaptic(HAPTIC_PATTERNS.SESSION_START);
              startFocus();
            } else {
              // User is NOT in the app when break ends - BREACH!
              const newIntegrityLevel = calculateNewLevelAfterFailure(focusIntegrityLevel);
              const strictnessConfig = getStrictnessConfig(newIntegrityLevel);
              const newCooldownEndTime = calculateCooldownEndTime(strictnessConfig);

              set({
                mode: AppMode.BREACHED,
                currentSessionId: null,
                unlockEndTime: null,
                focusIntegrityLevel: newIntegrityLevel,
                consecutiveSuccesses: 0,
                cooldownEndTime: newCooldownEndTime,
                lastBreachTime: now,
              });

              // Send critical notification
              get().notifyIfEnabled(
                NOTIFICATIONS.BREACH_DETECTED()
              ).catch(console.error);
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
              }).catch(console.error);

              // Cleanup device features
              cleanupDeviceAfterFocus().catch(console.error);
            }
          }
        }
      },

      reduceUnlockTime: (ms) => {
        const { unlockEndTime } = get();
        if (unlockEndTime) {
          const newTime = Math.max(Date.now(), unlockEndTime - ms);
          set({ unlockEndTime: newTime });
          db.saveAppState({ unlockEndTime: newTime }).catch(console.error);
        }
      },

      exitToDashboard: () => {
        const newState = {
          mode: AppMode.IDLE,
          currentSessionId: null,
          unlockEndTime: null
        };

        set(newState);

        // Cleanup device features when exiting to dashboard
        cleanupDeviceAfterFocus().catch(console.error);

        db.saveAppState({
          mode: newState.mode,
          currentSessionId: newState.currentSessionId,
          unlockEndTime: newState.unlockEndTime,
        }).catch(console.error);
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
        }).catch(console.error);

        // If the app loads and the state is LOCKED or EMERGENCY, it means the user
        // killed the app (closed tab/swipe away) instead of using the proper exit.
        // PUNISHMENT: Go to BREACHED mode + increase strictness.
        if (state.mode === AppMode.LOCKED || state.mode === AppMode.EMERGENCY) {
          // Increase integrity level due to breach
          const newIntegrityLevel = calculateNewLevelAfterFailure(state.focusIntegrityLevel);
          const strictnessConfig = getStrictnessConfig(newIntegrityLevel);
          const cooldownEndTime = calculateCooldownEndTime(strictnessConfig);

          set({
            mode: AppMode.BREACHED,
            focusIntegrityLevel: newIntegrityLevel,
            consecutiveSuccesses: 0,
            cooldownEndTime,
            lastBreachTime: Date.now(),
          });

          // Device Feedback - Breach Detected
          triggerHaptic(HAPTIC_PATTERNS.BREACH_DETECTED);
          get().notifyIfEnabled(
            NOTIFICATIONS.BREACH_DETECTED()
          ).catch(console.error);

          db.saveAppState({
            mode: AppMode.BREACHED,
            focusIntegrityLevel: newIntegrityLevel,
            consecutiveSuccesses: 0,
            cooldownEndTime,
            lastBreachTime: Date.now(),
          }).catch(console.error);
        }
      },

      acknowledgeBreach: () => {
        const state = get();
        const newState = {
          mode: AppMode.IDLE,
          currentSessionId: null,
          unlockEndTime: null
        };

        set(newState);
        db.saveAppState({
          mode: newState.mode,
          currentSessionId: newState.currentSessionId,
          unlockEndTime: newState.unlockEndTime,
        }).catch(console.error);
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
        }).catch(console.error);
      },

      recordInterruptedSession: () => {
        const state = get();
        const newIntegrityLevel = calculateNewLevelAfterFailure(state.focusIntegrityLevel);
        const strictnessConfig = getStrictnessConfig(newIntegrityLevel);
        const cooldownEndTime = calculateCooldownEndTime(strictnessConfig);

        set({
          focusIntegrityLevel: newIntegrityLevel,
          consecutiveSuccesses: 0,
          cooldownEndTime,
        });

        db.saveAppState({
          focusIntegrityLevel: newIntegrityLevel,
          consecutiveSuccesses: 0,
          cooldownEndTime,
        }).catch(console.error);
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

      setNotificationsEnabled: (enabled) => {
        set({ notificationsEnabled: enabled });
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
        db.saveTasks(updatedTasks).catch(console.error);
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
        db.saveTasks(updatedTasks).catch(console.error);
        db.deleteTask(subtaskId).catch(console.error);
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
        db.saveTasks(updatedTasks).catch(console.error);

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
              db.saveTasks(finalTasks).catch(console.error);

              // Show notification
              get().notifyIfEnabled({
                title: 'Task Complete!',
                body: `All subtasks finished for "${parentTask.title}"`,
                tag: 'task-auto-complete',
              }).catch(console.error);

              // Enhanced haptic feedback for task completion
              triggerHaptic(HAPTIC_PATTERNS.TASK_COMPLETE);
              return;
            }
          }
        }

        set({ tasks: updatedTasks });

        // Persist to IndexedDB
        db.saveTasks(updatedTasks).catch(console.error);

        // Device feedback - subtle haptic for checkbox toggle
        triggerHaptic(HAPTIC_PATTERNS.TASK_COMPLETE);
      },

      // --- Weekly Review Actions ---

      saveWeeklyReview: (note) => {
        set((state) => ({
          weeklyReviewNotes: [...state.weeklyReviewNotes, note],
          lastWeeklyReviewDate: Date.now(),
        }));

        // Persist to IndexedDB
        db.saveWeeklyReview(note).catch(console.error);
      },

      shouldShowWeeklyReview: () => {
        const state = get();
        return shouldShowWeeklyReview(state.lastWeeklyReviewDate);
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
    }),
    {
      name: 'focus-lock-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
