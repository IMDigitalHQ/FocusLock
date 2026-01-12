/**
 * Voice Assistant - AI-Powered Speech-to-Text with Deep Learning
 *
 * Geavanceerde spraakassistent met lokale AI modellen:
 * - Whisper (Transformers.js) voor nauwkeurige transcriptie
 * - Intelligente NLP voor task parsing
 * - Context-aware suggesties
 * - Volledig privacy-preserving (lokaal)
 *
 * Ondersteunt zowel Nederlandse als Engelse commando's, inclusief subtaken.
 *
 * NOTE: AI features are lazy-loaded via lazyAI.ts to reduce bundle size.
 * The heavy AI libraries (~2MB) are only loaded when user opens Voice Assistant.
 */

import { loadAIEngine, isAIEngineLoaded, type AILoadingProgress } from './lazyAI';
import type { TranscriptionResult, TaskUnderstanding } from './aiEngine';

export interface VoiceCommand {
  action: 'add_task' | 'unknown';
  taskTitle?: string;
  duration?: number;
  subtasks?: string[];
  priority?: 'low' | 'medium' | 'high';
  tags?: string[];
  confidence: number;
  reasoning?: string;
}

export interface SpeechRecognitionResult {
  transcript: string;
  confidence: number;
  isFinal: boolean;
}

/**
 * Initialize Web Speech API
 * Returns SpeechRecognition instance or null if not supported
 */
export function initSpeechRecognition(): SpeechRecognition | null {
  // Check for browser support
  const SpeechRecognition = window.SpeechRecognition || (window as any).webkitSpeechRecognition;

  if (!SpeechRecognition) {
    console.warn('Speech Recognition API not supported in this browser');
    return null;
  }

  const recognition = new SpeechRecognition();

  // Configuration for better speech detection
  recognition.continuous = false; // Stop after getting final result
  recognition.interimResults = true; // Show interim results while speaking
  recognition.maxAlternatives = 1;

  // Try auto-detect first (works better in Chrome)
  // If that doesn't work, we'll default to Dutch
  try {
    // @ts-ignore - some browsers support this
    recognition.lang = '';  // Auto-detect
  } catch (e) {
    recognition.lang = 'nl-NL';
  }

  // If auto-detect not supported, use Dutch
  if (!recognition.lang) {
    recognition.lang = 'nl-NL';
  }

  return recognition;
}

/**
 * Check if Speech Recognition is supported
 */
export function isSpeechRecognitionSupported(): boolean {
  return !!(window.SpeechRecognition || (window as any).webkitSpeechRecognition);
}

/**
 * Extract subtasks from text using various patterns
 */
function extractSubtasks(text: string): { cleanText: string; subtasks: string[] } {
  const subtasks: string[] = [];
  let cleanText = text;

  // Pattern 1: "met subtaak/subtaken X, Y en Z"
  // Pattern 2: "met subtasks X, Y and Z"
  const subtaskPatterns = [
    // Nederlands
    /\s+(?:met|inclusief|en)\s+(?:subtaak|subtaken|sub-taak|sub-taken|onderdelen?)\s+(.+?)(?:\s+voor\s+\d+|\s*$)/i,
    // English
    /\s+(?:with|including|and)\s+(?:subtask|subtasks|sub-task|sub-tasks)\s+(.+?)(?:\s+for\s+\d+|\s*$)/i,
  ];

  for (const pattern of subtaskPatterns) {
    const match = text.match(pattern);
    if (match) {
      const subtaskText = match[1];

      // Parse list: "1, 2 en 3" or "een, twee, drie" or "taak 1, taak 2"
      // Split by common separators: comma, "en", "and"
      const items = subtaskText
        .split(/[,]+|(?:\s+en\s+)|(?:\s+and\s+)/gi)
        .map(s => s.trim())
        .filter(s => s.length > 0);

      // Clean up each subtask
      items.forEach(item => {
        // Remove leading numbers/bullets: "1.", "1)", "- "
        let cleaned = item.replace(/^\d+[.)]\s*/, '').replace(/^[-•]\s*/, '').trim();

        // Remove "subtaak" prefix if present
        cleaned = cleaned.replace(/^(?:subtaak|sub-taak|subtask|sub-task)\s+/i, '');

        if (cleaned.length > 0) {
          subtasks.push(cleaned);
        }
      });

      // Remove the subtask part from original text
      cleanText = text.replace(match[0], '').trim();
      break;
    }
  }

  return { cleanText, subtasks };
}

