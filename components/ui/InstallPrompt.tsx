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
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40"
            onClick={handleDismiss}
          />
          
          {/* Centered Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
            className="fixed inset-0 flex items-center justify-center z-50 p-4"
          >
            <div className="bg-zinc-900/98 backdrop-blur-md border border-zinc-800 p-5 rounded-2xl shadow-2xl shadow-black/50 flex flex-col gap-4 w-full max-w-sm">

              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 flex-1">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-zinc-700 to-zinc-800 flex items-center justify-center text-zinc-100 flex-shrink-0">
                    {isIOS ? <Share size={20} /> : <Download size={20} />}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-zinc-100">{t?.install?.title || 'Install App'}</h3>
                    <p className="text-sm text-zinc-400">{t?.install?.subtitle || 'Enable full focus protection.'}</p>
                  </div>
                </div>
                <button
                  onClick={handleDismiss}
                  className="text-zinc-500 hover:text-zinc-300 transition-colors p-1 flex-shrink-0"
                  aria-label="Close"
                >
                  <X size={20} />
                </button>
              </div>

              {isIOS ? (
                <div className="bg-zinc-950/70 rounded-xl p-4 text-sm text-zinc-300 flex flex-col gap-3 border border-zinc-800/50">
                  <div className="flex items-start gap-3">
                    <span className="text-zinc-400 flex-shrink-0"><Smartphone size={16} /></span>
                    <span><span className="text-zinc-200 font-medium">{t?.install?.share || 'Share'}</span> {t?.install?.then || 'then'} <span className="text-zinc-200 font-medium">{t?.install?.addToHomeScreen || 'Add to Home Screen'}</span></span>
                  </div>
                </div>
              ) : (
                <button
                  onClick={handleInstallClick}
                  className="w-full bg-gradient-to-r from-zinc-100 to-zinc-200 hover:from-zinc-200 hover:to-zinc-300 text-zinc-950 text-sm font-semibold h-10 rounded-lg transition-colors active:scale-95"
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