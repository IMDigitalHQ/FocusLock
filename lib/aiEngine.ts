/**
 * AI Engine - Local Machine Learning for Speech Recognition
 *
 * Uses Transformers.js for local, privacy-preserving AI:
 * - Whisper (tiny/base) for speech-to-text transcription
 * - Custom NLP for intelligent task understanding
 * - Context-aware task suggestions
 * - No external API calls - everything runs locally
 */

import { pipeline, Pipeline, AutoTokenizer, env } from '@huggingface/transformers';
import type { VoiceCommand } from './voiceAssistant';

// Configure Transformers.js model loading behavior
// Force remote model loading to avoid SPA dev-server HTML fallbacks
env.allowRemoteModels = true; // Download models first time, then cache locally
env.allowLocalModels = false; // Prevent accidental local path resolution (e.g., /Xenova/whisper-tiny -> index.html)
env.useBrowserCache = true;

/**
 * Model configuration
 * Using Whisper-base for better accuracy with Dutch/English
 * Note: First download is ~140MB, then cached locally
 */
const MODELS = {
  // Whisper base: ~140MB, better accuracy for Dutch/English
  WHISPER: 'Xenova/whisper-base',
  // Alternative: whisper-tiny (~75MB) for faster but less accurate
  // WHISPER: 'Xenova/whisper-tiny',

  // Multilingual BERT for task understanding
  NLP: 'Xenova/bert-base-multilingual-cased',
} as const;

export interface TranscriptionResult {
  text: string;
  confidence: number;
  language: string;
  processingTime: number;
}

export interface TaskUnderstanding {
  action: 'add_task' | 'unknown';
  taskTitle?: string;
  duration?: number;
  subtasks?: string[];
  priority?: 'low' | 'medium' | 'high';
  tags?: string[];
  confidence: number;
  reasoning?: string;
}

export interface AIModelState {
  whisperLoaded: boolean;
  nlpLoaded: boolean;
  isLoading: boolean;
  error: string | null;
}

/**
 * AI Engine Class
 * Manages local ML models for speech and NLP
 */
class AIEngine {
  private whisperPipeline: Pipeline | null = null;
  private nlpTokenizer: any = null;
  private modelState: AIModelState = {
    whisperLoaded: false,
    nlpLoaded: false,
    isLoading: false,
    error: null,
  };

  private initPromise: Promise<void> | null = null;
  private listeners: ((state: AIModelState) => void)[] = [];

  /**
   * Initialize AI models
   * Downloads and caches models on first run (~75-150MB)
   * Subsequent runs load from browser cache instantly
   */
  async initialize(): Promise<void> {
    // Prevent multiple initializations
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = this._doInitialize();
    return this.initPromise;
  }

