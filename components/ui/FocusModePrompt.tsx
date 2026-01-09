import { X, Smartphone, Bell, Maximize, Zap } from 'lucide-react';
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

interface FocusModePromptProps {
  onDismiss: () => void;
  onSetupComplete?: (result: DeviceSetupResult) => void;
}

export default function FocusModePrompt({ onDismiss, onSetupComplete }: FocusModePromptProps) {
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
    const permission = await requestNotificationPermission();
    setNotificationPermission(permission);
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
                <h2 className="text-2xl font-light text-zinc-100">Maximize Your Focus</h2>
              </div>

              <p className="text-zinc-400 leading-relaxed">
                Focus Lock works best when combined with your device's built-in focus features.
                Let's set up a few quick enhancements.
              </p>

              <div className="space-y-3">
                <FeatureCard
                  icon={<Bell className="w-5 h-5" />}
                  title="Smart Notifications"
                  description="Get alerts when breaks start/end"
                />
                <FeatureCard
                  icon={<Zap className="w-5 h-5" />}
                  title="Screen Wake Lock"
                  description="Keeps your screen awake during sessions"
                />
                <FeatureCard
                  icon={<Maximize className="w-5 h-5" />}
                  title="Fullscreen Mode"
                  description="Immersive focus with minimal distractions"
                />
              </div>

              <div className="flex gap-3 pt-4">
                <Button onClick={handleSkip} variant="secondary" className="flex-1">
                  Skip
                </Button>
                <Button onClick={handleContinue} className="flex-1">
                  Continue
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
                <h2 className="text-2xl font-light text-zinc-100">Enable Notifications</h2>
              </div>

              <p className="text-zinc-400 leading-relaxed">
                Allow notifications to receive helpful reminders about your focus sessions and
                break times.
              </p>

              {notificationPermission === 'default' && (
                <Button onClick={handleRequestNotifications} className="w-full">
                  <Bell className="w-4 h-4 mr-2" />
                  Allow Notifications
                </Button>
              )}

              {notificationPermission === 'granted' && (
                <div className="p-4 bg-zinc-800/50 border border-zinc-700 rounded-2xl">
                  <p className="text-zinc-300 text-sm">✓ Notifications enabled successfully</p>
                </div>
              )}

              {notificationPermission === 'denied' && (
                <div className="p-4 bg-zinc-800/50 border border-zinc-700 rounded-2xl">
                  <p className="text-zinc-400 text-sm">
                    Notifications were blocked. You can enable them later in your browser
                    settings.
                  </p>
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <Button onClick={handleSkip} variant="secondary" className="flex-1">
                  Skip
                </Button>
                <Button onClick={handleContinue} className="flex-1">
                  Continue
                </Button>
              </div>
            </motion.div>
          )}

          {/* Instructions Step */}
          {step === 'instructions' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <div className="flex items-center gap-3">
                <div className="p-3 bg-zinc-800 rounded-2xl">
                  <Smartphone className="w-6 h-6 text-zinc-300" />
                </div>
                <h2 className="text-2xl font-light text-zinc-100">
                  Enable {instructions.platform} Focus
                </h2>
              </div>

              <p className="text-zinc-400 leading-relaxed">
                For the best experience, enable Do Not Disturb or Focus mode on your device
                before starting a session.
              </p>

              <div className="space-y-3">
                {instructions.instructions.map((instruction, index) => (
                  <div
                    key={index}
                    className="flex items-start gap-3 p-3 bg-zinc-800/30 rounded-xl"
                  >
                    <div className="flex-shrink-0 w-6 h-6 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400 text-sm font-mono">
                      {index + 1}
                    </div>
                    <p className="text-zinc-300 text-sm leading-relaxed pt-0.5">{instruction}</p>
                  </div>
                ))}
              </div>

              <div className="p-4 bg-zinc-800/50 border border-zinc-700 rounded-2xl">
                <p className="text-zinc-400 text-xs leading-relaxed">
                  💡 Tip: You can also manually enable fullscreen mode by clicking the fullscreen
                  button during a focus session.
                </p>
              </div>

              <Button onClick={handleDismiss} className="w-full">
                Got it, Start Focusing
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
      className={`h-1.5 rounded-full transition-all duration-300 ${
        active ? 'w-8 bg-zinc-400' : 'w-1.5 bg-zinc-700'
      }`}
    />
  );
}
