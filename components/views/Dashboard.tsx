import React, { useState, useEffect } from 'react';
import { useStore } from '../../store';
import { Button } from '../ui/Button';
import { Plus, X, Play, BarChart3, Clock, TrendingUp, Shield, Timer, Layers, ShieldAlert, ShieldCheck, Settings, Mic } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { InstallPrompt } from '../ui/InstallPrompt';
import InsightsScreen from './InsightsScreen';
import { SettingsMenu } from '../SettingsMenu';
import { useLocale } from '../../hooks/useLocale';
import { getStrictnessConfig, formatCooldownTime, getCooldownTimeRemaining, getReturnToNormalEstimate } from '../../lib/strictness';
import { InsightCard } from '../ui/InsightCard';
import { WeeklyReviewModal } from '../ui/WeeklyReviewModal';
import { CompletedTasksList } from '../ui/CompletedTasksList';
import { formatWeekRange } from '../../lib/weeklyReview';
import { createWeeklyReview } from '../../lib/weeklyReview';
import { VoiceAssistant } from '../ui/VoiceAssistant';
import { isSpeechRecognitionSupported } from '../../lib/voiceAssistant';
import type { FocusInsight } from '../../types';

const Dashboard: React.FC = () => {
  const {
    tasks,
    sessions,
    focusIntegrityLevel,
    cooldownEndTime,
    addTask,
    deleteTask,
    startFocus,
    checkCooldownStatus,
    getActiveInsights,
    dismissInsight,
    shouldShowWeeklyReview,
    saveWeeklyReview,
    calculateSuggestedDuration,
    suggestedFocusDuration,
    generateSubtasks,
    deleteSubtask,
    updateTaskDuration,
    restoreTask,
  } = useStore();
  const { t } = useLocale();
  const [isAdding, setIsAdding] = useState(false);
  const [showInsights, setShowInsights] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDuration, setNewTaskDuration] = useState('25');
  const [cooldownRemaining, setCooldownRemaining] = useState(0);
  const [insights, setInsights] = useState<FocusInsight[]>([]);
  const [showWeeklyReview, setShowWeeklyReview] = useState(false);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [showStrictnessNotification, setShowStrictnessNotification] = useState(false);
  const [showStrictnessIcon, setShowStrictnessIcon] = useState(false);
  const [showStrictnessInfo, setShowStrictnessInfo] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingDuration, setEditingDuration] = useState('');
  const [showVoiceAssistant, setShowVoiceAssistant] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);

  // Get strictness configuration
  const strictnessConfig = getStrictnessConfig(focusIntegrityLevel, t);
  const { sessionsToNormal, focusMinutesToNormal } = getReturnToNormalEstimate(focusIntegrityLevel);
  const sessionsLabel = sessionsToNormal === 1 ? t.strictness.session : t.strictness.sessions;
  const isInCooldown = checkCooldownStatus();

  // Check voice support on mount
  useEffect(() => {
    setVoiceSupported(isSpeechRecognitionSupported());
  }, []);

  // Handle strictness notification animation sequence
  useEffect(() => {
    if (focusIntegrityLevel > 0) {
      // Show notification first
      setShowStrictnessNotification(true);
      setShowStrictnessIcon(false);

      // After 4 seconds, hide notification and show icon
      const timer = setTimeout(() => {
        setShowStrictnessNotification(false);
        // Wait for notification to fade out before showing icon
        setTimeout(() => {
          setShowStrictnessIcon(true);
        }, 400); // Wait for exit animation
      }, 4000);

      return () => clearTimeout(timer);
    } else {
      setShowStrictnessNotification(false);
      setShowStrictnessIcon(false);
    }
  }, [focusIntegrityLevel]);

  // Load insights and check for weekly review on mount
  useEffect(() => {
    const activeInsights = getActiveInsights();
    setInsights(activeInsights);

    if (shouldShowWeeklyReview()) {
      setShowWeeklyReview(true);
    }
  }, []);

  // Update cooldown timer
  useEffect(() => {
    if (!isInCooldown) {
      setCooldownRemaining(0);
      return;
    }

    const updateTimer = () => {
      const remaining = getCooldownTimeRemaining(cooldownEndTime);
      setCooldownRemaining(remaining);
      if (remaining === 0) {
        clearInterval(interval);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [isInCooldown, cooldownEndTime]);

  // Logic for stats
  const completedCount = tasks.filter(t => t.completedAt).length;
  const totalMinutes = Math.floor(sessions.reduce((acc, curr) => acc + (curr.endTime ? (curr.endTime - curr.startTime) : 0), 0) / 1000 / 60);

  const activeTasks = tasks.filter(t => !t.completedAt && !t.isSubtask);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const duration = parseInt(newTaskDuration);
    if (newTaskTitle.trim() && duration > 0) {
      addTask(newTaskTitle, duration);
      setNewTaskTitle('');
      setIsAdding(false);
    }
  };

  const handleVoiceTaskCreated = (title: string, duration: number, subtasks?: string[]) => {
    // Add the main task first
    addTask(title, duration);

    // If subtasks are provided, add them after a brief delay to ensure the parent task exists
    if (subtasks && subtasks.length > 0) {
      setTimeout(() => {
        // Find the task we just created (most recent non-completed task)
        const recentTask = tasks
          .filter(t => !t.completedAt && !t.isSubtask)
          .sort((a, b) => b.createdAt - a.createdAt)[0];

        if (recentTask) {
          generateSubtasks(recentTask.id, subtasks);
        }
      }, 100);
    }
  };

  const toggleSubtaskInput = (taskId: string) => {
    if (expandedTaskId === taskId) {
      setExpandedTaskId(null);
      setNewSubtaskTitle('');
    } else {
      setExpandedTaskId(taskId);
      setNewSubtaskTitle('');
    }
  };

  const handleAddSubtask = (taskId: string) => {
    if (newSubtaskTitle.trim() === '') return;

    generateSubtasks(taskId, [newSubtaskTitle.trim()]);
    setNewSubtaskTitle('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, taskId: string) => {
    if (e.key === 'Enter') {
      handleAddSubtask(taskId);
    } else if (e.key === 'Escape') {
      setExpandedTaskId(null);
      setNewSubtaskTitle('');
    }
  };

  const isValidDuration = parseInt(newTaskDuration) > 0;

  return (
    <div className="h-full flex flex-col p-6 max-w-md mx-auto w-full relative">
      <InstallPrompt />
      <SettingsMenu isOpen={showSettings} onClose={() => setShowSettings(false)} />

      {/* Voice Assistant Modal */}
      <VoiceAssistant
        isOpen={showVoiceAssistant}
        onClose={() => setShowVoiceAssistant(false)}
        onTaskCreated={handleVoiceTaskCreated}
      />

      {/* Insights Overlay */}
      <AnimatePresence>
        {showInsights && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-zinc-950"
          >
            <InsightsScreen onBack={() => setShowInsights(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <header className="flex justify-between items-start mb-8 pt-4">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-light tracking-tight text-white mb-1">{t.appName}</h1>
              <AnimatePresence>
                {showStrictnessIcon && focusIntegrityLevel > 0 && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.5, x: -10 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.5, x: -10 }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                    onClick={() => setShowStrictnessInfo(!showStrictnessInfo)}
                    className="focus:outline-none hover:scale-110 transition-transform cursor-pointer"
                    aria-label="View strictness level info"
                  >
                    {focusIntegrityLevel === 1 && (
                      <Shield className="w-5 h-5 text-amber-400" strokeWidth={2} />
                    )}
                    {focusIntegrityLevel === 2 && (
                      <ShieldCheck className="w-5 h-5 text-orange-400" strokeWidth={2} />
                    )}
                    {focusIntegrityLevel === 3 && (
                      <ShieldAlert className="w-5 h-5 text-red-400" strokeWidth={2} />
                    )}
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
            <p className="text-zinc-500 text-sm">{t.appTagline}</p>

            {/* Strictness Info Popup */}
            <AnimatePresence>
              {showStrictnessInfo && focusIntegrityLevel > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: -10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className="absolute top-full left-0 mt-2 w-80 bg-zinc-900/95 backdrop-blur-xl border border-zinc-800 rounded-2xl p-4 shadow-2xl z-50"
                >
                  <div className="flex items-start gap-3">
                    {focusIntegrityLevel === 1 && <Shield size={20} className="text-amber-500 mt-0.5 flex-shrink-0" />}
                    {focusIntegrityLevel === 2 && <ShieldCheck size={20} className="text-orange-500 mt-0.5 flex-shrink-0" />}
                    {focusIntegrityLevel === 3 && <ShieldAlert size={20} className="text-red-500 mt-0.5 flex-shrink-0" />}
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-zinc-200">
                          {strictnessConfig.levelName}
                        </span>
                        <button
                          onClick={() => setShowStrictnessInfo(false)}
                          className="text-zinc-600 hover:text-zinc-400 transition-colors"
                          aria-label="Close"
                        >
                          <X size={16} />
                        </button>
                      </div>
                      <p className="text-xs text-zinc-400 leading-relaxed mb-3">
                        {strictnessConfig.supportiveMessage}
                      </p>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-zinc-500">{t.strictness.minFocus}</span>
                          <span className="text-zinc-300 font-mono">{strictnessConfig.minFocusMinutes} min</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-zinc-500">{t.strictness.reward}</span>
                          <span className="text-zinc-300 font-mono">{Math.round(strictnessConfig.rewardRatio * 100)}%</span>
                        </div>
                        {focusIntegrityLevel > 0 && (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-zinc-500">{t.strictness.backToNormal}</span>
                            <span className="text-zinc-300 font-mono">
                              {sessionsToNormal} {sessionsLabel} (~{focusMinutesToNormal} {t.common.minutes})
                            </span>
                          </div>
                        )}
                        {strictnessConfig.cooldownMinutes > 0 && (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-zinc-500">{t.dashboard.cooldownPeriod}</span>
                            <span className="text-zinc-300 font-mono">{strictnessConfig.cooldownMinutes} {t.dashboard.minutes}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowInsights(true)}
            className="flex flex-col items-center gap-1 text-zinc-500 hover:text-zinc-300 transition-colors group"
            aria-label="View statistics and insights"
          >
            <TrendingUp className="w-5 h-5 group-hover:scale-110 transition-transform" strokeWidth={1.5} />
            <span className="text-[9px] uppercase tracking-wider font-mono">{t.dashboard.stats}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="flex flex-col items-center gap-1 text-zinc-500 hover:text-zinc-300 transition-colors group"
            aria-label="Open settings"
          >
            <Settings className="w-5 h-5 group-hover:scale-110 transition-transform" strokeWidth={1.5} />
            <span className="text-[9px] uppercase tracking-wider font-mono">{t.settings?.title || 'Settings'}</span>
          </button>
        </div>
      </header>

      {/* Task List */}
      <div className="flex-1 overflow-y-auto space-y-3 pb-52 no-scrollbar">
        <h2 className="text-zinc-600 text-xs uppercase tracking-widest font-semibold mb-4">{t.dashboard.taskQueue}</h2>

        {/* Focus Insights */}
        {insights.length > 0 && (
          <div className="space-y-3 mb-4">
            {insights.map((insight) => (
              <InsightCard
                key={insight.id}
                insight={insight}
                onDismiss={(id) => {
                  dismissInsight(id);
                  setInsights(insights.filter(i => i.id !== id));
                }}
              />
            ))}
          </div>
        )}

        <AnimatePresence>
          {activeTasks.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="text-zinc-700 text-center py-10 border border-dashed border-zinc-800 rounded-2xl"
            >
              <p>{t.dashboard.noTasks}</p>
              <p className="text-xs mt-2">{t.dashboard.noTasksSubtext}</p>
            </motion.div>
          )}

          {activeTasks.map((task) => (
            <motion.div
              key={task.id}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="group bg-zinc-900/50 border border-zinc-800/50 p-4 rounded-2xl"
            >
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <h3 className="text-zinc-200 font-medium">{task.title}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    {editingTaskId === task.id ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min="1"
                          max="999"
                          value={editingDuration}
                          onChange={(e) => setEditingDuration(e.target.value)}
                          onBlur={() => {
                            const newDuration = parseInt(editingDuration);
                            if (newDuration > 0) {
                              updateTaskDuration(task.id, newDuration);
                            }
                            setEditingTaskId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const newDuration = parseInt(editingDuration);
                              if (newDuration > 0) {
                                updateTaskDuration(task.id, newDuration);
                              }
                              setEditingTaskId(null);
                            } else if (e.key === 'Escape') {
                              setEditingTaskId(null);
                            }
                          }}
                          className="w-12 bg-zinc-900 border border-zinc-700 rounded px-2 py-0.5 text-xs font-mono text-zinc-200 focus:outline-none focus:border-zinc-500"
                          autoFocus
                        />
                        <span className="text-zinc-500 text-xs font-mono">{t.dashboard.minutes}</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTaskId(task.id);
                          setEditingDuration(task.durationMinutes.toString());
                        }}
                        className="text-zinc-500 text-xs font-mono hover:text-zinc-300 hover:bg-zinc-800/50 px-1 py-0.5 rounded transition-colors cursor-pointer"
                        title={t.dashboard.clickToEditDuration}
                      >
                        {task.durationMinutes} {t.dashboard.minutesEstimate}
                      </button>
                    )}
                    {task.subtasks && task.subtasks.length > 0 && (
                      <span className="text-zinc-600 text-xs flex items-center gap-1">
                        <Layers size={12} />
                        {task.subtasks.length} {t.dashboard.subtasksCount}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleSubtaskInput(task.id)}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-zinc-900 text-zinc-600 hover:text-zinc-300 hover:bg-zinc-800 transition-colors"
                    aria-label="Add subtask"
                    title={t.dashboard.addSubtask}
                  >
                    <Layers size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTask(task.id)}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-zinc-900 text-zinc-600 hover:text-red-400 hover:bg-zinc-800 transition-colors"
                    aria-label="Delete task"
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              {/* Show subtasks if they exist */}
              {task.subtasks && task.subtasks.length > 0 && (
                <div className="mt-3 pl-3 border-l-2 border-zinc-800 space-y-1">
                  {task.subtasks.map(subtaskId => {
                    const subtask = tasks.find(t => t.id === subtaskId);
                    if (!subtask) return null;
                    return (
                      <div key={subtask.id} className="text-xs text-zinc-600 flex items-center gap-2 group/subtask">
                        <div className={`w-1.5 h-1.5 rounded-full ${subtask.completedAt ? 'bg-zinc-600' : 'bg-zinc-800'}`} />
                        <span className={`flex-1 ${subtask.completedAt ? 'line-through' : ''}`}>{subtask.title}</span>
                        <button
                          type="button"
                          onClick={() => deleteSubtask(subtask.id)}
                          className="md:opacity-0 md:group-hover/subtask:opacity-100 w-5 h-5 flex items-center justify-center rounded text-zinc-700 hover:text-red-400 active:text-red-500 transition-all touch-manipulation"
                          aria-label={t.dashboard.deleteSubtask}
                        >
                          <X size={12} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Inline subtask input row */}
              {expandedTaskId === task.id && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-3 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, task.id)}
                    placeholder={t.dashboard.subtaskTitle}
                    className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-zinc-700"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => handleAddSubtask(task.id)}
                    disabled={newSubtaskTitle.trim() === ''}
                    className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 disabled:bg-zinc-900 disabled:text-zinc-700 text-zinc-300 text-sm rounded-xl transition-colors"
                  >
                    {t.dashboard.add}
                  </button>
                </motion.div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Strictness Level Indicator (show temporarily, then moves to header) */}
        <AnimatePresence>
          {showStrictnessNotification && focusIntegrityLevel > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className="mx-auto max-w-sm px-4 py-3 mt-4 bg-zinc-900/50 border border-zinc-800 rounded-2xl"
            >
              <div className="flex items-start gap-3">
                {focusIntegrityLevel === 1 && <Shield size={16} className="text-amber-500 mt-0.5 flex-shrink-0" />}
                {focusIntegrityLevel === 2 && <ShieldCheck size={16} className="text-orange-500 mt-0.5 flex-shrink-0" />}
                {focusIntegrityLevel === 3 && <ShieldAlert size={16} className="text-red-500 mt-0.5 flex-shrink-0" />}
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs text-zinc-400 font-mono uppercase tracking-wider">
                      {strictnessConfig.levelName}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    {strictnessConfig.supportiveMessage}
                  </p>
                  <p className="text-[10px] text-zinc-600 mt-2">
                    {t.strictness.minFocus}: {strictnessConfig.minFocusMinutes} min •
                    {t.strictness.reward}: {Math.round(strictnessConfig.rewardRatio * 100)}% •
                    {t.strictness.backToNormal}: {sessionsToNormal} {sessionsLabel} (~{focusMinutesToNormal} {t.common.minutes})
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Cooldown Indicator */}
        {isInCooldown && cooldownRemaining > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto max-w-sm px-4 py-3 mt-4 bg-orange-950/20 border border-orange-900/50 rounded-2xl"
          >
            <div className="flex items-start gap-3">
              <Timer size={16} className="text-orange-500 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs text-orange-400 font-mono uppercase tracking-wider">
                    {t.dashboard.cooldownActive}
                  </span>
                </div>
                <p className="text-xs text-orange-500/80 leading-relaxed">
                  {t.dashboard.cooldownMessage}
                </p>
                <p className="text-xs text-orange-600 font-mono mt-2">
                  {formatCooldownTime(cooldownEndTime)} {t.dashboard.cooldownRemaining}
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Floating Action / Add Modal */}
      <div className="absolute bottom-6 left-6 right-6 flex flex-col gap-3">
        <AnimatePresence>
          {isAdding && (
            <motion.form
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              onSubmit={handleAddTask}
              className="bg-zinc-900 border border-zinc-800 p-4 rounded-3xl mb-2 shadow-2xl shadow-black"
            >
              <div className="flex justify-between items-center mb-6">
                <span className="text-xs font-mono text-zinc-500 uppercase">{t.dashboard.newTask}</span>
                <button type="button" onClick={() => setIsAdding(false)} className="text-zinc-500"><X size={16} /></button>
              </div>

              <input
                autoFocus
                type="text"
                placeholder={t.dashboard.taskPlaceholder}
                className="w-full bg-transparent text-xl text-white placeholder-zinc-600 focus:outline-none mb-8"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
              />

              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-mono text-zinc-500 uppercase">{t.dashboard.duration}</span>
                  <div className="flex items-center bg-zinc-950 rounded-lg border border-zinc-800 px-3 py-1 focus-within:border-zinc-600 transition-colors">
                    <input
                      type="number"
                      min="1"
                      max="999"
                      value={newTaskDuration}
                      onChange={(e) => setNewTaskDuration(e.target.value)}
                      className="w-12 bg-transparent text-right text-sm font-mono text-zinc-200 focus:outline-none appearance-none"
                      aria-label="Task duration in minutes"
                    />
                    <span className="text-zinc-600 text-xs ml-1 font-mono">{t.dashboard.minutes}</span>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {[15, 25, 45, 60].map(min => (
                    <button
                      key={min}
                      type="button"
                      onClick={() => setNewTaskDuration(min.toString())}
                      className={`py-2 rounded-xl text-xs font-mono border transition-colors ${newTaskDuration === min.toString()
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100 font-medium'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:border-zinc-600'
                        }`}
                    >
                      {min}
                    </button>
                  ))}
                </div>
              </div>

              <Button
                type="submit"
                className="w-full h-12 rounded-xl text-sm"
                disabled={!newTaskTitle || !isValidDuration}
              >
                {t.dashboard.addToQueue}
              </Button>
            </motion.form>
          )}
        </AnimatePresence>

        {!isAdding && activeTasks.length > 0 && (
          <Button
            onClick={startFocus}
            disabled={isInCooldown}
            className={`shadow-[0_0_30px_-5px_rgba(255,255,255,0.15)] ${isInCooldown ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <Play className="w-4 h-4 fill-current mr-2" />
            {isInCooldown ? t.dashboard.inCooldown : t.dashboard.startFocusSession}
          </Button>
        )}

        {!isAdding && (
          <div className={voiceSupported ? "grid grid-cols-[1fr,auto] gap-2" : ""}>
            <Button variant="secondary" onClick={() => setIsAdding(true)} className={voiceSupported ? "" : "w-full"}>
              <Plus className="w-5 h-5" /> {activeTasks.length === 0 ? t.dashboard.addFirstTask : t.dashboard.addTask}
            </Button>
            {voiceSupported && (
              <Button variant="secondary" onClick={() => setShowVoiceAssistant(true)} className="w-18 flex-shrink-0">
                <Mic className="w-6 h-6 text-zinc-300" />
              </Button>
            )}
          </div>
        )}

        {/* Recently Completed Tasks */}
        <CompletedTasksList
          completedTasks={tasks.filter(t => t.completedAt)}
          onRestoreTask={restoreTask}
          maxDays={30}
        />
      </div>

      {/* Weekly Review Modal */}
      <WeeklyReviewModal
        isOpen={showWeeklyReview}
        weekRange={formatWeekRange(Date.now())}
        onSave={(reflection) => {
          saveWeeklyReview(createWeeklyReview(reflection));
          setShowWeeklyReview(false);
        }}
        onSkip={() => setShowWeeklyReview(false)}
      />
    </div>
  );
};

export default Dashboard;