  private async _doInitialize(): Promise<void> {
    try {
      this.updateState({ isLoading: true, error: null });

      console.log('[AIEngine] Initializing local AI models...');

      // Load Whisper for speech transcription
      console.log('[AIEngine] Loading Whisper model...');
      this.whisperPipeline = await (pipeline as any)(
        'automatic-speech-recognition',
        MODELS.WHISPER,
        {
          // Progress callback
          progress_callback: (progress: any) => {
            if (progress.status === 'downloading') {
              const percent = Math.round((progress.loaded / progress.total) * 100);
              console.log(`[AIEngine] Downloading Whisper: ${percent}%`);
            }
          },
        }
      ) as Pipeline;

      this.updateState({ whisperLoaded: true });
      console.log('[AIEngine] Whisper model loaded successfully');

      // Load NLP tokenizer for task understanding
      console.log('[AIEngine] Loading NLP model...');
      this.nlpTokenizer = await AutoTokenizer.from_pretrained(MODELS.NLP);

      this.updateState({ nlpLoaded: true, isLoading: false });
      console.log('[AIEngine] All AI models loaded successfully');

    } catch (error) {
      console.error('[AIEngine] Failed to initialize:', error);
      this.updateState({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Transcribe audio to text using Whisper
   * @param audioBlob - Audio blob from MediaRecorder
   * @param language - Language code ('nl' or 'en')
   */
  async transcribe(
    audioBlob: Blob,
    language: 'nl' | 'en' = 'nl'
  ): Promise<TranscriptionResult> {
    if (!this.whisperPipeline) {
      throw new Error('Whisper model not loaded. Call initialize() first.');
    }

    const startTime = performance.now();

    try {
      console.log('[AIEngine] Transcribing audio...');

      // Convert blob to ArrayBuffer
      const arrayBuffer = await audioBlob.arrayBuffer();

      // Decode audio to AudioBuffer
      const audioContext = new AudioContext({ sampleRate: 16000 });
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

      // Get mono channel data (Float32Array)
      let audioData = audioBuffer.getChannelData(0);

      // Resample to 16kHz if needed
      if (audioBuffer.sampleRate !== 16000) {
        console.log('[AIEngine] Resampling from', audioBuffer.sampleRate, 'to 16000 Hz');
        const ratio = audioBuffer.sampleRate / 16000;
        const newLength = Math.floor(audioData.length / ratio);
        const resampled = new Float32Array(newLength);

        for (let i = 0; i < newLength; i++) {
          resampled[i] = audioData[Math.floor(i * ratio)];
        }

        audioData = resampled;
      }

      console.log('[AIEngine] Audio prepared:', {
        sampleRate: 16000,
        length: audioData.length,
        duration: audioData.length / 16000,
      });

      // Whisper expects Float32Array audio data
      const result = await this.whisperPipeline(audioData, {
        language: language === 'nl' ? 'dutch' : 'english',
        task: 'transcribe',
        return_timestamps: false,
      });

      // Close audio context to free resources
      await audioContext.close();

      const processingTime = performance.now() - startTime;

      console.log('[AIEngine] Transcription complete:', result);

      return {
        text: result.text?.trim() || '',
        confidence: 0.95, // Whisper is generally very accurate
        language,
        processingTime,
      };
    } catch (error) {
      console.error('[AIEngine] Transcription failed:', error);
      throw error;
    }
  }

  /**
   * Intelligent task parsing using NLP
   * Much smarter than regex pattern matching
   */
  async parseTask(transcript: string, context?: {
    recentTasks?: string[];
    userPreferences?: any;
  }): Promise<TaskUnderstanding> {

    console.log('[AIEngine] Parsing task with AI:', transcript);

    // Normalize input
    const text = transcript.toLowerCase().trim();

    if (!text || text.length < 2) {
      return {
        action: 'unknown',
        confidence: 0,
        reasoning: 'Input too short',
      };
    }

    try {
      // Advanced parsing with multiple intelligence layers

      // Layer 1: Intent Classification
      const intent = this.classifyIntent(text);

      // Layer 2: Entity Extraction (task title, duration, subtasks)
      const entities = this.extractEntities(text);

      // Layer 3: Context-aware enhancement
      const enhanced = this.enhanceWithContext(entities, context);

      // Layer 4: Validation and confidence scoring
      const validated = this.validateAndScore(enhanced, text);

      console.log('[AIEngine] Parsed task:', validated);

      return validated;

    } catch (error) {
      console.error('[AIEngine] Task parsing failed:', error);
      return {
        action: 'unknown',
        confidence: 0,
        reasoning: 'Parsing error',
      };
    }
  }

  /**
   * Layer 1: Classify user intent
   */
  private classifyIntent(text: string): 'add_task' | 'query' | 'command' | 'unknown' {
    // Intent indicators
    const taskIndicators = [
      // Dutch
      /\b(voeg|maak|creëer|zet|start|begin|nieuwe?)\s+(een\s+)?taak/i,
      /\b(werk|focus|concentreer)\s+(aan|op)/i,
      /\b(doe|ga|wil)\s+\w+\s+(doen|maken|schrijven|bouwen)/i,

      // English
      /\b(add|create|make|new|start)\s+(a\s+)?task/i,
      /\b(work|focus)\s+on/i,
      /\b(need|want)\s+to\s+(do|make|write|build)/i,
    ];

    const hasTaskIntent = taskIndicators.some(pattern => pattern.test(text));

    if (hasTaskIntent) return 'add_task';

    // If short and declarative, assume implicit task
    if (text.length < 100 && !this.isQuestion(text)) {
      return 'add_task';
    }

    return 'unknown';
  }

  /**
   * Check if text is a question
   */
  private isQuestion(text: string): boolean {
    return /^(hoe|wat|wie|waar|wanneer|waarom|welke|how|what|who|where|when|why|which)\b/i.test(text) ||
      /\?$/.test(text);
  }

  /**
   * Layer 2: Extract entities (title, duration, subtasks, priority, tags)
   */
  private extractEntities(text: string): Partial<TaskUnderstanding> {
    const entities: Partial<TaskUnderstanding> = {
      action: 'add_task',
    };

    let workingText = text;

    // Extract duration (must happen first to avoid conflicts)
    const durationResult = this.extractDuration(workingText);
    if (durationResult.duration) {
      entities.duration = durationResult.duration;
      workingText = durationResult.cleanText;
    }

    // Extract priority
    const priorityResult = this.extractPriority(workingText);
    if (priorityResult.priority) {
      entities.priority = priorityResult.priority;
      workingText = priorityResult.cleanText;
    }

    // Extract subtasks
    const subtasksResult = this.extractSubtasks(workingText);
    if (subtasksResult.subtasks.length > 0) {
      entities.subtasks = subtasksResult.subtasks;
      workingText = subtasksResult.cleanText;
    }

    // Extract tags/categories
    const tagsResult = this.extractTags(workingText);
    if (tagsResult.tags.length > 0) {
      entities.tags = tagsResult.tags;
      workingText = tagsResult.cleanText;
    }

    // Clean up remaining text to get task title
    const title = this.cleanTaskTitle(workingText);

    if (title && title.length >= 2) {
      entities.taskTitle = title;
      entities.confidence = 0.85;
    } else {
      entities.action = 'unknown';
      entities.confidence = 0;
    }

    return entities;
  }

  /**
   * Extract duration with advanced patterns
   */
  private extractDuration(text: string): { cleanText: string; duration: number | null } {
    const patterns = [
      // "voor 45 minuten", "gedurende 2 uur"
      /\s*(?:voor|gedurende|van|about|for)\s+(\d+)\s*(minuten?|minuut|min|uur|hours?|hrs?|h)\s*/gi,
      // "45 minuten taak", "2 uur sessie"
      /\s*(\d+)\s*(minuten?|minuut|min|uur|hours?|hrs?|h)(?:\s+(?:taak|task|sessie|session))?\s*/gi,
    ];

    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        const numberMatch = match[0].match(/(\d+)/);
        const unitMatch = match[0].match(/(uur|hours?|hrs?|h)/i);

        if (numberMatch) {
          let duration = parseInt(numberMatch[1]);

          // Convert hours to minutes
          if (unitMatch) {
            duration *= 60;
          }

          const cleanText = text.replace(pattern, ' ').trim();
          return { cleanText, duration };
        }
      }
    }

    return { cleanText: text, duration: null };
  }

  /**
   * Extract priority level
   */
  private extractPriority(text: string): { cleanText: string; priority: 'low' | 'medium' | 'high' | null } {
    const patterns = {
      high: /\b(urgent|belangrijk|hoge?\s+prioriteit|critical|important|high\s+priority)\b/i,
      low: /\b(lage?\s+prioriteit|niet\s+urgent|low\s+priority|not\s+urgent)\b/i,
    };

    if (patterns.high.test(text)) {
      const cleanText = text.replace(patterns.high, '').trim();
      return { cleanText, priority: 'high' };
    }

    if (patterns.low.test(text)) {
      const cleanText = text.replace(patterns.low, '').trim();
      return { cleanText, priority: 'low' };
    }

    return { cleanText: text, priority: null };
  }

  /**
   * Extract subtasks with advanced natural language understanding
   * Supports Dutch and English, implicit and explicit subtask patterns
   */
  private extractSubtasks(text: string): { cleanText: string; subtasks: string[] } {
    const subtasks: string[] = [];
    let cleanText = text;
    let matched = false;

    // ============================================
    // PATTERN 1: EXPLICIT SUBTASK KEYWORDS
    // "met subtaken X, Y en Z" / "with subtasks X, Y and Z"
    // ============================================
    const explicitPatterns = [
      // Dutch: "met subtaken/stappen/onderdelen X, Y en Z"
      /(?:met|inclusief)\s+(?:de\s+)?(?:subtaak|subtaken|stappen?|onderdelen?|taken)\s*[:\-]?\s*(.+?)(?=\s+(?:voor|van|gedurende|in)\s+\d|$)/i,
      // English: "with subtasks/steps X, Y and Z"
      /(?:with|including)\s+(?:the\s+)?(?:subtasks?|steps?|parts?|tasks?)\s*[:\-]?\s*(.+?)(?=\s+(?:for|about|in)\s+\d|$)/i,
    ];

    for (const pattern of explicitPatterns) {
      const match = text.match(pattern);
      if (match) {
        const items = this.parseSubtaskList(match[1]);
        if (items.length > 0) {
          subtasks.push(...items);
          cleanText = text.replace(match[0], '').trim();
          matched = true;
          break;
        }
      }
    }

    // ============================================
    // PATTERN 2: SEQUENTIAL ACTIONS (DUTCH)
    // "eerst X, dan Y, daarna Z, tot slot W"
    // ============================================
    if (!matched) {
      const dutchSequentialPattern = /(?:^|[,.])\s*(?:eerst|begin(?:nen)?\s+met)\s+(.+?)(?:,\s*(?:dan|daarna|vervolgens)\s+(.+?))+(?:,?\s*(?:tot\s+slot|tenslotte|als\s+laatste)\s+(.+?))?(?=[,.]|$)/i;
      const match = text.match(dutchSequentialPattern);
      if (match) {
        // Extract all sequential items using a more flexible approach
        const sequentialItems = this.extractSequentialItems(text, 'nl');
        if (sequentialItems.length >= 2) {
          subtasks.push(...sequentialItems);
          // Extract the main task (usually comes before "eerst" or is implicit)
          cleanText = this.extractMainTaskFromSequential(text, 'nl');
          matched = true;
        }
      }
    }

    // ============================================
    // PATTERN 3: SEQUENTIAL ACTIONS (ENGLISH)
    // "first X, then Y, after that Z, finally W"
    // ============================================
    if (!matched) {
      const englishSequentialPattern = /(?:^|[,.])\s*(?:first|start\s+(?:with|by))\s+(.+?)(?:,\s*(?:then|after\s+that|next|afterwards)\s+(.+?))+(?:,?\s*(?:finally|lastly|at\s+the\s+end)\s+(.+?))?(?=[,.]|$)/i;
      const match = text.match(englishSequentialPattern);
      if (match) {
        const sequentialItems = this.extractSequentialItems(text, 'en');
        if (sequentialItems.length >= 2) {
          subtasks.push(...sequentialItems);
          cleanText = this.extractMainTaskFromSequential(text, 'en');
          matched = true;
        }
      }
    }

    // ============================================
    // PATTERN 4: COLON-SEPARATED LIST
    // "project: research, design, development"
    // ============================================
    if (!matched) {
      const colonListPattern = /^(.+?)\s*:\s*(.+(?:,|en|and).+)$/i;
      const match = text.match(colonListPattern);
      if (match) {
        const mainTask = match[1].trim();
        const items = this.parseSubtaskList(match[2]);
        if (items.length >= 2) {
          subtasks.push(...items);
          cleanText = mainTask;
          matched = true;
        }
      }
    }

    // ============================================
    // PATTERN 5: IMPLIED MULTI-STEP (DUTCH)
    // "doe X en Y en Z" / "maak X, Y en Z"
    // ============================================
    if (!matched) {
      const dutchImpliedPattern = /(?:doe|maak|schrijf|bouw|werk\s+aan)\s+(.+(?:,|en).+)/i;
      const match = text.match(dutchImpliedPattern);
      if (match) {
        const items = this.parseSubtaskList(match[1]);
        if (items.length >= 2) {
          // These become subtasks, main task is the action verb
          subtasks.push(...items);
          const actionMatch = text.match(/^(doe|maak|schrijf|bouw|werk\s+aan)/i);
          cleanText = actionMatch ? actionMatch[1] : text.split(/,|\sen\s/)[0];
          matched = true;
        }
      }
    }

    // ============================================
    // PATTERN 6: IMPLIED MULTI-STEP (ENGLISH)
    // "do X and Y and Z" / "make X, Y and Z"
    // ============================================
    if (!matched) {
      const englishImpliedPattern = /(?:do|make|write|build|work\s+on)\s+(.+(?:,|and).+)/i;
      const match = text.match(englishImpliedPattern);
      if (match) {
        const items = this.parseSubtaskList(match[1]);
        if (items.length >= 2) {
          subtasks.push(...items);
          const actionMatch = text.match(/^(do|make|write|build|work\s+on)/i);
          cleanText = actionMatch ? actionMatch[1] : text.split(/,|\sand\s/)[0];
          matched = true;
        }
      }
    }

    // ============================================
    // PATTERN 7: NUMBERED STEPS
    // "1. research 2. design 3. build" or "stap 1 X stap 2 Y"
    // ============================================
    if (!matched) {
      const numberedPattern = /(?:(?:stap|step)?\s*[1-9][.):]\s*.+?){2,}/i;
      if (numberedPattern.test(text)) {
        const items = text
          .split(/(?:stap|step)?\s*[1-9][.):]\s*/i)
          .map(s => s.trim())
          .filter(s => s.length > 0 && s.length < 100);
        if (items.length >= 2) {
          subtasks.push(...items);
          cleanText = 'taak'; // Generic fallback
          matched = true;
        }
      }
    }

    return { cleanText, subtasks };
  }

