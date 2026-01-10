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
              initial={{ opacity: 0, scale: 0.95, x: '-50%', y: '-50%' }}
              animate={{ opacity: 1, scale: 1, x: '-50%', y: '-50%' }}
              exit={{ opacity: 0, scale: 0.95, x: '-50%', y: '-50%' }}
              transition={{ duration: 0.2 }}
              className="fixed rounded-xl shadow-2xl z-[120] overflow-hidden flex flex-col"
              style={{
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-primary)',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: '90vw',
                maxWidth: '480px',
                maxHeight: '90vh',
              }}
            >
              {/* Header */}
              <div
                className="flex items-center justify-between p-4 md:p-6 border-b flex-shrink-0"
                style={{
                  borderColor: 'var(--border-primary)',
                }}
              >
                <h2
                  className="text-base md:text-lg font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {t.settings.title}
                </h2>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-2 rounded-lg transition-colors flex-shrink-0"
                  style={{
                    color: 'var(--text-secondary)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'var(--bg-secondary)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                  aria-label="Close settings"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Content - Scrollable */}
              <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 md:space-y-6">
                {/* Theme Section */}
                <div>
                  <h3
                    className="text-xs md:text-sm font-medium mb-3"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t.settings.theme}
                  </h3>
                  <div className="grid grid-cols-3 gap-2 md:gap-3">
                    {/* Light Mode Button */}
                    <button
                      onClick={() => setTheme('light')}
                      className="flex flex-col items-center justify-center gap-2 p-2 md:p-3 rounded-lg border transition-all"
                      style={{
                        backgroundColor:
                          theme === 'light' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                        borderColor:
                          theme === 'light' ? 'var(--accent)' : 'var(--border-secondary)',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="Light mode"
                      title="Light mode"
                    >
                      <Sun size={18} />
                      <span className="text-xs md:text-sm font-medium hidden sm:inline">{t.settings.lightMode}</span>
                    </button>

                    {/* Dark Mode Button */}
                    <button
                      onClick={() => setTheme('dark')}
                      className="flex flex-col items-center justify-center gap-2 p-2 md:p-3 rounded-lg border transition-all"
                      style={{
                        backgroundColor:
                          theme === 'dark' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                        borderColor:
                          theme === 'dark' ? 'var(--accent)' : 'var(--border-secondary)',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="Dark mode"
                      title="Dark mode"
                    >
                      <Moon size={18} />
                      <span className="text-xs md:text-sm font-medium hidden sm:inline">{t.settings.darkMode}</span>
                    </button>

                    {/* System Mode Button */}
                    <button
                      onClick={() => setTheme('system')}
                      className="flex flex-col items-center justify-center gap-2 p-2 md:p-3 rounded-lg border transition-all"
                      style={{
                        backgroundColor:
                          theme === 'system' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                        borderColor:
                          theme === 'system' ? 'var(--accent)' : 'var(--border-secondary)',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="System mode"
                      title="System mode"
                    >
                      <MonitorSmartphone size={18} />
                      <span className="text-xs md:text-sm font-medium hidden sm:inline">{t.settings?.systemMode || 'Systeem'}</span>
                    </button>
                  </div>
                </div>

                {/* Language Section */}
                <div>
                  <h3
                    className="text-xs md:text-sm font-medium mb-3"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t.settings.language}
                  </h3>
                  <div className="grid grid-cols-2 gap-2 md:gap-3">
                    {/* English Button */}
                    <button
                      onClick={() => setLocale('en' as Locale)}
                      className="flex items-center justify-center gap-2 p-2 md:p-3 rounded-lg border transition-all"
                      style={{
                        backgroundColor:
                          locale === 'en' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                        borderColor:
                          locale === 'en' ? 'var(--accent)' : 'var(--border-secondary)',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="English"
                      title="English"
                    >
                      <Globe size={16} className="md:size-[18px]" />
                      <span className="text-xs md:text-sm font-medium">English</span>
                    </button>

                    {/* Dutch Button */}
                    <button
                      onClick={() => setLocale('nl' as Locale)}
                      className="flex items-center justify-center gap-2 p-2 md:p-3 rounded-lg border transition-all"
                      style={{
                        backgroundColor:
                          locale === 'nl' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                        borderColor:
                          locale === 'nl' ? 'var(--accent)' : 'var(--border-secondary)',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="Nederlands"
                      title="Nederlands"
                    >
                      <Globe size={16} className="md:size-[18px]" />
                      <span className="text-xs md:text-sm font-medium">Nederlands</span>
                    </button>
                  </div>
                </div>

                {/* Wake Lock Section */}
                <div>
                  <h3
                    className="text-xs md:text-sm font-medium mb-3"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t.settings.wakeLock}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setWakeLockEnabled(!wakeLockEnabled)}
                    className="w-full flex items-center justify-between p-3 md:p-4 rounded-lg border transition-all gap-3 min-h-[56px] md:min-h-auto"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: wakeLockEnabled ? 'var(--accent)' : 'var(--border-secondary)',
                      color: 'var(--text-primary)',
                    }}
                    aria-label="Toggle wake lock"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <Smartphone size={18} className="shrink-0" />
                      <div className="text-left">
                        <div className="text-xs md:text-sm font-medium truncate">{t.settings.wakeLockDescription}</div>
                      </div>
                    </div>
                    <div
                      className="relative w-12 h-6 rounded-full transition-colors shrink-0"
                      style={{
                        backgroundColor: wakeLockEnabled ? 'var(--accent)' : 'var(--border-secondary)',
                      }}
                    >
                      <motion.div
                        className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md"
                        animate={{ left: wakeLockEnabled ? 26 : 2 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                      />
                    </div>
                  </button>
                </div>

                {/* Background Music Section */}
                <div>
                  <h3
                    className="text-xs md:text-sm font-medium mb-3"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t?.music?.title || 'Background Music'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setMusicEnabled(!musicEnabled)}
                    className="w-full flex items-center justify-between p-3 md:p-4 rounded-lg border transition-all gap-3 min-h-[56px] md:min-h-auto"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: musicEnabled ? 'var(--accent)' : 'var(--border-secondary)',
                      color: 'var(--text-primary)',
                    }}
                    aria-label="Toggle background music"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <Music size={18} className="shrink-0" />
                      <div className="text-left">
                        <div className="text-xs md:text-sm font-medium truncate">Enable focus music</div>
                      </div>
                    </div>
                    <div
                      className="relative w-12 h-6 rounded-full transition-colors shrink-0"
                      style={{
                        backgroundColor: musicEnabled ? 'var(--accent)' : 'var(--border-secondary)',
                      }}
                    >
                      <motion.div
                        className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md"
                        animate={{ left: musicEnabled ? 26 : 2 }}
                        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                      />
                    </div>
                  </button>
                </div>

                {/* Phone Pickup Detection Section */}
                {deviceMotion.isSupported && (
                  <div>
                    <h3
                      className="text-xs md:text-sm font-medium mb-3"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {t?.pickupDetection?.title || 'Phone Pickup Detection'}
                    </h3>
                    <button
                      type="button"
                      onClick={handlePickupToggle}
                      className="w-full flex items-center justify-between p-3 md:p-4 rounded-lg border transition-all gap-3 min-h-[56px] md:min-h-auto"
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: pickupDetectionEnabled ? 'var(--accent)' : 'var(--border-secondary)',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="Toggle phone pickup detection"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <Vibrate size={18} className="shrink-0" />
                        <div className="text-left">
                          <div className="text-xs md:text-sm font-medium truncate">
                            {t?.pickupDetection?.actionLabel || 'Enable pickup detection'}
                          </div>
                          {deviceMotion.permissionDenied && (
                            <div className="text-xs text-red-400 mt-0.5 truncate">
                              {t?.pickupDetection?.permissionDenied || 'Permission denied'}
                            </div>
                          )}
                        </div>
                      </div>
                      <div
                        className="relative w-12 h-6 rounded-full transition-colors shrink-0"
                        style={{
                          backgroundColor: pickupDetectionEnabled ? 'var(--accent)' : 'var(--border-secondary)',
                        }}
                      >
                        <motion.div
                          className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md"
                          animate={{ left: pickupDetectionEnabled ? 26 : 2 }}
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
                      className="text-xs md:text-sm font-medium mb-3"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {t?.settings?.notificationsTitle || 'Notifications'}
                    </h3>
                    <button
                      type="button"
                      onClick={handleNotificationsToggle}
                      className="w-full flex items-center justify-between p-3 md:p-4 rounded-lg border transition-all gap-3 min-h-[56px] md:min-h-auto"
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: notificationsEnabled ? 'var(--accent)' : 'var(--border-secondary)',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="Toggle notifications"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <Bell size={18} className="shrink-0" />
                        <div className="text-left">
                          <div className="text-xs md:text-sm font-medium truncate">
                            {t?.settings?.notificationsActionLabel || 'Enable notifications'}
                          </div>
                          {notificationPermissionStatus === 'denied' && (
                            <div className="text-xs text-red-400 mt-0.5 truncate">
                              {t?.settings?.notificationsDenied || 'Permission denied - check app settings'}
                            </div>
                          )}
                          {notificationPermissionStatus === 'granted' && (
                            <div className="text-xs text-green-400 mt-0.5 truncate">
                              {t?.settings?.notificationsGranted || 'Notifications enabled'}
                            </div>
                          )}
                        </div>
                      </div>
                      <div
                        className="relative w-12 h-6 rounded-full transition-colors shrink-0"
                        style={{
                          backgroundColor: notificationsEnabled ? 'var(--accent)' : 'var(--border-secondary)',
                        }}
                      >
                        <motion.div
                          className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md"
                          animate={{ left: notificationsEnabled ? 26 : 2 }}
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
