import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, X, Moon, Sun, Globe, Smartphone, Music, Vibrate } from 'lucide-react';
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
  } = useStore();

  // Device motion for permission checking
  const deviceMotion = useDeviceMotion(false);
  const [permissionRequested, setPermissionRequested] = useState(false);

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
              className="fixed w-[90%] max-w-md rounded-xl shadow-2xl z-[120] overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-primary)',
                top: '50%',
                left: '50%',
              }}
            >
              {/* Header */}
              <div
                className="flex items-center justify-between p-4 border-b"
                style={{
                  borderColor: 'var(--border-primary)',
                }}
              >
                <h2
                  className="text-lg font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {t.settings.title}
                </h2>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-2 rounded-lg transition-colors"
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

              {/* Content */}
              <div className="p-4 space-y-4">
                {/* Theme Section */}
                <div>
                  <h3
                    className="text-sm font-medium mb-3"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t.settings.theme}
                  </h3>
                  <div className="flex gap-2">
                    {/* Light Mode Button */}
                    <button
                      onClick={() => setTheme('light')}
                      className="flex-1 flex items-center justify-center gap-2 p-3 rounded-lg border transition-all"
                      style={{
                        backgroundColor:
                          theme === 'light' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                        borderColor:
                          theme === 'light' ? 'var(--accent)' : 'var(--border-secondary)',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="Light mode"
                    >
                      <Sun size={18} />
                      <span className="text-sm font-medium">{t.settings.lightMode}</span>
                    </button>

                    {/* Dark Mode Button */}
                    <button
                      onClick={() => setTheme('dark')}
                      className="flex-1 flex items-center justify-center gap-2 p-3 rounded-lg border transition-all"
                      style={{
                        backgroundColor:
                          theme === 'dark' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                        borderColor:
                          theme === 'dark' ? 'var(--accent)' : 'var(--border-secondary)',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="Dark mode"
                    >
                      <Moon size={18} />
                      <span className="text-sm font-medium">{t.settings.darkMode}</span>
                    </button>
                  </div>
                </div>

                {/* Language Section */}
                <div>
                  <h3
                    className="text-sm font-medium mb-3"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t.settings.language}
                  </h3>
                  <div className="flex gap-2">
                    {/* English Button */}
                    <button
                      onClick={() => setLocale('en' as Locale)}
                      className="flex-1 flex items-center justify-center gap-2 p-3 rounded-lg border transition-all"
                      style={{
                        backgroundColor:
                          locale === 'en' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                        borderColor:
                          locale === 'en' ? 'var(--accent)' : 'var(--border-secondary)',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="English"
                    >
                      <Globe size={18} />
                      <span className="text-sm font-medium">English</span>
                    </button>

                    {/* Dutch Button */}
                    <button
                      onClick={() => setLocale('nl' as Locale)}
                      className="flex-1 flex items-center justify-center gap-2 p-3 rounded-lg border transition-all"
                      style={{
                        backgroundColor:
                          locale === 'nl' ? 'var(--bg-tertiary)' : 'var(--bg-secondary)',
                        borderColor:
                          locale === 'nl' ? 'var(--accent)' : 'var(--border-secondary)',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="Nederlands"
                    >
                      <Globe size={18} />
                      <span className="text-sm font-medium">Nederlands</span>
                    </button>
                  </div>
                </div>

                {/* Wake Lock Section */}
                <div>
                  <h3
                    className="text-sm font-medium mb-3"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t.settings.wakeLock}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setWakeLockEnabled(!wakeLockEnabled)}
                    className="w-full flex items-center justify-between p-3 rounded-lg border transition-all"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: wakeLockEnabled ? 'var(--accent)' : 'var(--border-secondary)',
                      color: 'var(--text-primary)',
                    }}
                    aria-label="Toggle wake lock"
                  >
                    <div className="flex items-center gap-3">
                      <Smartphone size={18} />
                      <div className="text-left">
                        <div className="text-sm font-medium">{t.settings.wakeLockDescription}</div>
                      </div>
                    </div>
                    <div
                      className="relative w-12 h-6 rounded-full transition-colors"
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
                    className="text-sm font-medium mb-3"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t?.music?.title || 'Background Music'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setMusicEnabled(!musicEnabled)}
                    className="w-full flex items-center justify-between p-3 rounded-lg border transition-all"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: musicEnabled ? 'var(--accent)' : 'var(--border-secondary)',
                      color: 'var(--text-primary)',
                    }}
                    aria-label="Toggle background music"
                  >
                    <div className="flex items-center gap-3">
                      <Music size={18} />
                      <div className="text-left">
                        <div className="text-sm font-medium">Enable focus music</div>
                      </div>
                    </div>
                    <div
                      className="relative w-12 h-6 rounded-full transition-colors"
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
                      className="text-sm font-medium mb-3"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {t?.pickupDetection?.title || 'Phone Pickup Detection'}
                    </h3>
                    <button
                      type="button"
                      onClick={handlePickupToggle}
                      className="w-full flex items-center justify-between p-3 rounded-lg border transition-all"
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: pickupDetectionEnabled ? 'var(--accent)' : 'var(--border-secondary)',
                        color: 'var(--text-primary)',
                      }}
                      aria-label="Toggle phone pickup detection"
                    >
                      <div className="flex items-center gap-3">
                        <Vibrate size={18} />
                        <div className="text-left">
                          <div className="text-sm font-medium">
                            {t?.pickupDetection?.actionLabel || 'Enable pickup detection'}
                          </div>
                          {deviceMotion.permissionDenied && (
                            <div className="text-xs text-red-400 mt-1">
                              {t?.pickupDetection?.permissionDenied || 'Permission denied'}
                            </div>
                          )}
                        </div>
                      </div>
                      <div
                        className="relative w-12 h-6 rounded-full transition-colors"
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
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
