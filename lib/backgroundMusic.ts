/**
 * Background Focus Music Service
 * Manages audio playback during focus sessions
 * Calm, non-distracting, instrumental music only
 */

import { MusicTrack } from '../types';

class BackgroundMusicService {
  private audio: HTMLAudioElement | null = null;
  private currentTrack: MusicTrack | null = null;
  private volume: number = 50; // 0-100

  /**
   * Default music tracks (placeholders - should be replaced with actual audio files)
   * These could be:
   * - Embedded data URLs
   * - Local files in /public/audio/
   * - Or generated tones
   */
  private readonly tracks: MusicTrack[] = [
    {
      id: 'ambient-1',
      name: 'Calm Ambient',
      url: '/audio/ambient-1.mp3',
      duration: 300, // 5 minutes
      isLooping: true,
    },
    {
      id: 'nature-1',
      name: 'Nature Sounds',
      url: '/audio/nature-1.mp3',
      duration: 300,
      isLooping: true,
    },
    {
      id: 'white-noise',
      name: 'White Noise',
      url: '/audio/white-noise.mp3',
      duration: 300,
      isLooping: true,
    },
  ];

  /**
   * Get available music tracks
   */
  getTracks(): MusicTrack[] {
    return this.tracks;
  }

  /**
   * Get currently playing track
   */
  getCurrentTrack(): MusicTrack | null {
    return this.currentTrack;
  }

  /**
   * Start playing a specific track
   */
  async play(trackId: string, volume: number = 50): Promise<void> {
    const track = this.tracks.find((t) => t.id === trackId);
    if (!track) {
      console.warn(`Track not found: ${trackId}`);
      return;
    }

    // Stop current playback if any
    this.stop();

    try {
      this.audio = new Audio(track.url);
      this.audio.loop = track.isLooping;
      this.currentTrack = track;
      this.volume = volume;
      this.audio.volume = volume / 100;

      // Handle playback errors gracefully
      this.audio.addEventListener('error', (e) => {
        console.error('Audio playback error:', e);
        this.currentTrack = null;
      });

      await this.audio.play();
    } catch (error) {
      console.error('Failed to play audio:', error);
      this.currentTrack = null;
    }
  }

  /**
   * Stop playback
   */
  stop(): void {
    if (this.audio) {
      this.audio.pause();
      this.audio.currentTime = 0;
      this.audio = null;
    }
    this.currentTrack = null;
  }

  /**
   * Pause playback (can resume later)
   */
  pause(): void {
    if (this.audio) {
      this.audio.pause();
    }
  }

  /**
   * Resume playback
   */
  resume(): void {
    if (this.audio) {
      this.audio.play().catch(console.error);
    }
  }

  /**
   * Set volume (0-100)
   */
  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(100, volume));
    if (this.audio) {
      this.audio.volume = this.volume / 100;
    }
  }

  /**
   * Get current volume
   */
  getVolume(): number {
    return this.volume;
  }

  /**
   * Check if music is currently playing
   */
  isPlaying(): boolean {
    return this.audio !== null && !this.audio.paused;
  }

  /**
   * Fade out audio over specified duration (ms)
   */
  async fadeOut(durationMs: number = 1000): Promise<void> {
    if (!this.audio) return;

    const startVolume = this.audio.volume;
    const steps = 20;
    const stepDuration = durationMs / steps;
    const volumeStep = startVolume / steps;

    for (let i = 0; i < steps; i++) {
      await new Promise((resolve) => setTimeout(resolve, stepDuration));
      if (this.audio) {
        this.audio.volume = Math.max(0, startVolume - volumeStep * (i + 1));
      }
    }

    this.stop();
  }

  /**
   * Clean up audio resources
   */
  cleanup(): void {
    this.stop();
  }
}

// Export singleton instance
export const backgroundMusic = new BackgroundMusicService();
