import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, X, Moon, Sun, Globe, Smartphone } from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { useLocale } from '../hooks/useLocale';
import { useStore } from '../store';
import { Locale } from '../types';

export const SettingsMenu: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const { locale, setLocale, t } = useLocale();
  const { wakeLockEnabled, setWakeLockEnabled } = useStore();

  return (
    <>
      {/* Settings Button */}
      <button
        onClick={() => setIsOpen(true)}
        className="fixed top-4 right-4 p-2 rounded-lg transition-colors z-40"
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
              className="fixed inset-0 z-50"
              style={{
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                backdropFilter: 'blur(4px)',
              }}
            />

            {/* Modal */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.2 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-md rounded-xl shadow-2xl z-50 overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-primary)',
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
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
