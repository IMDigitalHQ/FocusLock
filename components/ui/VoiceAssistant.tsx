import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, X, Check, Sparkles, Volume2, VolumeX, Layers } from 'lucide-react';
import {
  initSpeechRecognition,
  isSpeechRecognitionSupported,
  parseVoiceCommand,
  formatDuration,
  getVoiceCommandExamples,
  speakConfirmation,
  cancelSpeech,
  type VoiceCommand,
} from '../../lib/voiceAssistant';
import { Button } from './Button';

interface VoiceAssistantProps {
  onTaskCreated: (title: string, duration: number, subtasks?: string[]) => void;
  onClose: () => void;
  isOpen: boolean;
}

type AssistantState = 'idle' | 'listening' | 'processing' | 'confirmed' | 'error';

export const VoiceAssistant: React.FC<VoiceAssistantProps> = ({
  onTaskCreated,
  onClose,
  isOpen,
}) => {
  const [state, setState] = useState<AssistantState>('idle');
  const [transcript, setTranscript] = useState('');
  const [parsedCommand, setParsedCommand] = useState<VoiceCommand | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSupported, setIsSupported] = useState(true);
  const [voiceFeedbackEnabled, setVoiceFeedbackEnabled] = useState(true);
  const [showExamples, setShowExamples] = useState(false);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Check browser support
  useEffect(() => {
    setIsSupported(isSpeechRecognitionSupported());
  }, []);

  // Initialize recognition when opened
  useEffect(() => {
    if (!isOpen || !isSupported) return;

    const recognition = initSpeechRecognition();
    if (!recognition) {
      setIsSupported(false);
      return;
    }

    recognitionRef.current = recognition;

    // Event handlers
    recognition.onstart = () => {
      setState('listening');
      setTranscript('');
      setParsedCommand(null);
      setErrorMessage('');
    };

    recognition.onresult = (event) => {
      const result = event.results[event.results.length - 1];
      const transcriptText = result[0].transcript;
      const isFinal = result.isFinal;

      setTranscript(transcriptText);

      if (isFinal) {
        setState('processing');

        // Parse the command
        const command = parseVoiceCommand(transcriptText);
        setParsedCommand(command);

        if (command.action === 'add_task' && command.taskTitle) {
          // Stay in processing state - user must confirm
          setState('processing');

          // Optional voice feedback about what was detected
          if (voiceFeedbackEnabled) {
            const subtaskInfo = command.subtasks && command.subtasks.length > 0
              ? ` met ${command.subtasks.length} subtaken`
              : '';
            const confirmMessage = `Ik heb "${command.taskTitle}" gedetecteerd voor ${formatDuration(command.duration!)}${subtaskInfo}. Bevestig of probeer opnieuw.`;
            speakConfirmation(confirmMessage);
          }
        } else {
          setState('error');

          // Provide helpful error message based on what was said
          if (transcriptText.length < 3) {
            setErrorMessage('Te kort. Probeer een langere taaknaam te gebruiken.');
          } else if (transcriptText.length > 100) {
            setErrorMessage('Te lang. Probeer een kortere taaknaam te gebruiken.');
          } else {
            setErrorMessage('Dit lijkt geen taaknaam te zijn. Gebruik een korte naam zoals "voetballen" of "code review".');
          }
        }
      }
    };

    recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);

      if (event.error === 'no-speech') {
        setErrorMessage('Geen spraak gedetecteerd. Probeer het opnieuw.');
      } else if (event.error === 'not-allowed') {
        setErrorMessage('Microfoon toegang geweigerd. Sta toegang toe in je browser instellingen.');
      } else if (event.error === 'network') {
        setErrorMessage('Netwerkfout. Controleer je internetverbinding.');
      } else {
        setErrorMessage(`Spraakherkenning fout: ${event.error}`);
      }

      setState('error');
    };

    recognition.onend = () => {
      // Only reset if we're still in listening state (not processed yet)
      if (state === 'listening') {
        setState('idle');
      }
    };

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      cancelSpeech();
    };
  }, [isOpen, isSupported]);

  const startListening = () => {
    if (!recognitionRef.current) return;

    try {
      recognitionRef.current.start();
    } catch (error) {
      console.error('Failed to start recognition:', error);
      setErrorMessage('Kon spraakherkenning niet starten');
      setState('error');
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setState('idle');
  };

  const handleClose = () => {
    stopListening();
    cancelSpeech();
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setTranscript('');
    setParsedCommand(null);
    setState('idle');
    onClose();
  };

  const handleConfirm = () => {
    if (parsedCommand?.action === 'add_task' && parsedCommand.taskTitle) {
      setState('confirmed');

      // Voice feedback on confirmation
      if (voiceFeedbackEnabled) {
        speakConfirmation('Taak toegevoegd!');
      }

      // Create task and close after brief delay
      timeoutRef.current = setTimeout(() => {
        onTaskCreated(parsedCommand.taskTitle!, parsedCommand.duration!, parsedCommand.subtasks);
        handleClose();
      }, 1500);
    }
  };

  const handleRetry = () => {
    setTranscript('');
    setParsedCommand(null);
    setErrorMessage('');
    setState('idle');
  };

  if (!isOpen) return null;

  if (!isSupported) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-6"
        onClick={handleClose}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 max-w-md w-full"
        >
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-medium text-zinc-200">Niet ondersteund</h2>
            <button onClick={handleClose} className="text-zinc-500 hover:text-zinc-300">
              <X size={20} />
            </button>
          </div>
          <p className="text-sm text-zinc-400">
            Je browser ondersteunt geen spraakherkenning. Probeer Chrome, Edge of Safari.
          </p>
        </motion.div>
      </motion.div>
    );
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-6"
        onClick={handleClose}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 20 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-zinc-900/95 border border-zinc-800 rounded-3xl p-6 max-w-md w-full shadow-2xl"
        >
          {/* Header */}
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-violet-400" />
              <h2 className="text-lg font-medium text-zinc-200">Spraakassistent</h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVoiceFeedbackEnabled(!voiceFeedbackEnabled)}
                className="text-zinc-500 hover:text-zinc-300 transition-colors"
                aria-label="Toggle voice feedback"
                title={voiceFeedbackEnabled ? "Voice feedback aan" : "Voice feedback uit"}
              >
                {voiceFeedbackEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="text-zinc-500 hover:text-zinc-300 transition-colors"
                aria-label="Close"
                title="Sluiten"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Microphone Visualization */}
          <div className="flex justify-center mb-6">
            <motion.button
              onClick={state === 'listening' ? stopListening : startListening}
              disabled={state === 'processing' || state === 'confirmed'}
              className={`relative w-24 h-24 rounded-full flex items-center justify-center transition-colors ${
                state === 'listening'
                  ? 'bg-red-500/20 text-red-400'
                  : state === 'processing'
                  ? 'bg-violet-500/20 text-violet-400'
                  : state === 'confirmed'
                  ? 'bg-green-500/20 text-green-400'
                  : state === 'error'
                  ? 'bg-orange-500/20 text-orange-400'
                  : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
              }`}
              whileTap={{ scale: 0.95 }}
              animate={
                state === 'listening'
                  ? {
                      scale: [1, 1.1, 1],
                      boxShadow: [
                        '0 0 0 0 rgba(239, 68, 68, 0.4)',
                        '0 0 0 20px rgba(239, 68, 68, 0)',
                        '0 0 0 0 rgba(239, 68, 68, 0)',
                      ],
                    }
                  : {}
              }
              transition={
                state === 'listening'
                  ? {
                      duration: 1.5,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }
                  : {}
              }
            >
              {state === 'listening' && <Mic size={36} />}
              {state === 'idle' && <Mic size={36} />}
              {state === 'processing' && (
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                >
                  <Sparkles size={36} />
                </motion.div>
              )}
              {state === 'confirmed' && <Check size={36} />}
              {state === 'error' && <MicOff size={36} />}
            </motion.button>
          </div>

          {/* Status Text */}
          <div className="text-center mb-6 min-h-[60px]">
            {state === 'idle' && (
              <p className="text-zinc-400 text-sm">Klik op de microfoon om te beginnen</p>
            )}
            {state === 'listening' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-2"
              >
                <p className="text-zinc-300 text-sm font-medium">Luisteren...</p>
                {transcript && (
                  <p className="text-zinc-500 text-xs italic">"{transcript}"</p>
                )}
              </motion.div>
            )}
            {state === 'processing' && parsedCommand?.action === 'add_task' && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-violet-400 text-sm font-medium"
              >
                Klopt dit? Bevestig of probeer opnieuw
              </motion.p>
            )}
            {state === 'processing' && parsedCommand?.action !== 'add_task' && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-violet-400 text-sm font-medium"
              >
                Commando verwerken...
              </motion.p>
            )}
            {state === 'confirmed' && parsedCommand && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-2"
              >
                <p className="text-green-400 text-sm font-medium">Taak toegevoegd!</p>
                <div className="bg-zinc-950/50 rounded-xl p-3 border border-zinc-800">
                  <p className="text-zinc-200 text-sm font-medium">{parsedCommand.taskTitle}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <p className="text-zinc-500 text-xs">
                      {formatDuration(parsedCommand.duration!)}
                    </p>
                    {parsedCommand.subtasks && parsedCommand.subtasks.length > 0 && (
                      <p className="text-zinc-600 text-xs flex items-center gap-1">
                        <Layers size={10} />
                        {parsedCommand.subtasks.length} subtaken
                      </p>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
            {state === 'error' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-2"
              >
                <p className="text-orange-400 text-sm font-medium">Probleem opgetreden</p>
                <p className="text-zinc-500 text-xs">{errorMessage}</p>
              </motion.div>
            )}
          </div>

          {/* Parsed Command Preview (when processing/confirmed) */}
          {state === 'processing' && parsedCommand && parsedCommand.action === 'add_task' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-zinc-950/50 rounded-xl p-4 border border-zinc-800 mb-4"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <p className="text-zinc-400 text-xs uppercase tracking-wider mb-1">
                    Nieuwe taak
                  </p>
                  <p className="text-zinc-200 text-base font-medium">{parsedCommand.taskTitle}</p>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 text-xs">Duur</span>
                  <span className="text-zinc-300 text-sm font-mono">
                    {formatDuration(parsedCommand.duration!)}
                  </span>
                </div>
                {parsedCommand.subtasks && parsedCommand.subtasks.length > 0 && (
                  <div className="pt-2 border-t border-zinc-800">
                    <div className="flex items-center gap-2 mb-2">
                      <Layers size={12} className="text-zinc-600" />
                      <span className="text-zinc-500 text-xs">
                        {parsedCommand.subtasks.length} Subtaken
                      </span>
                    </div>
                    <div className="space-y-1 pl-5">
                      {parsedCommand.subtasks.map((subtask, index) => (
                        <div key={index} className="flex items-center gap-2 text-xs text-zinc-400">
                          <div className="w-1 h-1 rounded-full bg-zinc-700" />
                          <span>{subtask}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Action Buttons */}
          <div className="space-y-2">
            {state === 'idle' && (
              <>
                <Button onClick={startListening} className="w-full">
                  <Mic className="w-4 h-4 mr-2" />
                  Start spraakherkenning
                </Button>
                <button
                  type="button"
                  onClick={() => setShowExamples(!showExamples)}
                  className="w-full text-zinc-500 text-xs hover:text-zinc-300 transition-colors"
                >
                  {showExamples ? 'Verberg voorbeelden' : 'Toon voorbeelden'}
                </button>
              </>
            )}

            {state === 'listening' && (
              <Button variant="secondary" onClick={stopListening} className="w-full">
                <MicOff className="w-4 h-4 mr-2" />
                Stop opnemen
              </Button>
            )}

            {state === 'processing' && parsedCommand?.action === 'add_task' && (
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={handleRetry} className="w-full">
                  Opnieuw
                </Button>
                <Button onClick={handleConfirm} className="w-full">
                  <Check className="w-4 h-4 mr-2" />
                  Bevestig
                </Button>
              </div>
            )}

            {state === 'error' && (
              <Button onClick={handleRetry} className="w-full">
                Probeer opnieuw
              </Button>
            )}
          </div>

          {/* Examples */}
          <AnimatePresence>
            {showExamples && state === 'idle' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-4 pt-4 border-t border-zinc-800"
              >
                <p className="text-zinc-500 text-xs uppercase tracking-wider mb-3">
                  Voorbeelden
                </p>
                <div className="space-y-2">
                  {getVoiceCommandExamples().map((example, index) => (
                    <div
                      key={index}
                      className="bg-zinc-950/50 rounded-lg p-2 border border-zinc-800"
                    >
                      <p className="text-zinc-400 text-xs italic">"{example}"</p>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
