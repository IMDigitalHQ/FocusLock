import { X, Smartphone, Bell, Maximize, Zap, CheckCircle, Lock, Trophy, Timer } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import React, { useState, useEffect } from 'react';
import { Button } from './Button';
import {
  getFocusModeInstructions,
  requestNotificationPermission,
  getNotificationPermission,
  requestFullscreen,
  type DeviceSetupResult,
} from '../../lib/deviceIntegration';
import { useLocale } from '../../hooks/useLocale';
import { useStore } from '../../store';

interface FocusModePromptProps {
  onDismiss: () => void;
  onSetupComplete?: (result: DeviceSetupResult) => void;
}

export default function FocusModePrompt({ onDismiss, onSetupComplete }: FocusModePromptProps) {
  const { t } = useLocale();
  const { setNotificationsEnabled } = useStore();
  const [dismissed, setDismissed] = useState(false);
  const [step, setStep] = useState<'intro' | 'permissions' | 'instructions'>('intro');
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(
    getNotificationPermission()
  );

  const instructions = getFocusModeInstructions();

  useEffect(() => {
    // Check if user has already seen this prompt
    const hasSeenPrompt = localStorage.getItem('focuslock:hasSeenDevicePrompt');
    if (hasSeenPrompt === 'true') {
      setDismissed(true);
    }
  }, []);

  const handleDismiss = () => {
    localStorage.setItem('focuslock:hasSeenDevicePrompt', 'true');
    setDismissed(true);
    setTimeout(onDismiss, 300);
  };

  const handleRequestNotifications = async () => {
    if (!('Notification' in window)) {
      console.warn('[Notifications] Not supported');
      setNotificationPermission('denied');
      return;
    }

    // If already denied, can't request again
    if (Notification.permission === 'denied') {
      setNotificationPermission('denied');
      return;
    }

    try {
      // Request permission (will show browser prompt)
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);

      if (permission === 'granted') {
        // Enable notifications in store
        setNotificationsEnabled(true);

        // Show confirmation notification
        try {
          new Notification(t.settings?.notificationsTitle || 'Notifications Enabled', {
            body: t.settings?.notificationsBody || 'You will now receive focus session notifications',
            icon: '/android-chrome-192x192.png',
          });
        } catch (error) {
          console.error('Failed to show notification:', error);
        }
      }
    } catch (error) {
      console.error('Failed to request notification permission:', error);
      setNotificationPermission(Notification.permission);
    }
  };

  const handleContinue = () => {
    if (step === 'intro') {
      setStep('permissions');
    } else if (step === 'permissions') {
      setStep('instructions');
    } else {
      handleDismiss();
    }
  };

  const handleSkip = () => {
    handleDismiss();
  };

  if (dismissed) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        onClick={handleDismiss}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          transition={{ type: 'spring', damping: 25 }}
          className="bg-zinc-900 border border-zinc-800 rounded-3xl p-8 max-w-md w-full relative"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close button */}
          <button
            onClick={handleDismiss}
            className="absolute top-6 right-6 text-zinc-500 hover:text-zinc-300 transition-colors"
            aria-label="Dismiss"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Intro Step */}
          {step === 'intro' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-3">
                <div className="p-3 bg-zinc-800 rounded-2xl">
                  <Smartphone className="w-6 h-6 text-zinc-300" />
                </div>
                <h2 className="text-2xl font-light text-zinc-100">{t.focusModePrompt.maximizeYourFocus}</h2>
              </div>

              <p className="text-zinc-400 leading-relaxed">
                {t.focusModePrompt.introDescription}
              </p>

              <div className="space-y-3">
                <FeatureCard
                  icon={<Bell className="w-5 h-5" />}
                  title={t.focusModePrompt.smartNotifications}
                  description={t.focusModePrompt.smartNotificationsDesc}
                />
                <FeatureCard
                  icon={<Zap className="w-5 h-5" />}
                  title={t.focusModePrompt.screenWakeLock}
                  description={t.focusModePrompt.screenWakeLockDesc}
                />
                <FeatureCard
                  icon={<Maximize className="w-5 h-5" />}
                  title={t.focusModePrompt.fullscreenMode}
                  description={t.focusModePrompt.fullscreenModeDesc}
                />
              </div>

              <div className="flex gap-3 pt-4">
                <Button onClick={handleSkip} variant="secondary" className="flex-1">
                  {t.focusModePrompt.skip}
                </Button>
                <Button onClick={handleContinue} className="flex-1">
                  {t.focusModePrompt.continue}
                </Button>
              </div>
            </motion.div>
          )}

          {/* Permissions Step */}
          {step === 'permissions' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-3">
                <div className="p-3 bg-zinc-800 rounded-2xl">
                  <Bell className="w-6 h-6 text-zinc-300" />
                </div>
                <h2 className="text-2xl font-light text-zinc-100">{t.focusModePrompt.enableNotifications}</h2>
              </div>

              <p className="text-zinc-400 leading-relaxed">
                {t.focusModePrompt.notificationsDescription}
              </p>

              {notificationPermission === 'default' && (
                <Button onClick={handleRequestNotifications} className="w-full">
                  <Bell className="w-4 h-4 mr-2" />
                  {t.focusModePrompt.allowNotifications}
                </Button>
              )}

              {notificationPermission === 'granted' && (
                <div className="p-4 bg-zinc-800/50 border border-zinc-700 rounded-2xl">
                  <p className="text-zinc-300 text-sm">{t.focusModePrompt.notificationsEnabled}</p>
                </div>
              )}

              {notificationPermission === 'denied' && (
                <div className="p-4 bg-zinc-800/50 border border-zinc-700 rounded-2xl">
                  <p className="text-zinc-400 text-sm">
                    {t.focusModePrompt.notificationsBlocked}
                  </p>
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <Button onClick={handleSkip} variant="secondary" className="flex-1">
                  {t.focusModePrompt.skip}
                </Button>
                <Button onClick={handleContinue} className="flex-1">
                  {t.focusModePrompt.continue}
                </Button>
              </div>
            </motion.div>
          )}

          {/* How it Works Step */}
          {step === 'instructions' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-3">
                <div className="p-3 bg-zinc-800 rounded-2xl">
                  <Zap className="w-6 h-6 text-zinc-300" />
                </div>
                <h2 className="text-2xl font-light text-zinc-100">
                  {t.focusModePrompt.howItWorks || 'How it Works'}
                </h2>
              </div>

              <p className="text-zinc-400 leading-relaxed">
                {t.focusModePrompt.howItWorksDescription || 'Focus Lock helps you stay focused through accountability and rewards.'}
              </p>

              <div className="space-y-3">
                <FeatureCard
                  icon={<CheckCircle className="w-5 h-5" />}
                  title={t.focusModePrompt.step1Title || '1. Add Tasks'}
                  description={t.focusModePrompt.step1Description || 'Create a list of tasks you want to complete during your focus session.'}
                />
                <FeatureCard
                  icon={<Lock className="w-5 h-5" />}
                  title={t.focusModePrompt.step2Title || '2. Lock In'}
                  description={t.focusModePrompt.step2Description || 'Start a focus session. The app locks you in - no easy escape until you complete a task.'}
                />
                <FeatureCard
                  icon={<Timer className="w-5 h-5" />}
                  title={t.focusModePrompt.step3Title || '3. Earn Breaks'}
                  description={t.focusModePrompt.step3Description || 'Focus for 15+ minutes to earn break time. Complete your task to unlock freedom.'}
                />
                <FeatureCard
                  icon={<Trophy className="w-5 h-5" />}
                  title={t.focusModePrompt.step4Title || '4. Build Streaks'}
                  description={t.focusModePrompt.step4Description || 'Complete sessions consistently to build daily and clean streaks. Track your progress.'}
                />
              </div>

              <div className="p-4 bg-zinc-800/50 border border-zinc-700 rounded-2xl">
                <p className="text-zinc-400 text-xs leading-relaxed">
                  {t.focusModePrompt.accountabilityNote || 'Focus Lock creates accountability through friction - not force. You always have control via Emergency Exit.'}
                </p>
              </div>

              <Button onClick={handleDismiss} className="w-full">
                {t.focusModePrompt.gotItStartFocusing}
              </Button>
            </motion.div>
          )}

          {/* Step indicators */}
          <div className="flex justify-center gap-2 mt-6">
            <StepIndicator active={step === 'intro'} />
            <StepIndicator active={step === 'permissions'} />
            <StepIndicator active={step === 'instructions'} />
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3 p-3 bg-zinc-800/30 rounded-xl">
      <div className="flex-shrink-0 text-zinc-400 mt-0.5">{icon}</div>
      <div>
        <h3 className="text-zinc-200 text-sm font-medium">{title}</h3>
        <p className="text-zinc-500 text-xs mt-0.5">{description}</p>
      </div>
    </div>
  );
}

function StepIndicator({ active }: { active: boolean }) {
  return (
    <div
      className={`h-1.5 rounded-full transition-all duration-300 ${active ? 'w-8 bg-zinc-400' : 'w-1.5 bg-zinc-700'
        }`}
    />
  );
}
