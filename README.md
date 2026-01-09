# Focus Lock

> **Discipline by design.** A premium Progressive Web App for deep, focused work.

Focus Lock is a technically robust PWA that helps users achieve deep focus by actively limiting distractions. Built with modern web technologies and psychologically-informed design principles.

## Key Features

### Core Functionality
- **Non-Interruptible Focus Lock** - Once activated, focus mode cannot be easily disabled
- **Task-Based Unlocking** - Only completing tasks grants temporary freedom
- **Intelligent Reward System** - 30% break time after 15+ minute sessions (max 20 minutes)
- **Persistent State** - Focus lock survives app restarts, refreshes, and tab switches
- **Offline-First** - Works completely offline with service worker caching

### Anti-Abuse Systems
- **Integrity Monitoring** - Detects and responds to bypass attempts
- **Tab Visibility Detection** - Triggers emergency mode when switching apps
- **Keyboard Shortcut Prevention** - Blocks common escape routes (Cmd+W, Cmd+R, etc.)
- **Breach Detection** - Tracks and logs focus violations
- **No Simple Exits** - 60-second hold button with confirmation required

### Premium UX
- **Minimalist Design** - Apple/Nothing-inspired aesthetics
- **Subtle Animations** - Framer Motion-powered micro-interactions
- **Fullscreen PWA** - No browser UI when installed
- **Dark Mode Only** - High-contrast, eye-friendly interface
- **Responsive** - Optimized for mobile-first usage

### Data & Insights
- **IndexedDB Persistence** - Robust local data storage
- **Session Tracking** - Detailed focus session history
- **Statistics Dashboard** - Track streaks, total time, and task completion
- **Visual Analytics** - 7-day activity chart
- **Privacy-First** - All data stored locally, no external tracking

## Tech Stack

### Frontend
- **React 19** - Latest stable release with concurrent features
- **TypeScript** - Full type safety throughout
- **Zustand** - Lightweight state management with persistence
- **Framer Motion** - Smooth, performant animations
- **Lucide React** - Consistent icon system

### Data Layer
- **IndexedDB** - Primary data storage for tasks and sessions
- **LocalStorage** - Fast sync layer for app state
- **Dual Persistence** - Redundant storage for reliability

### PWA
- **Service Worker** - Offline-first caching strategy
- **Web App Manifest** - Native-like installation
- **Persistent Storage API** - Prevents browser from clearing data

### Build & Development
- **Vite** - Lightning-fast dev server and build tool
- **TypeScript Compiler** - Strict type checking
- **Terser** - Production minification and optimization

## Architecture

```
src/
├── components/
│   ├── ui/           # Reusable UI components
│   └── views/        # Screen components
├── hooks/            # Custom React hooks
├── lib/              # Core utilities
│   ├── db.ts         # IndexedDB service
│   ├── integrity.ts  # Anti-abuse monitoring
│   └── pwa.ts        # Service worker management
├── store.ts          # Zustand state management
├── types.ts          # TypeScript definitions
└── App.tsx           # Root component

public/
└── service-worker.js # PWA service worker
```

## Getting Started

### Installation

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

### Development

```bash
# Type checking
npm run type-check

# Run linter (if configured)
npm run lint
```

## Usage Guide

### Starting a Focus Session

1. **Add Tasks** - Create tasks with estimated durations
2. **Initiate Lock** - Press "Initiate Lock" to begin
3. **Complete Tasks** - Mark tasks complete with hold-to-confirm
4. **Earn Breaks** - Focus for 15+ minutes to earn 30% break time
5. **Auto Re-lock** - App automatically locks again after break

### Reward System

- **Minimum Session:** 15 minutes required for break
- **Reward Ratio:** 30% of focus time
- **Maximum Break:** 20 minutes cap
- **Example:** 30 min focus = 9 min break

### Emergency Exit

If you absolutely must exit:

1. Press "Emergency Stop"
2. Wait 60 seconds (reflection time)
3. Provide exit reason
4. Confirm exit

**Note:** Emergency exits are logged and visible in breach screen.

## Configuration

### Focus Parameters

Edit `store.ts` to customize:

```typescript
const MIN_FOCUS_FOR_REWARD_MS = 15 * 60 * 1000; // 15 minutes
const REWARD_RATIO = 0.3; // 30%
const MAX_REWARD_MS = 20 * 60 * 1000; // 20 minutes
```

### Integrity Monitoring

Customize in `lib/integrity.ts`:
- Enable/disable specific monitors
- Adjust sensitivity thresholds
- Configure breach responses

## Performance

### Lighthouse Scores (Target)
- Performance: 95+
- Accessibility: 90+
- Best Practices: 95+
- SEO: 90+
- PWA: 100

### Optimizations
- Code splitting by vendor, state, animations
- Tree shaking for minimal bundle size
- Service worker caching for instant loads
- IndexedDB for efficient data access

## Browser Support

- **Chrome/Edge:** 90+ ✅
- **Safari:** 14+ ✅
- **Firefox:** 88+ ✅
- **Mobile:** iOS 14+, Android 8+ ✅

## Security & Privacy

- **No External Requests** - All data stays local
- **No Analytics** - Zero tracking or telemetry
- **No Accounts** - No sign-up required
- **Data Ownership** - You control all data

## Troubleshooting

### Service Worker Issues

```javascript
// Clear all service workers (dev console)
navigator.serviceWorker.getRegistrations()
  .then(regs => regs.forEach(reg => reg.unregister()));

// Clear all caches
caches.keys().then(keys => keys.forEach(key => caches.delete(key)));
```

### Reset All Data

```javascript
// Clear IndexedDB
indexedDB.deleteDatabase('focus-lock-db');

// Clear localStorage
localStorage.removeItem('focus-lock-storage');
```

## Roadmap

- [ ] Custom icons and app icon generator
- [ ] Sound effects and haptic feedback
- [ ] Pomodoro mode integration
- [ ] Export/import session data
- [ ] Dark theme customization
- [ ] Website blocker integration (browser extension)

## Contributing

This is a personal productivity tool. Feel free to fork and customize for your needs.

## License

MIT License - see LICENSE file for details

## Acknowledgments

Built with inspiration from:
- Cal Newport's "Deep Work"
- Apple's Human Interface Guidelines
- Nothing Phone design philosophy
- Forest app's focus methodology

---

**Built with discipline. Use with intention.**
