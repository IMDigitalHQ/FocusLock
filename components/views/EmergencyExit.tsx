import React, { useEffect, useState } from 'react';
import { useStore } from '../../store';
import { Button } from '../ui/Button';
import { motion } from 'framer-motion';
import { useLocale } from '../../hooks/useLocale';

const EXIT_DELAY = 10; // Reduced from 60 to 10 for demo sanity, ideally 60.

const EmergencyExit: React.FC = () => {
  const { cancelEmergency, confirmEmergencyExit } = useStore();
  const { t } = useLocale();
  const [countdown, setCountdown] = useState(EXIT_DELAY);
  const [canExit, setCanExit] = useState(false);
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(c => c - 1), 1000);
      return () => clearTimeout(timer);
    } else {
      setCanExit(true);
    }
  }, [countdown]);

  return (
    <div className="h-full flex flex-col justify-center p-8 max-w-md mx-auto bg-zinc-950 text-center relative isolate">
       <div className="absolute inset-0 bg-red-950/10 pointer-events-none animate-pulse-slow" />
       
       <motion.div 
         initial={{ opacity: 0, scale: 0.95 }}
         animate={{ opacity: 1, scale: 1 }}
         className="relative z-10"
       >
         <h2 className="text-red-500 font-medium text-lg mb-2">{t.emergencyExit.title}</h2>
         <p className="text-zinc-500 mb-8 text-sm leading-relaxed">
            {t.emergencyExit.message}
         </p>

         {!canExit ? (
            <div className="mb-10">
                <div className="text-6xl font-mono text-zinc-200 tabular-nums">
                    {countdown}
                </div>
                <div className="text-zinc-600 text-xs uppercase mt-2">{t.emergencyExit.secondsRemaining}</div>
            </div>
         ) : (
             <div className="mb-8 text-left">
                <label className="text-xs text-zinc-500 uppercase font-mono mb-2 block">{t.emergencyExit.reasonLabel}</label>
                <textarea
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-sm text-zinc-200 focus:outline-none focus:border-red-900/50 min-h-[100px]"
                    placeholder={t.emergencyExit.reasonPlaceholder}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                />
             </div>
         )}

         <div className="space-y-3">
             {canExit ? (
                <Button
                    variant="danger"
                    fullWidth
                    onClick={() => confirmEmergencyExit(reason)}
                    disabled={reason.length < 5}
                >
                    {t.emergencyExit.confirmExit}
                </Button>
             ) : (
                 <Button disabled fullWidth variant="secondary" className="opacity-50 cursor-not-allowed">
                     {t.emergencyExit.waitToExit}
                 </Button>
             )}

             <Button variant="ghost" fullWidth onClick={cancelEmergency}>
                 {t.emergencyExit.resumeFocus}
             </Button>
         </div>
       </motion.div>
    </div>
  );
};

export default EmergencyExit;
