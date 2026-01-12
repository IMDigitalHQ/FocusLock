# Focus Lock - Claude Project Documentation

## Project Overview

**Focus Lock** is a premium Progressive Web App designed to help users achieve deep focus by actively limiting distractions. The app implements psychological principles of focused work combined with technical measures to prevent users from easily bypassing the focus session.

## Core Concept

The fundamental idea is **disciplined accountability through friction**:
- Once a focus session starts, the user **cannot easily escape**
- Only **completing tasks** unlocks temporary freedom
- The app **survives** refreshes, tab closures, and attempts to circumvent it
- **No shortcuts, no backdoors** - the user must engage with the focus protocol

## Architecture & Technical Implementation

### State Management (Zustand)

The app uses **Zustand** with **localStorage persistence** for synchronous state and **IndexedDB** for robust data storage:

```typescript
// Core state structure
{
  mode: AppMode,              // IDLE | LOCKED | UNLOCKED | EMERGENCY | BREACHED
  tasks: Task[],              // User's task queue
  sessions: FocusSession[],   // Historical focus sessions
  currentSessionId: string | null,
  unlockEndTime: number | null,
  lastFocusDuration: number | null
}
```

### Data Persistence Strategy

**Dual-Layer Persistence:**
1. **LocalStorage** (via Zustand persist) - Fast, synchronous state
2. **IndexedDB** - Robust, structured data storage

This redundancy ensures:
- Fast reads/writes during active use
- Data survives browser clearing localStorage
- Can recover from corruption

### Anti-Abuse / Integrity System

Located in `lib/integrity.ts`, implements multiple monitoring layers:

1. **Visibility Monitoring** - Detects tab switching
2. **Unload Prevention** - Adds friction to closing the tab
3. **Keyboard Shortcut Blocking** - Prevents Cmd+W, Cmd+R, F5, etc.
4. **Context Menu Disabling** - Blocks right-click menu
5. **Developer Tools Detection** - Monitors for DevTools opening

All monitors feed into the `enterEmergency()` action, triggering the emergency exit flow.

### Focus Lock Lifecycle

```
IDLE → User adds tasks → Presses "Initiate Lock"
  ↓
LOCKED → User works on tasks → Completes task
  ↓
  ├─→ < 15min session → Stay LOCKED (new session)
  └─→ ≥ 15min session → UNLOCKED (break earned)
       ↓
       Break timer expires → Auto-lock → LOCKED again
```

**Key mechanic:** Completing a task under 15 minutes does NOT unlock the app. It simply starts a new session. This prevents "gaming" the system with quick fake tasks.

### Reward System Math

```typescript
MIN_FOCUS_FOR_REWARD_MS = 15 * 60 * 1000  // 15 minutes
REWARD_RATIO = 0.3                         // 30%
MAX_REWARD_MS = 20 * 60 * 1000            // 20 minutes max

// Example calculations:
// 10 min focus → 0 min break (no reward)
// 15 min focus → 4.5 min break
// 30 min focus → 9 min break
// 60 min focus → 18 min break
// 90 min focus → 20 min break (capped)
```

### Breach Detection System

The app detects "breaches" when:
- App loads with state = LOCKED/EMERGENCY
- Indicates user force-closed the app or killed the tab

**Response:**
- Set mode to `BREACHED`
- Show shame/acknowledgment screen
- Do NOT save incomplete session data
- User must acknowledge before returning to IDLE

This creates accountability for attempting to bypass the lock.

## Component Structure

### Views (Screens)

1. **Dashboard** (`components/views/Dashboard.tsx`)
   - Task management interface
   - Add/delete tasks
   - Initiate focus sessions
   - Access to Insights

2. **LockScreen** (`components/views/LockScreen.tsx`)
   - Active focus session display
   - Live timer (MM:SS)
   - Visual timeline with markers (15min threshold, task goal)
   - Task completion button (hold-to-confirm)
   - Emergency exit option

3. **UnlockScreen** (`components/views/UnlockScreen.tsx`)
   - Break/reward interface
   - Countdown timer
   - Re-lock warnings
   - Manual extension options

4. **EmergencyExit** (`components/views/EmergencyExit.tsx`)
   - 60-second hold-to-confirm
   - Reflection prompt
   - Final confirmation

5. **BreachScreen** (`components/views/BreachScreen.tsx`)
   - Shame/accountability message
   - Forces user to acknowledge breach
   - Resets state cleanly

