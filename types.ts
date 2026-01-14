import type { NotificationOptions } from './lib/deviceIntegration';

export interface Task {
  id: string;
  title: string;
  description?: string;
  durationMinutes: number;
  isUnlimited?: boolean; // No defined end time - show infinity icon
  completedAt?: number; // timestamp
  createdAt: number;
  // Task Chunking
  parentTaskId?: string; // If this is a subtask, reference to parent
  subtasks?: string[]; // IDs of subtasks (for parent tasks)
  isSubtask?: boolean;
}

export enum AppMode {
  IDLE = 'IDLE',
  LOCKED = 'LOCKED',
  UNLOCKED = 'UNLOCKED', // Reward state
  EMERGENCY = 'EMERGENCY', // Trying to exit
  BREACHED = 'BREACHED', // User forced quit the app
}

export interface FocusSession {
  id: string;
  startTime: number;
  endTime?: number;
  tasksCompleted: number;
  durationSeconds: number;
  // For analysis
  wasEmergencyExit?: boolean;
  exitReason?: string;
  timeOfDay?: 'morning' | 'afternoon' | 'evening' | 'night'; // Automatically set
  // Progressive Strictness
  wasSuccessful?: boolean; // Track if session was completed vs interrupted
  integrityLevelAtStart?: number; // Record integrity level at session start
}

export type Theme = 'light' | 'dark' | 'system';

export interface ThemeState {
  theme: Theme;
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: Theme) => void;
}

export type Locale = 'en' | 'nl';

export interface LocaleState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

export interface AppState {
  mode: AppMode;
  tasks: Task[];
  sessions: FocusSession[];
  currentSessionId: string | null;
  currentTaskId: string | null; // The task being actively worked on during focus
  unlockEndTime: number | null; // Timestamp when unlock period expires
  lastFocusDuration: number | null; // Duration of the session that just finished (ms)

  // Progressive Strictness System
  focusIntegrityLevel: number; // 0-3, tracks current strictness level
  consecutiveSuccesses: number; // Track successful sessions for recovery
  cooldownEndTime: number | null; // Timestamp when cooldown expires (for failed sessions)
  lastBreachTime: number | null; // Track when last breach occurred

  // Settings
  wakeLockEnabled: boolean;
  musicEnabled: boolean;
  musicVolume: number; // 0-100
  suggestedFocusDuration: number | null; // Minutes, calculated dynamically
  pickupDetectionEnabled: boolean; // Phone pickup detection during focus
  pickupDetectionPermissionGranted: boolean; // Track if device motion permission was granted
  notificationsEnabled: boolean; // Push notifications for focus sessions
  screenDimmerEnabled: boolean; // Screen dimmer for lock screen (saves battery)
  dailyFocusGoalMinutes: number; // Daily focus session goal in minutes (default: 60)
  userTimezone: string; // IANA timezone (e.g., 'Europe/Amsterdam', 'America/New_York')
  restModeEnabled: boolean; // Rest mode (cooldown) after early stops - optional feature

  // Focus Patterns - insights (shown 1-2 at a time)
  dismissedInsights: string[]; // IDs of insights user has dismissed
  lastInsightShownDate: number | null;

  // Task Chunking - Active during focus
  activeSubtaskId: string | null; // Current visible subtask during focus

  // Focus Coach
  coachState: CoachState;
  currentCoachMessage: string | null; // Currently displayed coach message

  // Streaks
  streaks: StreakData;

  // Actions
  notifyIfEnabled: (options: NotificationOptions) => Promise<boolean>;
  addTask: (title: string, duration: number, parentTaskId?: string, isUnlimited?: boolean) => void;
  completeTask: (id: string) => void;
  deleteTask: (id: string) => void;
  updateTaskDuration: (id: string, newDuration: number) => void;
  restoreTask: (id: string) => void; // Restore a completed task back to active
  startFocus: () => void;
  enterEmergency: () => void;
  cancelEmergency: () => void;
  confirmEmergencyExit: (reason: string) => void;
  breachSession: () => void;
  checkUnlockStatus: () => void;
  reduceUnlockTime: (ms: number) => void;
  exitToDashboard: () => void;
  finishEarlyAndExit: (taskId: string) => void;

