import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, X, Share, Smartphone } from 'lucide-react';
import { useLocale } from '../../hooks/useLocale';

export const InstallPrompt: React.FC = () => {
  const { t } = useLocale();
  const [isVisible, setIsVisible] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    // 1. Check if already dismissed
    const isDismissed = localStorage.getItem('focus-lock-install-dismissed');
    if (isDismissed) return;

    // 2. Check if already running in standalone mode (PWA)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone;
    if (isStandalone) return;

    // 3. Detect iOS
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIosDevice);

    // 4. Handle Android/Desktop "beforeinstallprompt"
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsVisible(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // 5. If iOS and not standalone, show prompt immediately (as no event fires)
    if (isIosDevice) {
      setIsVisible(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleDismiss = () => {
    setIsVisible(false);
    localStorage.setItem('focus-lock-install-dismissed', 'true');
  };

  const handleInstallClick = async () => {
    if (isIOS) {
      // iOS doesn't support programmatic install, so we just let the UI show the instructions
      // We can create a small "shake" effect or highlight, but for now the UI text changes 
      // dynamically in the render to guide them.
      return;
    }

    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
        setIsVisible(false);
      }
    }
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <>
          {/* Bottom Banner (no backdrop) */}
          <motion.div
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
            className="fixed bottom-0 left-0 right-0 z-40 p-4"
            style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom, 1rem))' }}
          >
            <div className="bg-zinc-900/98 backdrop-blur-md border border-zinc-800 p-4 rounded-2xl shadow-2xl shadow-black/50 flex flex-col gap-3 w-full max-w-md mx-auto">

              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 flex-1">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-zinc-700 to-zinc-800 flex items-center justify-center text-zinc-100 flex-shrink-0">
                    {isIOS ? <Share size={18} /> : <Download size={18} />}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-zinc-100">{t?.install?.title || 'Install App'}</h3>
                    <p className="text-xs text-zinc-400">{t?.install?.subtitle || 'Enable full focus protection.'}</p>
                  </div>
                </div>
                <button
                  onClick={handleDismiss}
                  className="text-zinc-500 hover:text-zinc-300 transition-colors p-1 flex-shrink-0"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {isIOS ? (
                <div className="bg-zinc-950/70 rounded-xl p-3 text-xs text-zinc-300 flex items-center gap-2 border border-zinc-800/50">
                  <span className="text-zinc-400 flex-shrink-0"><Smartphone size={14} /></span>
                  <span><span className="text-zinc-200 font-medium">{t?.install?.share || 'Share'}</span> {t?.install?.then || 'then'} <span className="text-zinc-200 font-medium">{t?.install?.addToHomeScreen || 'Add to Home Screen'}</span></span>
                </div>
              ) : (
                <button
                  onClick={handleInstallClick}
                  className="w-full bg-gradient-to-r from-zinc-100 to-zinc-200 hover:from-zinc-200 hover:to-zinc-300 text-zinc-950 text-xs font-semibold h-9 rounded-lg transition-colors active:scale-95"
                >
                  {t?.install?.addToHomeScreen || 'Add to Home Screen'}
                </button>
              )}

            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
