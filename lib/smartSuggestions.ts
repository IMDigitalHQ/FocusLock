/**
 * Smart Suggestions System
 *
 * AI-powered context-aware suggestions voor taken
 * Leert van gebruikersgedrag en biedt intelligente suggesties
 */

export interface TaskSuggestion {
  title: string;
  duration: number;
  confidence: number;
  reason: string;
  category?: string;
  subtasks?: string[];
}

export interface UserContext {
  timeOfDay: number; // Hour 0-23
  dayOfWeek: number; // 0-6 (Sunday-Saturday)
  recentTasks: Array<{ title: string; duration: number; completedAt: number }>;
  taskHistory: Array<{ title: string; duration: number }>;
  preferences?: {
    preferredDuration?: number;
    workingHours?: { start: number; end: number };
  };
}

/**
 * Generate smart task suggestions based on context
 */
export function generateSuggestions(context: UserContext): TaskSuggestion[] {
  const suggestions: TaskSuggestion[] = [];

  // Pattern 1: Time-based suggestions
  suggestions.push(...getTimeBasedSuggestions(context));

  // Pattern 2: Frequency-based suggestions (recurring tasks)
  suggestions.push(...getRecurringSuggestions(context));

  // Pattern 3: Similar task patterns
  suggestions.push(...getSimilarTaskSuggestions(context));

  // Pattern 4: Smart defaults based on history
  suggestions.push(...getSmartDefaults(context));

  // Sort by confidence and return top 5
  return suggestions
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 5);
}

/**
 * Time-based suggestions (morning routine, afternoon tasks, etc.)
 */
function getTimeBasedSuggestions(context: UserContext): TaskSuggestion[] {
  const suggestions: TaskSuggestion[] = [];
  const hour = context.timeOfDay;

  // Morning tasks (6-12)
  if (hour >= 6 && hour < 12) {
    const morningTasks = context.taskHistory.filter(task => {
      // Tasks that were typically done in the morning
      return task.title.toLowerCase().match(/\b(email|mail|plan|meeting|standup|ochtend)\b/);
    });

    if (morningTasks.length > 0) {
      const mostCommon = findMostCommonTask(morningTasks);
      suggestions.push({
        title: mostCommon.title,
        duration: mostCommon.duration,
        confidence: 0.7,
        reason: 'Je doet dit vaak \'s ochtends',
        category: 'morning-routine',
      });
    } else {
      // Generic morning suggestions
      suggestions.push({
        title: 'Email afhandelen',
        duration: 30,
        confidence: 0.5,
        reason: 'Goed begin van de dag',
        category: 'morning-routine',
      });
    }
  }

  // Afternoon focus time (13-17)
  if (hour >= 13 && hour < 17) {
    const deepWorkTasks = context.taskHistory.filter(task => {
      const duration = task.duration;
      return duration >= 45; // Long focus sessions
    });

    if (deepWorkTasks.length > 0) {
      const mostCommon = findMostCommonTask(deepWorkTasks);
      suggestions.push({
        title: mostCommon.title,
        duration: mostCommon.duration,
        confidence: 0.75,
        reason: 'Focus tijd - je werkt \'s middags vaak aan langere taken',
        category: 'deep-work',
      });
    }
  }

  // Evening tasks (17-22)
  if (hour >= 17 && hour < 22) {
    suggestions.push({
      title: 'Dag afsluiten & planning morgen',
      duration: 15,
      confidence: 0.6,
      reason: 'Goede afsluiting van de werkdag',
      category: 'evening-routine',
    });
  }

  return suggestions;
}

/**
 * Detect recurring tasks (tasks done regularly)
 */
function getRecurringSuggestions(context: UserContext): TaskSuggestion[] {
  const suggestions: TaskSuggestion[] = [];

  // Find tasks that appear multiple times in history
  const taskFrequency = new Map<string, { count: number; totalDuration: number; tasks: any[] }>();

  context.taskHistory.forEach(task => {
    const normalized = normalizeTaskTitle(task.title);
    const existing = taskFrequency.get(normalized);

    if (existing) {
      existing.count++;
      existing.totalDuration += task.duration;
      existing.tasks.push(task);
    } else {
      taskFrequency.set(normalized, {
        count: 1,
        totalDuration: task.duration,
        tasks: [task],
      });
    }
  });

  // Find recurring tasks (done 3+ times)
  taskFrequency.forEach((data, taskTitle) => {
    if (data.count >= 3) {
      const avgDuration = Math.round(data.totalDuration / data.count);

      // Check if it's "due" based on last completion
      const lastCompleted = context.recentTasks.find(
        t => normalizeTaskTitle(t.title) === taskTitle
      );

      const daysSinceLastCompletion = lastCompleted
        ? (Date.now() - lastCompleted.completedAt) / (1000 * 60 * 60 * 24)
        : 999;

      // Suggest if it's been a while
      if (daysSinceLastCompletion >= 7) {
        suggestions.push({
          title: taskTitle,
          duration: avgDuration,
          confidence: 0.8,
          reason: `Je doet dit vaak (${data.count}x), ${Math.round(daysSinceLastCompletion)} dagen geleden`,
          category: 'recurring',
        });
      }
    }
  });

  return suggestions;
}

/**
 * Similar task suggestions based on partial matches
 */
