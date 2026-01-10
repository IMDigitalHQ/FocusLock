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
    clickToEditDuration: 'Klik om duur aan te passen',
    subtaskTitle: 'Subtaak titel...',
    addSubtask: 'Subtaak toevoegen',
    add: 'Toevoegen',
    subtasksCount: 'subtaken',
    deleteSubtask: 'Verwijder subtaak',
    cooldownActive: 'Rustperiode actief',
    cooldownMessage: 'Neem even rust voordat je opnieuw begint. Dit helpt je om gefocust te blijven.',
    cooldownRemaining: 'resterend',
    inCooldown: 'In rustperiode...',
    cooldownPeriod: 'Rustperiode',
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
    minForBreak: 'min voor pauze',
    minNeededForBreak: 'min nodig voor pauze',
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
    breakTime: 'Pauzetijd',
    breakMessage: 'Je hebt een pauze verdiend. Rust en laad op.',
    focused: 'Gefocust',
    earned: 'Verdiend',
    timeRemaining: 'Resterende Tijd',
    breakEndingSoon: 'Pauze eindigt binnenkort...',
    stayInApp: 'Blijf in de app. Als je vertrekt wanneer de timer afloopt, telt dit als overtreding.',
    startNextTaskEarly: 'Start Volgende Taak Eerder',
    addMoreTasks: 'Meer Taken Toevoegen',
    taskCompleted: 'Taak Voltooid',
    breakEarned: 'Pauze Verdiend',
    fastForward: 'Doorspoelen (-1m)',
    nextSessionStarts: 'Volgende sessie start over',
    continueNextTask: 'Doorgaan met Volgende Taak',
    allTasksCompleted: 'Alle taken voltooid!',
  },

  // Breach Screen
  breachScreen: {
    title: 'Sessie Overtreding Gedetecteerd',
    sessionInterrupted: 'Sessie onderbroken',
    message: 'Je hebt de app gesloten terwijl een focussessie actief was. De sessie is beëindigd en voortgang is verloren.',
    important: 'Belangrijk',
    tip: 'Houd de app open tijdens focussessies. Gebruik de nooduitgang als je eerder wilt stoppen.',
    returnToDashboard: 'Terug naar Dashboard',
    extraStructureActive: 'Extra structuur actief',
    minFocus: 'Minimale focus',
    rewardPercent: 'Beloning',
    ofFocusTime: 'van focustijd',
    temporaryAdjustments: 'Deze aanpassingen zijn tijdelijk en worden teruggedraaid bij succesvolle sessies.',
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
    nowPlaying: 'Nu Afspelend',
    paused: 'Gepauzeerd',
    selectTrack: 'Kies Nummer',
    volume: 'Volume',
    play: 'Afspelen',
    pause: 'Pauzeren',
    musicOff: 'Muziek staat uit',
    enableMusic: 'Muziek aanzetten',
    musicControls: 'Muziekbediening',
  },
  update: {
    newVersionAvailable: 'Nieuwe versie beschikbaar!',
    updateMessage: 'Update nu om de nieuwste functies en verbeteringen te krijgen',
    later: 'Later',
    updateNow: 'Nu Updaten',
    updatedTo: 'Bijgewerkt naar',
    updatedMessage: 'Focus Lock is bijgewerkt met nieuwe functies en verbeteringen.',
    dismiss: 'Sluiten',
  },
  install: {
    title: 'Installeer App',
    subtitle: 'Schakel volledige focusbescherming in.',
    addToHomeScreen: 'Toevoegen aan Startscherm',
    iosInstructions: 'Tik op',
    share: 'Delen',
    then: 'dan',
  },
  subtasks: {
    complete: 'Subtaak Voltooien',
    lastOne: 'Laatste! Je bent er bijna.',
    progress: 'Voortgang',
    allComplete: 'Alle subtaken voltooid',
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
  pip: {
    openPip: 'Zwevende timer openen',
    closePip: 'Zwevende timer sluiten',
    pipNotSupported: 'Zwevende timer niet ondersteund in deze browser',
    focusSession: 'Focussessie',
    breakTime: 'Pauzetijd',
  },
  pickupDetection: {
    title: 'Telefoon Detectie',
    description: 'Vriendelijke herinnering als je je telefoon pakt',
    actionLabel: 'Detectie inschakelen',
    enableButton: 'Inschakelen',
    disableButton: 'Uitschakelen',
    permissionRequired: 'Vereist sensortoestemming',
    reminder: 'Focus modus is actief...',
    notSupported: 'Niet ondersteund op dit apparaat',
    permissionDenied: 'Toestemming geweigerd',
  },

  // Capture & Release (Thought Dump)
  thoughtDump: {
    capture: 'Gedachte Vastleggen',
    placeholder: 'Wat zit er in je hoofd?',
    captured: 'Vastgelegd!',
    title: 'Vastgelegde Gedachten',
    noThoughts: 'Geen gedachten vastgelegd',
    markReviewed: 'Klaar',
    clearReviewed: 'Bekeken wissen',
    reviewLater: 'Bekijk deze na je sessie',
    tooltip: 'Leg snel een gedachte vast',
  },

  completedTasks: {
    title: 'Recent Voltooid',
    restore: 'Herstellen',
    minutesAgo: '{n}m geleden',
    hoursAgo: '{n}u geleden',
    yesterday: 'Gisteren',
    daysAgo: '{n}d geleden',
    showingLast: 'Toont laatste {n} dagen',
  },
};
