/**
 * Updated Notification Component
 * Shows after app has been updated to inform user
 */

import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, X } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useUpdateDetector } from '../../hooks/useUpdateDetector';
import { APP_VERSION } from '../../lib/version';
import { useLocale } from '../../hooks/useLocale';

export function UpdatedNotification() {
  const { t } = useLocale();
  const { hasJustUpdated } = useUpdateDetector();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (hasJustUpdated) {
      setVisible(true);

      // Auto-dismiss after 8 seconds
      const timer = setTimeout(() => {
        setVisible(false);
      }, 8000);

      return () => clearTimeout(timer);
    }
  }, [hasJustUpdated]);

  if (!visible) {
    return null;
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ x: 400, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 400, opacity: 0 }}
        transition={{ type: 'spring', damping: 20, stiffness: 150 }}
        className="fixed bottom-6 right-6 z-50 max-w-md"
      >
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl p-4">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0">
              <CheckCircle className="w-6 h-6 text-green-500" />
            </div>

            <div className="flex-1 min-w-0">
              <h3 className="text-zinc-50 font-medium mb-1">
                {t?.update?.updatedTo || 'Updated to'} v{APP_VERSION}
              </h3>
              <p className="text-zinc-400 text-sm">
                {t?.update?.updatedMessage || 'Focus Lock has been updated with new features and improvements.'}
              </p>
            </div>

            <button
              onClick={() => setVisible(false)}
              className="flex-shrink-0 text-zinc-500 hover:text-zinc-300 transition-colors"
              aria-label={t?.update?.dismiss || 'Dismiss'}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

