import React, { useState, useRef, useEffect } from 'react';
import { motion, useMotionValue, useTransform, PanInfo } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { useLocale } from '../../hooks/useLocale';

interface SliderButtonProps {
  onComplete: () => void;
  label: string;
  className?: string;
  disabled?: boolean;
}

export const SliderButton: React.FC<SliderButtonProps> = ({
  onComplete,
  label,
  className = "",
  disabled = false
}) => {
  const { t } = useLocale();
  const [isCompleted, setIsCompleted] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const [maxDrag, setMaxDrag] = useState(0);

  // Calculate max drag distance on mount and resize
  useEffect(() => {
    const updateMaxDrag = () => {
      if (containerRef.current) {
        const containerWidth = containerRef.current.offsetWidth;
        const sliderWidth = 64; // w-16 = 64px
        setMaxDrag(containerWidth - sliderWidth - 8); // -8 for padding
      }
    };

    updateMaxDrag();
    window.addEventListener('resize', updateMaxDrag);
    return () => window.removeEventListener('resize', updateMaxDrag);
  }, []);

  // Transform x position to opacity for label
  const labelOpacity = useTransform(x, [0, maxDrag * 0.5], [1, 0]);
  const progressWidth = useTransform(x, [0, maxDrag], ['0%', '100%']);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (disabled) {
      x.set(0);
      return;
    }

    // Get current x position from motion value
    const currentX = x.get();

    // If dragged past 90% threshold, complete the action
    if (currentX >= maxDrag * 0.9) {
      setIsCompleted(true);
      x.set(maxDrag);
      setTimeout(() => {
        onComplete();
      }, 200);
    } else {
      // Snap back
      x.set(0);
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative select-none touch-none h-16 ${className}`}
    >
      {/* Background container */}
      <div className="relative w-full h-full bg-zinc-900 rounded-2xl border border-zinc-800 overflow-hidden flex items-center justify-center">

        {/* Progress fill */}
        <motion.div
          className="absolute left-0 top-0 bottom-0 bg-zinc-700/30 z-0"
          style={{ width: progressWidth }}
        />

        {/* Label */}
        <motion.div
          className="z-10 text-zinc-300 font-medium tracking-wide pointer-events-none px-20 text-center"
          style={{ opacity: labelOpacity }}
        >
          {label}
        </motion.div>

        {/* Draggable slider */}
        <motion.div
          drag="x"
          dragConstraints={{ left: 0, right: maxDrag }}
          dragElastic={0}
          dragMomentum={false}
          onDragEnd={handleDragEnd}
          style={{ x }}
          className={`absolute left-1 z-20 w-16 h-14 bg-zinc-100 rounded-xl flex items-center justify-center cursor-grab active:cursor-grabbing shadow-lg ${
            disabled ? 'opacity-50 cursor-not-allowed' : ''
          }`}
        >
          {!isCompleted && (
            <motion.div
              animate={{
                x: [0, 6, 0],
              }}
              transition={{
                repeat: Infinity,
                duration: 1.2,
                ease: "easeInOut",
                repeatType: "loop"
              }}
            >
              <ChevronRight className="w-6 h-6 text-zinc-900" strokeWidth={2.5} />
            </motion.div>
          )}
          {isCompleted && (
            <ChevronRight className="w-6 h-6 text-zinc-900" strokeWidth={2.5} />
          )}
        </motion.div>
      </div>
    </div>
  );
};
