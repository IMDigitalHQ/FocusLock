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
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }}
          className="fixed bottom-6 left-4 right-4 z-50 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-[400px]"
        >
          <div className="bg-zinc-900/95 backdrop-blur-md border border-zinc-800 p-4 rounded-2xl shadow-2xl shadow-black/50 flex flex-col gap-3">

            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-100">
                  {isIOS ? <Share size={18} /> : <Download size={18} />}
                </div>
                <div>
                  <h3 className="text-sm font-medium text-zinc-100">{t?.install?.title || 'Install App'}</h3>
                  <p className="text-xs text-zinc-500">{t?.install?.subtitle || 'Enable full focus protection.'}</p>
                </div>
              </div>
              <button
                onClick={handleDismiss}
                className="text-zinc-500 hover:text-zinc-300 transition-colors p-1"
              >
                <X size={16} />
              </button>
            </div>

            {isIOS ? (
              <div className="bg-zinc-950/50 rounded-xl p-3 text-xs text-zinc-400 flex items-center gap-3 border border-zinc-800/50">
                <span className="text-zinc-500"><Smartphone size={14} /></span>
                <span>{t?.install?.iosInstructions || 'Tap'} <span className="text-zinc-200 font-medium">{t?.install?.share || 'Share'}</span> {t?.install?.then || 'then'} <span className="text-zinc-200 font-medium">{t?.install?.addToHomeScreen || 'Add to Home Screen'}</span></span>
              </div>
            ) : (
              <button
                onClick={handleInstallClick}
                className="w-full bg-zinc-100 hover:bg-zinc-200 text-zinc-950 text-xs font-semibold h-9 rounded-lg transition-colors"
              >
                {t?.install?.addToHomeScreen || 'Add to Home Screen'}
              </button>
            )}

          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};