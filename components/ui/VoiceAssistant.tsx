import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, X, Check, Sparkles, Volume2, VolumeX, Loader2, Brain, Layers } from 'lucide-react';
import {
  parseVoiceCommand,
  parseVoiceCommandAI,
  formatDuration,
  getVoiceCommandExamples,
  speakConfirmation,
  cancelSpeech,
  isAIReady,
  getAIState,
  subscribeToAI,
  initializeAI,
  transcribeAudio,
  type VoiceCommand,
} from '../../lib/voiceAssistant';
import { AudioRecorder } from '../../lib/audioRecorder';
import { Button } from './Button';
import { useLocale } from '../../hooks/useLocale';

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
  const { t, locale } = useLocale();
  const [state, setState] = useState<AssistantState>('idle');
  const [transcript, setTranscript] = useState('');
  const [parsedCommand, setParsedCommand] = useState<VoiceCommand | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isSupported, setIsSupported] = useState(true);
  const [voiceFeedbackEnabled, setVoiceFeedbackEnabled] = useState(true);
  const [showExamples, setShowExamples] = useState(false);

  // AI state
  const [aiReady, setAiReady] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [useAI, setUseAI] = useState(true); // Toggle between AI and legacy parsing

  // Audio detection
  const [isDetectingSound, setIsDetectingSound] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);

  const audioRecorderRef = useRef<AudioRecorder | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Check browser support (MediaRecorder API)
  useEffect(() => {
    const supported = 'MediaRecorder' in window && 'mediaDevices' in navigator;
    setIsSupported(supported);
    if (!supported) {
      console.error('[VoiceAssistant] MediaRecorder API not supported');
    }
  }, []);

  // Initialize AI models automatically
  useEffect(() => {
    const checkAI = async () => {
      const ready = isAIReady();
      setAiReady(ready);

      const aiState = await getAIState();
      setAiLoading(aiState.isLoading);
    };

    // Check initial state
    checkAI();

    // Subscribe to AI state changes
    const unsubscribe = subscribeToAI((aiState) => {
      setAiReady(aiState.whisperLoaded && aiState.nlpLoaded);
      setAiLoading(aiState.isLoading);
    });

    // Auto-initialize AI models when component mounts
    getAIState().then(aiState => {
      if (!isAIReady() && !aiState.isLoading) {
        console.log('[VoiceAssistant] Auto-loading AI models...');
        initializeAI().catch(err => {
          console.error('[VoiceAssistant] Failed to auto-load AI models:', err);
        });
      }
    });

    return unsubscribe;
  }, []);

  // Initialize audio recorder when opened
  useEffect(() => {
    if (!isOpen || !isSupported) return;

    // Create AudioRecorder instance
    const recorder = new AudioRecorder({
      onAudioLevel: (level) => {
        setAudioLevel(level);
        setIsDetectingSound(level > 0.05); // Threshold for visual feedback
      },
      onStateChange: (recorderState) => {
        console.log('[VoiceAssistant] Recorder state:', recorderState);
      },
    });

    audioRecorderRef.current = recorder;

    return () => {
      // Cleanup
      if (audioRecorderRef.current) {
        audioRecorderRef.current.dispose();
        audioRecorderRef.current = null;
      }
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      cancelSpeech();
    };
  }, [isOpen, isSupported]);

  const startListening = async () => {
    if (!audioRecorderRef.current) {
      console.error('[VoiceAssistant] No audio recorder instance');
      setErrorMessage(t.voiceAssistant?.micNotInitialized || 'Audio recorder not initialized');
      setState('error');
      return;
    }

    // Check if AI models are loaded (required for Whisper transcription)
    if (!aiReady) {
      setErrorMessage(t.voiceAssistant?.aiNotReady || 'AI models are still loading...');
      setState('error');
      return;
    }

    try {
      console.log('[VoiceAssistant] Initializing audio recorder...');
      await audioRecorderRef.current.initialize();

      console.log('[VoiceAssistant] Starting recording...');
      audioRecorderRef.current.startRecording();

      setState('listening');
      setTranscript('');
      setParsedCommand(null);
      setErrorMessage('');

    } catch (error) {
      console.error('[VoiceAssistant] Failed to start recording:', error);

      if (error instanceof DOMException) {
        if (error.name === 'NotAllowedError') {
          setErrorMessage(t.voiceAssistant?.micDenied || 'Microphone access denied');
        } else if (error.name === 'NotFoundError') {
          setErrorMessage(t.voiceAssistant?.micNotFound || 'No microphone found');
        } else {
          setErrorMessage(`${t.voiceAssistant?.micError || 'Microphone error'}: ${error.message}`);
        }
      } else {
        setErrorMessage(t.voiceAssistant?.couldNotStartRecording || 'Could not start recording');
      }

      setState('error');
    }
  };

  const stopListening = async () => {
    if (!audioRecorderRef.current) {
      console.error('[VoiceAssistant] No audio recorder instance');
      return;
    }

    if (!audioRecorderRef.current.isRecording()) {
      console.warn('[VoiceAssistant] Not recording');
      setState('idle');
      return;
    }

    try {
      console.log('[VoiceAssistant] Stopping recording...');
      setState('processing');

      const audioBlob = await audioRecorderRef.current.stopRecording();
      console.log('[VoiceAssistant] Recording stopped, blob size:', audioBlob.size);

      if (audioBlob.size === 0) {
        setErrorMessage(t.voiceAssistant?.noAudioRecorded || 'No audio recorded');
        setState('error');
        return;
      }

      // Transcribe using Whisper AI (fully local)
      // Use the app's current language setting for better accuracy
      const transcribeLang = locale === 'nl' ? 'nl' : 'en';
      console.log(`[VoiceAssistant] Transcribing audio with Whisper AI (${transcribeLang})...`);
      setTranscript(t.voiceAssistant?.transcribing || 'Transcribing...');

      const transcriptionResult = await transcribeAudio(audioBlob, transcribeLang);
      const transcriptText = transcriptionResult.text.trim();

      console.log('[VoiceAssistant] Transcription result:', {
        text: transcriptText,
        confidence: transcriptionResult.confidence,
      });

      setTranscript(transcriptText);

      if (!transcriptText || transcriptText.length < 2) {
        setErrorMessage(t.voiceAssistant?.noSpeechDetected || 'No speech detected');
        setState('error');
        return;
      }

      // Parse the command using AI
      console.log('[VoiceAssistant] Parsing command...');
      let command: VoiceCommand;

      if (aiReady) {
        console.log('[VoiceAssistant] Using AI parsing');
        command = await parseVoiceCommandAI(transcriptText);
      } else {
        console.log('[VoiceAssistant] Using legacy parsing');
        command = parseVoiceCommand(transcriptText);
      }

      setParsedCommand(command);

      if (command.action === 'add_task' && command.taskTitle) {
        // Stay in processing state - user must confirm
        setState('processing');

        // Optional voice feedback about what was detected
        if (voiceFeedbackEnabled) {
          const subtaskInfo = command.subtasks && command.subtasks.length > 0
            ? ` ${(t.voiceAssistant?.withSubtasks || 'with {n} subtasks').replace('{n}', String(command.subtasks.length))}`
            : '';
          const priorityInfo = command.priority && command.priority !== 'medium'
            ? ` (${command.priority} ${t.voiceAssistant?.priority || 'priority'})`
            : '';
          const confirmMessage = (t.voiceAssistant?.detected || 'I detected "{task}" for {duration}{subtasks}{priority}. Confirm or try again.')
            .replace('{task}', command.taskTitle)
            .replace('{duration}', formatDuration(command.duration!))
            .replace('{subtasks}', subtaskInfo)
            .replace('{priority}', priorityInfo);
          speakConfirmation(confirmMessage);
        }
      } else {
        setState('error');

        // Provide helpful error message based on what was said
        if (transcriptText.length < 3) {
          setErrorMessage(t.voiceAssistant?.tooShort || 'Too short');
        } else if (transcriptText.length > 100) {
          setErrorMessage(t.voiceAssistant?.tooLong || 'Too long');
        } else {
          setErrorMessage(command.reasoning || t.voiceAssistant?.notATask || 'Not a task');
        }
      }

    } catch (error) {
      console.error('[VoiceAssistant] Error during transcription/parsing:', error);
      setState('error');
      setErrorMessage(t.voiceAssistant?.errorProcessing || 'Error processing');
    }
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
            <h2 className="text-lg font-medium text-zinc-200">{t.voiceAssistant?.notSupported || 'Not supported'}</h2>
            <button onClick={handleClose} className="text-zinc-500 hover:text-zinc-300">
              <X size={20} />
            </button>
          </div>
          <p className="text-sm text-zinc-400">
            {t.voiceAssistant?.notSupportedDesc || 'Your browser does not support audio recording.'}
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
              {aiReady && useAI ? (
                <Brain className="w-5 h-5 text-zinc-400" />
              ) : (
                <Sparkles className="w-5 h-5 text-zinc-400" />
              )}
              <h2 className="text-lg font-medium text-zinc-200">{t.voiceAssistant?.title || 'Voice Assistant'}</h2>
              {aiLoading && (
                <Loader2 className="w-4 h-4 text-zinc-400 animate-spin" />
              )}
              {aiReady && useAI && (
                <span className="text-xs text-zinc-400 bg-zinc-800 px-2 py-0.5 rounded-full">
                  AI
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVoiceFeedbackEnabled(!voiceFeedbackEnabled)}
                className="text-zinc-500 hover:text-zinc-300 transition-colors"
                aria-label="Toggle voice feedback"
                title={voiceFeedbackEnabled ? t.voiceAssistant?.voiceFeedbackOn || 'Voice feedback on' : t.voiceAssistant?.voiceFeedbackOff || 'Voice feedback off'}
              >
                {voiceFeedbackEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="text-zinc-500 hover:text-zinc-300 transition-colors"
                aria-label="Close"
                title={t.voiceAssistant?.close || 'Close'}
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
              className={`relative w-24 h-24 rounded-full flex items-center justify-center transition-colors ${state === 'listening'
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
              <div className="space-y-2">
                {aiLoading ? (
                  <>
                    <p className="text-zinc-300 text-sm font-medium">{t.voiceAssistant?.aiLoading || 'AI models loading...'}</p>
                    <p className="text-zinc-600 text-xs">{t.voiceAssistant?.aiLoadingDesc || 'First time: ~75MB download.'}</p>
                  </>
                ) : aiReady ? (
                  <p className="text-zinc-400 text-sm">{t.voiceAssistant?.clickToStart || 'Click the microphone to start'}</p>
                ) : (
                  <>
                    <p className="text-zinc-300 text-sm">{t.voiceAssistant?.aiStarting || 'AI models starting...'}</p>
                    <p className="text-zinc-600 text-xs">{t.voiceAssistant?.pleaseWait || 'Please wait'}</p>
                  </>
                )}
              </div>
            )}
            {state === 'listening' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-2"
              >
                <div className="flex items-center justify-center gap-2">
                  <p className="text-zinc-300 text-sm font-medium">{t.voiceAssistant?.recording || 'Recording...'}</p>
                  {isDetectingSound && (
                    <motion.div
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ duration: 0.5, repeat: Infinity }}
                      className="w-2 h-2 rounded-full bg-green-400"
                      title={`Audio level: ${Math.round(audioLevel * 100)}%`}
                    />
                  )}
                </div>
                <p className="text-zinc-600 text-xs">{t.voiceAssistant?.speakClearly || 'Speak clearly into the microphone...'}</p>
                <p className="text-zinc-700 text-xs">{t.voiceAssistant?.clickStopWhenDone || 'Click "Stop recording" when done'}</p>
              </motion.div>
            )}
            {state === 'processing' && parsedCommand?.action === 'add_task' && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-zinc-300 text-sm font-medium"
              >
                {t.voiceAssistant?.isThisCorrect || 'Is this correct? Confirm or try again'}
              </motion.p>
            )}
            {state === 'processing' && parsedCommand?.action !== 'add_task' && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-zinc-300 text-sm font-medium"
              >
                {t.voiceAssistant?.processingCommand || 'Processing command...'}
              </motion.p>
            )}
            {state === 'confirmed' && parsedCommand && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-2"
              >
                <p className="text-green-400 text-sm font-medium">{t.voiceAssistant?.taskAdded || 'Task added!'}</p>
                <div className="bg-zinc-950/50 rounded-xl p-3 border border-zinc-800">
                  <p className="text-zinc-200 text-sm font-medium">{parsedCommand.taskTitle}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <p className="text-zinc-500 text-xs">
                      {formatDuration(parsedCommand.duration!)}
                    </p>
                    {parsedCommand.subtasks && parsedCommand.subtasks.length > 0 && (
                      <p className="text-zinc-600 text-xs flex items-center gap-1">
                        <Layers size={10} />
                        {parsedCommand.subtasks.length} {t.voiceAssistant?.subtasks || 'subtasks'}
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
                <p className="text-orange-400 text-sm font-medium">{t.voiceAssistant?.problemOccurred || 'Problem occurred'}</p>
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
                    {t.voiceAssistant?.newTask || 'New task'}
                  </p>
                  <p className="text-zinc-200 text-base font-medium">{parsedCommand.taskTitle}</p>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500 text-xs">{t.voiceAssistant?.duration || 'Duration'}</span>
                  <span className="text-zinc-300 text-sm font-mono">
                    {formatDuration(parsedCommand.duration!)}
                  </span>
                </div>
                {parsedCommand.subtasks && parsedCommand.subtasks.length > 0 && (
                  <div className="pt-2 border-t border-zinc-800">
                    <div className="flex items-center gap-2 mb-2">
                      <Layers size={12} className="text-zinc-600" />
                      <span className="text-zinc-500 text-xs">
                        {parsedCommand.subtasks.length} {t.voiceAssistant?.subtasks || 'Subtasks'}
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
              <button
                type="button"
                onClick={() => setShowExamples(!showExamples)}
                className="w-full text-zinc-500 text-xs hover:text-zinc-300 transition-colors"
              >
                {showExamples ? t.voiceAssistant?.hideExamples || 'Hide examples' : t.voiceAssistant?.showExamples || 'Show examples'}
              </button>
            )}

            {state === 'listening' && (
              <Button variant="secondary" onClick={stopListening} className="w-full">
                <MicOff className="w-4 h-4 mr-2" />
                {t.voiceAssistant?.stopRecording || 'Stop recording'}
              </Button>
            )}

            {state === 'processing' && parsedCommand?.action === 'add_task' && (
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={handleRetry} className="w-full">
                  {t.voiceAssistant?.retry || 'Retry'}
                </Button>
                <Button onClick={handleConfirm} className="w-full">
                  <Check className="w-4 h-4 mr-2" />
                  {t.voiceAssistant?.confirm || 'Confirm'}
                </Button>
              </div>
            )}

            {state === 'error' && (
              <Button onClick={handleRetry} className="w-full">
                {t.voiceAssistant?.tryAgain || 'Try again'}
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
                  {t.voiceAssistant?.examples || 'Examples'}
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
