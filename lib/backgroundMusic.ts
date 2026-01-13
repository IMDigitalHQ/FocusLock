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
   * Available music tracks for focus sessions
   * To add more tracks: place .mp3 files in public/audio/ and add entries here
   */
  private readonly tracks: MusicTrack[] = [
    // Lofi tracks
    {
      id: 'lofi-dozing',
      name: 'Dozing',
      url: '/audio/lofi-dozing.mp3',
      duration: 300,
      isLooping: true,
    },
    {
      id: 'lofi-far-off',
      name: 'Far Off',
      url: '/audio/lofi-far-off.mp3',
      duration: 300,
      isLooping: true,
    },
    {
      id: 'lofi-golden-hour',
      name: 'Golden Hour',
      url: '/audio/lofi-golden-hour.mp3',
      duration: 300,
      isLooping: true,
    },
    {
      id: 'lofi-heading-home',
      name: 'Heading Home',
      url: '/audio/lofi-heading-home.mp3',
      duration: 300,
      isLooping: true,
    },
    {
      id: 'lofi-land-calm',
      name: 'Land Calm',
      url: '/audio/lofi-land-calm.mp3',
      duration: 300,
      isLooping: true,
    },
    {
      id: 'lofi-lanterns',
      name: 'Lanterns',
      url: '/audio/lofi-lanterns.mp3',
      duration: 180,
      isLooping: true,
    },
    {
      id: 'lofi-relatives',
      name: 'Relatives',
      url: '/audio/lofi-relatives.mp3',
      duration: 300,
      isLooping: true,
    },
    {
      id: 'lofi-riverside',
      name: 'Riverside',
      url: '/audio/lofi-riverside.mp3',
      duration: 300,
      isLooping: true,
    },
    {
      id: 'lofi-sea-beams',
      name: 'Sea Beams',
      url: '/audio/lofi-sea-beams.mp3',
      duration: 300,
      isLooping: true,
    },
    {
      id: 'lofi-sleep-cycles',
      name: 'Sleep Cycles',
      url: '/audio/lofi-sleep-cycles.mp3',
      duration: 300,
      isLooping: true,
    },
    {
      id: 'lofi-sleepovers',
      name: 'Sleepovers',
      url: '/audio/lofi-sleepovers.mp3',
      duration: 300,
      isLooping: true,
    },
    // Nature sounds
    {
      id: 'nature-forest-rain',
      name: 'Forest Rain',
      url: '/audio/nature-forest-rain.mp3',
      duration: 360,
      isLooping: true,
    },
    {
      id: 'nature-rain-gentle',
      name: 'Gentle Rain',
      url: '/audio/nature-rain-gentle.mp3',
      duration: 120,
      isLooping: true,
    },
    {
      id: 'nature-rain-relaxing',
      name: 'Relaxing Rain',
      url: '/audio/nature-rain-relaxing.mp3',
      duration: 200,
      isLooping: true,
    },
    {
      id: 'nature-water-stream',
      name: 'Water Stream',
      url: '/audio/nature-water-stream.mp3',
      duration: 180,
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
      console.warn(`Track not found: ${trackId}. Available tracks:`, this.tracks.map(t => t.id));
      return;
    }

    // Stop current playback if any
    this.stop();

    console.log(`Playing track: ${track.name} (${track.url}) at volume ${volume}%`);

    try {
      this.audio = new Audio(track.url);
      this.audio.loop = track.isLooping;
      this.currentTrack = track;
      this.volume = volume;
      this.audio.volume = volume / 100;

      // Handle playback errors gracefully
      this.audio.addEventListener('error', (e) => {
        console.error('Audio playback error for track:', track.name, track.url, e);
        const target = e.target as HTMLAudioElement;
        if (target?.error) {
          console.error('Error code:', target.error.code, 'Message:', target.error.message);
        }
        this.currentTrack = null;
      });

      // Log when playback starts successfully
      this.audio.addEventListener('playing', () => {
        console.log(`Successfully playing: ${track.name}`);
      });

      await this.audio.play();
    } catch (error) {
      console.error('Failed to play audio:', track.name, error);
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
   * Get the audio element for direct manipulation (seek, time display, etc.)
   */
  getAudioElement(): HTMLAudioElement | null {
    return this.audio;
  }

  /**
   * Seek to a specific time in seconds
   */
  seek(time: number): void {
    if (this.audio) {
      this.audio.currentTime = Math.max(0, Math.min(time, this.audio.duration || 0));
    }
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
