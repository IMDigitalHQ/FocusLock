import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Moon, Sun, Globe, Smartphone, Music, Vibrate, Bell, MonitorSmartphone, ExternalLink, Coffee, Bug, X, Download, Eye, Target, Code2, Play, Timer } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store';
import { useDeviceMotion } from '../hooks/useDeviceMotion';
import { usePWA } from '../hooks/usePWA';
import { Locale, AppMode } from '../types';
import { APP_VERSION } from '../lib/version';

interface SettingsMenuProps {
  isOpen?: boolean;
  onClose?: () => void;
}

// Common timezones grouped by region with UTC offsets
const COMMON_TIMEZONES = [
  // Europe
  { label: 'Amsterdam (UTC+1)', value: 'Europe/Amsterdam' },
  { label: 'London (UTC+0)', value: 'Europe/London' },
  { label: 'Berlin (UTC+1)', value: 'Europe/Berlin' },
  { label: 'Paris (UTC+1)', value: 'Europe/Paris' },
  { label: 'Rome (UTC+1)', value: 'Europe/Rome' },
  { label: 'Madrid (UTC+1)', value: 'Europe/Madrid' },
  { label: 'Brussels (UTC+1)', value: 'Europe/Brussels' },
  // Americas
  { label: 'New York (UTC-5)', value: 'America/New_York' },
  { label: 'Chicago (UTC-6)', value: 'America/Chicago' },
  { label: 'Denver (UTC-7)', value: 'America/Denver' },
  { label: 'Los Angeles (UTC-8)', value: 'America/Los_Angeles' },
  { label: 'Toronto (UTC-5)', value: 'America/Toronto' },
  { label: 'São Paulo (UTC-3)', value: 'America/Sao_Paulo' },
  // Asia & Pacific
  { label: 'Dubai (UTC+4)', value: 'Asia/Dubai' },
  { label: 'Kolkata (UTC+5:30)', value: 'Asia/Kolkata' },
  { label: 'Singapore (UTC+8)', value: 'Asia/Singapore' },
  { label: 'Shanghai (UTC+8)', value: 'Asia/Shanghai' },
  { label: 'Tokyo (UTC+9)', value: 'Asia/Tokyo' },
  { label: 'Sydney (UTC+10)', value: 'Australia/Sydney' },
  { label: 'Auckland (UTC+12)', value: 'Pacific/Auckland' },
];