  // Settings Actions
  setWakeLockEnabled: (enabled: boolean) => void;
  setMusicEnabled: (enabled: boolean) => void;
  setMusicVolume: (volume: number) => void;
  setPickupDetectionEnabled: (enabled: boolean) => void;
  setPickupDetectionPermissionGranted: (granted: boolean) => void;
  setNotificationsEnabled: (enabled: boolean) => void;
  setScreenDimmerEnabled: (enabled: boolean) => void;
  setDailyFocusGoalMinutes: (minutes: number) => void;
  setUserTimezone: (timezone: string) => void;
  setRestModeEnabled: (enabled: boolean) => void;

  // Task Chunking Actions
  generateSubtasks: (taskId: string, subtaskTitles: string[]) => void;
  deleteSubtask: (subtaskId: string) => void;
  setActiveSubtask: (subtaskId: string | null) => void;
  completeSubtaskAndShowNext: (subtaskId: string) => void;
  toggleSubtask: (subtaskId: string) => void; // Toggle completion status of a subtask

  // Task Switching Actions
  switchTask: (newTaskId: string) => void; // Switch to a different task during focus (timer keeps running)

  // Focus Patterns Actions
  dismissInsight: (insightId: string) => void;
  getActiveInsights: () => FocusInsight[];

  // Dynamic Focus Length
  calculateSuggestedDuration: () => number;

  // Integrity Actions
  initialize: () => void;
  acknowledgeBreach: () => void;

  // Strictness System Actions
  getStrictnessConfig: () => StrictnessConfig;
  recordSuccessfulSession: () => void;
  recordInterruptedSession: () => void;
  checkCooldownStatus: () => boolean; // Returns true if in cooldown

  // Capture & Release (Thought Dump) - State
  thoughtDumps: ThoughtDump[];
  showThoughtReview: boolean;
  sessionThoughtsToReview: ThoughtDump[];

  // Break Claiming - Track if user claimed break during session
  breakClaimedDuringSession: boolean;
  claimBreak: () => void;

  // Capture & Release Actions
  addThoughtDump: (content: string) => void;
  markThoughtReviewed: (id: string) => void;
  clearReviewedThoughts: () => void;
  getSessionThoughts: (sessionId?: string) => ThoughtDump[];
  dismissThoughtReview: () => void;

  // Focus Coach Actions
  showCoachMessage: (moment: 'start' | 'during' | 'end' | 'break') => Promise<void>;
  dismissCoachMessage: () => void;
  resetSessionCoach: () => void;

  // Development helpers
  setDevMode: (mode: AppMode) => void;
}

// ==================== NEW FEATURE DATA MODELS ====================

/**
 * Focus Insight
 * Qualitative insights based on historical behavior
 * No numbers, no rankings - just observations
 */
export interface FocusInsight {
  id: string;
  type: 'time_of_day' | 'duration_pattern' | 'completion_rate' | 'consistency';
  message: string; // Human-readable insight
  generatedAt: number;
  priority: 'low' | 'medium' | 'high'; // For showing most relevant insights first
}

/**
 * Music Track
 * Background focus music options
 */
export interface MusicTrack {
  id: string;
  name: string;
  url: string; // Local asset or data URL
  duration: number; // seconds
  isLooping: boolean;
}

/**
 * Strictness Configuration
 * Defines behavior for each integrity level (0-3)
 */
export interface StrictnessConfig {
  level: number; // 0-3
  minFocusMinutes: number;
  rewardRatio: number;
  cooldownMinutes: number;
  requiresReflection: boolean;
  supportiveMessage: string; // Helpful, non-judgmental message
  levelName: string; // e.g., "Normaal", "Licht strenger"
}

/**
 * ThoughtDump
 * Quick captured thought during focus session (Capture & Release feature)
 */
export interface ThoughtDump {
  id: string;
  content: string;
  capturedAt: number; // timestamp
  sessionId: string; // which focus session this was captured in
  reviewed: boolean; // marked after user reviews post-session
}

/**
 * CoachState
 * Tracks Focus Coach message frequency and cooldowns
 */
export interface CoachState {
  lastCoachMessageTime: number | null;
  coachMessagesToday: number;
  lastCoachResetDate: string | null; // YYYY-MM-DD format
  sessionCoachShown: boolean; // Reset per session
}

/**
 * StreakData
 * Tracks user's consistency and clean session completion
 */
export interface StreakData {
  // Daily streak - consecutive days with at least 1 successful session (≥15min)
  currentDailyStreak: number;
  longestDailyStreak: number;
  lastSessionDate: string | null; // YYYY-MM-DD format

  // Clean session streak - consecutive sessions completed without breach/emergency
  currentCleanStreak: number;
  longestCleanStreak: number;
}