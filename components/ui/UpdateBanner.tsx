/**
 * Update Banner Component
 * Displays when a new version is available
 */

import { motion, AnimatePresence } from 'framer-motion';
import { RefreshCw, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from './Button';
import { useUpdateDetector } from '../../hooks/useUpdateDetector';
import { useLocale } from '../../hooks/useLocale';

export function UpdateBanner() {
  const { t } = useLocale();
  const { updateAvailable, applyUpdate } = useUpdateDetector();
  const [dismissed, setDismissed] = useState(false);

  if (!updateAvailable || dismissed) {
    return null;
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -100, opacity: 0 }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="fixed top-0 left-0 right-0 z-50 bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg"
      >
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <RefreshCw className="w-5 h-5 animate-spin" />
            <div>
              <p className="font-medium">{t?.update?.newVersionAvailable || 'New version available!'}</p>
              <p className="text-sm text-blue-100">{t?.update?.updateMessage || 'Update now to get the latest features and improvements'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => setDismissed(true)}
              className="!bg-white/10 !text-white hover:!bg-white/20 !border-white/20"
            >
              <X className="w-4 h-4 mr-2" />
              {t?.update?.later || 'Later'}
            </Button>
            <Button
              variant="primary"
              onClick={applyUpdate}
              className="!bg-white !text-blue-600 hover:!bg-blue-50"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              {t?.update?.updateNow || 'Update Now'}
            </Button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
