import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, X, Check, Sparkles, Volume2, VolumeX, Layers, Keyboard, Download, Loader2 } from 'lucide-react';
import {
  parseVoiceCommand,
  formatDuration,
  getVoiceCommandExamples,
  speakConfirmation,
  cancelSpeech,
  transcribeAudio,
  isAIReady,
  type VoiceCommand,
} from '../../lib/voiceAssistant';
import { loadAIEngine, type AILoadingProgress } from '../../lib/lazyAI';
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
  const [useTextInput, setUseTextInput] = useState(false); // Fallback to text input
  const [textInput, setTextInput] = useState(''); // Text input value

  // Whisper AI state (optional, better accuracy)
  const [aiReady, setAiReady] = useState(() => isAIReady());
  const [aiLoading, setAiLoading] = useState(false);
  const [aiProgress, setAiProgress] = useState<AILoadingProgress | null>(null);
  const [useWhisper, setUseWhisper] = useState(false); // Use Whisper AI instead of Web Speech API

  // Web Speech API for browser-native recognition (no downloads needed)
  const speechRecognitionRef = useRef<SpeechRecognition | null>(null);
  const audioRecorderRef = useRef<AudioRecorder | null>(null); // For Whisper mode
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const transcriptRef = useRef<string>(''); // Ref to track latest transcript (avoids stale closures)

  // Check browser support (Web Speech API)
  useEffect(() => {
    const SpeechRecognitionAPI = window.SpeechRecognition || (window as any).webkitSpeechRecognition;
    const supported = !!SpeechRecognitionAPI;
    setIsSupported(supported);
    if (!supported) {
      console.error('[VoiceAssistant] Web Speech API not supported');
    }
  }, []);

  // Cleanup on unmount or close
  useEffect(() => {
    if (!isOpen) {
      // Stop any ongoing recognition when modal closes
      if (speechRecognitionRef.current) {
        speechRecognitionRef.current.stop();
        speechRecognitionRef.current = null;
      }
      if (audioRecorderRef.current) {
        audioRecorderRef.current.dispose();
        audioRecorderRef.current = null;
      }
    }

    return () => {
      if (speechRecognitionRef.current) {
        speechRecognitionRef.current.stop();
        speechRecognitionRef.current = null;
      }
      if (audioRecorderRef.current) {
        audioRecorderRef.current.dispose();
        audioRecorderRef.current = null;
      }
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      cancelSpeech();
    };
  }, [isOpen]);

  // Download Whisper AI models (optional, for better accuracy)
  const downloadAI = async () => {
    if (aiReady || aiLoading) return;

    setAiLoading(true);
    setErrorMessage('');

    try {
      await loadAIEngine((progress) => {
        setAiProgress(progress);
      });

      setAiReady(true);
      setUseWhisper(true); // Auto-enable Whisper after download

      // Initialize AudioRecorder for Whisper mode
      audioRecorderRef.current = new AudioRecorder({
        onAudioLevel: () => { },
        onStateChange: (state) => console.log('[VoiceAssistant] AudioRecorder:', state),
      });
    } catch (error) {
      console.error('[VoiceAssistant] Failed to download AI:', error);
      setErrorMessage(t.voiceAssistant?.aiNotReady || 'Failed to load AI models');
    } finally {
      setAiLoading(false);
      setAiProgress(null);
    }
  };

  const startListening = async () => {
    // Use Whisper AI mode if available and enabled
    if (useWhisper && aiReady && audioRecorderRef.current) {
      try {
        setState('listening');
        setTranscript('');
        setParsedCommand(null);
        setErrorMessage('');
        await audioRecorderRef.current.start();
        return;
      } catch (error) {
        console.error('[VoiceAssistant] Failed to start audio recorder:', error);
        setErrorMessage(t.voiceAssistant?.couldNotStartRecording || 'Could not start recording');
        setState('error');
        return;
      }
    }

    // Fallback to Web Speech API
    const SpeechRecognitionAPI = window.SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      console.error('[VoiceAssistant] Web Speech API not supported');
      setErrorMessage(t.voiceAssistant?.notSupported || 'Speech recognition not supported in this browser');
      setState('error');
      return;
    }

    try {
      console.log('[VoiceAssistant] Starting Web Speech API...');

      const recognition = new SpeechRecognitionAPI();
      recognition.continuous = true; // Keep listening until we stop it
      recognition.interimResults = true;
      recognition.lang = locale === 'nl' ? 'nl-NL' : 'en-US';
      recognition.maxAlternatives = 1;

      speechRecognitionRef.current = recognition;

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.isFinal) {
            finalTranscript += result[0].transcript;
          } else {
            interimTranscript += result[0].transcript;
          }
        }

        console.log('[VoiceAssistant] onresult:', { finalTranscript, interimTranscript });
        const newTranscript = finalTranscript || interimTranscript;
        setTranscript(newTranscript);
        transcriptRef.current = newTranscript; // Keep ref in sync
      };

      recognition.onaudiostart = () => {
        console.log('[VoiceAssistant] Audio capture started - microphone is working');
      };

      recognition.onspeechstart = () => {
        console.log('[VoiceAssistant] Speech detected!');
      };

      recognition.onspeechend = () => {
        console.log('[VoiceAssistant] Speech ended');
      };

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        console.error('[VoiceAssistant] Speech recognition error:', event.error);
        // Don't show error for no-speech if we're still listening - user can just keep trying
        if (event.error === 'no-speech') {
          console.log('[VoiceAssistant] No speech detected yet, but still listening...');
          // Don't set error state - let user continue or manually stop
          return;
        } else if (event.error === 'not-allowed') {
          setErrorMessage(t.voiceAssistant?.micDenied || 'Microphone access denied');
        } else if (event.error === 'aborted') {
          // Ignore aborted errors (happens when we stop manually)
          return;
        } else {
          setErrorMessage(`${t.voiceAssistant?.micError || 'Error'}: ${event.error}`);
        }
        setState('error');
      };

      recognition.onend = () => {
        console.log('[VoiceAssistant] Speech recognition ended');
        // Don't auto-process here - let stopListening handle it
      };

      recognition.start();
      setState('listening');
      setTranscript('');
      setParsedCommand(null);
      setErrorMessage('');

    } catch (error) {
      console.error('[VoiceAssistant] Failed to start speech recognition:', error);
      setErrorMessage(t.voiceAssistant?.couldNotStartRecording || 'Could not start recording');
      setState('error');
    }
  };


  // Process the transcript text directly (receives text as parameter to avoid stale closures)
  const processTranscriptText = async (transcriptText: string) => {
    if (!transcriptText || transcriptText.length < 2) {
      setErrorMessage(t.voiceAssistant?.noSpeechDetected || 'No speech detected');
      setState('error');
      return;
    }

    setState('processing');
    console.log('[VoiceAssistant] Processing transcript:', transcriptText);

    try {
      // Parse the command using legacy parser (no AI downloads required)
      console.log('[VoiceAssistant] Using legacy parsing');
      const command = parseVoiceCommand(transcriptText);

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
      console.error('[VoiceAssistant] Error during parsing:', error);
      setState('error');
      setErrorMessage(t.voiceAssistant?.errorProcessing || 'Error processing');
    }
  };

  const stopListening = async () => {
    // Stop Whisper AI audio recording
    if (useWhisper && audioRecorderRef.current && audioRecorderRef.current.isRecording()) {
      try {
        setState('processing');
        const audioBlob = await audioRecorderRef.current.stop();

        if (!audioBlob || audioBlob.size === 0) {
          setErrorMessage(t.voiceAssistant?.noAudioRecorded || 'No audio recorded');
          setState('error');
          return;
        }

        console.log('[VoiceAssistant] Audio recorded, transcribing with Whisper...');
        const transcriptionResult = await transcribeAudio(audioBlob);

        if (transcriptionResult.text && transcriptionResult.text.length >= 2) {
          await processTranscriptText(transcriptionResult.text);
        } else {
          setErrorMessage(t.voiceAssistant?.noSpeechDetected || 'No speech detected');
          setState('error');
        }
        return;
      } catch (error) {
        console.error('[VoiceAssistant] Error stopping audio recorder:', error);
        setErrorMessage(t.voiceAssistant?.errorProcessing || 'Error processing');
        setState('error');
        return;
      }
    }

    // Stop Web Speech API recognition
    if (speechRecognitionRef.current) {
      speechRecognitionRef.current.stop();
      speechRecognitionRef.current = null;
    }

    // Use ref to get latest transcript (avoids stale closure)
    const currentTranscript = transcriptRef.current.trim();
    console.log('[VoiceAssistant] stopListening, transcript:', currentTranscript);

    if (currentTranscript && currentTranscript.length >= 2) {
      // Directly process instead of calling processTranscript (which also has stale closure)
      processTranscriptText(currentTranscript);
    } else {
      setErrorMessage(t.voiceAssistant?.noSpeechDetected || 'No speech detected');
      setState('error');
    }
  };

  const handleClose = () => {
    stopListening();
    cancelSpeech();
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setTranscript('');
    setTextInput('');
    setParsedCommand(null);
    setState('idle');
    onClose();
  };

  // Handle text input submission
  const handleTextSubmit = () => {
    const text = textInput.trim();
    if (text.length >= 2) {
      processTranscriptText(text);
    } else {
      setErrorMessage(t.voiceAssistant?.tooShort || 'Too short');
      setState('error');
    }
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
              <Sparkles className="w-5 h-5 text-zinc-400" />
              <h2 className="text-lg font-medium text-zinc-200">{t.voiceAssistant?.title || 'Voice Assistant'}</h2>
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
                onClick={() => {
                  setUseTextInput(!useTextInput);
                  if (!useTextInput) stopListening(); // Stop voice when switching to text
                }}
                className={`transition-colors ${useTextInput ? 'text-violet-400' : 'text-zinc-500 hover:text-zinc-300'}`}
                aria-label="Toggle text input"
                title={useTextInput ? 'Switch to voice' : 'Switch to keyboard'}
              >
                {useTextInput ? <Mic size={18} /> : <Keyboard size={18} />}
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

          {/* Input Area - Text or Microphone */}
          <div className="flex justify-center mb-6">
            {useTextInput ? (
              /* Text Input Mode */
              <div className="w-full space-y-3">
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && textInput.trim().length >= 2) {
                      handleTextSubmit();
                    }
                  }}
                  placeholder={t.voiceAssistant?.textInputPlaceholder || 'Type your task here...'}
                  className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-3 text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-violet-500 transition-colors"
                  autoFocus
                />
                <Button
                  onClick={handleTextSubmit}
                  disabled={textInput.trim().length < 2}
                  className="w-full"
                >
                  {t.voiceAssistant?.parseTask || 'Parse Task'}
                </Button>
              </div>
            ) : (
              /* Voice Input Mode - Microphone Button */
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
            )}
          </div>

          {/* Status Text */}
          <div className="text-center mb-6 min-h-[60px]">
            {state === 'idle' && !useTextInput && (
              <div className="space-y-2">
                <p className="text-zinc-400 text-sm">{t.voiceAssistant?.clickToStart || 'Click the microphone to start'}</p>
              </div>
            )}
            {state === 'listening' && !useTextInput && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="space-y-2"
              >
                <div className="flex items-center justify-center gap-2">
                  <p className="text-zinc-300 text-sm font-medium">{t.voiceAssistant?.recording || 'Listening...'}</p>
                  <motion.div
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 0.5, repeat: Infinity }}
                    className="w-2 h-2 rounded-full bg-red-400"
                  />
                </div>
                {/* Show real-time transcript */}
                {transcript ? (
                  <p className="text-zinc-200 text-sm bg-zinc-800/50 px-3 py-2 rounded-lg">
                    "{transcript}"
                  </p>
                ) : (
                  <p className="text-zinc-500 text-xs italic">
                    {t.voiceAssistant?.speakClearly || 'Speak clearly into the microphone...'}
                  </p>
                )}
                <p className="text-zinc-700 text-xs">{t.voiceAssistant?.clickStopWhenDone || 'Click "Stop" when done'}</p>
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
