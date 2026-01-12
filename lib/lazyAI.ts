/**
 * Lazy Loading for AI Features
 *
 * This module provides on-demand loading of heavy AI libraries:
 * - @huggingface/transformers (~140MB models)
 * - @mlc-ai/web-llm (~21MB WASM)
 *
 * These are NOT loaded in the main bundle, reducing initial load from 2.3 MB to ~250 KB.
 * Only loaded when user explicitly activates Voice Assistant or AI Coach features.
 */

// Type imports - will not be bundled
import type { AIModelState, TranscriptionResult, TaskUnderstanding } from './aiEngine';

let aiEngineInstance: any | null = null;
let localLLMInstance: any | null = null;

export interface AILoadingProgress {
  stage: 'downloading' | 'initializing' | 'ready';
  percent: number;
  message: string;
}

export type ProgressCallback = (progress: AILoadingProgress) => void;

/**
 * Load AI Engine (Whisper for speech-to-text)
 * First load: ~140MB model download + ~500KB library
 * Subsequent loads: Instant (cached in browser)
 */
export async function loadAIEngine(onProgress?: ProgressCallback): Promise<any> {
  if (aiEngineInstance) {
    return aiEngineInstance;
  }

  try {
    onProgress?.({
      stage: 'downloading',
      percent: 0,
      message: 'Loading AI engine...',
    });

    // Dynamic import - code splitting happens here
    const { aiEngine } = await import('./aiEngine');

    onProgress?.({
      stage: 'initializing',
      percent: 50,
      message: 'Initializing Whisper model...',
    });

    // Initialize the AI models
    await aiEngine.initialize();

    aiEngineInstance = aiEngine;

    onProgress?.({
      stage: 'ready',
      percent: 100,
      message: 'AI engine ready!',
    });

    return aiEngine;
  } catch (error) {
    console.error('[LazyAI] Failed to load AI Engine:', error);
    throw new Error('Failed to load AI features. Please try again.');
  }
}

/**
 * Load Local LLM (Phi-3.5 for coaching messages)
 * First load: ~21MB WASM + model download
 * Subsequent loads: Instant (cached)
 */
export async function loadLocalLLM(onProgress?: ProgressCallback): Promise<any> {
  if (localLLMInstance) {
    return localLLMInstance;
  }

  try {
    onProgress?.({
      stage: 'downloading',
      percent: 0,
      message: 'Loading AI coach...',
    });

    // Dynamic import - code splitting happens here
    const { localLLM } = await import('./localLLM');

    onProgress?.({
      stage: 'initializing',
      percent: 50,
      message: 'Initializing language model...',
    });

    // Initialize the LLM
    await localLLM.init();

    localLLMInstance = localLLM;

    onProgress?.({
      stage: 'ready',
      percent: 100,
      message: 'AI coach ready!',
    });

    return localLLM;
  } catch (error) {
    console.error('[LazyAI] Failed to load Local LLM:', error);
    throw new Error('Failed to load AI coach. Please try again.');
  }
}

/**
 * Load both AI systems in parallel
 */
export async function loadAllAI(onProgress?: ProgressCallback): Promise<{
  aiEngine: any;
  localLLM: any;
}> {
  const [aiEngine, localLLM] = await Promise.all([
    loadAIEngine(onProgress),
    loadLocalLLM(onProgress),
  ]);

  return { aiEngine, localLLM };
}

/**
 * Check if AI Engine is already loaded
 */
export function isAIEngineLoaded(): boolean {
  return aiEngineInstance !== null;
}

/**
 * Check if Local LLM is already loaded
 */
export function isLocalLLMLoaded(): boolean {
  return localLLMInstance !== null;
}

/**
 * Unload AI features to free memory
 */
export async function unloadAI(): Promise<void> {
  if (aiEngineInstance) {
    await aiEngineInstance.dispose();
    aiEngineInstance = null;
  }

  if (localLLMInstance) {
    await localLLMInstance.unload();
    localLLMInstance = null;
  }

  console.log('[LazyAI] AI features unloaded');
}
