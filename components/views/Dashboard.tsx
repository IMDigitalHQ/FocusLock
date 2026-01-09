import React, { useState, useEffect } from 'react';
import { useStore } from '../../store';
import { Button } from '../ui/Button';
import { Plus, X, Play, BarChart3, Clock, TrendingUp, Shield, Timer } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { InstallPrompt } from '../ui/InstallPrompt';
import FocusModePrompt from '../ui/FocusModePrompt';
import InsightsScreen from './InsightsScreen';
import { SettingsMenu } from '../SettingsMenu';
import { useLocale } from '../../hooks/useLocale';
import { getStrictnessConfig, formatCooldownTime, getCooldownTimeRemaining } from '../../lib/strictness';

const Dashboard: React.FC = () => {
  const {
    tasks,
    sessions,
    focusIntegrityLevel,
    cooldownEndTime,
    addTask,
    deleteTask,
    startFocus,
    checkCooldownStatus
  } = useStore();
  const { t } = useLocale();
  const [isAdding, setIsAdding] = useState(false);
  const [showInsights, setShowInsights] = useState(false);
  const [showFocusModePrompt, setShowFocusModePrompt] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDuration, setNewTaskDuration] = useState('25');
  const [cooldownRemaining, setCooldownRemaining] = useState(0);

  // Get strictness configuration
  const strictnessConfig = getStrictnessConfig(focusIntegrityLevel, t);
  const isInCooldown = checkCooldownStatus();

  // Show FocusModePrompt on first visit
  useEffect(() => {
    const hasSeenPrompt = localStorage.getItem('focuslock:hasSeenDevicePrompt');
    if (!hasSeenPrompt) {
      setShowFocusModePrompt(true);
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

  const activeTasks = tasks.filter(t => !t.completedAt);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const duration = parseInt(newTaskDuration);
    if (newTaskTitle.trim() && duration > 0) {
      addTask(newTaskTitle, duration);
      setNewTaskTitle('');
      setIsAdding(false);
    }
  };

  const isValidDuration = parseInt(newTaskDuration) > 0;

  return (
    <div className="h-full flex flex-col p-6 max-w-md mx-auto w-full relative">
      <InstallPrompt />
      <SettingsMenu />

      {/* Focus Mode Setup Prompt */}
      {showFocusModePrompt && (
        <FocusModePrompt onDismiss={() => setShowFocusModePrompt(false)} />
      )}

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
        <div>
          <h1 className="text-3xl font-light tracking-tight text-white mb-1">{t.appName}</h1>
          <p className="text-zinc-500 text-sm">{t.appTagline}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowInsights(true)}
          className="flex flex-col items-center gap-1 text-zinc-500 hover:text-zinc-300 transition-colors group"
          aria-label="View statistics and insights"
        >
          <TrendingUp className="w-5 h-5 group-hover:scale-110 transition-transform" strokeWidth={1.5} />
          <span className="text-[9px] uppercase tracking-wider font-mono">{t.dashboard.stats}</span>
        </button>
      </header>

      {/* Task List */}
      <div className="flex-1 overflow-y-auto space-y-3 pb-52 no-scrollbar">
        <h2 className="text-zinc-600 text-xs uppercase tracking-widest font-semibold mb-4">{t.dashboard.taskQueue}</h2>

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
              className="group bg-zinc-900/50 border border-zinc-800/50 p-4 rounded-2xl flex justify-between items-center"
            >
              <div>
                <h3 className="text-zinc-200 font-medium">{task.title}</h3>
                <span className="text-zinc-500 text-xs font-mono">{task.durationMinutes} {t.dashboard.minutesEstimate}</span>
              </div>
              <button
                type="button"
                onClick={() => deleteTask(task.id)}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-zinc-900 text-zinc-600 hover:text-red-400 hover:bg-zinc-800 transition-colors"
                aria-label="Delete task"
              >
                <X size={14} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Strictness Level Indicator (show if level > 0) */}
        {focusIntegrityLevel > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto max-w-sm px-4 py-3 mt-4 bg-zinc-900/50 border border-zinc-800 rounded-2xl"
          >
            <div className="flex items-start gap-3">
              <Shield size={16} className="text-amber-500 mt-0.5 flex-shrink-0" />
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
                  {t.strictness.reward}: {Math.round(strictnessConfig.rewardRatio * 100)}%
                </p>
              </div>
            </div>
          </motion.div>
        )}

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
                    Rustperiode actief
                  </span>
                </div>
                <p className="text-xs text-orange-500/80 leading-relaxed">
                  Neem even rust voordat je opnieuw begint. Dit helpt je om gefocust te blijven.
                </p>
                <p className="text-xs text-orange-600 font-mono mt-2">
                  {formatCooldownTime(cooldownEndTime)} resterend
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
                 <button type="button" onClick={() => setIsAdding(false)} className="text-zinc-500"><X size={16}/></button>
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
                            className={`py-2 rounded-xl text-xs font-mono border transition-colors ${
                                newTaskDuration === min.toString()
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
             {isInCooldown ? 'In rustperiode...' : t.dashboard.startFocusSession}
           </Button>
        )}

        {!isAdding && (
          <Button variant="secondary" onClick={() => setIsAdding(true)}>
            <Plus className="w-5 h-5" /> {activeTasks.length === 0 ? t.dashboard.addFirstTask : t.dashboard.addTask}
          </Button>
        )}
      </div>
    </div>
  );
};

export default Dashboard;