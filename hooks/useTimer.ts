import { useState, useEffect, useRef } from 'react';

/**
 * Custom hook for managing timers
 * Returns elapsed time in milliseconds
 */
export function useTimer(startTime: number | null, isActive: boolean = true): number {
  const [elapsed, setElapsed] = useState(0);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!startTime || !isActive) {
      setElapsed(0);
      return;
    }

    // Update immediately
    const updateElapsed = () => {
      setElapsed(Date.now() - startTime);
    };

    updateElapsed();

    // Update every second
    intervalRef.current = window.setInterval(updateElapsed, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [startTime, isActive]);

  return elapsed;
}

/**
 * Custom hook for countdown timer
 * Returns remaining time in milliseconds
 */
export function useCountdown(endTime: number | null): number {
  const [remaining, setRemaining] = useState(0);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (!endTime) {
      setRemaining(0);
      return;
    }

    const updateRemaining = () => {
      const now = Date.now();
      const timeLeft = Math.max(0, endTime - now);
      setRemaining(timeLeft);

      // Stop if time is up
      if (timeLeft === 0 && intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };

    updateRemaining();

    intervalRef.current = window.setInterval(updateRemaining, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [endTime]);

  return remaining;
}

