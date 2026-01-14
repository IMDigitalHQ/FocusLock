import React from 'react';

/**
 * SEO Header Component
 * Renders semantic HTML for search engine optimization
 * Completely hidden visually but important for Google indexing
 */
export const SEOHeader: React.FC = () => {
  return (
    <div style={{ display: 'none' }}>
      {/* Main H1 for SEO - completely hidden but important for search engines */}
      <h1>Focus Lock - Deep Work Focus Timer | Premium Productivity App</h1>
      
      {/* Secondary semantic content for better SERP understanding */}
      <p>
        Achieve deep focus with Focus Lock. No distractions, no escape. Science-based focus timer 
        that helps you get real work done. Free Progressive Web App for maximum productivity.
      </p>

      {/* Structured keywords as semantic content */}
      <p>
        Focus app, focus timer, pomodoro timer, deep work app, productivity app, 
        concentration timer, block distractions, time management, work focus, 
        study timer, productivity tool, focus session, distraction blocker
      </p>
    </div>
  );
};
