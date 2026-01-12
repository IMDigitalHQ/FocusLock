/**
 * CoachMessage Component
 * Displays a single, calm coaching message with typewriter effect
 * Auto-dismisses after message is fully typed + 3 seconds
 */

import React, { useEffect, useState, useRef } from 'react';
import { useStore } from '../../store';

export const CoachMessage: React.FC = () => {
  const { currentCoachMessage, dismissCoachMessage } = useStore();
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [displayedText, setDisplayedText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const typewriterRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (currentCoachMessage) {
      // Reset and start typing
      setVisible(true);
      setExiting(false);
      setDisplayedText('');
      setIsTyping(true);

      // Typewriter effect
      let charIndex = 0;
      const typeSpeed = 40; // ms per character

      const typeNextChar = () => {
        if (charIndex < currentCoachMessage.length) {
          setDisplayedText(currentCoachMessage.slice(0, charIndex + 1));
          charIndex++;
          typewriterRef.current = setTimeout(typeNextChar, typeSpeed);
        } else {
          setIsTyping(false);
          // Auto-dismiss 4 seconds after typing completes
          typewriterRef.current = setTimeout(() => {
            handleDismiss();
          }, 4000);
        }
      };

      // Small delay before starting to type
      typewriterRef.current = setTimeout(typeNextChar, 300);

      return () => {
        if (typewriterRef.current) {
          clearTimeout(typewriterRef.current);
        }
      };
    }
  }, [currentCoachMessage]);

  const handleDismiss = () => {
    if (typewriterRef.current) {
      clearTimeout(typewriterRef.current);
    }
    setExiting(true);
    setTimeout(() => {
      setVisible(false);
      setDisplayedText('');
      dismissCoachMessage();
    }, 300);
  };

  if (!currentCoachMessage || !visible) {
    return null;
  }

  return (
    <div
      className={`coach-message ${exiting ? 'coach-message-exit' : 'coach-message-enter'}`}
      onClick={handleDismiss}
      role="status"
      aria-live="polite"
    >
      <p className="coach-message-text">
        {displayedText}
        {isTyping && <span className="coach-cursor">|</span>}
      </p>
    </div>
  );
};

export default CoachMessage;
