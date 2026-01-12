import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../../store';
import { Task } from '../../types';
import { SliderButton } from '../ui/SliderButton';
import { Lock, Zap, CheckCircle2, Unlock, AlertCircle, Layers, Shield, Clock, Volume2, VolumeX, Music, PictureInPicture2, RefreshCw } from 'lucide-react';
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
  } = useStore();
  const { t } = useLocale();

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
  const tracks = backgroundMusic.getTracks();

  // Picture-in-Picture
  const pip = usePictureInPicture();
  const prevPipOpenRef = useRef(false);

  // Phone Pickup Detection
  const [showPickupReminder, setShowPickupReminder] = useState(false);
  const handlePickup = useCallback((count: number) => {
    setShowPickupReminder(true);
    console.log('[LockScreen] Phone pickup detected, count:', count);
  }, []);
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

  // Get all subtasks for the active task
  const subtasks = hasSubtasks
    ? activeTask.subtasks.map(id => tasks.find(t => t.id === id)).filter((t): t is Task => t !== undefined)
    : [];

  // Debug logging
  useEffect(() => {
    console.log('[LockScreen] Active Task:', activeTask);
    console.log('[LockScreen] Has Subtasks:', hasSubtasks);
    console.log('[LockScreen] Subtasks:', subtasks);
  }, [activeTask, hasSubtasks, subtasks]);

  useEffect(() => {
    if (!currentSession) return;

    let animationFrameId: number;
    let intervalId: number;

    // Update function that always calculates exact elapsed time
    const updateTime = () => {
      // Always calculate from the actual start time to prevent drift/jumping
      const elapsed = Date.now() - currentSession.startTime;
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
      requestFullscreen().catch(err => console.warn('[LockScreen] Fullscreen re-request after PiP close failed:', err));
    }
    prevPipOpenRef.current = pip.isOpen;
  }, [pip.isOpen, currentSession]);

  // Auto-request fullscreen when LockScreen mounts
  useEffect(() => {
    // Request fullscreen when entering lock screen
    requestFullscreen().catch(err => {
      console.warn('[LockScreen] Fullscreen denied:', err);
    });

    // Note: Do NOT exit fullscreen on unmount - this causes black screen flicker
    // Fullscreen cleanup is handled by cleanupDeviceAfterFocus() in store actions with proper delay
  }, []);

  // Background music control
  useEffect(() => {
    if (musicEnabled) {
      const tracks = backgroundMusic.getTracks();
      if (tracks.length > 0) {
        const trackToPlay = selectedTrackId || tracks[0].id;
        backgroundMusic.play(trackToPlay, musicVolume).catch(console.error);
        setIsPlaying(true);
        if (!selectedTrackId) setSelectedTrackId(trackToPlay);
      }
    }

    // Cleanup: fade out music when session ends
    return () => {
      if (musicEnabled) {
        backgroundMusic.fadeOut(1000).catch(console.error);
      }
    };
  }, [musicEnabled]);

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
        backgroundMusic.play(trackToPlay, musicVolume).catch(console.error);
        setIsPlaying(true);
      }
    }
  };

  // Change track
  const changeTrack = (trackId: string) => {
    setSelectedTrackId(trackId);
    if (musicEnabled) {
      backgroundMusic.play(trackId, musicVolume).catch(console.error);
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
      <div className="h-full flex flex-col justify-between p-6 max-w-md mx-auto relative bg-zinc-950 text-zinc-50">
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

  // Time formatting
  const formatTime = (ms: number) => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  // --- Logic Constants (based on strictness level) ---
  const THRESHOLD_MS = strictnessConfig.minFocusMinutes * 60 * 1000;
  const taskDurationMs = activeTask.durationMinutes * 60 * 1000;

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
  const availableTasks = tasks.filter(t => !t.completedAt && !t.isSubtask && t.id !== activeTask?.id);

  const handleSwitchTask = (taskId: string) => {
    switchTask(taskId);
    setShowTaskSwitcher(false);
  };

  // Screen Dimmer Logic - only when both wakeLock and screenDimmer are enabled
  const shouldDim = wakeLockEnabled && screenDimmerEnabled;

  const resetDimmerTimeout = useCallback(() => {
    if (!shouldDim) {
      console.log('[LockScreen] Dimmer disabled - shouldDim is false');
      return;
    }

    // Clear existing timeout
    if (dimmerTimeoutRef.current) {
      window.clearTimeout(dimmerTimeoutRef.current);
    }

    // Reset dimmed state
    setIsDimmed(false);

    console.log('[LockScreen] Starting dimmer timeout (30s)');
    // Set new timeout
    dimmerTimeoutRef.current = window.setTimeout(() => {
      console.log('[LockScreen] Dimming screen now');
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
    console.log('[LockScreen] Dimmer effect running, shouldDim:', shouldDim, 'wakeLock:', wakeLockEnabled, 'screenDimmer:', screenDimmerEnabled);

    if (!shouldDim) {
      setIsDimmed(false);
      if (dimmerTimeoutRef.current) {
        window.clearTimeout(dimmerTimeoutRef.current);
        dimmerTimeoutRef.current = null;
      }
      return;
    }

    let lastInteractionTime = Date.now();
    const THROTTLE_MS = 5000; // Only reset timer every 5 seconds max (unless dimmed)

    // Start the dimmer timeout immediately when entering lock screen
    console.log('[LockScreen] Starting initial dimmer timeout (30s)');
    dimmerTimeoutRef.current = window.setTimeout(() => {
      console.log('[LockScreen] Dimming screen now');
      setIsDimmed(true);
    }, DIMMER_TIMEOUT_MS);

    // Handle user interaction to wake screen and reset timeout
    const handleInteraction = () => {
      const now = Date.now();
      const timeSinceLastInteraction = now - lastInteractionTime;

      // Always wake from dim immediately
      // Otherwise throttle timer resets to avoid constant resets from mousemove
      setIsDimmed(prev => {
        const wasDimmed = prev;

        if (wasDimmed || timeSinceLastInteraction > THROTTLE_MS) {
          console.log('[LockScreen] User interaction detected, resetting dimmer timeout');
          lastInteractionTime = now;

          // Clear and restart timeout
          if (dimmerTimeoutRef.current) {
            window.clearTimeout(dimmerTimeoutRef.current);
          }
          dimmerTimeoutRef.current = window.setTimeout(() => {
            console.log('[LockScreen] Dimming screen after 30s of inactivity');
            setIsDimmed(true);
          }, DIMMER_TIMEOUT_MS);
        }

        return false; // Always un-dim on interaction
      });
    };

    // Add event listeners for user interaction
    const events = ['touchstart', 'touchmove', 'click', 'mousemove', 'keydown'];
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

  return (
    <div
      className="h-full flex flex-col justify-between p-6 max-w-md mx-auto bg-zinc-950 relative"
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

              {/* Music panel */}
              <motion.div
                initial={{ opacity: 0, x: '-50%', y: '-60%', scale: 0.95 }}
                animate={{ opacity: 1, x: '-50%', y: '-50%', scale: 1 }}
                exit={{ opacity: 0, x: '-50%', y: '-60%', scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className="fixed top-1/2 left-1/2 w-[90%] max-w-sm bg-zinc-900/95 backdrop-blur-xl border border-zinc-800 rounded-2xl p-4 z-50 shadow-2xl"
              >
                {/* Header */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Music className="w-4 h-4 text-zinc-400" />
                    <span className="text-sm font-light text-zinc-300">{t?.music?.title || 'Focus Music'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={toggleMusic}
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${musicEnabled && isPlaying
                        ? 'bg-zinc-700 hover:bg-zinc-600'
                        : 'bg-zinc-800 hover:bg-zinc-700'
                        }`}
                      aria-label={musicEnabled && isPlaying ? (t?.music?.pause || 'Pause') : (t?.music?.play || 'Play')}
                    >
                      {musicEnabled && isPlaying ? (
                        <Volume2 className="w-4 h-4 text-zinc-300" />
                      ) : (
                        <VolumeX className="w-4 h-4 text-zinc-500" />
                      )}
                    </button>
                    <button
                      onClick={() => setShowMusicControls(false)}
                      className="w-8 h-8 rounded-full flex items-center justify-center bg-zinc-800 hover:bg-zinc-700 transition-colors"
                      aria-label="Close"
                    >
                      <span className="text-zinc-400 text-lg leading-none">×</span>
                    </button>
                  </div>
                </div>

                {/* Track Selection */}
                {musicEnabled && (
                  <>
                    <div className="space-y-2 mb-4">
                      <span className="text-xs text-zinc-500 uppercase tracking-wider">{t?.music?.selectTrack || 'Select Track'}</span>
                      {tracks.map((track) => (
                        <button
                          key={track.id}
                          onClick={() => changeTrack(track.id)}
                          className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${selectedTrackId === track.id
                            ? 'bg-zinc-700 text-zinc-200'
                            : 'bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800'
                            }`}
                        >
                          <div className="text-sm">{track.name}</div>
                        </button>
                      ))}
                    </div>

                    {/* Volume Control */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-zinc-500 uppercase tracking-wider">{t?.music?.volume || 'Volume'}</span>
                        <span className="text-xs text-zinc-600 font-mono">{musicVolume}%</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <VolumeX className="w-4 h-4 text-zinc-600 flex-shrink-0" />
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={musicVolume}
                          onChange={handleVolumeChange}
                          className="flex-1 h-1 bg-zinc-800 rounded-full appearance-none cursor-pointer
                                 [&::-webkit-slider-thumb]:appearance-none
                                 [&::-webkit-slider-thumb]:w-3
                                 [&::-webkit-slider-thumb]:h-3
                                 [&::-webkit-slider-thumb]:rounded-full
                                 [&::-webkit-slider-thumb]:bg-zinc-400
                                 [&::-webkit-slider-thumb]:cursor-pointer
                                 [&::-moz-range-thumb]:w-3
                                 [&::-moz-range-thumb]:h-3
                                 [&::-moz-range-thumb]:rounded-full
                                 [&::-moz-range-thumb]:bg-zinc-400
                                 [&::-moz-range-thumb]:border-0
                                 [&::-moz-range-thumb]:cursor-pointer"
                        />
                        <Volume2 className="w-4 h-4 text-zinc-600 flex-shrink-0" />
                      </div>
                    </div>
                  </>
                )}

                {/* Enable music prompt */}
                {!musicEnabled && (
                  <div className="text-center py-4">
                    <p className="text-xs text-zinc-500 mb-3">{t?.music?.musicOff || 'Music is off'}</p>
                    <button
                      onClick={() => setMusicEnabled(true)}
                      className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-sm rounded-lg transition-colors"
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
            <div className="flex items-center gap-3">
              <h2 className="text-lg text-zinc-500 font-light text-center max-w-[80%]">
                {activeTask.title}
              </h2>
              {availableTasks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowTaskSwitcher(true)}
                  className="text-zinc-700 hover:text-zinc-500 transition-colors"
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
            // If finishing early (before task duration), force exit to dashboard
            if (!passedTaskDuration) {
              finishEarlyAndExit(activeTask.id);
            } else {
              // Normal completion
              completeTask(activeTask.id);
            }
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