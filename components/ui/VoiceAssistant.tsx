import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, X, Plus, Clock, ListTodo } from 'lucide-react';
import {
  parseVoiceCommand,
  formatDuration,
  type VoiceCommand,
} from '../../lib/voiceAssistant';
import { Button } from './Button';
import { useLocale } from '../../hooks/useLocale';

interface VoiceAssistantProps {
  onTaskCreated: (title: string, duration: number, subtasks?: string[]) => void;
  onClose: () => void;
  isOpen: boolean;
}

type Mode = 'idle' | 'listening' | 'processing';

// Debounce hook for live parsing
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debouncedValue;
}

export function VoiceAssistant({ onTaskCreated, onClose, isOpen }: VoiceAssistantProps) {
  const { t, locale } = useLocale();

  // Core state
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<Mode>('idle');
  const [parsedTask, setParsedTask] = useState<VoiceCommand | null>(null);
  const [error, setError] = useState('');
  const [isVoiceSupported, setIsVoiceSupported] = useState(true);

  // Refs
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Debounced input for live parsing
  const debouncedInput = useDebounce(input, 300);

  // Check Web Speech API support
  useEffect(() => {
    const SpeechRecognitionAPI = window.SpeechRecognition || (window as any).webkitSpeechRecognition;
    setIsVoiceSupported(!!SpeechRecognitionAPI);
  }, []);

  // Focus input when modal opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Live parsing as user types
  useEffect(() => {
    if (debouncedInput.length >= 2) {
      parseInput(debouncedInput);
    } else {
      setParsedTask(null);
    }
  }, [debouncedInput]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cleanup on close
  useEffect(() => {
    if (!isOpen) {
      stopListening();
      setMode('idle');
      setError('');
    }
  }, [isOpen]);

  // Parse input text into task
  const parseInput = useCallback((text: string) => {
    try {
      const command = parseVoiceCommand(text);

      if (command.action === 'add_task' && command.taskTitle) {
        setParsedTask(command);
        setError('');
      } else {
        setParsedTask(null);
      }
    } catch (err) {
      console.error('[VoiceAssistant] Parse error:', err);
    }
  }, []);

  // Start listening with Web Speech API
  const startListening = () => {
    const SpeechRecognitionAPI = window.SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setError('Spraakherkenning wordt niet ondersteund');
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'nl-NL'; // Always use Dutch

      recognition.onstart = () => {
        console.log('[VoiceAssistant] Listening started');
        setMode('listening');
        setError('');
      };

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInput(transcript);
      };

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        console.error('[VoiceAssistant] Speech error:', event.error);
        if (event.error === 'no-speech') {
          // Don't show error for no speech - user might still be about to speak
          return;
        }
        if (event.error === 'not-allowed') {
          setError('Microfoon geblokkeerd');
        } else {
          setError('Spraakherkenning fout');
        }
        setMode('idle');
      };

      recognition.onend = () => {
        console.log('[VoiceAssistant] Listening ended');
        if (mode === 'listening') {
          setMode('idle');
        }
      };

      recognitionRef.current = recognition;
      recognition.start();

    } catch (err) {
      console.error('[VoiceAssistant] Failed to start:', err);
      setError('Kon spraakherkenning niet starten');
      setMode('idle');
    }
  };

  // Stop listening
  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setMode('idle');
  };

  // Toggle listening
  const toggleListening = () => {
    if (mode === 'listening') {
      stopListening();
    } else {
      startListening();
    }
  };

  // Create the task
  const handleSubmit = () => {
    if (!parsedTask?.taskTitle) return;

    onTaskCreated(
      parsedTask.taskTitle,
      parsedTask.duration || 25,
      parsedTask.subtasks
    );

    // Reset and close
    setInput('');
    setParsedTask(null);
    onClose();
  };

  // Handle close
  const handleClose = () => {
    stopListening();
    setInput('');
    setParsedTask(null);
    setError('');
    setMode('idle');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        onClick={handleClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 10 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 10 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-md overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
            <h2 className="text-lg font-medium text-zinc-100">
              {t.voiceAssistant?.newTask || 'Nieuwe Taak'}
            </h2>
            <button
              onClick={handleClose}
              className="text-zinc-500 hover:text-zinc-300 transition-colors p-1"
            >
              <X size={20} />
            </button>
          </div>

          {/* Input Section */}
          <div className="p-4 space-y-4">
            {/* Text Input with Voice Button */}
            <div className="relative">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && parsedTask?.taskTitle) {
                    handleSubmit();
                  }
                }}
                placeholder="Bijv. 'voetbal 30 minuten'"
                className="w-full bg-zinc-800/50 border border-zinc-700 rounded-xl px-4 py-3 pr-14 text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500/50 transition-all"
                disabled={mode === 'processing'}
              />

              {/* Voice Button */}
              {isVoiceSupported && (
                <button
                  onClick={toggleListening}
                  disabled={mode === 'processing'}
                  className={`absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg transition-colors ${mode === 'listening'
                    ? 'bg-red-500/20 text-red-400'
                    : 'bg-zinc-700/50 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-300'
                    }`}
                  title={mode === 'listening' ? 'Stop' : 'Dicteren'}
                >
                  {mode === 'listening' ? (
                    <motion.div
                      animate={{ scale: [1, 1.2, 1] }}
                      transition={{ duration: 0.8, repeat: Infinity }}
                    >
                      <MicOff size={18} />
                    </motion.div>
                  ) : (
                    <Mic size={18} />
                  )}
                </button>
              )}
            </div>

            {/* Listening Indicator */}
            {mode === 'listening' && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-2 text-sm text-zinc-400"
              >
                <motion.div
                  animate={{ scale: [1, 1.3, 1] }}
                  transition={{ duration: 1, repeat: Infinity }}
                  className="w-2 h-2 bg-red-500 rounded-full"
                />
                Luisteren... Spreek nu.
              </motion.div>
            )}

            {/* Error Message */}
            {error && (
              <motion.p
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-sm text-red-400 flex items-center gap-2"
              >
                <MicOff size={14} />
                {error}
              </motion.p>
            )}

            {/* Task Preview */}
            {parsedTask?.taskTitle && (
              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3 bg-zinc-800/50 border border-zinc-700/50 rounded-xl space-y-2"
              >
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 bg-violet-500/20 rounded-lg flex items-center justify-center flex-shrink-0">
                    <ListTodo size={16} className="text-violet-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-zinc-100 font-medium truncate">
                      {parsedTask.taskTitle}
                    </p>
                    <div className="flex items-center gap-2 mt-1 text-sm text-zinc-400">
                      <Clock size={12} />
                      <span>{formatDuration(parsedTask.duration || 25)}</span>
                    </div>
                  </div>
                </div>

                {/* Subtasks */}
                {parsedTask.subtasks && parsedTask.subtasks.length > 0 && (
                  <div className="pl-11 space-y-1">
                    {parsedTask.subtasks.map((subtask, i) => (
                      <div key={i} className="flex items-center gap-2 text-sm text-zinc-400">
                        <div className="w-1.5 h-1.5 bg-zinc-600 rounded-full" />
                        <span className="truncate">{subtask}</span>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </div>

          {/* Actions */}
          <div className="px-4 pb-4 flex gap-3">
            <Button
              onClick={handleClose}
              className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
            >
              Annuleren
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!parsedTask?.taskTitle}
              className="flex-1 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus size={18} />
              Toevoegen
            </Button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