6. **InsightsScreen** (`components/views/InsightsScreen.tsx`)
   - Statistics dashboard
   - Streak tracking
   - 7-day activity chart
   - Session averages

### UI Components

1. **Button** (`components/ui/Button.tsx`)
   - Primary/secondary variants
   - Consistent styling
   - Accessible states

2. **SliderButton** (`components/ui/SliderButton.tsx`)
   - Slide-to-confirm interactions
   - Animated chevron indicator
   - Progress fill animation
   - Prevents accidental actions
   - More intuitive than hold-to-confirm

3. **InstallPrompt** (`components/ui/InstallPrompt.tsx`)
   - PWA install banner
   - Uses `beforeinstallprompt` event

## Custom Hooks

### `useTimer` (hooks/useTimer.ts)
- Elapsed time tracking
- Countdown timers
- Auto-updating every second

### `usePWA` (hooks/usePWA.ts)
- PWA installation state
- Standalone mode detection
- Install prompt handling

### `useFormat` (hooks/useFormat.ts)
- Time formatting utilities
- Relative time strings
- Duration helpers

## PWA Implementation

### Service Worker Strategy

Located in `public/service-worker.js`:

**Caching Strategies:**
1. **Network-first** for HTML (always fresh)
2. **Cache-first** for fonts and images (static assets)
3. **Stale-while-revalidate** for JS/CSS (balance speed/freshness)

**Features:**
- Offline-first architecture
- Background sync support (placeholder)
- Version-based cache invalidation
- Install/activate lifecycle hooks

### Manifest Configuration

Enhanced manifest includes:
- App name, description, icons
- Standalone display mode
- Portrait orientation lock
- Shortcut to start focus session
- Maskable icons for adaptive icon support

## Design System

### Color Palette

```css
Background: #09090b (zinc-950)
Surfaces: #18181b (zinc-900)
Borders: #27272a (zinc-800)
Text Primary: #fafafa (zinc-50)
Text Secondary: #71717a (zinc-500)
Accents: #52525b (zinc-600)
```

### Typography

- **Primary Font:** Inter (sans-serif)
- **Mono Font:** JetBrains Mono
- **Scale:** Large, spacious headings with minimal body text
- **Weight:** Light (300) for headings, Regular (400) for body

### Animation Principles

1. **Subtle, not flashy** - ease curves, long durations (400-600ms)
2. **Purposeful** - every animation serves a function
3. **Respectful** - honors `prefers-reduced-motion`
4. **Framer Motion** - for complex transitions between states

### UI Patterns

- **Whitespace-heavy** - breathing room between elements
- **Rounded corners** - 16-24px border radius
- **Layered surfaces** - subtle elevation with borders, not shadows
- **Monospace for numbers** - tabular formatting for times/stats
- **Icons as context** - Lucide React icons for visual anchors

## Data Models

### Task

```typescript
interface Task {
  id: string;
  title: string;
  description?: string;
  durationMinutes: number;
  completedAt?: number;
  createdAt: number;
}
```

### FocusSession

```typescript
interface FocusSession {
  id: string;
  startTime: number;
  endTime?: number;
  tasksCompleted: number;
  durationSeconds: number;
}
```

### AppMode

```typescript
enum AppMode {
  IDLE = 'IDLE',           // Dashboard, task management
  LOCKED = 'LOCKED',       // Active focus session
  UNLOCKED = 'UNLOCKED',   // Earned break time
  EMERGENCY = 'EMERGENCY', // Attempting to exit
  BREACHED = 'BREACHED',   // Force-quit detected
}
```

## Build Configuration

### Vite Setup

**Optimizations:**
- ES2020 target for modern browsers
- Terser minification with console.log removal
- Code splitting by vendor, state, animations, icons
- Tree shaking enabled
- No sourcemaps in production

### TypeScript Configuration

- Strict mode enabled
- No implicit any
- No unused locals/parameters warnings
- JSX: react-jsx (React 17+ transform)

## Development Workflow

```bash
# Development
npm run dev          # Start Vite dev server on :3000

# Production
npm run build        # TypeScript check + Vite build
npm run preview      # Preview production build

# Type Checking
npm run type-check   # Run tsc without emitting
```

## Performance Targets

- **Lighthouse Performance:** 95+
- **First Contentful Paint:** < 1.5s
- **Time to Interactive:** < 3s
- **Bundle Size:** < 200KB (gzipped)

**Achieved through:**
- Aggressive code splitting
- Service worker caching
- Minimal dependencies
- No heavy libraries