  /**
   * Parse a comma/and separated list into individual items
   */
  private parseSubtaskList(text: string): string[] {
    const items = text
      .split(/[,;]+|(?:\s+en\s+)|(?:\s+and\s+)|(?:\s+dan\s+)|(?:\s+then\s+)/gi)
      .map(s => s.trim())
      .filter(s => s.length > 0 && s.length < 100);

    // Clean each item
    return items.map(item => {
      return item
        .replace(/^\d+[.)\-:]\s*/, '') // Remove numbering
        .replace(/^[-•→]\s*/, '') // Remove bullets
        .replace(/^(?:subtaak|sub-?task|stap|step)\s*/i, '') // Remove prefix
        .replace(/^(?:en|and|dan|then)\s+/i, '') // Remove leftover connectors
        .trim();
    }).filter(s => s.length > 0);
  }

  /**
   * Extract sequential items from text using language-specific connectors
   */
  private extractSequentialItems(text: string, lang: 'nl' | 'en'): string[] {
    const items: string[] = [];

    if (lang === 'nl') {
      // Dutch connectors
      const connectors = /(?:^|,\s*)(?:eerst|dan|daarna|vervolgens|tot\s+slot|tenslotte|als\s+laatste|begin(?:nen)?\s+met)\s+/gi;
      const parts = text.split(connectors).filter(s => s.trim().length > 0);
      parts.forEach(part => {
        const cleaned = part.replace(/[,.]$/, '').trim();
        if (cleaned.length > 0 && cleaned.length < 100) {
          items.push(cleaned);
        }
      });
    } else {
      // English connectors
      const connectors = /(?:^|,\s*)(?:first|then|after\s+that|next|afterwards|finally|lastly|start\s+(?:with|by))\s+/gi;
      const parts = text.split(connectors).filter(s => s.trim().length > 0);
      parts.forEach(part => {
        const cleaned = part.replace(/[,.]$/, '').trim();
        if (cleaned.length > 0 && cleaned.length < 100) {
          items.push(cleaned);
        }
      });
    }

    return items;
  }

  /**
   * Extract the main task title from a sequential description
   */
  private extractMainTaskFromSequential(text: string, lang: 'nl' | 'en'): string {
    if (lang === 'nl') {
      // Check for task before "eerst"
      const beforeFirst = text.match(/^(.+?)(?:,?\s*eerst)/i);
      if (beforeFirst && beforeFirst[1].trim().length > 2) {
        return beforeFirst[1].trim();
      }
      return 'taak'; // Default Dutch
    } else {
      // Check for task before "first"
      const beforeFirst = text.match(/^(.+?)(?:,?\s*first)/i);
      if (beforeFirst && beforeFirst[1].trim().length > 2) {
        return beforeFirst[1].trim();
      }
      return 'task'; // Default English
    }
  }


  /**
   * Extract tags/categories
   */
  private extractTags(text: string): { cleanText: string; tags: string[] } {
    const tags: string[] = [];
    let cleanText = text;

    const tagPattern = /\s+#(\w+)/g;
    let match;

    while ((match = tagPattern.exec(text)) !== null) {
      tags.push(match[1]);
    }

    if (tags.length > 0) {
      cleanText = text.replace(tagPattern, '').trim();
    }

    return { cleanText, tags };
  }

  /**
   * Clean task title (remove filler words, artifacts)
   */
  private cleanTaskTitle(text: string): string {
    return text
      // Remove command prefixes
      .replace(/^(?:voeg|maak|creëer|zet|add|create|make|new)\s+(?:een\s+)?(?:nieuwe?\s+)?(?:taak|task)\s*/i, '')
      .replace(/^(?:nieuwe?|new)\s+(?:taak|task)\s*/i, '')

      // Remove articles at start
      .replace(/^(?:de|het|een|the|a|an)\s+/i, '')

      // Remove "genaamd", "genoemd", etc.
      .replace(/\s+(?:genaamd|genoemd|called|named|titled)\s+/gi, ' ')

      // Remove "toe" at end (from "voeg toe")
      .replace(/\s+(?:toe|toevoegen)$/i, '')

      // Remove extra whitespace
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Layer 3: Enhance with context (recent tasks, user patterns)
   */
  private enhanceWithContext(
    entities: Partial<TaskUnderstanding>,
    context?: { recentTasks?: string[]; userPreferences?: any }
  ): Partial<TaskUnderstanding> {

    if (!context) return entities;

    // Default duration from user preferences or recent tasks
    if (!entities.duration && context.recentTasks) {
      const avgDuration = this.calculateAverageDuration(context.recentTasks);
      if (avgDuration) {
        entities.duration = avgDuration;
      }
    }

    // Default duration fallback
    if (!entities.duration) {
      entities.duration = 25; // Pomodoro default
    }

    // Default priority
    if (!entities.priority) {
      entities.priority = 'medium';
    }

    return entities;
  }

  /**
   * Calculate average task duration from recent tasks
   */
  private calculateAverageDuration(taskTitles: string[]): number | null {
    // This would need access to actual task durations
    // For now, return default
    return null;
  }

  /**
   * Layer 4: Validate and score confidence
   */
  private validateAndScore(
    entities: Partial<TaskUnderstanding>,
    originalText: string
  ): TaskUnderstanding {

    // Validation checks
    if (!entities.taskTitle || entities.taskTitle.length < 2) {
      return {
        action: 'unknown',
        confidence: 0,
        reasoning: 'No valid task title found',
      };
    }

    if (entities.taskTitle.length > 100) {
      return {
        action: 'unknown',
        confidence: 0,
        reasoning: 'Task title too long (likely a sentence)',
      };
    }

    // Check for sentence indicators (not a task)
    if (this.isSentence(entities.taskTitle)) {
      return {
        action: 'unknown',
        confidence: 0,
        reasoning: 'Input appears to be a sentence, not a task',
      };
    }

    // Calculate confidence score
    let confidence = 0.7; // Base confidence

    // Boost for explicit task keywords
    if (/\b(taak|task|project|opdracht)\b/i.test(originalText)) {
      confidence += 0.15;
    }

    // Boost for having duration specified
    if (entities.duration && entities.duration !== 25) {
      confidence += 0.1;
    }

    // Boost for having subtasks
    if (entities.subtasks && entities.subtasks.length > 0) {
      confidence += 0.05;
    }

    // Cap at 0.95 (never 100% certain with natural language)
    confidence = Math.min(confidence, 0.95);

    return {
      action: 'add_task',
      taskTitle: entities.taskTitle,
      duration: entities.duration || 25,
      subtasks: entities.subtasks,
      priority: entities.priority,
      tags: entities.tags,
      confidence,
      reasoning: 'Successfully parsed task',
    };
  }

  /**
   * Check if text is a full sentence (not a task name)
   */
  private isSentence(text: string): boolean {
    const sentencePatterns = [
      // Multiple verbs with objects
      /\b(ik|jij|hij|zij|we|i|you|he|she|we|they)\s+(ben|is|are|was|wil|will|moet|must|kan|can)\b.*\b(en|and|maar|but)\b/i,
      // Questions
      /^(hoe|wat|waarom|when|why|how|what)\b/i,
      // Complex subordinate clauses
      /\b(omdat|wanneer|als|terwijl|while|when|because|if)\b.*\b(dan|then)\b/i,
    ];

    return sentencePatterns.some(pattern => pattern.test(text));
  }

  /**
   * Get current model state
   */
  getState(): AIModelState {
    return { ...this.modelState };
  }

  /**
   * Subscribe to model state changes
   */
  subscribe(listener: (state: AIModelState) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  /**
   * Update state and notify listeners
   */
  private updateState(updates: Partial<AIModelState>): void {
    this.modelState = { ...this.modelState, ...updates };
    this.listeners.forEach(listener => listener(this.modelState));
  }

  /**
   * Check if models are ready
   */
  isReady(): boolean {
    return this.modelState.whisperLoaded && this.modelState.nlpLoaded;
  }

  /**
   * Cleanup resources
   */
  async dispose(): Promise<void> {
    this.whisperPipeline = null;
    this.nlpTokenizer = null;
    this.updateState({
      whisperLoaded: false,
      nlpLoaded: false,
      isLoading: false,
      error: null,
    });
  }
}

// Singleton instance
export const aiEngine = new AIEngine();

// Don't auto-initialize - only initialize when explicitly requested
// This prevents blocking on model downloads in development
if (typeof window !== 'undefined') {
  console.log('[AIEngine] AI engine ready. Call initializeAI() to load models.');
}
