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
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -20, opacity: 0 }}
        transition={{ duration: 0.3, ease: 'easeOut' }}
        className="fixed top-0 left-0 right-0 z-40 flex justify-center px-4 pointer-events-none"
        style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)' }}
      >
        <div className="pointer-events-auto w-full max-w-2xl">
          <div className="relative bg-zinc-800 border border-zinc-700 rounded-2xl p-3 sm:p-4 shadow-lg">
            <div className="flex flex-col sm:flex-row items-start gap-3">
              {/* Icon - hidden on mobile */}
              <div className="hidden sm:flex flex-shrink-0 mt-0.5">
                <div className="w-8 h-8 rounded-full bg-zinc-700 flex items-center justify-center">
                  <RefreshCw className="w-4 h-4 text-zinc-400" />
                </div>
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0 space-y-1">
                <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                  {t?.update?.label || 'Update beschikbaar'}
                </p>
                <p className="text-xs sm:text-sm text-zinc-300">
                  {t?.update?.updateMessage || 'Werk nu bij om de nieuwste verbeteringen te krijgen.'}
                </p>
              </div>

              {/* Actions */}
              <div className="flex-shrink-0 flex items-center gap-2 w-full sm:w-auto">
                <button
                  onClick={() => setDismissed(true)}
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-zinc-700 transition-colors duration-200"
                  aria-label={t?.update?.later || 'Later'}
                >
                  <X className="w-4 h-4 text-zinc-500" />
                </button>
                <Button
                  variant="primary"
                  onClick={applyUpdate}
                  className="!h-8 sm:!h-9 !px-3 sm:!px-4 !rounded-xl !text-xs sm:!text-sm flex-1 sm:flex-initial"
                >
                  {t?.update?.updateNow || 'Updaten'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