export const SettingsMenu: React.FC<SettingsMenuProps> = ({
  onClose: externalOnClose
}) => {
  const { theme, setTheme } = useTheme();
  const { locale, setLocale, t } = useLocale();
  const { setDevMode, focusIntegrityLevel, streaks } = useStore();
  const [showBugReportForm, setShowBugReportForm] = useState(false);
  const [bugDescription, setBugDescription] = useState('');
  const [bugSteps, setBugSteps] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'success' | 'error' | null>(null);

  const handleClose = () => {
    if (externalOnClose) {
      externalOnClose();
    }
  };

  const handleBugReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!bugDescription.trim()) {
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus(null);

    try {
      // Use relative URL - frontend and API are on the same server
      const response = await fetch('/api/bug-report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          description: bugDescription,
          steps: bugSteps,
          deviceInfo: {
            userAgent: navigator.userAgent,
            screenWidth: window.innerWidth,
            screenHeight: window.innerHeight,
            language: navigator.language,
          },
          appVersion: APP_VERSION,
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setSubmitStatus('success');
        // Reset form after short delay
        setTimeout(() => {
          setBugDescription('');
          setBugSteps('');
          setShowBugReportForm(false);
          setSubmitStatus(null);
        }, 2000);
      } else {
        setSubmitStatus('error');
      }
    } catch (error) {
      setSubmitStatus('error');
    } finally {
      setIsSubmitting(false);
    }
  };
  const {
    wakeLockEnabled,
    setWakeLockEnabled,
    musicEnabled,
    setMusicEnabled,
    pickupDetectionEnabled,
    setPickupDetectionEnabled,
    setPickupDetectionPermissionGranted,
    notificationsEnabled,
    setNotificationsEnabled,
    screenDimmerEnabled,
    setScreenDimmerEnabled,
    dailyFocusGoalMinutes,
    setDailyFocusGoalMinutes,
    userTimezone,
    setUserTimezone,
    restModeEnabled,
    setRestModeEnabled,
  } = useStore();

  // PWA update detection
  const { updateAvailable, applyUpdate } = usePWA();

  // Device motion for permission checking
  const deviceMotion = useDeviceMotion(false);
  const [permissionRequested, setPermissionRequested] = useState(false);
  const [notificationPermissionStatus, setNotificationPermissionStatus] = useState<NotificationPermission | null>(null);

  // Check notification permission status on mount
  useEffect(() => {
    if ('Notification' in window) {
      setNotificationPermissionStatus(Notification.permission);
    }
  }, []);

  // Handle enabling pickup detection (with permission request for iOS)
  const handlePickupToggle = async () => {
    if (pickupDetectionEnabled) {
      // Disable and reset permission status
      setPickupDetectionEnabled(false);
      setPickupDetectionPermissionGranted(false);
      return;
    }

    // Need to enable - check if permission is needed
    if (deviceMotion.hasPermission === null && !permissionRequested) {
      // iOS - need to request permission
      setPermissionRequested(true);
      const granted = await deviceMotion.requestPermission();
      if (granted) {
        setPickupDetectionEnabled(true);
      } else {
      }
    } else if (deviceMotion.hasPermission === true || deviceMotion.hasPermission === null) {
      // Android or permission already granted
      setPickupDetectionEnabled(true);
    }
  };

  // Handle enabling notifications (with permission request)
  const handleNotificationsToggle = async () => {
    if (notificationsEnabled) {
      // Just disable
      setNotificationsEnabled(false);
      setNotificationPermissionStatus(Notification.permission);
      return;
    }

    // Need to enable - request permission
    if ('Notification' in window) {
      // If already denied, can't request again - browser blocks it
      if (Notification.permission === 'denied') {
        setNotificationPermissionStatus('denied');
        // Show alert with instructions to reset in browser settings
        return;
      }

      try {
        // Request permission (will show browser prompt)
        const permission = await Notification.requestPermission();
        setNotificationPermissionStatus(permission);

        if (permission === 'granted') {
          setNotificationsEnabled(true);
          // Show confirmation notification
          try {
            new Notification(t.settings?.notificationsTitle || 'Notifications Enabled', {
              body: t.settings?.notificationsBody || 'You will now receive focus session notifications',
              icon: '/android-chrome-192x192.png',
            });
          } catch (error) {
          }
        } else if (permission === 'denied') {
          setNotificationsEnabled(false);
        }
      } catch (error) {
        setNotificationPermissionStatus(Notification.permission);
      }
    }
  };

  return (
    <div className="h-full flex flex-col p-6 max-w-md mx-auto w-full overflow-y-auto bg-white dark:bg-zinc-950">
      {/* Header */}
      <header className="flex items-center justify-between mb-8 pt-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleClose}
            className="w-9 h-9 flex items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-all"
            aria-label="Go back"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-2xl font-light tracking-tight text-zinc-900 dark:text-white">{t.settings.title}</h1>
            <p className="text-zinc-500 dark:text-zinc-600 text-xs">{t.appTagline}</p>
          </div>
        </div>
      </header>

      {/* Content - Scrollable */}
      <div className="flex-1 space-y-8 pb-8">
        {/* Theme Section */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-widest mb-4 text-zinc-500 dark:text-zinc-600">
            {t.settings.theme}
          </h3>
          <div className="grid grid-cols-3 gap-3">
            {/* Light Mode Button */}
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex flex-col items-center justify-center gap-2.5 p-4 rounded-2xl border transition-colors active:scale-95 ${theme === 'light'
                ? 'bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-700/50 text-zinc-900 dark:text-zinc-100'
                : 'bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-800/50 text-zinc-600 dark:text-zinc-400 hover:border-zinc-700/50'
                }`}
              aria-label="Light mode"
              title="Light mode"
            >
              <Sun size={20} strokeWidth={1.5} />
              <span className="text-xs font-medium">{t.settings.lightMode}</span>
            </button>

            {/* Dark Mode Button */}
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex flex-col items-center justify-center gap-2.5 p-4 rounded-2xl border transition-colors active:scale-95 ${theme === 'dark'
                ? 'bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-700/50 text-zinc-900 dark:text-zinc-100'
                : 'bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-800/50 text-zinc-600 dark:text-zinc-400 hover:border-zinc-700/50'
                }`}
              aria-label="Dark mode"
              title="Dark mode"
            >
              <Moon size={20} strokeWidth={1.5} />
              <span className="text-xs font-medium">{t.settings.darkMode}</span>
            </button>

            {/* System Mode Button */}
            <button
              type="button"
              onClick={() => setTheme('system')}
              className={`flex flex-col items-center justify-center gap-2.5 p-4 rounded-2xl border transition-colors active:scale-95 ${theme === 'system'
                ? 'bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-700/50 text-zinc-900 dark:text-zinc-100'
                : 'bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-800/50 text-zinc-600 dark:text-zinc-400 hover:border-zinc-700/50'
                }`}
              aria-label="System mode"
              title="System mode"
            >
              <MonitorSmartphone size={20} strokeWidth={1.5} />
              <span className="text-xs font-medium">{t.settings?.systemMode || 'Systeem'}</span>
            </button>
          </div>
        </div>

        {/* Language Section */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-widest mb-4 text-zinc-500 dark:text-zinc-600">
            {t.settings.language}
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {/* English Button */}
            <button
              type="button"
              onClick={() => setLocale('en' as Locale)}
              className={`flex items-center justify-center gap-2.5 p-4 rounded-2xl border transition-colors active:scale-95 ${locale === 'en'
                ? 'bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-700/50 text-zinc-900 dark:text-zinc-100'
                : 'bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-800/50 text-zinc-600 dark:text-zinc-400 hover:border-zinc-700/50'
                }`}
              aria-label="English"
              title="English"
            >
              <Globe size={18} strokeWidth={1.5} />
              <span className="text-sm font-medium">English</span>
            </button>

            {/* Dutch Button */}
            <button
              type="button"
              onClick={() => setLocale('nl' as Locale)}
              className={`flex items-center justify-center gap-2.5 p-4 rounded-2xl border transition-colors active:scale-95 ${locale === 'nl'
                ? 'bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-700/50 text-zinc-900 dark:text-zinc-100'
                : 'bg-gradient-to-br from-zinc-900 to-zinc-950 border-zinc-800/50 text-zinc-600 dark:text-zinc-400 hover:border-zinc-700/50'
                }`}
              aria-label="Nederlands"
              title="Nederlands"
            >
              <Globe size={18} strokeWidth={1.5} />
              <span className="text-sm font-medium">Nederlands</span>
            </button>
          </div>
        </div>

        {/* Daily Focus Goal Section */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-widest mb-4 text-zinc-500 dark:text-zinc-600">
            {t.settings.dailyGoal}
          </h3>
          <div className="bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors rounded-2xl p-4">
            <div className="flex items-center gap-3 mb-3">
              <Target size={20} strokeWidth={1.5} className="text-zinc-400 dark:text-zinc-500" />
              <div className="flex-1">
                <div className="text-sm font-medium text-zinc-900 dark:text-white">
                  {t.settings.dailyGoalTitle}
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-600 mt-0.5">
                  {t.settings.dailyGoalDescription}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min="15"
                max="240"
                step="15"
                value={dailyFocusGoalMinutes}
                onChange={(e) => setDailyFocusGoalMinutes(Number(e.target.value))}
                aria-label={t.settings.dailyGoalTitle}
                className="flex-1 h-2 bg-zinc-200 dark:bg-zinc-800 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-zinc-900 dark:[&::-webkit-slider-thumb]:bg-zinc-100 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-zinc-900 dark:[&::-moz-range-thumb]:bg-zinc-100 [&::-moz-range-thumb]:border-0"
              />
              <div className="text-lg font-mono font-medium text-zinc-900 dark:text-white min-w-[60px] text-right">
                {dailyFocusGoalMinutes}{t.common.minutes}
              </div>
            </div>
            <div className="mt-2 text-xs text-zinc-500 dark:text-zinc-600 text-center">
              {Math.floor(dailyFocusGoalMinutes / 60)}h {dailyFocusGoalMinutes % 60}m {t.settings.perDay}
            </div>
          </div>
        </div>

        {/* Timezone Section */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-widest mb-4 text-zinc-500 dark:text-zinc-600">
            {t.settings?.timezone || 'Timezone'}
          </h3>
          <select
            value={userTimezone}
            onChange={(e) => setUserTimezone(e.target.value)}
            className="w-full px-4 py-3 rounded-2xl border bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-100 transition-all"
          >
            <optgroup label="Europe">
              {COMMON_TIMEZONES.filter(tz => tz.value.startsWith('Europe/') || tz.value.startsWith('GMT')).map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Americas">
              {COMMON_TIMEZONES.filter(tz => tz.value.startsWith('America/')).map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Asia & Pacific">
              {COMMON_TIMEZONES.filter(tz => (tz.value.startsWith('Asia/') || tz.value.startsWith('Australia/') || tz.value.startsWith('Pacific/'))).map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </optgroup>
          </select>
          <div className="mt-2 text-xs text-zinc-500 dark:text-zinc-600 text-center">
            {t.settings?.timezoneDescription || 'Your calendar will use this timezone to determine "today"'}
          </div>
        </div>

        {/* Rest Mode Section */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-widest mb-4 text-zinc-500 dark:text-zinc-600">
            {t.settings?.restMode || 'Rest Mode'}
          </h3>
          <button
            type="button"
            onClick={() => setRestModeEnabled(!restModeEnabled)}
            className="w-full flex items-center justify-between p-4 rounded-2xl bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors gap-3 active:scale-[0.98]"
            aria-label="Toggle rest mode"
          >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <Timer size={20} strokeWidth={1.5} className="shrink-0 text-zinc-400 dark:text-zinc-500" />
              <div className="text-left">
                <div className="text-sm font-medium text-zinc-900 dark:text-white">{t.settings?.restModeTitle || 'Rest period after early stops'}</div>
                <div className="text-xs text-zinc-500 dark:text-zinc-600 mt-0.5">{t.settings?.restModeDescription || 'Enforces a cooldown period after multiple early session endings'}</div>
              </div>
            </div>
            <div
              className={`relative w-11 h-6 rounded-full transition-all shrink-0 ${restModeEnabled ? 'bg-zinc-900 dark:bg-zinc-100' : 'bg-zinc-200 dark:bg-zinc-800'
                }`}
            >
              <motion.div
                className={`absolute top-0.5 w-5 h-5 rounded-full shadow-md ${restModeEnabled ? 'bg-zinc-50 dark:bg-zinc-950' : 'bg-zinc-50 dark:bg-zinc-900'
                  }`}
                animate={{ left: restModeEnabled ? 22 : 2 }}
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              />
            </div>
          </button>
        </div>

        {/* Wake Lock Section */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-widest mb-4 text-zinc-500 dark:text-zinc-600">
            {t.settings.wakeLock}
          </h3>
          <button
            type="button"
            onClick={() => setWakeLockEnabled(!wakeLockEnabled)}
            className="w-full flex items-center justify-between p-4 rounded-2xl bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors gap-3 active:scale-[0.98]"
            aria-label="Toggle wake lock"
          >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <Smartphone size={20} strokeWidth={1.5} className="shrink-0 text-zinc-400 dark:text-zinc-500" />
              <div className="text-left">
                <div className="text-sm font-medium text-zinc-900 dark:text-white">{t.settings.wakeLockDescription}</div>
              </div>
            </div>
            <div
              className={`relative w-11 h-6 rounded-full transition-all shrink-0 ${wakeLockEnabled ? 'bg-zinc-900 dark:bg-zinc-100' : 'bg-zinc-200 dark:bg-zinc-800'
                }`}
            >
              <motion.div
                className={`absolute top-0.5 w-5 h-5 rounded-full shadow-md ${wakeLockEnabled ? 'bg-zinc-50 dark:bg-zinc-950' : 'bg-zinc-50 dark:bg-zinc-900'
                  }`}
                animate={{ left: wakeLockEnabled ? 22 : 2 }}
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              />
            </div>
          </button>

          {/* Screen Dimmer - only visible when wake lock is enabled */}
          {wakeLockEnabled && (
            <button
              type="button"
              onClick={() => setScreenDimmerEnabled(!screenDimmerEnabled)}
              className="w-full flex items-center justify-between p-4 rounded-2xl bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors gap-3 active:scale-[0.98] mt-3"
              aria-label="Toggle screen dimmer"
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <Eye size={20} strokeWidth={1.5} className="shrink-0 text-zinc-400 dark:text-zinc-500" />
                <div className="text-left">
                  <div className="text-sm font-medium text-zinc-900 dark:text-white">{t?.settings?.screenDimmer || 'Screen Dimmer'}</div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-600 mt-0.5">{t?.settings?.screenDimmerDescription || 'Dim screen after inactivity'}</div>
                </div>
              </div>
              <div
                className={`relative w-11 h-6 rounded-full transition-all shrink-0 ${screenDimmerEnabled ? 'bg-zinc-900 dark:bg-zinc-100' : 'bg-zinc-200 dark:bg-zinc-800'
                  }`}
              >
                <motion.div
                  className={`absolute top-0.5 w-5 h-5 rounded-full shadow-md ${screenDimmerEnabled ? 'bg-zinc-50 dark:bg-zinc-950' : 'bg-zinc-50 dark:bg-zinc-900'
                    }`}
                  animate={{ left: screenDimmerEnabled ? 22 : 2 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              </div>
            </button>
          )}
        </div>

        {/* Background Music Section */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-widest mb-4 text-zinc-500 dark:text-zinc-600">
            {t?.music?.title || 'Background Music'}
          </h3>
          <button
            type="button"
            onClick={() => setMusicEnabled(!musicEnabled)}
            className="w-full flex items-center justify-between p-4 rounded-2xl bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors gap-3 active:scale-[0.98]"
            aria-label="Toggle background music"
          >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <Music size={20} strokeWidth={1.5} className="shrink-0 text-zinc-400 dark:text-zinc-500" />
              <div className="text-left">
                <div className="text-sm font-medium text-zinc-900 dark:text-white">Enable focus music</div>
              </div>
            </div>
            <div
              className={`relative w-11 h-6 rounded-full transition-all shrink-0 ${musicEnabled ? 'bg-zinc-900 dark:bg-zinc-100' : 'bg-zinc-200 dark:bg-zinc-800'
                }`}
            >
              <motion.div
                className={`absolute top-0.5 w-5 h-5 rounded-full shadow-md ${musicEnabled ? 'bg-zinc-50 dark:bg-zinc-950' : 'bg-zinc-50 dark:bg-zinc-900'
                  }`}
                animate={{ left: musicEnabled ? 22 : 2 }}
                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              />
            </div>
          </button>
        </div>

        {/* Phone Pickup Detection Section */}
        {deviceMotion.isSupported && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-widest mb-4 text-zinc-500 dark:text-zinc-600">
              {t?.pickupDetection?.title || 'Phone Pickup Detection'}
            </h3>
            <button
              type="button"
              onClick={handlePickupToggle}
              className="w-full flex items-center justify-between p-4 rounded-2xl bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors gap-3 active:scale-[0.98]"
              aria-label="Toggle phone pickup detection"
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <Vibrate size={20} strokeWidth={1.5} className="shrink-0 text-zinc-400 dark:text-zinc-500" />
                <div className="text-left">
                  <div className="text-sm font-medium text-zinc-900 dark:text-white">
                    {t?.pickupDetection?.actionLabel || 'Enable pickup detection'}
                  </div>
                  {deviceMotion.permissionDenied && (
                    <div className="text-xs mt-1 text-red-400 dark:text-red-400">
                      {t?.pickupDetection?.permissionDenied || 'Permission denied'}
                    </div>
                  )}
                </div>
              </div>
              <div
                className={`relative w-11 h-6 rounded-full transition-all shrink-0 ${pickupDetectionEnabled ? 'bg-zinc-900 dark:bg-zinc-100' : 'bg-zinc-200 dark:bg-zinc-800'
                  }`}
              >
                <motion.div
                  className={`absolute top-0.5 w-5 h-5 rounded-full shadow-md ${pickupDetectionEnabled ? 'bg-zinc-50 dark:bg-zinc-950' : 'bg-zinc-50 dark:bg-zinc-900'
                    }`}
                  animate={{ left: pickupDetectionEnabled ? 22 : 2 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              </div>
            </button>
          </div>
        )}

        {/* Notifications Section */}
        {'Notification' in window && (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-widest mb-4 text-zinc-500 dark:text-zinc-600">
              {t?.settings?.notificationsTitle || 'Notifications'}
            </h3>
            <button
              type="button"
              onClick={handleNotificationsToggle}
              className="w-full flex items-center justify-between p-4 rounded-2xl bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors gap-3 active:scale-[0.98]"
              aria-label="Toggle notifications"
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <Bell size={20} strokeWidth={1.5} className="shrink-0 text-zinc-400 dark:text-zinc-500" />
                <div className="text-left w-full">
                  <div className="text-sm font-medium text-zinc-900 dark:text-white">
                    {t?.settings?.notificationsActionLabel || 'Enable notifications'}
                  </div>
                  {notificationPermissionStatus === 'denied' && (
                    <div className="text-xs mt-1.5 space-y-1">
                      <div className="text-red-400 dark:text-red-400 font-medium">
                        {t?.settings?.notificationsDenied || 'Permission denied'}
                      </div>
                      <div className="text-zinc-500 dark:text-zinc-500 leading-relaxed">
                        {t?.settings?.notificationsDeniedInstructions || 'To enable: Click the lock icon in your address bar, find "Notifications" and set to "Allow"'}
                      </div>
                    </div>
                  )}
                  {notificationPermissionStatus === 'granted' && (
                    <div className="text-xs mt-1 text-green-500 dark:text-green-400">
                      {t?.settings?.notificationsGranted || 'Notifications enabled'}
                    </div>
                  )}
                </div>
              </div>
              <div
                className={`relative w-11 h-6 rounded-full transition-all shrink-0 ${notificationsEnabled ? 'bg-zinc-900 dark:bg-zinc-100' : 'bg-zinc-200 dark:bg-zinc-800'
                  }`}
              >
                <motion.div
                  className={`absolute top-0.5 w-5 h-5 rounded-full shadow-md ${notificationsEnabled ? 'bg-zinc-50 dark:bg-zinc-950' : 'bg-zinc-50 dark:bg-zinc-900'
                    }`}
                  animate={{ left: notificationsEnabled ? 22 : 2 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              </div>
            </button>
          </div>
        )}

        {/* Support Section */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-widest mb-4 text-zinc-500 dark:text-zinc-600">
            {t.settings.support}
          </h3>
          <div className="space-y-3">
            {/* Bug Report Button/Form */}
            {!showBugReportForm ? (
              <button
                type="button"
                onClick={() => setShowBugReportForm(true)}
                className="w-full flex items-center justify-between p-4 rounded-2xl bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors gap-3 active:scale-[0.98]"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <Bug size={20} strokeWidth={1.5} className="shrink-0 text-zinc-400 dark:text-zinc-500" />
                  <div className="text-left">
                    <div className="text-sm font-medium text-zinc-900 dark:text-white">{t.settings.bugReport}</div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-600 mt-0.5">{t.settings.bugReportDescription}</div>
                  </div>
                </div>
              </button>
            ) : (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleBugReportSubmit}
                className="p-4 rounded-2xl bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 space-y-4"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Bug size={18} strokeWidth={1.5} className="text-zinc-400 dark:text-zinc-500" />
                    <span className="text-sm font-medium text-zinc-900 dark:text-white">{t.settings.bugReport}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowBugReportForm(false);
                      setBugDescription('');
                      setBugSteps('');
                    }}
                    className="text-zinc-500 dark:text-zinc-600 hover:text-zinc-700 dark:hover:text-zinc-400 transition-colors"
                    aria-label="Close bug report form"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div>
                  <label className="block text-xs text-zinc-500 dark:text-zinc-500 mb-2">
                    {t.settings.bugReportDescribeLabel}
                  </label>
                  <textarea
                    value={bugDescription}
                    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setBugDescription(e.target.value)}
                    placeholder={t.settings.bugReportPlaceholder}
                    className="w-full bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-900 dark:text-zinc-300 placeholder-zinc-400 dark:placeholder-zinc-600 focus:outline-none focus:border-zinc-300 dark:focus:border-zinc-700 resize-none"
                    rows={3}
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs text-zinc-500 dark:text-zinc-500 mb-2">
                    {t.settings.bugReportSteps}
                  </label>
                  <textarea
                    value={bugSteps}
                    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setBugSteps(e.target.value)}
                    placeholder={t.settings.bugReportStepsPlaceholder}
                    className="w-full bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-900 dark:text-zinc-300 placeholder-zinc-400 dark:placeholder-zinc-600 focus:outline-none focus:border-zinc-300 dark:focus:border-zinc-700 resize-none"
                    rows={3}
                  />
                </div>

                <div className="text-xs text-zinc-500 dark:text-zinc-600">
                  {t.settings.bugReportDeviceInfo}
                </div>

                <button
                  type="submit"
                  disabled={!bugDescription.trim() || isSubmitting}
                  className="w-full py-2.5 bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:bg-zinc-200 dark:disabled:bg-zinc-800 disabled:text-zinc-400 dark:disabled:text-zinc-600 text-zinc-50 dark:text-zinc-950 font-medium rounded-xl transition-colors text-sm"
                >
                  {isSubmitting ? t.settings.bugReportSending : submitStatus === 'success' ? t.settings.bugReportSent : t.settings.bugReportSend}
                </button>

                {submitStatus === 'error' && (
                  <div className="text-xs text-red-600 dark:text-red-500 text-center">
                    {t.settings.bugReportError}
                  </div>
                )}

                {submitStatus === 'success' && (
                  <div className="text-xs text-green-600 dark:text-green-500 text-center">
                    {t.settings.bugReportSuccess}
                  </div>
                )}
              </motion.form>
            )}

            {/* Development Tools - Only in Development Mode */}
            {process.env.NODE_ENV === 'development' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-mono text-zinc-500 dark:text-zinc-600 uppercase tracking-wider">
                  <Code2 size={12} />
                  <span>Development Tools</span>
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTimeout(() => {
                        setDevMode(AppMode.IDLE);
                        handleClose();
                      }, 0);
                    }}
                    className="p-3 rounded-xl bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors active:scale-95 text-left"
                  >
                    <div className="text-xs font-medium text-zinc-900 dark:text-white mb-1">Dashboard</div>
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-600">IDLE</div>
                  </button>
                  
                  <button
                    type="button"
                    onClick={() => {
                      setTimeout(() => {
                        setDevMode(AppMode.LOCKED);
                        handleClose();
                      }, 0);
                    }}
                    className="p-3 rounded-xl bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors active:scale-95 text-left"
                  >
                    <div className="text-xs font-medium text-zinc-900 dark:text-white mb-1">Focus Mode</div>
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-600">LOCKED</div>
                  </button>
                  
                  <button
                    type="button"
                    onClick={() => {
                      setTimeout(() => {
                        setDevMode(AppMode.UNLOCKED);
                        handleClose();
                      }, 0);
                    }}
                    className="p-3 rounded-xl bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors active:scale-95 text-left"
                  >
                    <div className="text-xs font-medium text-zinc-900 dark:text-white mb-1">Break Time</div>
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-600">UNLOCKED</div>
                  </button>
                  
                  <button
                    type="button"
                    onClick={() => {
                      setTimeout(() => {
                        setDevMode(AppMode.EMERGENCY);
                        handleClose();
                      }, 0);
                    }}
                    className="p-3 rounded-xl bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors active:scale-95 text-left"
                  >
                    <div className="text-xs font-medium text-zinc-900 dark:text-white mb-1">Emergency</div>
                    <div className="text-[10px] text-zinc-500 dark:text-zinc-600">EMERGENCY</div>
                  </button>
                  
                  <button
                    type="button"
                    onClick={() => {
                      setTimeout(() => {
                        setDevMode(AppMode.BREACHED);
                        handleClose();
                      }, 0);
                    }}
                    className="p-3 rounded-xl border border-red-200 dark:border-red-900/30 bg-red-50 dark:bg-red-950/20 hover:border-red-300 dark:hover:border-red-900/50 transition-all active:scale-95 text-left col-span-2"
                  >
                    <div className="text-xs font-medium text-red-900 dark:text-red-400 mb-1">Breach Screen</div>
                    <div className="text-[10px] text-red-700 dark:text-red-600">BREACHED • Level {focusIntegrityLevel} • Streak: {streaks.currentCleanStreak}</div>
                  </button>
                </div>
                
                <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/30">
                  <Play size={14} className="text-emerald-600 dark:text-emerald-500 mt-0.5 shrink-0" />
                  <div className="text-[10px] text-emerald-700 dark:text-emerald-400 leading-relaxed">
                    Click any button to instantly jump to that view. Perfect for testing UI changes without going through the full flow.
                  </div>
                </div>
              </div>
            )}

            {/* Buy Me a Coffee Button */}
            <a
              href="https://www.buymeacoffee.com/yourusername"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-between p-4 rounded-2xl bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800/50 hover:border-zinc-700/50 transition-colors gap-3 active:scale-[0.98]"
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <Coffee size={20} strokeWidth={1.5} className="shrink-0 text-zinc-400 dark:text-zinc-500" />
                <div className="text-left">
                  <div className="text-sm font-medium text-zinc-900 dark:text-white">{t.settings.buyMeACoffee}</div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-600 mt-0.5">{t.settings.buyMeACoffeeDescription || `${t.settings.madeBy} IMDigital`}</div>
                </div>
              </div>
              <ExternalLink size={16} className="text-zinc-500 dark:text-zinc-600" />
            </a>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 pb-8 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
          {/* Update button */}
          {updateAvailable && (
            <button
              type="button"
              onClick={applyUpdate}
              className="w-full flex items-center justify-between p-4 rounded-2xl border border-green-500/30 dark:border-green-400/30 bg-green-50 dark:bg-green-950/30 hover:border-green-500/50 dark:hover:border-green-400/50 transition-all gap-3 active:scale-[0.98]"
            >
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <Download size={20} strokeWidth={1.5} className="shrink-0 text-green-600 dark:text-green-400" />
                <div className="text-left">
                  <div className="text-sm font-medium text-green-900 dark:text-green-100">{t.settings.updateAvailable}</div>
                  <div className="text-xs text-green-700 dark:text-green-400 mt-0.5">{t.settings.updateDescription}</div>
                </div>
              </div>
              <div className="px-3 py-1.5 bg-green-600 dark:bg-green-500 text-white dark:text-zinc-950 text-xs font-medium rounded-lg">
                {t.settings.updateButton}
              </div>
            </button>
          )}

          {/* Version info */}
          <div className="flex items-center justify-center gap-2 text-xs text-zinc-500 dark:text-zinc-600 font-mono">
            <span>{t.appName}</span>
            <span>•</span>
            <span>{t.settings.version} {APP_VERSION}</span>
          </div>

          {/* Made by */}
          <div className="text-center text-xs text-zinc-600 dark:text-zinc-700">
            {t.settings.madeBy}{' '}
            <a
              href="https://imdigital.info"
              target="_blank"
              rel="noopener noreferrer"
              className="text-zinc-500 dark:text-zinc-600 hover:text-zinc-700 dark:hover:text-zinc-400 transition-colors underline decoration-zinc-300 dark:decoration-zinc-800 hover:decoration-zinc-400 dark:hover:decoration-zinc-600"
            >
              IMDigital
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

