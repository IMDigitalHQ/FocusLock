export const en = {
  // App Name
  appName: 'Focus Lock',
  appTagline: 'Discipline by design.',

  // Settings Menu
  settings: {
    title: 'Settings',
    theme: 'Theme',
    language: 'Language',
    lightMode: 'Light',
    darkMode: 'Dark',
    wakeLock: 'Screen Wake Lock',
    wakeLockDescription: 'Keep screen awake during focus sessions',
    comingSoon: 'Coming soon...',
  },

  // Dashboard
  dashboard: {
    stats: 'Stats',
    taskQueue: 'Task Queue',
    noTasks: 'No tasks in queue.',
    noTasksSubtext: 'Add your first task to begin.',
    addFirstTask: 'Add First Task',
    addTask: 'Add Task',
    startFocusSession: 'Start Focus Session',
    newTask: 'New Task',
    taskPlaceholder: 'What needs to be done?',
    duration: 'Duration',
    addToQueue: 'Add to Queue',
    deleteTask: 'Delete task',
    minutes: 'min',
    minutesEstimate: 'min est.',
  },

  // Lock Screen
  lockScreen: {
    sessionStatus: 'Session Status',
    allTasksComplete: 'All Tasks Complete',
    allTasksCompleteMessage: 'Great work. Returning to dashboard...',
    redirecting: 'Redirecting...',
    quickTask: 'Quick Task',
    breakTimeEarned: 'Break Time Earned',
    focusModeActive: 'Focus Mode Active',
    earningBreakTime: 'Earning 30% of focus time as break',
    completeTask: 'Complete Task',
    finishEarly: 'Finish Early',
    emergencyExit: 'Emergency Exit',
    focusMinutesForBreak: 'Focus 15m+ to earn break time',
    thresholdLabel: '15m',
    goalLabel: 'Goal',
  },

  // Emergency Exit
  emergencyExit: {
    title: 'Emergency Exit',
    message: 'Exiting now will end your focus session early. Take a moment to reconsider.',
    secondsRemaining: 'Seconds remaining',
    reasonLabel: 'Reason for exit (required)',
    reasonPlaceholder: 'Describe why you need to exit early...',
    confirmExit: 'Confirm Exit',
    waitToExit: 'Wait to Exit',
    resumeFocus: 'Resume Focus',
  },

  // Unlock Screen
  unlockScreen: {
    unlocked: 'UNLOCKED',
    taskCompleted: 'Task Completed',
    focused: 'Focused',
    breakEarned: 'Break Earned',
    breakMessage: "You've earned a break. Use this time to rest and recharge.",
    fastForward: 'Fast Forward (-1m)',
    nextSessionStarts: 'Next session starts in',
    continueNextTask: 'Continue with Next Task',
    allTasksCompleted: 'All tasks completed!',
    addMoreTasks: 'Add More Tasks',
  },

  // Breach Screen
  breachScreen: {
    title: 'Session Breach Detected',
    message: 'You closed the app while a focus session was active. The session has been terminated and progress was lost.',
    important: 'Important',
    tip: 'To maintain focus sessions, keep the app open and use the Emergency Exit feature if you need to stop early.',
    returnToDashboard: 'Return to Dashboard',
  },

  // Insights Screen
  insights: {
    title: 'Insights',
    subtitle: 'Performance metrics',
    streak: 'Streak',
    totalTime: 'Total Time',
    tasksDone: 'Tasks Done',
    avgSession: 'Avg Session',
    today: 'Today',
    thisWeek: 'This Week',
    minutesFocused: 'minutes focused',
    tasks: 'tasks',
    last7Days: 'Last 7 Days',
    minutes: 'minutes',
    noSessions: 'No sessions completed yet.',
    noSessionsSubtext: 'Complete your first focus session to see stats.',
    hours: 'h',
    days: 'd',
  },

  // Time units
  time: {
    minutes: 'm',
    seconds: 's',
    hours: 'h',
  },

  // Weekdays
  weekdays: {
    short: {
      monday: 'Mon',
      tuesday: 'Tue',
      wednesday: 'Wed',
      thursday: 'Thu',
      friday: 'Fri',
      saturday: 'Sat',
      sunday: 'Sun',
    },
  },

  // Strictness Levels
  strictness: {
    levels: {
      normal: {
        name: 'Normal',
        message: 'You have full freedom. Start whenever you want.',
      },
      lightlyStricter: {
        name: 'Lightly Stricter',
        message: "We're tightening focus slightly to help you stay committed.",
      },
      clearlyStricter: {
        name: 'Clearly Stricter',
        message: 'Temporary added structure. You can handle this.',
      },
      maximumSupport: {
        name: 'Maximum Support',
        message: 'Extra structure to get you back on track. Each session brings you closer to freedom.',
      },
    },
    minFocus: 'Min focus',
    reward: 'Reward',
  },
  weeklyReview: {
    title: 'Weekly Reflection',
    promptGood: 'What went well this week?',
    promptDifficult: 'What was difficult?',
    placeholder: 'Your thoughts (optional)...',
    skip: 'Skip',
    save: 'Save',
    note: 'Reflection is voluntary and private.',
  },
  music: {
    title: 'Focus Music',
  },
  subtasks: {
    complete: 'Complete Subtask',
    lastOne: "Last one! You're almost there.",
  },
  focusDuration: {
    accept: 'Start Session',
    custom: 'Custom',
    showDetails: 'Show details',
    hideDetails: 'Hide details',
    suggested: 'Suggested duration',
    basedOn: 'Based on your recent focus patterns and current time of day.',
  },
  common: {
    minutes: 'min',
  },
};

// Create a deep partial type that allows string values
type DeepStringify<T> = {
  [K in keyof T]: T[K] extends object
    ? T[K] extends readonly any[]
      ? T[K]
      : DeepStringify<T[K]>
    : string;
};

export type Translation = DeepStringify<typeof en>;
