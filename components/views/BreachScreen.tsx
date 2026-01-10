import React from 'react';
import { useStore } from '../../store';
import { ShieldAlert, AlertTriangle, Shield } from 'lucide-react';
import { motion } from 'framer-motion';
import { HoldButton } from '../ui/HoldButton';
import { getStrictnessConfig, getReturnToNormalEstimate } from '../../lib/strictness';
import { useLocale } from '../../hooks/useLocale';

const BreachScreen: React.FC = () => {
  const { acknowledgeBreach, focusIntegrityLevel, cooldownEndTime } = useStore();
  const { t } = useLocale();

  // Get strictness info
  const strictnessConfig = getStrictnessConfig(focusIntegrityLevel, t);
  const { sessionsToNormal, focusMinutesToNormal } = getReturnToNormalEstimate(focusIntegrityLevel);
  const sessionsLabel = sessionsToNormal === 1 ? t.strictness.session : t.strictness.sessions;
  const hasCooldown = cooldownEndTime && cooldownEndTime > Date.now();

  return (
    <div className="h-full flex flex-col justify-center items-center p-8 max-w-md mx-auto bg-red-950/20 relative overflow-hidden">
      <div className="absolute inset-0 bg-zinc-950 -z-20" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-red-950/40 via-zinc-950/90 to-zinc-950 -z-10" />

      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col items-center text-center space-y-6"
      >
        <div className="relative">
          <div className="absolute inset-0 bg-red-600 blur-2xl opacity-20 animate-pulse-slow"></div>
          <ShieldAlert size={64} className="text-red-600 relative z-10" />
        </div>

        <div>
          <h1 className="text-3xl font-bold text-red-500 tracking-tight mb-2">{t.breachScreen.sessionInterrupted}</h1>
          <p className="text-zinc-400 text-sm leading-relaxed max-w-[280px] mx-auto">
            {t.breachScreen.message}
          </p>
        </div>

        <div className="w-full bg-red-950/30 border border-red-900/50 p-4 rounded-xl flex items-start gap-3 text-left">
          <AlertTriangle className="text-red-500 shrink-0 mt-0.5" size={16} />
          <div className="space-y-1">
            <p className="text-xs font-semibold text-red-400 uppercase tracking-wide">{t.breachScreen.important}</p>
            <p className="text-xs text-red-200/70">
              {t.breachScreen.tip}
            </p>
          </div>
        </div>

        {/* Strictness Update Notification */}
        {focusIntegrityLevel > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="w-full bg-amber-950/30 border border-amber-900/50 p-4 rounded-xl flex items-start gap-3 text-left"
          >
            <Shield className="text-amber-500 shrink-0 mt-0.5" size={16} />
            <div className="space-y-2">
              <p className="text-xs font-semibold text-amber-400 uppercase tracking-wide">
                {t.breachScreen.extraStructureActive}
              </p>
              <p className="text-xs text-amber-200/70 leading-relaxed">
                {strictnessConfig.supportiveMessage}
              </p>
              <div className="text-[10px] text-amber-400/60 space-y-1 font-mono">
                <p>• {t.breachScreen.minFocus}: {strictnessConfig.minFocusMinutes} {t.common.minutes}</p>
                <p>• {t.breachScreen.rewardPercent}: {Math.round(strictnessConfig.rewardRatio * 100)}% {t.breachScreen.ofFocusTime}</p>
                <p>• {t.strictness.backToNormal}: {sessionsToNormal} {sessionsLabel} (~{focusMinutesToNormal} {t.common.minutes})</p>
                {hasCooldown && <p>• {t.dashboard.cooldownPeriod}: {strictnessConfig.cooldownMinutes} {t.common.minutes}</p>}
              </div>
              <p className="text-[10px] text-amber-500/80 mt-2 italic">
                {t.breachScreen.temporaryAdjustments}
              </p>
            </div>
          </motion.div>
        )}

      </motion.div>

      <div className="absolute bottom-8 left-6 right-6">
        <HoldButton
          label={t.breachScreen.returnToDashboard}
          onComplete={acknowledgeBreach}
          className="border-red-900/30 bg-red-950/10 hover:bg-red-900/20"
          duration={2000}
        />
      </div>
    </div>
  );
};

export default BreachScreen;