## Security & Privacy

1. **No External Requests** - Zero network calls after initial load
2. **No Analytics** - No tracking, telemetry, or user monitoring
3. **No Authentication** - No accounts, no user data collection
4. **Local-Only Data** - Everything stored in user's browser
5. **No CDN Dependencies in Production** - All assets bundled

## Future Enhancements

**High Priority:**
- [ ] Custom app icons (replace placeholder.co)
- [ ] Sound effects for task completion
- [ ] Haptic feedback on mobile

**Medium Priority:**
- [ ] Pomodoro timer mode
- [ ] Export/import session data (JSON)
- [ ] Customizable reward ratios

**Low Priority:**
- [ ] Browser extension for website blocking
- [ ] Multiple profiles/contexts
- [ ] Team/accountability features

## Known Limitations

1. **Cannot prevent force-quit** - Browser/OS level, we can only detect it
2. **Cannot block all keyboard shortcuts** - Some are OS-level
3. **Service worker limitations** - Cannot block network at OS level
4. **No true "app lock"** - PWA runs in browser sandbox

## Philosophy & Principles

This app embodies:

1. **Respect for user agency** - Friction, not coercion
2. **Accountability over enforcement** - Breach detection vs. blocking
3. **Psychological design** - Reflection time, visible consequences
4. **Technical excellence** - Robust, reliable, performant
5. **Privacy first** - Local-only, no surveillance

The goal is to be a **tool for self-discipline**, not a warden. The friction is intentional, but the user always has final control (via Emergency Exit).

---

## Internationalization (i18n)

The app supports **bilingual operation** with English and Dutch translations:

### Translation System

Located in `lib/i18n/`:
- `en.ts` - English translations
- `nl.ts` - Dutch translations
- `index.ts` - Translation loader and language switching logic

### Translation Structure

```typescript
interface Translations {
  // Organized by feature/screen
  dashboard: { ... },
  lockScreen: { ... },
  unlockScreen: { ... },
  emergency: { ... },
  breach: { ... },
  insights: { ... },
  settings: { ... },
  // etc.
}
```

### **CRITICAL REQUIREMENT: Always Add Translations**

**When adding ANY new user-facing text:**

1. ✅ **NEVER hardcode English strings in components**
2. ✅ **ALWAYS add the string to BOTH `en.ts` AND `nl.ts`**
3. ✅ **Use the `t()` function from the i18n hook**
4. ✅ **Group translations logically by feature/screen**

**Example:**

```typescript
// ❌ WRONG - Hardcoded string
<Button>Save Settings</Button>

// ✅ CORRECT - Using translation
<Button>{t('settings.saveButton')}</Button>

// Then add to BOTH translation files:
// lib/i18n/en.ts
settings: {
  saveButton: 'Save Settings',
}

// lib/i18n/nl.ts
settings: {
  saveButton: 'Instellingen opslaan',
}
```

### Language Detection

- Respects browser language (`navigator.language`)
- Defaults to English if unsupported language
- User can manually switch in settings
- Preference persisted in localStorage

### Translation Best Practices

1. **Keep keys semantic** - Use feature.context.element pattern
2. **No HTML in translations** - Use React components for formatting
3. **Support pluralization** - Add separate keys for singular/plural when needed
4. **Context matters** - "Cancel" in a form vs "Cancel session" are different
5. **Test both languages** - Ensure UI doesn't break with longer Dutch strings

## Integration Notes for Claude

When working on this project:

1. **State changes require IndexedDB updates** - Don't forget dual persistence
2. **Integrity system is aggressive** - Test in standalone mode, not dev browser
3. **Animations use Framer Motion** - Respect the existing animation API
4. **Design is minimalist** - Avoid adding visual clutter
5. **No external dependencies** - Keep bundle size minimal
6. **TypeScript strictness** - No `any` types allowed
7. **Mobile-first** - Test responsive behavior
8. **Accessibility matters** - Add ARIA labels, keyboard navigation
9. **🌍 ALWAYS translate new text** - Add to BOTH `en.ts` AND `nl.ts`, never hardcode strings

## Questions to Consider

- How to handle multiple browser tabs running the app?
- Should we add sync between devices? (Conflicts with privacy)
- How to prevent screenshot/screen recording during focus? (Not possible)
- Rate limiting for emergency exits? (Could be frustrating)

---

**Remember:** This is a tool for discipline, built with discipline.
