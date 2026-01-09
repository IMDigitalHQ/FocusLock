export interface Task {
  id: string;
  title: string;
  description?: string;
  durationMinutes: number;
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

export type Theme = 'light' | 'dark';

export interface ThemeState {
  theme: Theme;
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

  // Weekly Review
  lastWeeklyReviewDate: number | null; // Timestamp of last review
  weeklyReviewNotes: WeeklyReviewNote[];

  // Focus Patterns - insights (shown 1-2 at a time)
  dismissedInsights: string[]; // IDs of insights user has dismissed
  lastInsightShownDate: number | null;

  // Task Chunking - Active during focus
  activeSubtaskId: string | null; // Current visible subtask during focus

  // Actions
  addTask: (title: string, duration: number, parentTaskId?: string) => void;
  completeTask: (id: string) => void;
  deleteTask: (id: string) => void;
  startFocus: () => void;
  enterEmergency: () => void;
  cancelEmergency: () => void;
  confirmEmergencyExit: (reason: string) => void;
  checkUnlockStatus: () => void;
  reduceUnlockTime: (ms: number) => void;
  exitToDashboard: () => void;

  // Settings Actions
  setWakeLockEnabled: (enabled: boolean) => void;
  setMusicEnabled: (enabled: boolean) => void;
  setMusicVolume: (volume: number) => void;

  // Task Chunking Actions
  generateSubtasks: (taskId: string, subtaskTitles: string[]) => void;
  setActiveSubtask: (subtaskId: string | null) => void;
  completeSubtaskAndShowNext: (subtaskId: string) => void;

  // Weekly Review Actions
  saveWeeklyReview: (note: WeeklyReviewNote) => void;
  shouldShowWeeklyReview: () => boolean;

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
}

// ==================== NEW FEATURE DATA MODELS ====================

/**
 * Weekly Review Note
 * Simple reflection prompt shown once per week
 */
export interface WeeklyReviewNote {
  id: string;
  weekStart: number; // Timestamp of Monday 00:00
  weekEnd: number; // Timestamp of Sunday 23:59
  reflection?: string; // Optional user reflection
  createdAt: number;
}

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