import React, { useEffect } from 'react';
import { useStore } from '../store';
import { AppMode } from '../types';
import Dashboard from './views/Dashboard';
import LockScreen from './views/LockScreen';
import EmergencyExit from './views/EmergencyExit';
import UnlockScreen from './views/UnlockScreen';
import BreachScreen from './views/BreachScreen';
import { AnimatePresence, motion } from 'framer-motion';

export const FocusGuard: React.FC = () => {
  const { mode, checkUnlockStatus } = useStore();

  useEffect(() => {
    // Ticker for checking unlock expiration
    const interval = setInterval(() => {
      checkUnlockStatus();
    }, 1000);
    return () => clearInterval(interval);
  }, [checkUnlockStatus]);

  const renderView = () => {
    switch (mode) {
      case AppMode.LOCKED:
        return <LockScreen key="lock" />;
      case AppMode.EMERGENCY:
        return <EmergencyExit key="emergency" />;
      case AppMode.UNLOCKED:
        return <UnlockScreen key="unlock" />;
      case AppMode.BREACHED:
        return <BreachScreen key="breach" />;
      case AppMode.IDLE:
      default:
        return <Dashboard key="dashboard" />;
    }
  };

  return (
    <div
      className="h-screen w-full overflow-hidden flex flex-col transition-colors duration-300"
      style={{
        backgroundColor: 'var(--bg-primary)',
        color: 'var(--text-primary)',
      }}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={mode}
          initial={{ opacity: 0, scale: 0.98, filter: 'blur(4px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, scale: 1.02, filter: 'blur(4px)' }}
          transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
          className="h-full w-full"
        >
          {renderView()}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
