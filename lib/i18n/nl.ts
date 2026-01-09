import { Translation } from './en';

export const nl: Translation = {
  // App Name
  appName: 'Focus Lock',
  appTagline: 'Discipline door ontwerp.',

  // Settings Menu
  settings: {
    title: 'Instellingen',
    theme: 'Thema',
    language: 'Taal',
    lightMode: 'Licht',
    darkMode: 'Donker',
    wakeLock: 'Scherm Actief Houden',
    wakeLockDescription: 'Houd scherm wakker tijdens focussessies',
    comingSoon: 'Binnenkort beschikbaar...',
  },

  // Dashboard
  dashboard: {
    stats: 'Stats',
    taskQueue: 'Takenwachtrij',
    noTasks: 'Geen taken in wachtrij.',
    noTasksSubtext: 'Voeg je eerste taak toe om te beginnen.',
    addFirstTask: 'Eerste Taak Toevoegen',
    addTask: 'Taak Toevoegen',
    startFocusSession: 'Start Focussessie',
    newTask: 'Nieuwe Taak',
    taskPlaceholder: 'Wat moet er gedaan worden?',
    duration: 'Duur',
    addToQueue: 'Toevoegen aan Wachtrij',
    deleteTask: 'Taak verwijderen',
    minutes: 'min',
    minutesEstimate: 'min geschat',
  },

  // Lock Screen
  lockScreen: {
    sessionStatus: 'Sessiestatus',
    allTasksComplete: 'Alle Taken Voltooid',
    allTasksCompleteMessage: 'Goed gedaan. Terug naar dashboard...',
    redirecting: 'Doorverwijzen...',
    quickTask: 'Snelle Taak',
    breakTimeEarned: 'Pauzetijd Verdiend',
    focusModeActive: 'Focusmodus Actief',
    earningBreakTime: 'Je verdient 30% van focustijd als pauze',
    completeTask: 'Taak Voltooien',
    finishEarly: 'Vroegtijdig Afronden',
    emergencyExit: 'Nooduitgang',
    focusMinutesForBreak: 'Focus 15m+ om pauzetijd te verdienen',
    thresholdLabel: '15m',
    goalLabel: 'Doel',
  },

  // Emergency Exit
  emergencyExit: {
    title: 'Nooduitgang',
    message: 'Nu afsluiten beëindigt je focussessie vroegtijdig. Neem even de tijd om te heroverwegen.',
    secondsRemaining: 'Seconden resterend',
    reasonLabel: 'Reden voor afsluiten (vereist)',
    reasonPlaceholder: 'Beschrijf waarom je vroegtijdig moet afsluiten...',
    confirmExit: 'Bevestig Afsluiten',
    waitToExit: 'Wacht om Af te Sluiten',
    resumeFocus: 'Hervat Focus',
  },

  // Unlock Screen
  unlockScreen: {
    unlocked: 'ONTGRENDELD',
    taskCompleted: 'Taak Voltooid',
    focused: 'Gefocust',
    breakEarned: 'Pauze Verdiend',
    breakMessage: 'Je hebt een pauze verdiend. Gebruik deze tijd om te rusten en op te laden.',
    fastForward: 'Doorspoelen (-1m)',
    nextSessionStarts: 'Volgende sessie start over',
    continueNextTask: 'Doorgaan met Volgende Taak',
    allTasksCompleted: 'Alle taken voltooid!',
    addMoreTasks: 'Meer Taken Toevoegen',
  },

  // Breach Screen
  breachScreen: {
    title: 'Sessie Overtreding Gedetecteerd',
    message: 'Je hebt de app gesloten terwijl een focussessie actief was. De sessie is beëindigd en voortgang is verloren.',
    important: 'Belangrijk',
    tip: 'Om focussessies te behouden, houd de app open en gebruik de Nooduitgang functie als je vroegtijdig moet stoppen.',
    returnToDashboard: 'Terug naar Dashboard',
  },

  // Insights Screen
  insights: {
    title: 'Inzichten',
    subtitle: 'Prestatiemetingen',
    streak: 'Reeks',
    totalTime: 'Totale Tijd',
    tasksDone: 'Taken Gedaan',
    avgSession: 'Gem. Sessie',
    today: 'Vandaag',
    thisWeek: 'Deze Week',
    minutesFocused: 'minuten gefocust',
    tasks: 'taken',
    last7Days: 'Laatste 7 Dagen',
    minutes: 'minuten',
    noSessions: 'Nog geen sessies voltooid.',
    noSessionsSubtext: 'Voltooi je eerste focussessie om statistieken te zien.',
    hours: 'u',
    days: 'd',
  },

  // Time units
  time: {
    minutes: 'm',
    seconds: 's',
    hours: 'u',
  },

  // Weekdays
  weekdays: {
    short: {
      monday: 'Ma',
      tuesday: 'Di',
      wednesday: 'Wo',
      thursday: 'Do',
      friday: 'Vr',
      saturday: 'Za',
      sunday: 'Zo',
    },
  },

  // Strictness Levels
  strictness: {
    levels: {
      normal: {
        name: 'Normaal',
        message: 'Je hebt volledige vrijheid. Begin wanneer je wilt.',
      },
      lightlyStricter: {
        name: 'Licht strenger',
        message: 'We maken de focus iets strakker om je te helpen volhouden.',
      },
      clearlyStricter: {
        name: 'Duidelijk strenger',
        message: 'Tijdelijk meer structuur. Je kunt dit aan.',
      },
      maximumSupport: {
        name: 'Maximale ondersteuning',
        message: 'Extra structuur om je weer op weg te helpen. Elke sessie brengt je dichter bij vrijheid.',
      },
    },
    minFocus: 'Minimale focus',
    reward: 'Beloning',
  },
  weeklyReview: {
    title: 'Wekelijkse Reflectie',
    promptGood: 'Wat ging er goed deze week?',
    promptDifficult: 'Wat was moeilijk?',
    placeholder: 'Je gedachten (optioneel)...',
    skip: 'Overslaan',
    save: 'Opslaan',
    note: 'Reflectie is vrijwillig en privé.',
  },
  music: {
    title: 'Focusmuziek',
  },
  subtasks: {
    complete: 'Subtaak Voltooien',
    lastOne: 'Laatste! Je bent er bijna.',
  },
  focusDuration: {
    accept: 'Sessie Starten',
    custom: 'Aangepast',
    showDetails: 'Details tonen',
    hideDetails: 'Details verbergen',
    suggested: 'Voorgestelde duur',
    basedOn: 'Gebaseerd op je recente focuspatronen en tijdstip van de dag.',
  },
  common: {
    minutes: 'min',
  },
};
