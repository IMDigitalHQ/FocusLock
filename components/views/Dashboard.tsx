import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../../store';
import { Button } from '../ui/Button';
import { Plus, X, Play, TrendingUp, Layers, Shield, ShieldAlert, ShieldCheck, Settings, Users, Sparkles, Infinity, Calendar, MoreVertical } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { InstallPrompt } from '../ui/InstallPrompt';
import InsightsScreen from './InsightsScreen';
import { CalendarView } from './CalendarView';
import { SettingsMenu } from '../SettingsMenu';
import { useLocale } from '../../hooks/useLocale';
import { getStrictnessConfig, formatCooldownTime, getCooldownTimeRemaining, getReturnToNormalEstimate } from '../../lib/strictness';
import { InsightCard } from '../ui/InsightCard';
import { CompletedTasksList } from '../ui/CompletedTasksList';
import { VoiceAssistant } from '../ui/VoiceAssistant';
import { isSpeechRecognitionSupported } from '../../lib/voiceAssistant';
import { FocusRoomModal } from '../FocusRoomModal';
import { FocusRoomBadge } from '../ui/FocusRoomBadge';
import { focusRoomService, Participant } from '../../lib/focusRooms';
import { showNotification } from '../../lib/deviceIntegration';
import type { FocusInsight } from '../../types';
import FocusModePrompt from '../ui/FocusModePrompt';
import { NotificationSidebar } from '../ui/NotificationSidebar';
import { FloatingActionMenu } from '../ui/FloatingActionMenu';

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
    calculateSuggestedDuration,
    suggestedFocusDuration,
    generateSubtasks,
    deleteSubtask,
    updateTaskDuration,
    restoreTask,
    showCoachMessage,
    resetSessionCoach,
    currentCoachMessage,
    dismissCoachMessage,
  } = useStore();
  const { t } = useLocale();
  const [isAdding, setIsAdding] = useState(false);
  const [showInsights, setShowInsights] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDuration, setNewTaskDuration] = useState('25');
  const [isUnlimited, setIsUnlimited] = useState(false);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);
  const [insights, setInsights] = useState<FocusInsight[]>([]);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [showStrictnessIcon, setShowStrictnessIcon] = useState(false);
  const [showStrictnessInfo, setShowStrictnessInfo] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingDuration, setEditingDuration] = useState('');
  const [showVoiceAssistant, setShowVoiceAssistant] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [isPWA, setIsPWA] = useState(false);
  const [showFocusRoom, setShowFocusRoom] = useState(false);
  const [roomParticipants, setRoomParticipants] = useState<Participant[]>([]);
  const [isInFocusRoom, setIsInFocusRoom] = useState(false);
  const [taskAssignTo, setTaskAssignTo] = useState<string>('self'); // 'self', 'everyone', or participantId
  const [sharedTasks, setSharedTasks] = useState<import('../../lib/focusRooms').SharedTask[]>([]);
  const [showWalkthrough, setShowWalkthrough] = useState(false);
  const [showNotificationPanel, setShowNotificationPanel] = useState(false);
  const [actualNotificationCount, setActualNotificationCount] = useState(0);
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  // Ref for task input to auto-focus when add task modal opens
  const taskInputRef = useRef<HTMLInputElement>(null);

  // Get strictness configuration
  const strictnessConfig = getStrictnessConfig(focusIntegrityLevel, t);
  const { sessionsToNormal, focusMinutesToNormal } = getReturnToNormalEstimate(focusIntegrityLevel);
  const sessionsLabel = sessionsToNormal === 1 ? t.strictness.session : t.strictness.sessions;
  const isInCooldown = checkCooldownStatus();

  // Check voice support and PWA mode on mount
  useEffect(() => {
    setVoiceSupported(isSpeechRecognitionSupported());
    // Detect if running as PWA (standalone mode)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
      || (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsPWA(isStandalone);

    // Check if user has seen the walkthrough
    const hasSeenWalkthrough = localStorage.getItem('focuslock:hasSeenDevicePrompt');
    if (hasSeenWalkthrough !== 'true') {
      setShowWalkthrough(true);
    }
  }, []);

  // Auto-focus task input when add task modal opens
  useEffect(() => {
    if (isAdding && taskInputRef.current) {
      // Small delay to ensure the animation has started
      const timer = setTimeout(() => {
        taskInputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isAdding]);

  // Set up Focus Room listeners
  useEffect(() => {
    focusRoomService.onRoomUpdate((room, participants) => {
      setIsInFocusRoom(room !== null);
      setRoomParticipants(participants);
      // Sync shared tasks from room
      if (room) {
        setSharedTasks(room.sharedTasks || []);
      } else {
        setSharedTasks([]);
      }
    });

    // Listen for shared tasks - only add to local list if assigned to me
    focusRoomService.onTaskReceived((task) => {
      const localParticipant = focusRoomService.getLocalParticipant();
      if (task.assignedTo === localParticipant?.id) {
        // This task is for me - add to my local task list
        addTask(task.title, task.durationMinutes);
      }
    });

    // Listen for session breach from other participants
    focusRoomService.onSessionBreached((participantName) => {
      // Show push notification when someone breaches their session
      const message = t.focusRooms?.sessionBreachedBy?.replace('{name}', participantName) || `Session was breached by ${participantName}`;
      showNotification({
        title: t.focusRooms?.title || 'Focus Room',
        body: message,
        tag: 'room-breach',
        requireInteraction: false,
      });
    });

    // Check if already in a room
    const existingRoom = focusRoomService.getRoom();
    if (existingRoom) {
      setIsInFocusRoom(true);
      setRoomParticipants(existingRoom.participants);
      setSharedTasks(existingRoom.sharedTasks || []);
    }

    return () => {
      focusRoomService.onRoomUpdate(() => { });
      focusRoomService.onTaskReceived(() => { });
      focusRoomService.onSessionBreached(() => { });
    };
  }, [startFocus, addTask, t]);

  // Show strictness icon immediately when level changes
  useEffect(() => {
    // Icon appears immediately - no delay needed since inline notification is gone
    setShowStrictnessIcon(focusIntegrityLevel > 0);
  }, [focusIntegrityLevel]);

  // Load insights on mount
  useEffect(() => {
    const activeInsights = getActiveInsights();
    setInsights(activeInsights);

    // Show coach message on dashboard mount
    resetSessionCoach();
    showCoachMessage('start');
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
    const duration = isUnlimited ? 0 : parseInt(newTaskDuration);
    if (newTaskTitle.trim() && (isUnlimited || duration > 0)) {
      const localParticipant = focusRoomService.getLocalParticipant();

      // Add task locally for self or everyone
      if (taskAssignTo === 'self' || taskAssignTo === 'everyone') {
        addTask(newTaskTitle, duration, undefined, isUnlimited);
      }

      // When in a room, share all tasks so everyone can see who has what
      if (isInFocusRoom && localParticipant) {
        if (taskAssignTo === 'self') {
          // Share own task to room so others can see it
          focusRoomService.shareTask(newTaskTitle, duration, localParticipant.id);
        } else if (taskAssignTo === 'everyone') {
          // Share with self (for visibility) and all others
          focusRoomService.shareTask(newTaskTitle, duration, localParticipant.id);
          roomParticipants
            .filter(p => p.id !== localParticipant.id)
            .forEach(participant => {
              focusRoomService.shareTask(newTaskTitle, duration, participant.id);
            });
        } else {
          // Share with specific participant
          focusRoomService.shareTask(newTaskTitle, duration, taskAssignTo);
        }
      }

      setNewTaskTitle('');
      setTaskAssignTo('self');
      setIsUnlimited(false);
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
    <div className="h-full flex flex-col p-6 max-w-md mx-auto w-full relative isolate">
      <InstallPrompt />

      {/* Walkthrough / Focus Mode Prompt */}
      {showWalkthrough && (
        <FocusModePrompt
          onDismiss={() => setShowWalkthrough(false)}
        />
      )}

      {/* Voice Assistant Modal */}
      <VoiceAssistant
        isOpen={showVoiceAssistant}
        onClose={() => setShowVoiceAssistant(false)}
        onTaskCreated={handleVoiceTaskCreated}
      />

      {/* Settings Overlay */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-zinc-950"
          >
            <SettingsMenu isOpen={showSettings} onClose={() => setShowSettings(false)} />
          </motion.div>
        )}
      </AnimatePresence>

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

      {/* Calendar Overlay */}
      <AnimatePresence>
        {showCalendar && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-zinc-950"
          >
            <CalendarView
              onBack={() => setShowCalendar(false)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <header className={`flex justify-between items-start mb-12 pt-4 ${showWalkthrough ? 'relative z-0' : 'relative'}`}>
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-light tracking-tight text-zinc-950 dark:text-white mb-1">{t.appName}</h1>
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
            {/* Coach Message (always shown) */}
            <p
              className="text-zinc-500 text-sm cursor-pointer"
              onClick={() => currentCoachMessage && dismissCoachMessage()}
            >
              {currentCoachMessage || (t.coach?.generic?.[0] || 'Focus starts here.')}
            </p>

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
        {/* Desktop navigation */}
        <div className="hidden sm:flex items-center gap-3">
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
            onClick={() => setShowCalendar(true)}
            className="flex flex-col items-center gap-1 text-zinc-500 hover:text-zinc-300 transition-colors group"
            aria-label="View calendar"
          >
            <Calendar className="w-5 h-5 group-hover:scale-110 transition-transform" strokeWidth={1.5} />
            <span className="text-[9px] uppercase tracking-wider font-mono">{t.calendar?.title || 'Calendar'}</span>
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

        {/* Mobile menu button */}
        <div className="relative sm:hidden">
          <button
            type="button"
            onClick={() => setShowMobileMenu(!showMobileMenu)}
            className="p-2 text-zinc-500 hover:text-zinc-300 transition-colors"
            aria-label="Open menu"
          >
            <MoreVertical className="w-5 h-5" strokeWidth={1.5} />
          </button>

          {/* Mobile dropdown menu */}
          <AnimatePresence>
            {showMobileMenu && (
              <>
                {/* Backdrop */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-40"
                  onClick={() => setShowMobileMenu(false)}
                />
                {/* Menu */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 top-full mt-2 w-48 bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl z-50"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setShowInsights(true);
                      setShowMobileMenu(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50 transition-colors"
                  >
                    <TrendingUp className="w-4 h-4" strokeWidth={1.5} />
                    <span className="text-sm">{t.dashboard.stats}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCalendar(true);
                      setShowMobileMenu(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50 transition-colors"
                  >
                    <Calendar className="w-4 h-4" strokeWidth={1.5} />
                    <span className="text-sm">{t.calendar?.title || 'Calendar'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSettings(true);
                      setShowMobileMenu(false);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50 transition-colors"
                  >
                    <Settings className="w-4 h-4" strokeWidth={1.5} />
                    <span className="text-sm">{t.settings?.title || 'Settings'}</span>
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </header>

      {/* Focus Room Badge */}
      {isInFocusRoom && roomParticipants.length > 0 && (
        <div className="mb-4">
          <FocusRoomBadge
            participants={roomParticipants}
            onClick={() => setShowFocusRoom(true)}
          />
        </div>
      )}

      {/* Focus Room Modal */}
      <FocusRoomModal
        isOpen={showFocusRoom}
        onClose={() => setShowFocusRoom(false)}
        onStartFocus={startFocus}
        externalRoom={focusRoomService.getRoom()}
        externalParticipants={roomParticipants}
      />

      {/* Shared Tasks from Room - Grouped by Participant (show ALL tasks in room mode) */}
      {isInFocusRoom && sharedTasks.length > 0 && (() => {
        const localId = focusRoomService.getLocalParticipant()?.id;

        // Filter out subtasks (we'll show them nested) and rejected tasks
        const parentTasks = sharedTasks.filter(task => !task.isSubtask && task.status !== 'rejected');

        // Group all parent tasks by assignee (including own tasks)
        const tasksByPerson = parentTasks.reduce((acc, task) => {
          const key = task.assignedTo;
          if (!acc[key]) {
            acc[key] = {
              name: task.assignedToName,
              isMe: task.assignedTo === localId,
              tasks: []
            };
          }
          acc[key].tasks.push(task);
          return acc;
        }, {} as Record<string, { name: string; isMe: boolean; tasks: typeof sharedTasks }>);

        // Sort: my tasks first, then others alphabetically
        type PersonData = { name: string; isMe: boolean; tasks: typeof sharedTasks };
        const sortedPeople = Object.entries(tasksByPerson).sort(
          ([, a]: [string, PersonData], [, b]: [string, PersonData]) => {
            if (a.isMe) return -1;
            if (b.isMe) return 1;
            return a.name.localeCompare(b.name);
          }
        );

        return (
          <div className="flex-1 overflow-y-auto space-y-3 pb-52 no-scrollbar">
            <h3 className="text-zinc-600 text-xs uppercase tracking-widest font-semibold mb-3 flex items-center gap-2">
              <Users size={12} />
              {t.focusRooms?.roomTasks || 'Room Tasks'}
            </h3>
            <div className="space-y-4">
              {sortedPeople.map(([personId, personData]: [string, PersonData]) => {
                const { name, isMe, tasks: personTasks } = personData;
                return (
                  <div key={personId} className="space-y-2">
                    {/* Person Header */}
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold ${isMe ? 'bg-green-500/30 text-green-400' : 'bg-zinc-800 text-zinc-400'
                          }`}
                      >
                        {name.charAt(0).toUpperCase()}
                      </div>
                      <span className={`text-xs font-medium ${isMe ? 'text-green-400' : 'text-zinc-500'}`}>
                        {isMe ? (t.focusRooms?.yourTasks || 'Your Tasks') : name}
                      </span>
                      <span className="text-xs text-zinc-700">
                        ({personTasks.length})
                      </span>
                    </div>
                    {/* Person's Tasks */}
                    <div className="pl-8 space-y-2">
                      {personTasks.map((task) => {
                        // Get subtasks for this task
                        const taskSubtasks = task.subtasks?.map((subtaskId: string) =>
                          sharedTasks.find((t: typeof sharedTasks[0]) => t.id === subtaskId)
                        ).filter(Boolean) || [];

                        return (
                          <div key={task.id} className="space-y-1">
                            <div
                              className={`flex items-center justify-between py-1.5 px-3 rounded-lg ${isMe ? 'bg-zinc-900/80' : 'bg-zinc-900/40'
                                }`}
                            >
                              <div className="flex-1">
                                <span className={`text-sm ${isMe ? 'text-white' : 'text-zinc-500'}`}>
                                  {task.title}
                                </span>
                                {taskSubtasks.length > 0 && (
                                  <span className="text-xs text-zinc-600 ml-2 flex items-center gap-1">
                                    <Layers size={12} />
                                    {taskSubtasks.length}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-zinc-600">{task.durationMinutes}m</span>
                                {task.sharedBy !== task.assignedTo && (
                                  <span className="text-xs text-zinc-700">
                                    {t.focusRooms?.sharedBy || 'by'} {task.sharedByName}
                                  </span>
                                )}
                                {isMe && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => toggleSubtaskInput(task.id)}
                                      className="w-5 h-5 flex items-center justify-center rounded text-zinc-700 hover:text-zinc-300 transition-colors"
                                      aria-label="Add subtask"
                                      title={t.dashboard.addSubtask}
                                    >
                                      <Layers size={12} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => focusRoomService.removeSharedTask(task.id)}
                                      className="w-5 h-5 flex items-center justify-center rounded text-zinc-700 hover:text-red-400 transition-colors"
                                      aria-label="Remove task"
                                    >
                                      <X size={12} />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            {/* Show subtasks */}
                            {taskSubtasks.length > 0 && (
                              <div className="ml-4 space-y-1">
                                {taskSubtasks.map((subtask: typeof taskSubtasks[0]) => {
                                  if (!subtask) return null;
                                  return (
                                    <div
                                      key={subtask.id}
                                      className={`text-xs flex items-center gap-2 group/subtask py-1.5 px-3 rounded-lg ${isMe ? 'bg-zinc-800/60 text-zinc-400' : 'bg-zinc-800/30 text-zinc-500'
                                        }`}
                                    >
                                      <div className="w-1.5 h-1.5 rounded-full bg-zinc-600" />
                                      <span className="flex-1">{subtask.title}</span>
                                      {isMe && (
                                        <button
                                          type="button"
                                          onClick={() => focusRoomService.removeSubtaskFromSharedTask(subtask.id)}
                                          className="md:opacity-0 md:group-hover/subtask:opacity-100 w-5 h-5 flex items-center justify-center rounded text-zinc-600 hover:text-red-400 active:text-red-500 transition-all touch-manipulation"
                                          aria-label={t.dashboard.deleteSubtask}
                                        >
                                          <X size={12} />
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* Inline subtask input */}
                            {isMe && expandedTaskId === task.id && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className="ml-6 flex items-center gap-2"
                              >
                                <input
                                  type="text"
                                  value={newSubtaskTitle}
                                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewSubtaskTitle(e.target.value)}
                                  onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                                    if (e.key === 'Enter') {
                                      if (newSubtaskTitle.trim()) {
                                        focusRoomService.addSubtaskToSharedTask(task.id, newSubtaskTitle.trim());
                                        setNewSubtaskTitle('');
                                      }
                                    } else if (e.key === 'Escape') {
                                      setExpandedTaskId(null);
                                      setNewSubtaskTitle('');
                                    }
                                  }}
                                  placeholder={t.dashboard.subtaskTitle}
                                  className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-zinc-700"
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (newSubtaskTitle.trim()) {
                                      focusRoomService.addSubtaskToSharedTask(task.id, newSubtaskTitle.trim());
                                      setNewSubtaskTitle('');
                                      setExpandedTaskId(null);
                                    }
                                  }}
                                  disabled={newSubtaskTitle.trim() === ''}
                                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 disabled:bg-zinc-900 disabled:text-zinc-700 text-zinc-300 text-sm rounded-xl transition-colors"
                                >
                                  {t.dashboard.add}
                                </button>
                              </motion.div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Task List - Hidden when in Focus Room (use Room Tasks instead) */}
      <div className="flex-1 overflow-y-auto space-y-3 pb-52 no-scrollbar">
        {!isInFocusRoom && (
          <h2 className="text-zinc-600 text-xs uppercase tracking-widest font-semibold mb-4">{t.dashboard.taskQueue}</h2>
        )}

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
          {!isInFocusRoom && activeTasks.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="text-zinc-700 text-center py-10 border border-dashed border-zinc-800 rounded-2xl"
            >
              <p>{t.dashboard.noTasks}</p>
              <p className="text-xs mt-2">{t.dashboard.noTasksSubtext}</p>
            </motion.div>
          )}

          {!isInFocusRoom && activeTasks.map((task) => (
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
                    ) : task.isUnlimited ? (
                      <span className="text-zinc-300 text-xs flex items-center gap-1">
                        <Infinity size={14} />
                        {t.dashboard.unlimited}
                      </span>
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

      </div>

      {/* Floating Action / Add Modal - Extra padding in browser mode for browser nav bar */}
      <div
        className={`absolute bottom-0 left-6 right-6 flex flex-col gap-3 ${isPWA ? 'pb-6' : 'pb-20'}`}
        style={{ paddingBottom: isPWA ? 'max(1.5rem, env(safe-area-inset-bottom, 1.5rem))' : 'max(5rem, calc(env(safe-area-inset-bottom, 0px) + 5rem))' }}
      >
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
                ref={taskInputRef}
                type="text"
                placeholder={t.dashboard.taskPlaceholder}
                className="w-full bg-transparent text-xl text-white placeholder-zinc-600 focus:outline-none mb-8"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
              />

              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-mono text-zinc-500 uppercase">{t.dashboard.duration}</span>
                  {!isUnlimited && (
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
                  )}
                  {isUnlimited && (
                    <div className="flex items-center gap-2 text-zinc-200">
                      <Infinity size={18} />
                      <span className="text-sm font-mono">{t.dashboard.unlimited}</span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {[15, 25, 45, 60].map(min => (
                    <button
                      key={min}
                      type="button"
                      onClick={() => {
                        setNewTaskDuration(min.toString());
                        setIsUnlimited(false);
                      }}
                      className={`py-2 rounded-xl text-xs font-mono border transition-colors ${!isUnlimited && newTaskDuration === min.toString()
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100 font-medium'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:border-zinc-600'
                        }`}
                    >
                      {min}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setIsUnlimited(!isUnlimited)}
                    className={`py-2 rounded-xl text-xs font-mono border transition-colors flex items-center justify-center ${isUnlimited
                      ? 'bg-zinc-100 text-zinc-950 border-zinc-100 font-medium'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:border-zinc-600'
                      }`}
                    aria-label={t.dashboard.unlimited}
                  >
                    <Infinity size={16} />
                  </button>
                </div>
              </div>

              {/* Task Assignment (when in Focus Room) */}
              {isInFocusRoom && roomParticipants.length > 1 && (
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-mono text-zinc-500 uppercase flex items-center gap-2">
                      <Users size={12} />
                      {t.focusRooms?.assignTo || 'Assign to'}
                    </span>
                  </div>
                  <select
                    value={taskAssignTo}
                    onChange={(e) => setTaskAssignTo(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-zinc-200 p-3 focus:outline-none focus:border-zinc-600 transition-colors appearance-none cursor-pointer"
                    style={{
                      backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2371717a' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")`,
                      backgroundRepeat: 'no-repeat',
                      backgroundPosition: 'right 12px center',
                    }}
                  >
                    <option value="self">{t.focusRooms?.forMyself || 'For myself'}</option>
                    <option value="everyone">{t.focusRooms?.forEveryone || 'For everyone'}</option>
                    {roomParticipants
                      .filter(p => p.id !== focusRoomService.getLocalParticipant()?.id)
                      .map(participant => (
                        <option key={participant.id} value={participant.id}>
                          {participant.name}
                        </option>
                      ))
                    }
                  </select>
                </div>
              )}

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

        {/* Notification Panel - Controlled externally via FAB */}
        <NotificationSidebar
          isInCooldown={isInCooldown}
          cooldownRemaining={cooldownRemaining}
          cooldownEndTime={cooldownEndTime}
          focusIntegrityLevel={focusIntegrityLevel}
          strictnessConfig={strictnessConfig}
          sessionsToNormal={sessionsToNormal}
          focusMinutesToNormal={focusMinutesToNormal}
          formatCooldownTime={formatCooldownTime}
          isOpen={showNotificationPanel}
          onClose={() => setShowNotificationPanel(false)}
          onNotificationCountChange={setActualNotificationCount}
        />

        {/* FAB Flower Menu - Only visible on main dashboard, hidden when overlays are active */}
        {!isAdding && !showSettings && !showInsights && !showCalendar && !showFocusRoom && !showVoiceAssistant && !showWalkthrough && (
          <div className="flex justify-center">
            <FloatingActionMenu
              onStartFocus={startFocus}
              onAddTask={() => setIsAdding(true)}
              onVoiceAssistant={() => setShowVoiceAssistant(true)}
              onNotifications={() => setShowNotificationPanel(true)}
              onFocusRoom={() => setShowFocusRoom(true)}
              isInCooldown={isInCooldown}
              hasNotifications={actualNotificationCount > 0}
              voiceSupported={voiceSupported}
              isInFocusRoom={isInFocusRoom}
              canStartFocus={activeTasks.length > 0 || (isInFocusRoom && sharedTasks.some(task => task.assignedTo === focusRoomService.getLocalParticipant()?.id && !task.isSubtask))}
              startFocusLabel={t.dashboard?.startFocusSession || 'Start Focus'}
              cooldownLabel={t.dashboard?.inCooldown || 'In rest period...'}
              noTasksLabel={t.dashboard?.addFirstTask || 'Add a task first'}
            />
          </div>
        )}

        {/* Recently Completed Tasks */}
        <CompletedTasksList
          completedTasks={tasks.filter(t => t.completedAt)}
          onRestoreTask={restoreTask}
          maxDays={30}
        />
      </div>
    </div>
  );
};

export default Dashboard;
