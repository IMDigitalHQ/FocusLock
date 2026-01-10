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
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: -40, opacity: 0 }}
        transition={{ type: 'spring', damping: 24, stiffness: 220 }}
        className="fixed top-0 left-0 right-0 z-50 flex justify-center px-4 pointer-events-none"
        style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 12px)' }}
      >
        <div className="pointer-events-auto w-full max-w-4xl">
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-zinc-950/90 shadow-2xl backdrop-blur-xl">
            <div className="absolute inset-0 opacity-50 bg-[radial-gradient(circle_at_20%_20%,rgba(59,130,246,0.25),transparent_40%),radial-gradient(circle_at_80%_0%,rgba(168,85,247,0.2),transparent_35%)]" />
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-sky-400/80 via-cyan-300/80 to-indigo-400/80" />

            <div className="relative flex flex-col gap-4 p-4 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start gap-3 md:gap-4">
                <div className="mt-0.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-zinc-900/70 ring-1 ring-white/10">
                  <RefreshCw className="h-5 w-5 text-sky-200 animate-spin" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">
                    {t?.update?.label || 'Update beschikbaar'}
                  </p>
                  <p className="text-lg font-semibold leading-tight text-zinc-50">
                    {t?.update?.newVersionAvailable || 'Nieuwe versie klaar om te installeren'}
                  </p>
                  <p className="text-sm text-zinc-400">
                    {t?.update?.updateMessage || 'Werk nu bij om de nieuwste verbeteringen te krijgen.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 md:flex-row md:items-center">
                <Button
                  variant="secondary"
                  onClick={() => setDismissed(true)}
                  className="!h-12 !rounded-2xl !border-zinc-800 !bg-zinc-900/70 !text-zinc-200 hover:!bg-zinc-800"
                >
                  <X className="w-4 h-4" />
                  {t?.update?.later || 'Later'}
                </Button>
                <Button
                  variant="primary"
                  onClick={applyUpdate}
                  className="!h-12 !rounded-2xl !bg-gradient-to-r !from-sky-400 !to-indigo-500 !text-zinc-950 hover:!brightness-110 shadow-lg shadow-sky-500/25"
                >
                  <RefreshCw className="w-4 h-4" />
                  {t?.update?.updateNow || 'Direct updaten'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
