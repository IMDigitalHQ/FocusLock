import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../../store';
import { Task } from '../../types';
import { SliderButton } from '../ui/SliderButton';
import { Lock, Zap, CheckCircle2, Unlock, AlertCircle, Layers, Shield, Clock, Volume2, VolumeX, Music, PictureInPicture2, RefreshCw, Coffee } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocale } from '../../hooks/useLocale';
import { usePictureInPicture } from '../../hooks/usePictureInPicture';
import { useDeviceMotion } from '../../hooks/useDeviceMotion';
import { requestFullscreen } from '../../lib/deviceIntegration';
import { getStrictnessConfig } from '../../lib/strictness';
import { SubtaskList } from '../ui/SubtaskList';
import { backgroundMusic } from '../../lib/backgroundMusic';
import { PickupReminder } from '../ui/PickupReminder';
import { ThoughtDumpInput } from '../ui/ThoughtDumpInput';
import { ParticipantStatus } from '../ui/ParticipantStatus';
import { focusRoomService } from '../../lib/focusRooms';
import { setNotificationActive } from '../../lib/integrity';

const LockScreen: React.FC = () => {
  const {
    tasks,
    sessions,
    currentSessionId,
    currentTaskId,
    focusIntegrityLevel,
    completeTask,
    enterEmergency,
    exitToDashboard,
    finishEarlyAndExit,
    musicEnabled,
    musicVolume,
    activeSubtaskId,
    completeSubtaskAndShowNext,
    toggleSubtask,
    setMusicEnabled,
    setMusicVolume,
    pickupDetectionEnabled,
    switchTask,
    wakeLockEnabled,
    screenDimmerEnabled,
    breakClaimedDuringSession,
    claimBreak,
  } = useStore();
  const { t } = useLocale();

  // Focus Room state
  const [roomParticipants, setRoomParticipants] = useState<import('../../lib/focusRooms').Participant[]>([]);
  const isInRoom = focusRoomService.isInRoom();
  const localParticipant = focusRoomService.getLocalParticipant();

  // Find the active task based on currentTaskId
  const activeTask = currentTaskId
    ? tasks.find(t => t.id === currentTaskId)
    : tasks.find(t => !t.completedAt && !t.isSubtask);
  const currentSession = sessions.find(s => s.id === currentSessionId);
  const [elapsedMs, setElapsedMs] = useState(0);

  // Music controls
  const [showMusicControls, setShowMusicControls] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [isRepeat, setIsRepeat] = useState(true); // Repeat is on by default for focus sessions
  const tracks = backgroundMusic.getTracks();

  // Picture-in-Picture
  const pip = usePictureInPicture();
  const prevPipOpenRef = useRef(false);

  // Phone Pickup Detection
  const [showPickupReminder, setShowPickupReminder] = useState(false);
  const handlePickup = useCallback((count: number) => {
    setShowPickupReminder(true);
  }, []);
  // Always call the hook to maintain consistent hook ordering
  const deviceMotion = useDeviceMotion(pickupDetectionEnabled, handlePickup);

  // Thought Dump
  const [showThoughtInput, setShowThoughtInput] = useState(false);

  // Task Switcher
  const [showTaskSwitcher, setShowTaskSwitcher] = useState(false);

  // Screen Dimmer (screensaver mode)
  const [isDimmed, setIsDimmed] = useState(false);
  const dimmerTimeoutRef = useRef<number | null>(null);
  const DIMMER_TIMEOUT_MS = 30 * 1000; // 30 seconds of inactivity

  // Get strictness configuration
  const strictnessConfig = getStrictnessConfig(focusIntegrityLevel, t);

  // Check if the active task has subtasks
  const hasSubtasks = activeTask?.subtasks && activeTask.subtasks.length > 0;

  // Get all subtasks for the active task (memoized to prevent infinite loops)
  // Use JSON.stringify to create a stable dependency on subtask IDs
  const subtaskIds = activeTask?.subtasks ? JSON.stringify(activeTask.subtasks) : '[]';
  const subtasks = useMemo(() => {
    if (!hasSubtasks || !activeTask?.subtasks) return [];
    return activeTask.subtasks.map(id => tasks.find(t => t.id === id)).filter((t): t is Task => t !== undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasSubtasks, subtaskIds, tasks]);

  // Sync room participants and detect focus state changes
  useEffect(() => {
    if (!isInRoom) return;

    let previousParticipants: typeof roomParticipants = [];

    // Request notification permission on mount if not already granted
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    // Helper to show push notification
    const showNotification = async (message: string, tag: string) => {
      if (!('Notification' in window)) return;

      // Request permission if not granted
      if (Notification.permission === 'default') {
        await Notification.requestPermission();
      }

      if (Notification.permission !== 'granted') return;

      // Mark notification as active to prevent false breach detection
      setNotificationActive(true);

      // Try to use service worker for better background support
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        try {
          const registration = await navigator.serviceWorker.ready;
          await registration.showNotification('Focus Lock', {
            body: message,
            icon: '/icon-192.png',
            badge: '/icon-192.png',
            tag,
            requireInteraction: false,
            silent: true, // Prevent sound from stealing focus
          } as any);
          return;
        } catch {
          // Fall back to regular notification
        }
      }

      // Fallback to regular Notification API
      new Notification('Focus Lock', {
        body: message,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag,
        silent: true, // Prevent sound from stealing focus
      });
    };

    focusRoomService.onRoomUpdate((room, participants) => {
      // Detect focus state changes (only for start focusing - other events use explicit callbacks)
      participants.forEach((p) => {
        if (p.id === localParticipant?.id) return; // Skip self

        const prev = previousParticipants.find(prev => prev.id === p.id);

        if (prev && !prev.isFocusing && p.isFocusing) {
          // Participant started focusing - show notification
          const message = `${p.name} ${t.focusRooms?.startedFocusing || 'started focusing'}`;
          showNotification(message, `focus-start-${p.id}`);
        }
        // Note: stopped focusing is handled by explicit callbacks (breach, early finish, or normal completion)
      });

      previousParticipants = participants;
      setRoomParticipants(participants);
    });

    // Handle session breached by another participant
    focusRoomService.onSessionBreached((participantName) => {
      const message = `${participantName} ${t.focusRooms?.stoppedEarly || 'stopped focusing early'}`;
      showNotification(message, `focus-breach-${participantName}`);
    });

    // Handle session finished early by another participant
    focusRoomService.onSessionFinishedEarly((participantName) => {
      const message = `${participantName} ${t.focusRooms?.finishedSession || 'finished their session'}`;
      showNotification(message, `focus-early-${participantName}`);
    });

    // Initial sync
    const room = focusRoomService.getRoom();
    if (room) {
      previousParticipants = room.participants;
      setRoomParticipants(room.participants);
    }

    return () => {
      focusRoomService.onRoomUpdate(() => { });
      focusRoomService.onSessionBreached(() => { });
      focusRoomService.onSessionFinishedEarly(() => { });
    };
  }, [isInRoom, localParticipant, t]);

  useEffect(() => {
    if (!currentSession) return;

    let animationFrameId: number;
    let intervalId: number;

    // Update function that always calculates exact elapsed time
    const updateTime = () => {
      // Always calculate from the actual start time to prevent drift/jumping
      const elapsed = Math.max(0, Date.now() - currentSession.startTime);
      setElapsedMs(elapsed);

      // Update PiP window if open
      if (pip.isOpen && activeTask) {
        const totalSeconds = Math.floor(elapsed / 1000);
        const minutes = Math.floor(totalSeconds / 60);
        const seconds = totalSeconds % 60;
        const timeStr = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

        // Convert subtasks to PiP format
        const pipSubtasks = subtasks.map(st => ({
          id: st.id,
          title: st.title,
          completed: !!st.completedAt
        }));

        const thresholdMs = strictnessConfig.minFocusMinutes * 60 * 1000;
        const hasBreak = elapsed >= thresholdMs;
        const minutesToBreak = Math.max(0, Math.ceil((thresholdMs - elapsed) / 60000));
        const breakLabel = hasBreak ? (t.lockScreen.breakTimeEarned || 'Break beschikbaar') : `${minutesToBreak}m tot break`;

        pip.updateContent(
          timeStr,
          activeTask.title,
          false,
          pipSubtasks.length > 0 ? pipSubtasks : undefined,
          breakLabel
        );
      }
    };

    // Smooth updates using requestAnimationFrame (60fps when tab is active)
    const animate = () => {
      updateTime();
      animationFrameId = requestAnimationFrame(animate);
    };

    // Fallback interval for when tab is in background (ensures updates continue)
    intervalId = window.setInterval(updateTime, 200);

    // Start both mechanisms
    updateTime(); // Initial update
    animationFrameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationFrameId);
      clearInterval(intervalId);
    };
  }, [currentSession, pip.isOpen, pip.updateContent, activeTask, subtasks, strictnessConfig.minFocusMinutes, t.lockScreen.breakTimeEarned]);

  // When PiP sluit, herstel fullscreen (alleen in LOCKED modus)
  useEffect(() => {
    const wasOpen = prevPipOpenRef.current;
    if (wasOpen && !pip.isOpen && currentSession) {
      requestFullscreen().catch(err => {
      });
    }
    prevPipOpenRef.current = pip.isOpen;
  }, [pip.isOpen, currentSession]);

  // Auto-request fullscreen when LockScreen mounts
  useEffect(() => {
    // Attempt fullscreen immediately (may fail if not in user gesture context)
    requestFullscreen().catch(err => {
    });

    // Fallback: Request fullscreen on first user interaction
    const handleUserInteraction = async () => {
      const success = await requestFullscreen();
      if (success) {
        document.removeEventListener('click', handleUserInteraction);
        document.removeEventListener('touch', handleUserInteraction);
      }
    };

    document.addEventListener('click', handleUserInteraction, { once: true });
    document.addEventListener('touchstart', handleUserInteraction, { once: true });

    return () => {
      document.removeEventListener('click', handleUserInteraction);
      document.removeEventListener('touchstart', handleUserInteraction);
    };

    // Note: Do NOT exit fullscreen on unmount - this causes black screen flicker
    // Fullscreen cleanup is handled by cleanupDeviceAfterFocus() in store actions with proper delay
  }, []);

  // Background music control
  useEffect(() => {
    // Set initial track selection but don't auto-play
    if (musicEnabled && !selectedTrackId) {
      const tracks = backgroundMusic.getTracks();
      if (tracks.length > 0) {
        setSelectedTrackId(tracks[0].id);
      }
    }

    // Cleanup: fade out music when session ends
    return () => {
      if (musicEnabled && isPlaying) {
        backgroundMusic.fadeOut(1000).catch(() => { });
      }
    };
  }, [musicEnabled, selectedTrackId, isPlaying]);

  // Track audio progress for seek bar and time display
  useEffect(() => {
    if (!showMusicControls) return;

    const updateProgress = () => {
      const audio = backgroundMusic.getAudioElement();
      if (audio) {
        setAudioProgress(audio.currentTime);
        setAudioDuration(audio.duration || 0);
        setIsPlaying(!audio.paused);
        // Sync repeat state with audio loop property
        audio.loop = isRepeat;
      }
    };

    // Update every 250ms for smooth progress bar
    const interval = setInterval(updateProgress, 250);
    updateProgress(); // Initial update

    return () => clearInterval(interval);
  }, [showMusicControls, isRepeat]);

  // Toggle music play/pause
  const toggleMusic = () => {
    if (!musicEnabled) {
      setMusicEnabled(true);
      return;
    }

    if (isPlaying) {
      backgroundMusic.pause();
      setIsPlaying(false);
    } else {
      const trackToPlay = selectedTrackId || tracks[0]?.id;
      if (trackToPlay) {
        backgroundMusic.play(trackToPlay, musicVolume).catch(() => { });
        setIsPlaying(true);
      }
    }
  };

  // Change track
  const changeTrack = (trackId: string) => {
    setSelectedTrackId(trackId);
    if (musicEnabled) {
      backgroundMusic.play(trackId, musicVolume).catch(() => { });
      setIsPlaying(true);
    }
  };

  // Handle volume change
  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseInt(e.target.value, 10);
    setMusicVolume(newVolume);
    if (isPlaying) {
      backgroundMusic.setVolume(newVolume);
    }
  };

  // Time formatting
  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  // --- Logic Constants (based on strictness level) ---
  const THRESHOLD_MS = strictnessConfig.minFocusMinutes * 60 * 1000;
  const taskDurationMs = activeTask ? activeTask.durationMinutes * 60 * 1000 : 0;

  // Determine if this is a "Short Task" (No reward possible by design intent)
  const isShortTask = taskDurationMs < THRESHOLD_MS;

  // --- Dynamic Timeline Logic (Only used if !isShortTask) ---
  const maxScaleMs = Math.max(taskDurationMs, THRESHOLD_MS);
  const progressPercent = Math.min((elapsedMs / maxScaleMs) * 100, 100);
  const taskMarkerPercent = (taskDurationMs / maxScaleMs) * 100;
  const thresholdMarkerPercent = (THRESHOLD_MS / maxScaleMs) * 100;

  // Status flags
  const passedThreshold = elapsedMs >= THRESHOLD_MS;
  const passedTaskDuration = elapsedMs >= taskDurationMs;

  // Check if all subtasks are completed
  const allSubtasksCompleted = !hasSubtasks || subtasks.every(st => st.completedAt);

  // Get all available tasks to switch to (exclude completed tasks and subtasks, and current task)
  // When in a focus room, disable task switching to prevent switching to personal tasks
  const availableTasks = isInRoom ? [] : tasks.filter(t => !t.completedAt && !t.isSubtask && t.id !== activeTask?.id);

  const handleSwitchTask = (taskId: string) => {
    switchTask(taskId);
    setShowTaskSwitcher(false);
  };

  // Screen Dimmer Logic - only when both wakeLock and screenDimmer are enabled
  const shouldDim = wakeLockEnabled && screenDimmerEnabled;

  const resetDimmerTimeout = useCallback(() => {
    if (!shouldDim) {
      return;
    }

    // Clear existing timeout
    if (dimmerTimeoutRef.current) {
      window.clearTimeout(dimmerTimeoutRef.current);
    }

    // Reset dimmed state
    setIsDimmed(false);

    // Set new timeout
    dimmerTimeoutRef.current = window.setTimeout(() => {
      setIsDimmed(true);
    }, DIMMER_TIMEOUT_MS);
  }, [shouldDim]);

  // Handle user interaction to wake screen
  const handleWakeScreen = useCallback(() => {
    if (isDimmed) {
      setIsDimmed(false);
    }
    resetDimmerTimeout();
  }, [isDimmed, resetDimmerTimeout]);

  // Setup dimmer timeout and event listeners
  useEffect(() => {
    if (!shouldDim) {
      setIsDimmed(false);
      if (dimmerTimeoutRef.current) {
        window.clearTimeout(dimmerTimeoutRef.current);
        dimmerTimeoutRef.current = null;
      }
      return;
    }

    let lastInteractionTime = Date.now();
    let isDimmedLocal = false; // Local state to avoid reading from React state
    const THROTTLE_MS = 5000; // Only reset timer every 5 seconds max (unless dimmed)

    // Start the dimmer timeout immediately when entering lock screen
    dimmerTimeoutRef.current = window.setTimeout(() => {
      isDimmedLocal = true;
      setIsDimmed(true);
    }, DIMMER_TIMEOUT_MS);

    // Handle user interaction to wake screen and reset timeout
    const handleInteraction = () => {
      const now = Date.now();
      const timeSinceLastInteraction = now - lastInteractionTime;

      // Always wake from dim immediately
      // Otherwise throttle timer resets to avoid constant resets from mousemove
      if (isDimmedLocal || timeSinceLastInteraction > THROTTLE_MS) {
        lastInteractionTime = now;

        // Wake from dimmed state
        if (isDimmedLocal) {
          isDimmedLocal = false;
          setIsDimmed(false);
        }

        // Clear and restart timeout
        if (dimmerTimeoutRef.current) {
          window.clearTimeout(dimmerTimeoutRef.current);
        }
        dimmerTimeoutRef.current = window.setTimeout(() => {
          isDimmedLocal = true;
          setIsDimmed(true);
        }, DIMMER_TIMEOUT_MS);
      }
    };

    // Add event listeners for user interaction
    // Note: Avoid 'mousemove' as it can interfere with drag interactions (SliderButton)
    // Use 'mousedown' instead to detect user activity without blocking drag
    const events = ['touchstart', 'touchmove', 'click', 'mousedown', 'keydown'];
    events.forEach(event => {
      document.addEventListener(event, handleInteraction, { passive: true });
    });

    return () => {
      // Cleanup
      if (dimmerTimeoutRef.current) {
        window.clearTimeout(dimmerTimeoutRef.current);
        dimmerTimeoutRef.current = null;
      }
      events.forEach(event => {
        document.removeEventListener(event, handleInteraction);
      });
    };
  }, [shouldDim, wakeLockEnabled, screenDimmerEnabled]);

  // If no tasks available, auto-exit to dashboard after showing message briefly
  useEffect(() => {
    if (!activeTask) {
      const timer = setTimeout(() => {
        exitToDashboard();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [activeTask, exitToDashboard]);

  if (!activeTask) {
    return (
      <div className="h-full flex flex-col justify-between p-6 max-w-md mx-auto relative isolate bg-zinc-950 text-zinc-50">
        {/* Ambient Background */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-zinc-800/20 via-zinc-950/80 to-zinc-950 pointer-events-none" />

        {/* Header */}
        <div className="pt-4 z-10 flex justify-center">
          <div className="flex items-center gap-2 text-zinc-600 text-xs uppercase tracking-widest font-mono">
            <span className="w-2 h-2 rounded-full bg-zinc-700" />
            {t.lockScreen.sessionStatus}
          </div>
        </div>

        {/* Center */}
        <div className="flex-1 flex flex-col justify-center items-center z-10 text-center">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="mb-6 relative"
          >
            <div className="absolute inset-0 bg-zinc-800/20 blur-xl rounded-full" />
            <Layers size={48} className="text-zinc-500 relative z-10" strokeWidth={1} />
          </motion.div>

          <h2 className="text-3xl font-light text-zinc-100 mb-3 tracking-tight">{t.lockScreen.allTasksComplete}</h2>
          <p className="text-zinc-500 text-sm max-w-[260px] leading-relaxed font-light">
            {t.lockScreen.allTasksCompleteMessage}
          </p>
        </div>

        {/* Auto-exit message */}
        <div className="z-10 w-full pb-4 flex justify-center">
          <motion.div
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1.5, repeat: Infinity }}
            className="text-xs text-zinc-700 uppercase tracking-widest font-mono"
          >
            {t.lockScreen.redirecting}
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="h-full flex flex-col justify-between p-6 max-w-md mx-auto bg-zinc-950 relative isolate"
      onClick={isDimmed ? handleWakeScreen : undefined}
    >
      {/* Screen Dimmer Overlay */}
      <AnimatePresence>
        {isDimmed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1 }}
            className="absolute inset-0 bg-zinc-950 z-50 flex flex-col items-center justify-center cursor-pointer"
          >
            {/* Minimalist dimmed display - only minutes */}
            <motion.div
              animate={{ opacity: [0.5, 0.7, 0.5] }}
              transition={{ duration: 4, repeat: Infinity }}
              className="text-center"
            >
              <div className="text-8xl font-extralight text-zinc-500 tabular-nums">
                {Math.floor(elapsedMs / 60000)}
              </div>
              <div className="text-xl font-light text-zinc-600 mt-2">
                min
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Phone Pickup Reminder */}
      <PickupReminder
        visible={showPickupReminder}
        pickupCount={deviceMotion.pickupCount}
        onDismiss={() => setShowPickupReminder(false)}
        isFlat={deviceMotion.debug?.flat || false}
      />

      {/* Thought Dump Input */}
      <ThoughtDumpInput
        isOpen={showThoughtInput}
        onClose={() => setShowThoughtInput(false)}
      />

      {/* Task Switcher Modal */}
      {createPortal(
        <AnimatePresence>
          {showTaskSwitcher && (
            <>
              {/* Backdrop overlay */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowTaskSwitcher(false)}
                className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
              />

              {/* Task list panel */}
              <motion.div
                initial={{ opacity: 0, x: '-50%', y: '-60%', scale: 0.95 }}
                animate={{ opacity: 1, x: '-50%', y: '-50%', scale: 1 }}
                exit={{ opacity: 0, x: '-50%', y: '-60%', scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className="fixed top-1/2 left-1/2 w-[90%] max-w-sm bg-zinc-900/95 backdrop-blur-xl border border-zinc-800 rounded-2xl p-4 z-50 shadow-2xl max-h-[70vh] flex flex-col"
              >
                {/* Header */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 text-zinc-400" />
                    <span className="text-sm font-light text-zinc-300">{t?.taskSwitcher?.title || 'Switch Task'}</span>
                  </div>
                  <button
                    onClick={() => setShowTaskSwitcher(false)}
                    className="w-8 h-8 rounded-full flex items-center justify-center bg-zinc-800 hover:bg-zinc-700 transition-colors"
                    aria-label={t?.taskSwitcher?.close || 'Close'}
                  >
                    <span className="text-zinc-400 text-lg leading-none">×</span>
                  </button>
                </div>

                {/* Task list */}
                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {availableTasks.length === 0 ? (
                    <div className="text-center py-8 text-zinc-500 text-sm">
                      {t?.taskSwitcher?.noOtherTasks || 'No other tasks available'}
                    </div>
                  ) : (
                    availableTasks.map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => handleSwitchTask(task.id)}
                        className="w-full text-left px-4 py-3 rounded-lg bg-zinc-800/50 hover:bg-zinc-800 transition-colors group"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="text-sm text-zinc-200 font-light mb-1 truncate">
                              {task.title}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-zinc-500">
                              <Clock className="w-3 h-3" />
                              <span>{task.durationMinutes} {t?.taskSwitcher?.minutes || 'min'}</span>
                            </div>
                          </div>
                          <RefreshCw className="w-4 h-4 text-zinc-600 group-hover:text-zinc-400 transition-colors flex-shrink-0 mt-1" />
                        </div>
                      </button>
                    ))
                  )}
                </div>

                {/* Info text */}
                <div className="mt-4 pt-3 border-t border-zinc-800">
                  <p className="text-xs text-zinc-600 text-center">
                    {t?.taskSwitcher?.timerContinues || 'Timer keeps running - stay focused!'}
                  </p>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Music Controls Panel */}
      {createPortal(
        <AnimatePresence>
          {showMusicControls && (
            <>
              {/* Backdrop overlay */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowMusicControls(false)}
                className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
              />

              {/* Enhanced Music panel */}
              <motion.div
                initial={{ opacity: 0, x: '-50%', y: '-60%', scale: 0.95 }}
                animate={{ opacity: 1, x: '-50%', y: '-50%', scale: 1 }}
                exit={{ opacity: 0, x: '-50%', y: '-60%', scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className="fixed top-1/2 left-1/2 w-[92%] max-w-[340px] bg-gradient-to-b from-zinc-900 to-zinc-950 backdrop-blur-xl border border-zinc-700/50 rounded-3xl p-5 z-50 shadow-2xl"
              >
                {musicEnabled ? (
                  <>
                    {/* Header: Now Playing + Close */}
                    <div className="flex items-start justify-between mb-5">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        {/* Album art / icon */}
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600/30 to-purple-600/30 border border-blue-500/20 flex items-center justify-center flex-shrink-0 shadow-lg">
                          {isPlaying ? (
                            <div className="flex items-end gap-0.5 h-5">
                              <div className="w-1 bg-blue-400 animate-bounce" style={{ height: '60%', animationDelay: '0ms' }} />
                              <div className="w-1 bg-blue-400 animate-bounce" style={{ height: '100%', animationDelay: '150ms' }} />
                              <div className="w-1 bg-blue-400 animate-bounce" style={{ height: '40%', animationDelay: '300ms' }} />
                            </div>
                          ) : (
                            <Music className="w-6 h-6 text-blue-400" />
                          )}
                        </div>
                        {/* Track info */}
                        <div className="flex-1 min-w-0">
                          <div className="text-[10px] text-zinc-500 uppercase tracking-widest font-medium mb-1">
                            {isPlaying ? (t?.music?.nowPlaying || 'Now Playing') : (t?.music?.paused || 'Paused')}
                          </div>
                          <div className="text-base font-medium text-zinc-100 truncate leading-tight">
                            {tracks.find(t => t.id === selectedTrackId)?.name || tracks[0]?.name || 'Select track'}
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() => setShowMusicControls(false)}
                        className="w-8 h-8 rounded-full flex items-center justify-center bg-zinc-800/80 hover:bg-zinc-700 transition-colors ml-2 flex-shrink-0"
                        aria-label="Close"
                      >
                        <span className="text-zinc-400 text-lg leading-none">×</span>
                      </button>
                    </div>

                    {/* Progress Bar */}
                    <div className="mb-5">
                      <div
                        className="group relative h-1.5 bg-zinc-800 rounded-full cursor-pointer overflow-visible"
                        onClick={(e) => {
                          if (!audioDuration) return;
                          const rect = e.currentTarget.getBoundingClientRect();
                          const percent = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                          backgroundMusic.seek(percent * audioDuration);
                          setAudioProgress(percent * audioDuration);
                        }}
                        role="slider"
                        aria-label="Seek"
                      >
                        <div
                          className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-500 to-blue-400 rounded-full"
                          style={{ width: `${audioDuration > 0 ? (audioProgress / audioDuration) * 100 : 0}%` }}
                        />
                        <div
                          className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow-lg scale-0 group-hover:scale-100 transition-transform duration-150"
                          style={{ left: `calc(${audioDuration > 0 ? (audioProgress / audioDuration) * 100 : 0}% - 6px)` }}
                        />
                      </div>
                      <div className="flex justify-between mt-1.5 text-[11px] font-mono text-zinc-600">
                        <span>{`${Math.floor(audioProgress / 60)}:${Math.floor(audioProgress % 60).toString().padStart(2, '0')}`}</span>
                        <span>{audioDuration > 0 && isFinite(audioDuration) ? `${Math.floor(audioDuration / 60)}:${Math.floor(audioDuration % 60).toString().padStart(2, '0')}` : '-:--'}</span>
                      </div>
                    </div>

                    {/* Playback Controls */}
                    <div className="flex items-center justify-center gap-4 mb-5">
                      {/* Previous */}
                      <button
                        onClick={() => {
                          const audio = backgroundMusic.getAudioElement();
                          if (audio && audio.currentTime > 3) {
                            audio.currentTime = 0;
                          } else {
                            const currentIndex = tracks.findIndex(t => t.id === selectedTrackId);
                            const prevIndex = currentIndex <= 0 ? tracks.length - 1 : currentIndex - 1;
                            const prevTrack = tracks[prevIndex];
                            if (prevTrack) {
                              setSelectedTrackId(prevTrack.id);
                              backgroundMusic.play(prevTrack.id, musicVolume).catch(() => { });
                              setIsPlaying(true);
                            }
                          }
                        }}
                        className="w-12 h-12 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-all active:scale-95"
                        aria-label="Previous"
                      >
                        <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
                        </svg>
                      </button>

                      {/* Play/Pause - Large central button */}
                      <button
                        onClick={toggleMusic}
                        className={`w-16 h-16 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95
                          ${isPlaying
                            ? 'bg-gradient-to-br from-blue-500 to-blue-600 shadow-lg shadow-blue-500/30'
                            : 'bg-zinc-700 hover:bg-zinc-600'
                          }`}
                        aria-label={isPlaying ? (t?.music?.pause || 'Pause') : (t?.music?.play || 'Play')}
                      >
                        {isPlaying ? (
                          <svg className="w-7 h-7 text-white" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
                          </svg>
                        ) : (
                          <svg className="w-7 h-7 text-white ml-1" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        )}
                      </button>

                      {/* Next */}
                      <button
                        onClick={() => {
                          const currentIndex = tracks.findIndex(t => t.id === selectedTrackId);
                          const nextIndex = (currentIndex + 1) % tracks.length;
                          const nextTrack = tracks[nextIndex];
                          if (nextTrack) {
                            setSelectedTrackId(nextTrack.id);
                            backgroundMusic.play(nextTrack.id, musicVolume).catch(() => { });
                            setIsPlaying(true);
                          }
                        }}
                        className="w-12 h-12 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-all active:scale-95"
                        aria-label="Next"
                      >
                        <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
                        </svg>
                      </button>

                      {/* Repeat */}
                      <button
                        onClick={() => setIsRepeat(!isRepeat)}
                        className={`w-10 h-10 rounded-full flex items-center justify-center transition-all active:scale-95 ${isRepeat
                          ? 'text-blue-400 bg-blue-500/20'
                          : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800'
                          }`}
                        aria-label={isRepeat ? 'Repeat on' : 'Repeat off'}
                        title={isRepeat ? 'Repeat: On' : 'Repeat: Off'}
                      >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                      </button>
                    </div>

                    {/* Track & Volume Row */}
                    <div className="space-y-3">
                      {/* Track Selector - Dropdown */}
                      <div>
                        <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-medium block mb-1.5">
                          {t?.music?.selectTrack || 'Track'}
                        </label>
                        <select
                          value={selectedTrackId || tracks[0]?.id || ''}
                          onChange={(e) => changeTrack(e.target.value)}
                          className="w-full px-3 py-2.5 bg-zinc-800/80 border border-zinc-700/50 rounded-xl text-sm text-zinc-200 
                                   focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-transparent transition-all
                                   hover:bg-zinc-800 cursor-pointer appearance-none"
                          style={{
                            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%2371717a'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'%3E%3C/path%3E%3C/svg%3E")`,
                            backgroundRepeat: 'no-repeat',
                            backgroundPosition: 'right 10px center',
                            backgroundSize: '16px'
                          }}
                        >
                          {tracks.map((track) => (
                            <option key={track.id} value={track.id} className="bg-zinc-900">
                              {track.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Volume Slider */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-medium">
                            {t?.music?.volume || 'Volume'}
                          </label>
                          <span className="text-[11px] text-zinc-500 font-mono">{musicVolume}%</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              const newVolume = musicVolume === 0 ? 50 : 0;
                              setMusicVolume(newVolume);
                              backgroundMusic.setVolume(newVolume);
                            }}
                            className="p-1 rounded-md hover:bg-zinc-800 transition-colors"
                            aria-label={musicVolume === 0 ? 'Unmute' : 'Mute'}
                          >
                            {musicVolume === 0 ? (
                              <VolumeX className="w-4 h-4 text-zinc-500" />
                            ) : (
                              <Volume2 className="w-4 h-4 text-zinc-400" />
                            )}
                          </button>
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={musicVolume}
                            onChange={handleVolumeChange}
                            className="flex-1 h-1.5 bg-zinc-800 rounded-full appearance-none cursor-pointer
                                   [&::-webkit-slider-thumb]:appearance-none
                                   [&::-webkit-slider-thumb]:w-3.5
                                   [&::-webkit-slider-thumb]:h-3.5
                                   [&::-webkit-slider-thumb]:rounded-full
                                   [&::-webkit-slider-thumb]:bg-white
                                   [&::-webkit-slider-thumb]:cursor-pointer
                                   [&::-webkit-slider-thumb]:shadow-sm
                                   [&::-moz-range-thumb]:w-3.5
                                   [&::-moz-range-thumb]:h-3.5
                                   [&::-moz-range-thumb]:rounded-full
                                   [&::-moz-range-thumb]:bg-white
                                   [&::-moz-range-thumb]:border-0
                                   [&::-moz-range-thumb]:cursor-pointer"
                            style={{
                              background: `linear-gradient(to right, rgb(59, 130, 246) 0%, rgb(59, 130, 246) ${musicVolume}%, rgb(39, 39, 42) ${musicVolume}%, rgb(39, 39, 42) 100%)`
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  /* Enable music prompt */
                  <div className="text-center py-8">
                    <div className="w-16 h-16 rounded-full bg-zinc-800 flex items-center justify-center mx-auto mb-4">
                      <Music className="w-8 h-8 text-zinc-600" />
                    </div>
                    <h3 className="text-lg font-medium text-zinc-200 mb-2">{t?.music?.title || 'Focus Music'}</h3>
                    <p className="text-sm text-zinc-500 mb-5">{t?.music?.musicOff || 'Music is off'}</p>
                    <button
                      onClick={() => setMusicEnabled(true)}
                      className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded-xl transition-colors font-medium"
                    >
                      {t?.music?.enableMusic || 'Enable Music'}
                    </button>
                  </div>
                )}
              </motion.div>
            </>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Top Status */}
      <div className="flex flex-col gap-4 pt-4 z-10 md:flex-row md:justify-between md:items-center">
        <div className="flex items-center gap-2 text-zinc-500 text-xs uppercase tracking-widest font-mono justify-center md:justify-start">
          {!isShortTask && (
            <motion.div
              animate={{ opacity: [1, 0.5, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
              className={`w-2 h-2 rounded-full shadow-[0_0_10px_rgba(255,255,255,0.3)] ${passedThreshold ? 'bg-zinc-100' : 'bg-zinc-600'}`}
            />
          )}
          {isShortTask ? (
            <span className="text-zinc-600">{t.lockScreen.quickTask}</span>
          ) : (
            passedThreshold ? t.lockScreen.breakTimeEarned : t.lockScreen.focusModeActive
          )}
        </div>
        <div className="flex items-center gap-3 justify-center md:justify-end">
          {/* PiP Button */}
          {pip.isSupported && (
            <button
              onClick={() => pip.isOpen ? pip.close() : pip.open(null, toggleSubtask)}
              className={`transition-colors ${pip.isOpen ? 'text-zinc-400' : 'text-zinc-700 hover:text-zinc-500'}`}
              aria-label={pip.isOpen ? t?.pip?.closePip : t?.pip?.openPip}
              title={pip.isOpen ? t?.pip?.closePip : t?.pip?.openPip}
            >
              <PictureInPicture2 className="w-4 h-4" strokeWidth={1.5} />
            </button>
          )}

          {/* Thought Dump Button */}
          <button
            onClick={() => setShowThoughtInput(true)}
            className="text-zinc-700 hover:text-zinc-500 transition-colors"
            aria-label={t?.thoughtDump?.capture || 'Capture thought'}
            title={t?.thoughtDump?.tooltip || 'Quick capture'}
          >
            <Zap className="w-4 h-4" strokeWidth={1.5} />
          </button>

          {/* Music Button */}
          <button
            onClick={() => setShowMusicControls(!showMusicControls)}
            className="text-zinc-700 hover:text-zinc-500 transition-colors"
            aria-label={t?.music?.musicControls || 'Music controls'}
          >
            <Music className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Center Content */}
      <div className="flex-1 flex flex-col justify-center items-center z-10 w-full space-y-8">

        {/* Digital Clock */}
        <div className="flex flex-col items-center">
          <div className="text-7xl font-light font-mono text-zinc-100 tracking-tighter tabular-nums">
            {formatTime(elapsedMs)}
          </div>
          <div className="flex flex-col items-center gap-2 mt-4">
            <div className="flex items-center gap-3 w-full max-w-md justify-center">
              <h2 className="text-lg text-zinc-500 font-light truncate">
                {activeTask.title}
              </h2>
              {availableTasks.length > 0 && !isInRoom && (
                <button
                  type="button"
                  onClick={() => setShowTaskSwitcher(true)}
                  className="text-zinc-700 hover:text-zinc-500 transition-colors flex-shrink-0"
                  aria-label={t?.taskSwitcher?.switchTask || 'Switch task'}
                  title={t?.taskSwitcher?.switchTask || 'Switch task'}
                >
                  <RefreshCw className="w-4 h-4" strokeWidth={1.5} />
                </button>
              )}
            </div>
            <div className="text-xs text-zinc-700 font-mono">
              {activeTask.durationMinutes} min {t?.lockScreen?.planned || 'gepland'}
            </div>
          </div>
        </div>

        {/* Focus Room Participants - Show when in a room with others */}
        {isInRoom && localParticipant && roomParticipants.length > 1 && (
          <div className="w-full max-w-sm">
            <ParticipantStatus
              participants={roomParticipants}
              localParticipantId={localParticipant.id}
            />
          </div>
        )}

        {/* Subtask List (if task has subtasks) - Always visible when task has subtasks */}
        {hasSubtasks && activeTask && (
          <div className="w-full max-w-sm">
            <SubtaskList
              parentTask={activeTask}
              subtasks={subtasks}
              onToggleSubtask={toggleSubtask}
            />
          </div>
        )}

        {/* Simple Status Indicator - Only show when NO subtasks */}
        {!hasSubtasks && (
          <div className="flex flex-col items-center gap-3">
            {!isShortTask ? (
              // Show status based on threshold
              passedThreshold ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex items-center gap-2 text-zinc-400 text-sm"
                >
                  <Zap size={16} className="text-zinc-100" />
                  <span>{t.lockScreen.earningBreakTime}</span>
                </motion.div>
              ) : (
                <div className="flex items-center gap-2 text-zinc-600 text-sm">
                  <Clock size={16} />
                  <span>{Math.max(0, Math.ceil((THRESHOLD_MS - elapsedMs) / 60000))} {t?.lockScreen?.minForBreak || 'min for break'}</span>
                </div>
              )
            ) : (
              // Short task indicator
              <div className="flex items-center gap-2 text-zinc-600 text-sm">
                <AlertCircle size={16} />
                <span>{strictnessConfig.minFocusMinutes} {t?.lockScreen?.minNeededForBreak || 'min needed for break'}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Actions */}
      <div className="z-10 w-full space-y-4">
        {/* Claim Break Button - Show when break is earned and not yet claimed */}
        {passedThreshold && !breakClaimedDuringSession && !isShortTask && (
          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            type="button"
            onClick={() => {
              setTimeout(() => {
                claimBreak();
              }, 0);
            }}
            className="w-full flex items-center justify-center gap-3 py-4 rounded-2xl font-medium transition-all hover:scale-[1.02] active:scale-[0.98]"
            style={{
              backgroundColor: 'rgba(249, 115, 22, 0.15)',
              border: '1px solid rgba(249, 115, 22, 0.3)',
              color: '#f97316',
            }}
          >
            <Coffee size={20} />
            <span>{t?.lockScreen?.claimBreak || 'Claim Break'}</span>
          </motion.button>
        )}

        {/* Adjust button styling based on 'short task' status to lower importance */}
        <SliderButton
          key={`${activeTask.id}-${currentSessionId}`}
          label={
            !allSubtasksCompleted
              ? t.lockScreen.completeSubtasksFirst
              : passedTaskDuration
                ? t.lockScreen.completeTask
                : t.lockScreen.finishEarly
          }
          onComplete={() => {
            // Defer state change to next event loop to prevent "fewer hooks" error
            // This ensures React finishes the current render before unmounting the component
            setTimeout(() => {
              // If finishing early (before task duration), force exit to dashboard
              if (!passedTaskDuration) {
                finishEarlyAndExit(activeTask.id);
              } else {
                // Normal completion
                completeTask(activeTask.id);
              }
            }, 0);
          }}
          disabled={!allSubtasksCompleted}
          className={passedTaskDuration ? "shadow-2xl shadow-zinc-900 border-zinc-700" : "opacity-80"}
        />

        <button
          type="button"
          onClick={enterEmergency}
          className="w-full text-center py-4 text-zinc-700 text-xs uppercase tracking-widest hover:text-zinc-500 transition-colors"
        >
          {t.lockScreen.emergencyExit}
        </button>
      </div>
    </div >
  );
};

export default LockScreen;
