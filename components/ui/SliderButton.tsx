import React, { useRef, useState, useCallback } from 'react';
import { ChevronRight } from 'lucide-react';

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
  const containerRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragX, setDragX] = useState(0);
  const startXRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  const handleStart = useCallback((clientX: number) => {
    if (disabled || !sliderRef.current) return;
    setIsDragging(true);
    startXRef.current = clientX - dragX;
  }, [disabled, dragX]);

  const handleMove = useCallback((clientX: number) => {
    if (!isDragging || !containerRef.current || !sliderRef.current) return;

    // Cancel any pending animation frame
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
    }

    // Schedule update on next frame for smooth 60fps animation
    rafRef.current = requestAnimationFrame(() => {
      const maxDrag = containerRef.current!.offsetWidth - 64 - 8;
      const newX = Math.max(0, Math.min(clientX - startXRef.current, maxDrag));
      setDragX(newX);
    });
  }, [isDragging]);

  const handleEnd = useCallback(() => {
    if (!isDragging || !containerRef.current) return;

    // Cancel any pending animation frame
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    setIsDragging(false);

    const maxDrag = containerRef.current.offsetWidth - 64 - 8;

    if (dragX >= maxDrag * 0.9) {
      // Complete
      setDragX(maxDrag);
      setTimeout(() => {
        onComplete();
      }, 200);
    } else {
      // Snap back
      setDragX(0);
    }
  }, [isDragging, dragX, onComplete]);

  // Mouse events
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    handleStart(e.clientX);
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    handleMove(e.clientX);
  }, [handleMove]);

  const handleMouseUp = useCallback(() => {
    handleEnd();
  }, [handleEnd]);

  // Touch events
  const handleTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    handleStart(e.touches[0].clientX);
  };

  const handleTouchMove = useCallback((e: TouchEvent) => {
    e.preventDefault();
    handleMove(e.touches[0].clientX);
  }, [handleMove]);

  const handleTouchEnd = useCallback((e: TouchEvent) => {
    e.preventDefault();
    handleEnd();
  }, [handleEnd]);

  // Add/remove global event listeners when dragging
  React.useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.addEventListener('touchmove', handleTouchMove, { passive: false });
      document.addEventListener('touchend', handleTouchEnd);

      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
        document.removeEventListener('touchmove', handleTouchMove);
        document.removeEventListener('touchend', handleTouchEnd);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp, handleTouchMove, handleTouchEnd]);

  const maxDrag = containerRef.current ? containerRef.current.offsetWidth - 64 - 8 : 300;
  const progressPercent = (dragX / maxDrag) * 100;
  const labelOpacity = Math.max(0, 1 - (dragX / (maxDrag * 0.5)));

  return (
    <div
      ref={containerRef}
      className={`relative h-16 select-none ${className}`}
    >
      {/* Background container */}
      <div className="relative w-full h-full bg-zinc-900 rounded-2xl border border-zinc-800 overflow-hidden flex items-center justify-center">

        {/* Progress fill */}
        <div
          className="absolute left-0 top-0 bottom-0 bg-zinc-700/30 z-0 pointer-events-none transition-all"
          style={{ width: `${Math.min(progressPercent, 100)}%` }}
        />

        {/* Label */}
        <div
          className="z-10 text-zinc-300 font-medium tracking-wide pointer-events-none select-none transition-opacity"
          style={{ opacity: labelOpacity }}
        >
          {label}
        </div>

        {/* Draggable slider */}
        <div
          ref={sliderRef}
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
          className={`absolute left-1 z-20 w-16 h-14 bg-zinc-100 rounded-xl flex items-center justify-center shadow-lg select-none ${
            disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'
          }`}
          style={{
            transform: `translateX(${dragX}px)`,
            transition: isDragging ? 'none' : 'transform 300ms ease-out',
            willChange: isDragging ? 'transform' : 'auto',
            touchAction: 'none',
          }}
        >
          <ChevronRight className="w-6 h-6 text-zinc-900 pointer-events-none" strokeWidth={2.5} />
        </div>
      </div>
    </div>
  );
};