function getSimilarTaskSuggestions(context: UserContext): TaskSuggestion[] {
  const suggestions: TaskSuggestion[] = [];

  // If user has recent tasks, suggest similar ones
  if (context.recentTasks.length > 0) {
    const lastTask = context.recentTasks[0];

    // Find similar tasks in history
    const similarTasks = context.taskHistory.filter(task => {
      const similarity = calculateSimilarity(lastTask.title, task.title);
      return similarity > 0.3 && similarity < 0.9; // Not identical, but similar
    });

    if (similarTasks.length > 0) {
      const mostSimilar = similarTasks[0];
      suggestions.push({
        title: mostSimilar.title,
        duration: mostSimilar.duration,
        confidence: 0.65,
        reason: `Lijkt op je laatste taak: "${lastTask.title}"`,
        category: 'similar',
      });
    }
  }

  return suggestions;
}

/**
 * Smart defaults based on user preferences
 */
function getSmartDefaults(context: UserContext): TaskSuggestion[] {
  const suggestions: TaskSuggestion[] = [];

  // Most common task duration
  if (context.taskHistory.length > 0) {
    const durations = context.taskHistory.map(t => t.duration);
    const avgDuration = Math.round(durations.reduce((a, b) => a + b, 0) / durations.length);

    // Most common task types
    const categories = extractCategories(context.taskHistory);

    if (categories.length > 0) {
      const topCategory = categories[0];
      suggestions.push({
        title: topCategory.example,
        duration: avgDuration,
        confidence: 0.5,
        reason: `Je werkt vaak aan ${topCategory.name}`,
        category: 'default',
      });
    }
  }

  return suggestions;
}

/**
 * Normalize task title for comparison
 */
function normalizeTaskTitle(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^\w\s]/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * Find most common task in a list
 */
function findMostCommonTask(tasks: Array<{ title: string; duration: number }>): { title: string; duration: number } {
  const frequency = new Map<string, { count: number; task: any }>();

  tasks.forEach(task => {
    const normalized = normalizeTaskTitle(task.title);
    const existing = frequency.get(normalized);

    if (existing) {
      existing.count++;
    } else {
      frequency.set(normalized, { count: 1, task });
    }
  });

  let maxCount = 0;
  let mostCommon = tasks[0];

  frequency.forEach((data) => {
    if (data.count > maxCount) {
      maxCount = data.count;
      mostCommon = data.task;
    }
  });

  return mostCommon;
}

/**
 * Calculate similarity between two strings (0-1)
 */
function calculateSimilarity(str1: string, str2: string): number {
  const s1 = normalizeTaskTitle(str1);
  const s2 = normalizeTaskTitle(str2);

  // Simple word overlap similarity
  const words1 = new Set(s1.split(' '));
  const words2 = new Set(s2.split(' '));

  const intersection = new Set([...words1].filter(x => words2.has(x)));
  const union = new Set([...words1, ...words2]);

  return intersection.size / union.size;
}

/**
 * Extract common categories from task history
 */
function extractCategories(tasks: Array<{ title: string; duration: number }>): Array<{ name: string; count: number; example: string }> {
  const categoryPatterns = [
    { name: 'code/development', pattern: /\b(code|coding|develop|build|fix|debug|refactor|api|feature)\b/i },
    { name: 'meetings', pattern: /\b(meeting|standup|sync|call|overleg|vergader)\b/i },
    { name: 'email/communicatie', pattern: /\b(email|mail|message|chat|slack|teams|reply|respond)\b/i },
    { name: 'planning/review', pattern: /\b(plan|review|retrospective|retro|sprint|backlog)\b/i },
    { name: 'documentatie', pattern: /\b(document|write|docs|readme|wiki|notes)\b/i },
    { name: 'testing', pattern: /\b(test|testing|qa|quality|bug)\b/i },
    { name: 'learning', pattern: /\b(learn|study|read|research|tutorial|course)\b/i },
  ];

  const categories = categoryPatterns.map(cat => {
    const matching = tasks.filter(task => cat.pattern.test(task.title));
    return {
      name: cat.name,
      count: matching.length,
      example: matching.length > 0 ? matching[0].title : '',
    };
  });

  return categories
    .filter(cat => cat.count > 0)
    .sort((a, b) => b.count - a.count);
}

/**
 * Get quick action suggestions (common tasks)
 */
export function getQuickActions(): TaskSuggestion[] {
  return [
    {
      title: 'Pomodoro focus sessie',
      duration: 25,
      confidence: 1.0,
      reason: 'Bewezen effectief voor focus',
      category: 'quick-action',
    },
    {
      title: 'Email afhandelen',
      duration: 30,
      confidence: 0.9,
      reason: 'Vaak uitgestelde taak',
      category: 'quick-action',
    },
    {
      title: 'Planning volgende dag',
      duration: 15,
      confidence: 0.9,
      reason: 'Helpt overzicht te houden',
      category: 'quick-action',
    },
    {
      title: 'Korte pauze & reflectie',
      duration: 10,
      confidence: 0.8,
      reason: 'Even bijkomen',
      category: 'quick-action',
    },
    {
      title: 'Deep work sessie',
      duration: 90,
      confidence: 0.85,
      reason: 'Voor complexe taken',
      category: 'quick-action',
    },
  ];
}

/**
 * Build user context from task store
 */
export function buildUserContext(
  recentTasks: any[],
  allSessions: any[]
): UserContext {
  const now = new Date();

  return {
    timeOfDay: now.getHours(),
    dayOfWeek: now.getDay(),
    recentTasks: recentTasks
      .filter(t => t.completedAt)
      .map(t => ({
        title: t.title,
        duration: t.durationMinutes,
        completedAt: t.completedAt,
      })),
    taskHistory: allSessions
      .flatMap(session =>
        // Extract tasks from sessions (if available)
        // For now, just create from session data
        [{
          title: `Session ${session.id}`,
          duration: Math.round(session.durationSeconds / 60),
        }]
      ),
  };
}

