import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, X, Moon, Sun, Globe, Smartphone, Music, Vibrate, Bell, MonitorSmartphone } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store';
import { useDeviceMotion } from '../hooks/useDeviceMotion';
import { Locale } from '../types';

interface SettingsMenuProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const SettingsMenu: React.FC<SettingsMenuProps> = ({
  isOpen: externalIsOpen,
  onClose: externalOnClose
}) => {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const { locale, setLocale, t } = useLocale();

  // Use external control if provided, otherwise use internal state
  const isOpen = externalIsOpen !== undefined ? externalIsOpen : internalIsOpen;
  const setIsOpen = externalOnClose !== undefined
    ? (value: boolean) => !value && externalOnClose()
    : setInternalIsOpen;
  const {
    wakeLockEnabled,
    setWakeLockEnabled,
    musicEnabled,
    setMusicEnabled,
    pickupDetectionEnabled,
    setPickupDetectionEnabled,
    notificationsEnabled,
    setNotificationsEnabled,
  } = useStore();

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
      // Just disable
      setPickupDetectionEnabled(false);
      return;
    }

    // Need to enable - check if permission is needed
    if (deviceMotion.hasPermission === null && !permissionRequested) {
      // iOS - need to request permission
      setPermissionRequested(true);
      const granted = await deviceMotion.requestPermission();
      if (granted) {
        setPickupDetectionEnabled(true);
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
      return;
    }

    // Need to enable - request permission
    if ('Notification' in window) {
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
          console.error('Failed to show notification:', error);
        }
      }
    }
  };

  return (
    <>
      {/* Settings Button - only show if not externally controlled */}
      {externalIsOpen === undefined && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed top-4 right-4 p-2 rounded-lg transition-colors z-[100]"
          style={{
            backgroundColor: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = 'var(--bg-secondary)';
          }}
          aria-label="Open settings"
        >
          <Settings size={20} />
        </button>
      )}

      {/* Settings Modal */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 z-[110]"
              style={{
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                backdropFilter: 'blur(4px)',
              }}
            />

            {/* Modal */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96, x: '-50%', y: '-50%' }}
              animate={{ opacity: 1, scale: 1, x: '-50%', y: '-50%' }}
              exit={{ opacity: 0, scale: 0.96, x: '-50%', y: '-50%' }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="fixed rounded-3xl shadow-2xl z-[120] overflow-hidden flex flex-col"
              style={{
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-primary)',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: '90vw',
                maxWidth: '420px',
                maxHeight: '85vh',
              }}
            >
              {/* Header */}
              <div
                className="flex items-center justify-between px-6 py-5 border-b flex-shrink-0"
                style={{
                  borderColor: 'var(--border-secondary)',
                }}
              >
                <h2
                  className="text-2xl font-light tracking-tight"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {t.settings.title}
                </h2>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-2.5 rounded-xl transition-all flex-shrink-0 hover:scale-105 active:scale-95"
                  style={{
                    color: 'var(--text-secondary)',
                    backgroundColor: 'var(--bg-secondary)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--bg-secondary)';
                  }}
                  aria-label="Close settings"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Content - Scrollable */}
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-8">
                {/* Theme Section */}
                <div>
                  <h3
                    className="text-xs font-semibold uppercase tracking-widest mb-4"
                    style={{ color: 'var(--text-tertiary)' }}
                  >
                    {t.settings.theme}
                  </h3>
                  <div className="grid grid-cols-3 gap-3">
                    {/* Light Mode Button */}
                    <button
                      onClick={() => setTheme('light')}
                      className="flex flex-col items-center justify-center gap-2.5 p-4 rounded-2xl border transition-all active:scale-95"
                      style={{
                        backgroundColor:
                          theme === 'light' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                        borderColor:
                          theme === 'light' ? 'var(--text-primary)' : 'var(--border-secondary)',
                        borderWidth: theme === 'light' ? '1.5px' : '1px',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="Light mode"
                      title="Light mode"
                    >
                      <Sun size={20} strokeWidth={1.5} />
                      <span className="text-xs font-medium">{t.settings.lightMode}</span>
                    </button>

                    {/* Dark Mode Button */}
                    <button
                      onClick={() => setTheme('dark')}
                      className="flex flex-col items-center justify-center gap-2.5 p-4 rounded-2xl border transition-all active:scale-95"
                      style={{
                        backgroundColor:
                          theme === 'dark' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                        borderColor:
                          theme === 'dark' ? 'var(--text-primary)' : 'var(--border-secondary)',
                        borderWidth: theme === 'dark' ? '1.5px' : '1px',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="Dark mode"
                      title="Dark mode"
                    >
                      <Moon size={20} strokeWidth={1.5} />
                      <span className="text-xs font-medium">{t.settings.darkMode}</span>
                    </button>

                    {/* System Mode Button */}
                    <button
                      onClick={() => setTheme('system')}
                      className="flex flex-col items-center justify-center gap-2.5 p-4 rounded-2xl border transition-all active:scale-95"
                      style={{
                        backgroundColor:
                          theme === 'system' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                        borderColor:
                          theme === 'system' ? 'var(--text-primary)' : 'var(--border-secondary)',
                        borderWidth: theme === 'system' ? '1.5px' : '1px',
                        color: 'var(--text-primary)',
                      }}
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
                  <h3
                    className="text-xs font-semibold uppercase tracking-widest mb-4"
                    style={{ color: 'var(--text-tertiary)' }}
                  >
                    {t.settings.language}
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    {/* English Button */}
                    <button
                      onClick={() => setLocale('en' as Locale)}
                      className="flex items-center justify-center gap-2.5 p-4 rounded-2xl border transition-all active:scale-95"
                      style={{
                        backgroundColor:
                          locale === 'en' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                        borderColor:
                          locale === 'en' ? 'var(--text-primary)' : 'var(--border-secondary)',
                        borderWidth: locale === 'en' ? '1.5px' : '1px',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="English"
                      title="English"
                    >
                      <Globe size={18} strokeWidth={1.5} />
                      <span className="text-sm font-medium">English</span>
                    </button>

                    {/* Dutch Button */}
                    <button
                      onClick={() => setLocale('nl' as Locale)}
                      className="flex items-center justify-center gap-2.5 p-4 rounded-2xl border transition-all active:scale-95"
                      style={{
                        backgroundColor:
                          locale === 'nl' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                        borderColor:
                          locale === 'nl' ? 'var(--text-primary)' : 'var(--border-secondary)',
                        borderWidth: locale === 'nl' ? '1.5px' : '1px',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="Nederlands"
                      title="Nederlands"
                    >
                      <Globe size={18} strokeWidth={1.5} />
                      <span className="text-sm font-medium">Nederlands</span>
                    </button>
                  </div>
                </div>

                {/* Wake Lock Section */}
                <div>
                  <h3
                    className="text-xs font-semibold uppercase tracking-widest mb-4"
                    style={{ color: 'var(--text-tertiary)' }}
                  >
                    {t.settings.wakeLock}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setWakeLockEnabled(!wakeLockEnabled)}
                    className="w-full flex items-center justify-between p-4 rounded-2xl border transition-all gap-3 active:scale-[0.98]"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: wakeLockEnabled ? 'var(--text-primary)' : 'var(--border-secondary)',
                      borderWidth: wakeLockEnabled ? '1.5px' : '1px',
                      color: 'var(--text-primary)',
                    }}
                    aria-label="Toggle wake lock"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <Smartphone size={20} strokeWidth={1.5} className="shrink-0" style={{ color: 'var(--text-secondary)' }} />
                      <div className="text-left">
                        <div className="text-sm font-medium">{t.settings.wakeLockDescription}</div>
                      </div>
                    </div>
                    <div
                      className="relative w-11 h-6 rounded-full transition-all shrink-0"
                      style={{
                        backgroundColor: wakeLockEnabled ? 'var(--text-primary)' : 'var(--border-primary)',
                      }}
                    >
                      <motion.div
                        className="absolute top-0.5 w-5 h-5 rounded-full shadow-md"
                        style={{
                          backgroundColor: wakeLockEnabled ? 'var(--bg-primary)' : 'var(--bg-secondary)',
                        }}
                        animate={{ left: wakeLockEnabled ? 22 : 2 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                      />
                    </div>
                  </button>
                </div>

                {/* Background Music Section */}
                <div>
                  <h3
                    className="text-xs font-semibold uppercase tracking-widest mb-4"
                    style={{ color: 'var(--text-tertiary)' }}
                  >
                    {t?.music?.title || 'Background Music'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setMusicEnabled(!musicEnabled)}
                    className="w-full flex items-center justify-between p-4 rounded-2xl border transition-all gap-3 active:scale-[0.98]"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: musicEnabled ? 'var(--text-primary)' : 'var(--border-secondary)',
                      borderWidth: musicEnabled ? '1.5px' : '1px',
                      color: 'var(--text-primary)',
                    }}
                    aria-label="Toggle background music"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <Music size={20} strokeWidth={1.5} className="shrink-0" style={{ color: 'var(--text-secondary)' }} />
                      <div className="text-left">
                        <div className="text-sm font-medium">Enable focus music</div>
                      </div>
                    </div>
                    <div
                      className="relative w-11 h-6 rounded-full transition-all shrink-0"
                      style={{
                        backgroundColor: musicEnabled ? 'var(--text-primary)' : 'var(--border-primary)',
                      }}
                    >
                      <motion.div
                        className="absolute top-0.5 w-5 h-5 rounded-full shadow-md"
                        style={{
                          backgroundColor: musicEnabled ? 'var(--bg-primary)' : 'var(--bg-secondary)',
                        }}
                        animate={{ left: musicEnabled ? 22 : 2 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                      />
                    </div>
                  </button>
                </div>

                {/* Phone Pickup Detection Section */}
                {deviceMotion.isSupported && (
                  <div>
                    <h3
                      className="text-xs font-semibold uppercase tracking-widest mb-4"
                      style={{ color: 'var(--text-tertiary)' }}
                    >
                      {t?.pickupDetection?.title || 'Phone Pickup Detection'}
                    </h3>
                    <button
                      type="button"
                      onClick={handlePickupToggle}
                      className="w-full flex items-center justify-between p-4 rounded-2xl border transition-all gap-3 active:scale-[0.98]"
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: pickupDetectionEnabled ? 'var(--text-primary)' : 'var(--border-secondary)',
                        borderWidth: pickupDetectionEnabled ? '1.5px' : '1px',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="Toggle phone pickup detection"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <Vibrate size={20} strokeWidth={1.5} className="shrink-0" style={{ color: 'var(--text-secondary)' }} />
                        <div className="text-left">
                          <div className="text-sm font-medium">
                            {t?.pickupDetection?.actionLabel || 'Enable pickup detection'}
                          </div>
                          {deviceMotion.permissionDenied && (
                            <div className="text-xs mt-1" style={{ color: '#f87171' }}>
                              {t?.pickupDetection?.permissionDenied || 'Permission denied'}
                            </div>
                          )}
                        </div>
                      </div>
                      <div
                        className="relative w-11 h-6 rounded-full transition-all shrink-0"
                        style={{
                          backgroundColor: pickupDetectionEnabled ? 'var(--text-primary)' : 'var(--border-primary)',
                        }}
                      >
                        <motion.div
                          className="absolute top-0.5 w-5 h-5 rounded-full shadow-md"
                          style={{
                            backgroundColor: pickupDetectionEnabled ? 'var(--bg-primary)' : 'var(--bg-secondary)',
                          }}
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
                    <h3
                      className="text-xs font-semibold uppercase tracking-widest mb-4"
                      style={{ color: 'var(--text-tertiary)' }}
                    >
                      {t?.settings?.notificationsTitle || 'Notifications'}
                    </h3>
                    <button
                      type="button"
                      onClick={handleNotificationsToggle}
                      className="w-full flex items-center justify-between p-4 rounded-2xl border transition-all gap-3 active:scale-[0.98]"
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: notificationsEnabled ? 'var(--text-primary)' : 'var(--border-secondary)',
                        borderWidth: notificationsEnabled ? '1.5px' : '1px',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="Toggle notifications"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <Bell size={20} strokeWidth={1.5} className="shrink-0" style={{ color: 'var(--text-secondary)' }} />
                        <div className="text-left">
                          <div className="text-sm font-medium">
                            {t?.settings?.notificationsActionLabel || 'Enable notifications'}
                          </div>
                          {notificationPermissionStatus === 'denied' && (
                            <div className="text-xs mt-1" style={{ color: '#f87171' }}>
                              {t?.settings?.notificationsDenied || 'Permission denied - check app settings'}
                            </div>
                          )}
                          {notificationPermissionStatus === 'granted' && (
                            <div className="text-xs mt-1" style={{ color: '#4ade80' }}>
                              {t?.settings?.notificationsGranted || 'Notifications enabled'}
                            </div>
                          )}
                        </div>
                      </div>
                      <div
                        className="relative w-11 h-6 rounded-full transition-all shrink-0"
                        style={{
                          backgroundColor: notificationsEnabled ? 'var(--text-primary)' : 'var(--border-primary)',
                        }}
                      >
                        <motion.div
                          className="absolute top-0.5 w-5 h-5 rounded-full shadow-md"
                          style={{
                            backgroundColor: notificationsEnabled ? 'var(--bg-primary)' : 'var(--bg-secondary)',
                          }}
                          animate={{ left: notificationsEnabled ? 22 : 2 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                        />
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