/**
 * Extract duration from text
 */
function extractDuration(text: string): { cleanText: string; duration: number | null } {
  const durationPatterns = [
    // "voor 45 minuten", "voor 45 min"
    /\s+(?:voor|gedurende|van)\s+(\d+)\s*(?:minuten|minuut|min)/gi,
    // "45 minuten", "45 min" (standalone)
    /(\d+)\s*(?:minuten|minuut|min)(?:\s|$)/gi,
  ];

  for (const pattern of durationPatterns) {
    const match = text.match(pattern);
    if (match) {
      const durationMatch = text.match(/(\d+)/);
      if (durationMatch) {
        const duration = parseInt(durationMatch[1]);
        const cleanText = text.replace(pattern, '').trim();
        return { cleanText, duration };
      }
    }
  }

  return { cleanText: text, duration: null };
}

/**
 * Clean up filler words and normalize text
 */
function cleanFillerWords(text: string): string {
  return text
    // Remove articles at start
    .replace(/^(?:de|het|een|the|a|an)\s+/i, '')
    // Remove "toe" at end
    .replace(/\s+(?:toe|toevoegen)$/i, '')
    // Remove "genaamd" / "named"
    .replace(/\s+(?:genaamd|genoemd|called|named|titled)\s+/gi, ' ')
    // Remove "met naam" / "with name"
    .replace(/\s+(?:met\s+(?:de\s+)?naam|with\s+(?:the\s+)?name)\s+/gi, ' ')
    // Remove extra whitespace
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Validate if extracted text is a valid task title
 * Returns false if it's likely a sentence fragment or invalid input
 */
function isValidTaskTitle(text: string): boolean {
  // Too short (less than 2 chars)
  if (text.length < 2) return false;

  // Too long (likely a full sentence, not a task name)
  if (text.length > 100) return false;

  // Check for sentence indicators (verbs + subjects that make it a full sentence)
  const sentenceIndicators = [
    // Dutch sentence patterns
    /\b(?:als|wanneer|omdat|dat|die|waar|hoe|waarom|wat)\s+\w+\s+\w+/i, // subordinate clauses
    /\b(?:ik|jij|je|hij|zij|we|jullie|zij)\s+(?:wil|wilt|moet|moeten|kan|kunnen|zal|zullen|ga|gaan)\b/i, // subject + modal verb
    /\b(?:dit|dat|deze|die)\s+(?:is|zijn|was|waren)\b/i, // demonstrative + to be
    /\bals\s+\w+\s+(?:dit|dat|deze|iets)\s+(?:zeg|zegt|zeggen)\b/i, // "als ik dit zeg"

    // English sentence patterns
    /\b(?:when|if|because|that|which|where|how|why|what)\s+\w+\s+\w+/i,
    /\b(?:i|you|he|she|we|they)\s+(?:want|need|can|will|should|must|am|is|are)\b/i,
    /\b(?:this|that|these|those)\s+(?:is|are|was|were)\b/i,
  ];

  for (const pattern of sentenceIndicators) {
    if (pattern.test(text)) {
      return false;
    }
  }

  // Check for multiple complete verbs (suggests a sentence, not a task name)
  const verbPatterns = [
    /\b(?:maak|voeg|zet|doe|geef|neem|krijg|zeg|heb|ben|ga|kom)\b.*\b(?:voor|aan|op|in|uit)\b/i,
  ];

  for (const pattern of verbPatterns) {
    if (pattern.test(text)) {
      return false;
    }
  }

  // Check for question words at start (not a task)
  if (/^(?:hoe|wat|wanneer|waar|waarom|wie|welke|how|what|when|where|why|who|which)\b/i.test(text)) {
    return false;
  }

  // Check for command artifacts that weren't cleaned
  const commandArtifacts = [
    /^(?:opdracht|commando|command|instruction)\b/i,
    /\b(?:voor genaamd|voor genoemd)\b/i, // leftover parsing artifacts
  ];

  for (const pattern of commandArtifacts) {
    if (pattern.test(text)) {
      return false;
    }
  }

  return true;
}

/**
 * Parse natural language command using AI
 * Uses local AI model for intelligent understanding
 * Automatically loads AI if not yet loaded
 */
export async function parseVoiceCommandAI(
  transcript: string,
  context?: { recentTasks?: string[] }
): Promise<VoiceCommand> {
  try {
    // Lazy load AI engine if not already loaded
    const aiEngine = await loadAIEngine();

    // Use AI engine for intelligent parsing
    const understanding = await aiEngine.parseTask(transcript, context);

    return {
      action: understanding.action,
      taskTitle: understanding.taskTitle,
      duration: understanding.duration,
      subtasks: understanding.subtasks,
      priority: understanding.priority,
      tags: understanding.tags,
      confidence: understanding.confidence,
      reasoning: understanding.reasoning,
    };
  } catch (error) {
    console.error('[VoiceAssistant] AI parsing failed, falling back to legacy parser:', error);
    // Fallback to legacy regex-based parser
    return parseVoiceCommandLegacy(transcript);
  }
}

/**
 * Legacy parser (regex-based) - kept as fallback
 * Parse natural language command into structured data
 * Supports various phrasings in Dutch and English, including subtasks
 */
export function parseVoiceCommandLegacy(transcript: string): VoiceCommand {
  const normalizedText = transcript.toLowerCase().trim();

  // Step 1: Detect if this is a task creation command
  const isTaskCommand = /(?:voeg|maak|creëer|zet|add|create|make|new).*(?:taak|task)/i.test(normalizedText);

  if (!isTaskCommand && normalizedText.length < 50) {
    // Fallback: if short text without command words, treat as implicit task
    // Extract duration and subtasks first
    let workingText = normalizedText;

    const { cleanText: afterDuration, duration } = extractDuration(workingText);
    workingText = afterDuration;

    const { cleanText: afterSubtasks, subtasks } = extractSubtasks(workingText);
    workingText = afterSubtasks;

    const title = cleanFillerWords(workingText);

    // Validate the title before accepting as implicit task
    if (title.length >= 2 && isValidTaskTitle(title)) {
      return {
        action: 'add_task',
        taskTitle: title,
        duration: duration || 25,
        subtasks: subtasks.length > 0 ? subtasks : undefined,
        confidence: 0.6,
      };
    }
  }

  // Step 2: For explicit task commands, extract components intelligently
  let workingText = normalizedText;

  // Remove command prefix: "voeg een nieuwe taak toe", "maak een taak", etc.
  const commandPrefixes = [
    /^(?:voeg|zet)\s+(?:een\s+)?(?:nieuwe\s+)?taak\s+toe\s*/i,
    /^(?:maak|creëer)\s+(?:een\s+)?(?:nieuwe\s+)?taak\s*/i,
    /^(?:nieuwe\s+)?taak\s*/i,
    /^(?:add|create|make)\s+(?:a\s+)?(?:new\s+)?task\s*/i,
    /^(?:new\s+)?task\s*/i,
  ];

  for (const prefix of commandPrefixes) {
    workingText = workingText.replace(prefix, '');
  }

  // Remove "genaamd", "genoemd", "called", "named" that appear after command
  workingText = workingText.replace(/^\s*(?:genaamd|genoemd|called|named|titled)\s+/i, '');

  // Step 3: Extract duration (must come before subtasks to avoid conflicts)
  const { cleanText: afterDuration, duration } = extractDuration(workingText);
  workingText = afterDuration;

  // Step 4: Extract subtasks
  const { cleanText: afterSubtasks, subtasks } = extractSubtasks(workingText);
  workingText = afterSubtasks;

  // Step 5: Clean up remaining text to get task title
  let taskTitle = cleanFillerWords(workingText);

  // Additional cleanup: remove quotes
  taskTitle = taskTitle.replace(/^["'"`]+|["'"`]+$/g, '');

  // Step 6: Validate task title
  if (!isValidTaskTitle(taskTitle)) {
    return {
      action: 'unknown',
      confidence: 0,
    };
  }

  // Step 7: Return validated task
  if (taskTitle.length >= 2) {
    return {
      action: 'add_task',
      taskTitle,
      duration: duration || 25,
      subtasks: subtasks.length > 0 ? subtasks : undefined,
      confidence: 0.9,
    };
  }

  // No valid task found
  return {
    action: 'unknown',
    confidence: 0,
  };
}

// Default parseVoiceCommand uses legacy parser (synchronous)
// For AI parsing, use parseVoiceCommandAI() directly
export const parseVoiceCommand = parseVoiceCommandLegacy;

/**
 * Check if AI models are loaded and ready
 */
export function isAIReady(): boolean {
  return isAIEngineLoaded();
}

/**
 * Initialize AI models in the background
 * Call this early to pre-load models
 * Provides progress callback for loading UI
 */
export async function initializeAI(onProgress?: (progress: AILoadingProgress) => void): Promise<void> {
  const aiEngine = await loadAIEngine(onProgress);
  // AI engine is initialized during load
  return;
}

/**
 * Get AI model loading state
 */
export async function getAIState() {
  if (!isAIEngineLoaded()) {
    return {
      whisperLoaded: false,
      nlpLoaded: false,
      isLoading: false,
      error: null,
    };
  }
  // This is safe because we checked isAIEngineLoaded first
  const { aiEngine } = await import('./aiEngine');
  return aiEngine.getState();
}

/**
 * Subscribe to AI state changes
 * Note: Only works if AI is already loaded
 */
export function subscribeToAI(listener: (state: any) => void): () => void {
  if (!isAIEngineLoaded()) {
    // Return no-op unsubscribe if AI not loaded yet
    return () => {};
  }
  // This is safe because we checked isAIEngineLoaded first
  let unsubscribe: (() => void) | null = null;
  import('./aiEngine').then(({ aiEngine }) => {
    unsubscribe = aiEngine.subscribe(listener);
  });
  return () => {
    if (unsubscribe) unsubscribe();
  };
}

/**
 * Transcribe audio blob using Whisper AI
 * Much more accurate than Web Speech API
 * Automatically loads AI if not yet loaded
 */
export async function transcribeAudio(
  audioBlob: Blob,
  language: 'nl' | 'en' = 'nl'
): Promise<TranscriptionResult> {
  const aiEngine = await loadAIEngine();
  return aiEngine.transcribe(audioBlob, language);
}

/**
 * Format duration in natural language (Dutch)
 */
export function formatDuration(minutes: number): string {
  if (minutes === 1) return '1 minuut';
  if (minutes < 60) return `${minutes} minuten`;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (remainingMinutes === 0) {
    return hours === 1 ? '1 uur' : `${hours} uur`;
  }

  return `${hours} uur en ${remainingMinutes} minuten`;
}

/**
 * Generate helpful suggestions for voice commands
 */
export function getVoiceCommandExamples(): string[] {
  return [
    'Voeg een taak toe genaamd voetballen',
    'Maak een taak code review voor 45 minuten',
    'Nieuwe taak rapportage schrijven met subtaken inleiding, analyse en conclusie',
    'Voeg project planning toe voor 60 minuten',
    'Taak emails beantwoorden met subtaak urgent en normaal',
  ];
}

/**
 * Voice feedback - Text-to-Speech confirmation
 */
export function speakConfirmation(message: string): void {
  if (!('speechSynthesis' in window)) return;

  const utterance = new SpeechSynthesisUtterance(message);
  utterance.lang = 'nl-NL';
  utterance.rate = 1.0;
  utterance.pitch = 1.0;
  utterance.volume = 0.8;

  window.speechSynthesis.speak(utterance);
}

/**
 * Cancel any ongoing speech synthesis
 */
export function cancelSpeech(): void {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
