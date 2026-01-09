/**
 * Music Player Component
 * Simple background music controls
 * Hidden during active focus, accessible in settings
 */

import { Volume2, VolumeX, Pause, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ChangeEvent } from 'react';
import { backgroundMusic } from '../../lib/backgroundMusic';
import { useStore } from '../../store';
import { useLocale } from '../../hooks/useLocale';

interface MusicPlayerProps {
  className?: string;
}

export function MusicPlayer({ className = '' }: MusicPlayerProps) {
  const { t } = useLocale();
  const { musicEnabled, musicVolume, setMusicEnabled, setMusicVolume } = useStore();
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<string | null>(null);

  // Sync playing state with service
  useEffect(() => {
    setIsPlaying(backgroundMusic.isPlaying());
    setCurrentTrack(backgroundMusic.getCurrentTrack()?.id || null);
  }, [musicEnabled]);

  const togglePlay = () => {
    if (isPlaying) {
      backgroundMusic.pause();
      setIsPlaying(false);
    } else {
      // Start playing the first available track
      const tracks = backgroundMusic.getTracks();
      if (tracks.length > 0) {
        const trackToPlay = currentTrack || tracks[0].id;
        backgroundMusic.play(trackToPlay, musicVolume).catch(console.error);
        setIsPlaying(true);
        setCurrentTrack(trackToPlay);
      }
    }
  };

  const handleVolumeChange = (e: ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseInt(e.target.value, 10);
    setMusicVolume(newVolume);
  };

  if (!musicEnabled) {
    return null;
  }

  return (
    <div className={`bg-zinc-800 border border-zinc-700 rounded-2xl p-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-zinc-400" />
          <span className="text-sm font-light text-zinc-300">
            {t?.music?.title || 'Focus Music'}
          </span>
        </div>
        <button
          onClick={togglePlay}
          className="w-8 h-8 rounded-full bg-zinc-700 hover:bg-zinc-600 flex items-center justify-center transition-colors"
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 text-zinc-300" />
          ) : (
            <Play className="w-4 h-4 text-zinc-300 ml-0.5" />
          )}
        </button>
      </div>

      {/* Volume Control */}
      <div className="flex items-center gap-3">
        <VolumeX className="w-4 h-4 text-zinc-500 flex-shrink-0" />
        <input
          type="range"
          min="0"
          max="100"
          value={musicVolume}
          onChange={handleVolumeChange}
          className="flex-1 h-1 bg-zinc-700 rounded-full appearance-none cursor-pointer
                   [&::-webkit-slider-thumb]:appearance-none
                   [&::-webkit-slider-thumb]:w-3
                   [&::-webkit-slider-thumb]:h-3
                   [&::-webkit-slider-thumb]:rounded-full
                   [&::-webkit-slider-thumb]:bg-zinc-400
                   [&::-webkit-slider-thumb]:cursor-pointer
                   [&::-moz-range-thumb]:w-3
                   [&::-moz-range-thumb]:h-3
                   [&::-moz-range-thumb]:rounded-full
                   [&::-moz-range-thumb]:bg-zinc-400
                   [&::-moz-range-thumb]:border-0
                   [&::-moz-range-thumb]:cursor-pointer"
        />
        <Volume2 className="w-4 h-4 text-zinc-500 flex-shrink-0" />
      </div>

      {/* Volume percentage */}
      <div className="text-xs text-zinc-600 text-center mt-2 font-mono">
        {musicVolume}%
      </div>
    </div>
  );
}
