/**
 * Local Audio Recorder
 * Records audio from microphone and converts to blob for Whisper AI
 * Fully offline - no Google API dependencies
 */

export interface AudioRecorderOptions {
  onAudioLevel?: (level: number) => void;
  onStateChange?: (state: 'idle' | 'recording' | 'processing') => void;
}

export class AudioRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private stream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private animationFrame: number | null = null;
  private options: AudioRecorderOptions;

  constructor(options: AudioRecorderOptions = {}) {
    this.options = options;
  }

  /**
   * Request microphone permission and prepare for recording
   */
  async initialize(): Promise<void> {
    try {
      console.log('[AudioRecorder] Requesting microphone access...');

      // Request microphone with optimal settings for speech
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1, // Mono is fine for speech
          sampleRate: 16000, // Whisper works best with 16kHz
        },
      });

      console.log('[AudioRecorder] Microphone access granted');

      // Setup audio context for volume monitoring
      this.audioContext = new AudioContext({ sampleRate: 16000 });
      const source = this.audioContext.createMediaStreamSource(this.stream);
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 256;
      source.connect(this.analyser);

      // Setup MediaRecorder
      const mimeTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/ogg;codecs=opus',
        'audio/mp4',
      ];

      let selectedMimeType = '';
      for (const mimeType of mimeTypes) {
        if (MediaRecorder.isTypeSupported(mimeType)) {
          selectedMimeType = mimeType;
          break;
        }
      }

      console.log('[AudioRecorder] Using MIME type:', selectedMimeType);

      this.mediaRecorder = new MediaRecorder(this.stream, {
        mimeType: selectedMimeType,
      });

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.audioChunks.push(event.data);
        }
      };

    } catch (error) {
      console.error('[AudioRecorder] Failed to initialize:', error);
      throw error;
    }
  }

  /**
   * Start recording audio
   */
  startRecording(): void {
    if (!this.mediaRecorder) {
      throw new Error('AudioRecorder not initialized. Call initialize() first.');
    }

    if (this.mediaRecorder.state === 'recording') {
      console.warn('[AudioRecorder] Already recording');
      return;
    }

    console.log('[AudioRecorder] Starting recording...');
    this.audioChunks = [];
    this.mediaRecorder.start();
    this.options.onStateChange?.('recording');

    // Start audio level monitoring
    this.startAudioLevelMonitoring();
  }

  /**
   * Stop recording and return audio blob
   */
  async stopRecording(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder) {
        reject(new Error('AudioRecorder not initialized'));
        return;
      }

      if (this.mediaRecorder.state === 'inactive') {
        console.warn('[AudioRecorder] Not recording');
        resolve(new Blob([]));
        return;
      }

      console.log('[AudioRecorder] Stopping recording...');

      this.mediaRecorder.onstop = () => {
        const audioBlob = new Blob(this.audioChunks, { type: this.mediaRecorder!.mimeType });
        console.log('[AudioRecorder] Recording stopped, blob size:', audioBlob.size, 'bytes');
        this.options.onStateChange?.('processing');
        resolve(audioBlob);
      };

      this.mediaRecorder.stop();
      this.stopAudioLevelMonitoring();
    });
  }

  /**
   * Monitor audio levels for visual feedback
   */
  private startAudioLevelMonitoring(): void {
    if (!this.analyser) return;

    const bufferLength = this.analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const monitor = () => {
      if (!this.analyser) return;

      this.analyser.getByteFrequencyData(dataArray);

      // Calculate average volume
      const average = dataArray.reduce((a, b) => a + b, 0) / bufferLength;
      const normalizedLevel = average / 255; // 0-1

      this.options.onAudioLevel?.(normalizedLevel);

      this.animationFrame = requestAnimationFrame(monitor);
    };

    monitor();
  }

  /**
   * Stop audio level monitoring
   */
  private stopAudioLevelMonitoring(): void {
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }
    this.options.onAudioLevel?.(0);
  }

  /**
   * Check if currently recording
   */
  isRecording(): boolean {
    return this.mediaRecorder?.state === 'recording';
  }

  /**
   * Get current audio level (0-1)
   */
  getCurrentLevel(): number {
    if (!this.analyser) return 0;

    const bufferLength = this.analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    this.analyser.getByteFrequencyData(dataArray);

    const average = dataArray.reduce((a, b) => a + b, 0) / bufferLength;
    return average / 255;
  }

  /**
   * Cleanup resources
   */
  dispose(): void {
    console.log('[AudioRecorder] Disposing...');

    this.stopAudioLevelMonitoring();

    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.stop();
    }

    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }

    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close();
      this.audioContext = null;
    }

    this.mediaRecorder = null;
    this.analyser = null;
    this.audioChunks = [];
    this.options.onStateChange?.('idle');
  }
}

/**
 * Convert audio blob to format suitable for Whisper
 * Whisper expects 16kHz mono PCM audio
 */
export async function convertAudioForWhisper(blob: Blob): Promise<Float32Array> {
  const audioContext = new AudioContext({ sampleRate: 16000 });

  try {
    // Convert blob to array buffer
    const arrayBuffer = await blob.arrayBuffer();

    // Decode audio data
    const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

    console.log('[AudioRecorder] Audio decoded:', {
      duration: audioBuffer.duration,
      sampleRate: audioBuffer.sampleRate,
      channels: audioBuffer.numberOfChannels,
    });

    // Get mono channel data
    const channelData = audioBuffer.getChannelData(0);

    // Resample to 16kHz if needed
    if (audioBuffer.sampleRate !== 16000) {
      console.log('[AudioRecorder] Resampling from', audioBuffer.sampleRate, 'to 16000 Hz');
      // Simple resampling (for production, use a proper resampler)
      const ratio = audioBuffer.sampleRate / 16000;
      const newLength = Math.floor(channelData.length / ratio);
      const resampled = new Float32Array(newLength);

      for (let i = 0; i < newLength; i++) {
        const index = Math.floor(i * ratio);
        resampled[i] = channelData[index];
      }

      await audioContext.close();
      return resampled;
    }

    await audioContext.close();
    return channelData;

  } catch (error) {
    await audioContext.close();
    throw error;
  }
}

/**
 * Helper: Create a simple audio recorder with callbacks
 */
export function createAudioRecorder(callbacks?: AudioRecorderOptions): AudioRecorder {
  return new AudioRecorder(callbacks);
}
