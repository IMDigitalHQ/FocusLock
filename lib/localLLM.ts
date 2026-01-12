/**
 * Local LLM Service using WebLLM
 * Runs a small language model entirely in-browser via WebGPU
 * Privacy-first: no data leaves the device
 */

import { CreateMLCEngine, MLCEngine, ChatCompletionMessageParam } from '@mlc-ai/web-llm';

// Phi-3.5-mini: Small, fast, good Dutch support
const MODEL_ID = 'Phi-3.5-mini-instruct-q4f16_1-MLC';

export type LLMLoadingCallback = (progress: number, status: string) => void;

class LocalLLMService {
    private engine: MLCEngine | null = null;
    private initPromise: Promise<void> | null = null;
    private loadingCallback: LLMLoadingCallback | null = null;

    /**
     * Check if the model is loaded and ready
     */
    isReady(): boolean {
        return this.engine !== null;
    }

    /**
     * Check if WebGPU is supported in this browser
     */
    isSupported(): boolean {
        return typeof navigator !== 'undefined' && 'gpu' in navigator;
    }

    /**
     * Set callback for loading progress
     */
    setLoadingCallback(callback: LLMLoadingCallback | null): void {
        this.loadingCallback = callback;
    }

    /**
     * Initialize the LLM engine
     * Model is cached in browser CacheStorage after first download
     */
    async init(): Promise<void> {
        if (this.engine) return;
        if (this.initPromise) return this.initPromise;

        if (!this.isSupported()) {
            console.warn('[LocalLLM] WebGPU not supported in this browser');
            return;
        }

        this.initPromise = this.loadModel();
        await this.initPromise;
    }

    private async loadModel(): Promise<void> {
        try {
            console.log('[LocalLLM] Loading model:', MODEL_ID);

            this.engine = await CreateMLCEngine(MODEL_ID, {
                initProgressCallback: (progress) => {
                    const percent = Math.round(progress.progress * 100);
                    const status = progress.text || 'Loading...';

                    if (this.loadingCallback) {
                        this.loadingCallback(percent, status);
                    }

                    console.log(`[LocalLLM] Loading: ${percent}% - ${status}`);
                },
            });

            console.log('[LocalLLM] Model loaded successfully');
        } catch (error) {
            console.error('[LocalLLM] Failed to load model:', error);
            this.engine = null;
            this.initPromise = null;
            throw error;
        }
    }

    /**
     * Generate a response from the LLM
     * @param systemPrompt - Instructions for the model
     * @param userPrompt - The actual query
     * @returns Generated text or null if not ready
     */
    async generate(systemPrompt: string, userPrompt: string): Promise<string | null> {
        if (!this.engine) {
            console.warn('[LocalLLM] Engine not ready, cannot generate');
            return null;
        }

        try {
            const messages: ChatCompletionMessageParam[] = [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt },
            ];

            const response = await this.engine.chat.completions.create({
                messages,
                max_tokens: 50, // Keep responses short
                temperature: 0.7, // Some creativity but not too random
                top_p: 0.9,
            });

            const text = response.choices[0]?.message?.content || null;
            return text ? this.sanitize(text) : null;
        } catch (error) {
            console.error('[LocalLLM] Generation failed:', error);
            return null;
        }
    }

    /**
     * Sanitize LLM output to ensure it's just one clean sentence
     */
    private sanitize(text: string): string {
        // Take only first sentence
        let sentence = text.split(/[.!?]/)[0].trim();

        // Remove quotes if wrapped
        sentence = sentence.replace(/^["']|["']$/g, '');

        // Ensure it ends with a period (unless it ends with punctuation)
        if (sentence && !sentence.match(/[.!?]$/)) {
            sentence += '.';
        }

        // Limit length
        if (sentence.length > 100) {
            sentence = sentence.substring(0, 97) + '...';
        }

        return sentence;
    }

    /**
     * Unload the model to free memory
     */
    async unload(): Promise<void> {
        if (this.engine) {
            await this.engine.unload();
            this.engine = null;
            this.initPromise = null;
            console.log('[LocalLLM] Model unloaded');
        }
    }
}

export const localLLM = new LocalLLMService();
