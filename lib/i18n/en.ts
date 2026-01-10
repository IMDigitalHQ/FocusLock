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
    systemMode: 'System',
    wakeLock: 'Screen Wake Lock',
    wakeLockDescription: 'Keep screen awake during focus sessions',
    notificationsTitle: 'Notifications',
    notificationsActionLabel: 'Enable notifications',
    notificationsBody: 'You will now receive focus session notifications',
    notificationsGranted: 'Notifications enabled',
    notificationsDenied: 'Permission denied - check app settings',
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
    clickToEditDuration: 'Click to edit duration',
    subtaskTitle: 'Subtask title...',
    addSubtask: 'Add subtask',
    add: 'Add',
    subtasksCount: 'subtasks',
    deleteSubtask: 'Delete subtask',
    cooldownActive: 'Rest period active',
    cooldownMessage: 'Take a moment to rest before starting again. This helps you stay focused.',
    cooldownRemaining: 'remaining',
    inCooldown: 'In rest period...',
    cooldownPeriod: 'Rest period',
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
    minForBreak: 'min for break',
    minNeededForBreak: 'min needed for break',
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
    breakTime: 'Break Time',
    breakMessage: "You've earned a break. Rest and recharge.",
    focused: 'Focused',
    earned: 'Earned',
    timeRemaining: 'Time Remaining',
    breakEndingSoon: 'Break ending soon...',
    stayInApp: 'Stay in the app. If you leave when the timer ends, it will count as a breach.',
    startNextTaskEarly: 'Start Next Task Early',
    addMoreTasks: 'Add More Tasks',
    taskCompleted: 'Task Completed',
    breakEarned: 'Break Earned',
    fastForward: 'Fast Forward (-1m)',
    nextSessionStarts: 'Next session starts in',
    continueNextTask: 'Continue with Next Task',
    allTasksCompleted: 'All tasks completed!',
  },

  // Breach Screen
  breachScreen: {
    title: 'Session Breach Detected',
    sessionInterrupted: 'Session Interrupted',
    message: 'You closed the app while a focus session was active. The session has been terminated and progress was lost.',
    important: 'Important',
    tip: 'To maintain focus sessions, keep the app open and use the Emergency Exit feature if you need to stop early.',
    returnToDashboard: 'Return to Dashboard',
    extraStructureActive: 'Extra structure active',
    minFocus: 'Minimum focus',
    rewardPercent: 'Reward',
    ofFocusTime: 'of focus time',
    temporaryAdjustments: 'These adjustments are temporary and will be reversed after successful sessions.',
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
    backToNormal: 'Back to normal',
    session: 'session',
    sessions: 'sessions',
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
    nowPlaying: 'Now Playing',
    paused: 'Paused',
    selectTrack: 'Select Track',
    volume: 'Volume',
    play: 'Play',
    pause: 'Pause',
    musicOff: 'Music is off',
    enableMusic: 'Enable Music',
    musicControls: 'Music controls',
  },
  update: {
    label: 'Update available',
    newVersionAvailable: 'New version available!',
    updateMessage: 'Update now to get the latest features and improvements',
    later: 'Later',
    updateNow: 'Update Now',
    updatedTo: 'Updated to',
    updatedMessage: 'Focus Lock has been updated with new features and improvements.',
    dismiss: 'Dismiss',
  },
  install: {
    title: 'Install App',
    subtitle: 'Enable full focus protection.',
    addToHomeScreen: 'Add to Home Screen',
    iosInstructions: 'Tap',
    share: 'Share',
    then: 'then',
  },
  subtasks: {
    complete: 'Complete Subtask',
    lastOne: "Last one! You're almost there.",
    progress: 'Progress',
    allComplete: 'All subtasks complete',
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
  pip: {
    openPip: 'Open floating timer',
    closePip: 'Close floating timer',
    pipNotSupported: 'Floating timer not supported in this browser',
    focusSession: 'Focus Session',
    breakTime: 'Break Time',
  },
  pickupDetection: {
    title: 'Phone Pickup Detection',
    description: 'Gentle reminder when you pick up your phone during focus',
    actionLabel: 'Enable pickup detection',
    enableButton: 'Enable',
    disableButton: 'Disable',
    permissionRequired: 'Requires motion sensor permission',
    reminder: 'Still in focus mode...',
    notSupported: 'Not supported on this device',
    permissionDenied: 'Permission denied',
  },

  // Capture & Release (Thought Dump)
  thoughtDump: {
    capture: 'Capture Thought',
    placeholder: "What's on your mind?",
    captured: 'Captured!',
    title: 'Captured Thoughts',
    noThoughts: 'No thoughts captured',
    markReviewed: 'Done',
    clearReviewed: 'Clear reviewed',
    reviewLater: 'Review these after your session',
    tooltip: 'Quick capture a thought',
  },

  // Completed Tasks
  completedTasks: {
    title: 'Recently Completed',
    restore: 'Restore',
    minutesAgo: '{n}m ago',
    hoursAgo: '{n}h ago',
    yesterday: 'Yesterday',
    daysAgo: '{n}d ago',
    showingLast: 'Showing last {n} days',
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
