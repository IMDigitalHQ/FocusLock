import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

interface HoldButtonProps {
  onComplete: () => void;
  label: string;
  duration?: number; // ms
  className?: string;
  disabled?: boolean;
}

export const HoldButton: React.FC<HoldButtonProps> = ({ 
  onComplete, 
  label, 
  duration = 1500,
  className = "",
  disabled = false
}) => {
  const [isHolding, setIsHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const startTimeRef = useRef<number | null>(null);
  const requestRef = useRef<number | null>(null);

  const animate = (time: number) => {
    if (!startTimeRef.current) startTimeRef.current = time;
    const elapsed = time - startTimeRef.current;
    const newProgress = Math.min((elapsed / duration) * 100, 100);
    
    setProgress(newProgress);

    if (elapsed < duration) {
      requestRef.current = requestAnimationFrame(animate);
    } else {
      setIsHolding(false);
      setProgress(0);
      onComplete();
    }
  };

  const startHold = () => {
    if (disabled) return;
    if (isHolding) return; // avoid double-start (e.g., touch + mouse)
    setIsHolding(true);
    requestRef.current = requestAnimationFrame(animate);
  };

  const endHold = () => {
    setIsHolding(false);
    setProgress(0);
    startTimeRef.current = null;
    if (requestRef.current) {
      cancelAnimationFrame(requestRef.current);
    }
  };

  return (
    <div className={`relative select-none touch-none rounded-2xl ${className}`}>
      <button
        onMouseDown={startHold}
        onMouseUp={endHold}
        onMouseLeave={endHold}
        onTouchStart={startHold}
        onTouchEnd={endHold}
        disabled={disabled}
        className="relative w-full h-16 bg-zinc-900 rounded-2xl border border-zinc-800 overflow-hidden flex items-center justify-center group disabled:opacity-50"
      >
        <div className="z-10 text-zinc-300 font-medium tracking-wide group-active:scale-95 transition-transform duration-200">
          {isHolding ? "Keep holding..." : label}
        </div>
        
        {/* Progress Fill */}
        <motion.div 
          className="absolute left-0 top-0 bottom-0 bg-zinc-100 z-0"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ ease: "linear", duration: 0 }}
        />
        
        {/* Helper text if not holding */}
        {!isHolding && !disabled && (
            <div className="absolute bottom-1 text-[10px] text-zinc-600 uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">
                Hold to confirm
            </div>
        )}
      </button>
    </div>
  );
};