import React, { useEffect } from 'react';
import { FocusGuard } from './components/FocusGuard';
import { SEOHeader } from './components/SEOHeader';
import { useStore } from './store';
import { useTheme } from './hooks/useTheme';
import { initializeIntegrityMonitoring } from './lib/integrity';
import { UpdateBanner } from './components/ui/UpdateBanner';
import { UpdatedNotification } from './components/ui/UpdatedNotification';
import { ThoughtReviewModal } from './components/ui/ThoughtReviewModal';

/**
 * Global event handlers and integrity monitoring
 */
const GlobalEvents: React.FC = () => {
    const { breachSession, initialize } = useStore();
  const { resolvedTheme } = useTheme();

    useEffect(() => {
        // 1. Run initialization check (detect if app was killed while locked)
        initialize();

        // 2. Prevent scroll on body to stop rubber-banding
        document.body.style.overflow = 'hidden';

        // 3. Initialize theme
        document.documentElement.setAttribute('data-theme', resolvedTheme);

        // 4. Initialize comprehensive integrity monitoring
        const cleanup = initializeIntegrityMonitoring(
            () => useStore.getState().mode,
            breachSession,
            () => {
                // Could add additional warning UI here
            }
        );

        return () => {
            cleanup();
            document.body.style.overflow = '';
        };
    }, [breachSession, initialize, resolvedTheme]);

    return null;
}

const App: React.FC = () => {
  const { showThoughtReview, sessionThoughtsToReview, dismissThoughtReview } = useStore();

  // Debug: log when state changes
  useEffect(() => {
    console.log('ThoughtReview State:', { showThoughtReview, thoughtsCount: sessionThoughtsToReview.length });
  }, [showThoughtReview, sessionThoughtsToReview]);

  return (
    <>
      <SEOHeader />
      <GlobalEvents />
      <UpdateBanner />
      <UpdatedNotification />
      <ThoughtReviewModal
        isOpen={showThoughtReview}
        onClose={dismissThoughtReview}
        thoughts={sessionThoughtsToReview}
      />
      <FocusGuard />
    </>
  );
};

export default App;