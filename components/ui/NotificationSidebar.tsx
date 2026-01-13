/**
 * Notification Sidebar Component
 * Displays system notifications like cooldown and strictness levels
 */

import { motion, AnimatePresence } from 'framer-motion';
import { Timer, Shield, ShieldCheck, ShieldAlert, X, Bell, CheckCheck } from 'lucide-react';
import { useLocale } from '../../hooks/useLocale';
import { useState, useEffect } from 'react';

interface NotificationSidebarProps {
  isInCooldown: boolean;
  cooldownRemaining: number;
  cooldownEndTime: number | null;
  focusIntegrityLevel: number;
  strictnessConfig: {
    levelName: string;
    supportiveMessage: string;
    minFocusMinutes: number;
    rewardRatio: number;
    cooldownMinutes: number;
  };
  sessionsToNormal: number;
  focusMinutesToNormal: number;
  formatCooldownTime: (endTime: number | null) => string;
  // External control props
  isOpen?: boolean;
  onClose?: () => void;
  // Callback to notify parent about notification count changes
  onNotificationCountChange?: (count: number) => void;
}

export function NotificationSidebar({
  isInCooldown,
  cooldownRemaining,
  cooldownEndTime,
  focusIntegrityLevel,
  strictnessConfig,
  sessionsToNormal,
  focusMinutesToNormal,
  formatCooldownTime,
  isOpen: externalIsOpen,
  onClose,
  onNotificationCountChange,
}: NotificationSidebarProps) {
  const { t } = useLocale();
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const [dismissed, setDismissed] = useState<{ cooldown: boolean; strictness: boolean }>({
    cooldown: false,
    strictness: false,
  });

  // Use external control if provided, otherwise use internal state
  const isControlledExternally = externalIsOpen !== undefined;
  const isOpen = isControlledExternally ? externalIsOpen : internalIsOpen;
  const handleClose = isControlledExternally ? onClose : () => setInternalIsOpen(false);
  const handleOpen = () => setInternalIsOpen(true);

  const hasNotifications =
    (isInCooldown && cooldownRemaining > 0 && !dismissed.cooldown) ||
    (focusIntegrityLevel > 0 && !dismissed.strictness);

  const notificationCount =
    (isInCooldown && cooldownRemaining > 0 && !dismissed.cooldown ? 1 : 0) +
    (focusIntegrityLevel > 0 && !dismissed.strictness ? 1 : 0);

  // Notify parent about notification count changes
  useEffect(() => {
    if (onNotificationCountChange) {
      onNotificationCountChange(notificationCount);
    }
  }, [notificationCount, onNotificationCountChange]);

  const handleDismissCooldown = () => {
    setDismissed({ ...dismissed, cooldown: true });
  };

  const handleDismissStrictness = () => {
    setDismissed({ ...dismissed, strictness: true });
  };

  const handleMarkAllAsRead = () => {
    setDismissed({ cooldown: true, strictness: true });
  };

  const sessionsLabel = sessionsToNormal === 1 ? t.strictness.session : t.strictness.sessions;

  // When externally controlled and open, always show the sidebar
  // When internally controlled, require notifications to show
  if (!isControlledExternally && !hasNotifications) {
    return null;
  }

  return (
    <>
      {/* Notification Bell Button - Only show when internally controlled */}
      {!isControlledExternally && (
        <div className="relative">
          <motion.button
            type="button"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            onClick={handleOpen}
            className="w-full h-14 flex items-center justify-center gap-2 bg-zinc-900/50 border-2 border-zinc-800 rounded-2xl shadow-lg hover:bg-zinc-900 hover:border-zinc-700 transition-all"
            aria-label="Open notifications"
          >
            <Bell className="w-5 h-5 text-zinc-400" />
            <span className="text-sm text-zinc-400 font-light">
              {notificationCount} {notificationCount === 1 ? 'notification' : 'notifications'}
            </span>
            {notificationCount > 0 && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="absolute -top-2 -right-2 w-6 h-6 bg-orange-500 text-white text-xs font-bold rounded-full flex items-center justify-center border-2 border-zinc-950"
              >
                {notificationCount}
              </motion.div>
            )}
          </motion.button>
        </div>
      )}

      {/* Sidebar */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleClose}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40"
            />

            {/* Sidebar Panel - Full screen on mobile, sidebar on desktop */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="fixed top-0 right-0 h-full w-full md:max-w-md bg-zinc-950 border-l border-zinc-800 shadow-2xl z-50 overflow-y-auto"
            >
              {/* Header */}
              <div className="sticky top-0 bg-zinc-950 border-b border-zinc-800 px-6 py-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h2 className="text-xl font-light text-zinc-200">{t.notifications?.title || 'Notifications'}</h2>
                    <p className="text-xs text-zinc-600 mt-1">
                      {notificationCount} {notificationCount === 1 ? 'notification' : 'notifications'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-zinc-900 transition-colors"
                    aria-label="Close"
                  >
                    <X className="w-5 h-5 text-zinc-500" />
                  </button>
                </div>
                {/* Mark All as Read Button */}
                {notificationCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllAsRead}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 rounded-xl transition-all text-sm text-zinc-400 hover:text-zinc-300"
                  >
                    <CheckCheck className="w-4 h-4" />
                    <span>{t.notifications?.markAllAsRead || 'Mark All as Read'}</span>
                  </button>
                )}
              </div>

              {/* Notifications List */}
              <div className="p-6 space-y-4">
                {/* Cooldown Notification */}
                {isInCooldown && cooldownRemaining > 0 && !dismissed.cooldown && (
                  <motion.div
                    layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    className="bg-orange-950/20 border border-orange-900/50 rounded-2xl p-4"
                  >
                    <div className="flex items-start gap-3">
                      <Timer size={20} className="text-orange-500 mt-0.5 flex-shrink-0" />
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-2">
                          <h3 className="text-sm font-medium text-orange-400 uppercase tracking-wider">
                            {t.dashboard.cooldownActive}
                          </h3>
                          <button
                            type="button"
                            onClick={handleDismissCooldown}
                            className="text-zinc-600 hover:text-zinc-400 transition-colors"
                            aria-label="Dismiss"
                          >
                            <X size={16} />
                          </button>
                        </div>
                        <p className="text-sm text-orange-500/80 leading-relaxed mb-3">
                          {t.dashboard.cooldownMessage}
                        </p>
                        <div className="bg-orange-950/30 border border-orange-900/30 rounded-xl px-3 py-2">
                          <p className="text-xs text-orange-400 font-mono">
                            {formatCooldownTime(cooldownEndTime)} {t.dashboard.cooldownRemaining}
                          </p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* Strictness Level Notification */}
                {focusIntegrityLevel > 0 && !dismissed.strictness && (
                  <motion.div
                    layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-4"
                  >
                    <div className="flex items-start gap-3">
                      {focusIntegrityLevel === 1 && <Shield size={20} className="text-amber-500 mt-0.5 flex-shrink-0" />}
                      {focusIntegrityLevel === 2 && <ShieldCheck size={20} className="text-orange-500 mt-0.5 flex-shrink-0" />}
                      {focusIntegrityLevel === 3 && <ShieldAlert size={20} className="text-red-500 mt-0.5 flex-shrink-0" />}
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-2">
                          <h3 className="text-sm font-medium text-zinc-200 uppercase tracking-wider">
                            {strictnessConfig.levelName}
                          </h3>
                          <button
                            type="button"
                            onClick={handleDismissStrictness}
                            className="text-zinc-600 hover:text-zinc-400 transition-colors"
                            aria-label="Dismiss"
                          >
                            <X size={16} />
                          </button>
                        </div>
                        <p className="text-sm text-zinc-400 leading-relaxed mb-3">
                          {strictnessConfig.supportiveMessage}
                        </p>
                        <div className="space-y-2 bg-zinc-900/50 border border-zinc-800/50 rounded-xl p-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-zinc-500">{t.strictness.minFocus}</span>
                            <span className="text-zinc-300 font-mono">{strictnessConfig.minFocusMinutes} min</span>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-zinc-500">{t.strictness.reward}</span>
                            <span className="text-zinc-300 font-mono">{Math.round(strictnessConfig.rewardRatio * 100)}%</span>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-zinc-500">{t.strictness.backToNormal}</span>
                            <span className="text-zinc-300 font-mono">
                              {sessionsToNormal} {sessionsLabel} (~{focusMinutesToNormal} {t.common.minutes})
                            </span>
                          </div>
                          {strictnessConfig.cooldownMinutes > 0 && (
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-zinc-500">{t.dashboard.cooldownPeriod}</span>
                              <span className="text-zinc-300 font-mono">{strictnessConfig.cooldownMinutes} {t.dashboard.minutes}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* Empty State (when all dismissed) */}
                {notificationCount === 0 && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-center py-12"
                  >
                    <Bell className="w-12 h-12 text-zinc-800 mx-auto mb-3" />
                    <p className="text-zinc-600 text-sm">{t.notifications?.noNotifications || 'No active notifications'}</p>
                  </motion.div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
