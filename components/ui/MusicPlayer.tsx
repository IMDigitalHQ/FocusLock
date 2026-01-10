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
  const tracks = backgroundMusic.getTracks();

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
      // Start playing the selected or first available track
      if (tracks.length > 0) {
        const trackToPlay = currentTrack || tracks[0].id;
        backgroundMusic.play(trackToPlay, musicVolume).catch(console.error);
        setIsPlaying(true);
        setCurrentTrack(trackToPlay);
      }
    }
  };

  const handleTrackChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const newTrackId = e.target.value;
    setCurrentTrack(newTrackId);

    // If currently playing, switch to new track
    if (isPlaying) {
      backgroundMusic.play(newTrackId, musicVolume).catch(console.error);
    }
  };

  const handleVolumeChange = (e: ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseInt(e.target.value, 10);
    setMusicVolume(newVolume);
    backgroundMusic.setVolume(newVolume);
  };

  if (!musicEnabled) {
    return null;
  }

  const currentTrackName = tracks.find(t => t.id === currentTrack)?.name || tracks[0]?.name || '';

  return (
    <div className={`bg-gradient-to-br from-zinc-800 to-zinc-900 border border-zinc-700/50 rounded-2xl p-5 shadow-lg ${className}`}>
      {/* Play Button & Track Info */}
      <div className="flex items-center gap-4 mb-5">
        <button
          onClick={togglePlay}
          className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-300 flex-shrink-0 shadow-md
            ${isPlaying
              ? 'bg-gradient-to-br from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 ring-2 ring-blue-400/50'
              : 'bg-gradient-to-br from-zinc-700 to-zinc-800 hover:from-zinc-600 hover:to-zinc-700'
            }`}
          aria-label={isPlaying ? (t?.music?.pause || 'Pause') : (t?.music?.play || 'Play')}
        >
          {isPlaying ? (
            <Pause className="w-5 h-5 text-white" />
          ) : (
            <Play className="w-5 h-5 text-white ml-0.5" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className="text-xs text-zinc-500 uppercase tracking-wider mb-1">
            {isPlaying ? (t?.music?.nowPlaying || 'Now Playing') : (t?.music?.paused || 'Paused')}
          </div>
          <div className="text-sm font-medium text-zinc-200 truncate">
            {currentTrackName}
          </div>
        </div>
      </div>

      {/* Track Selector */}
      <div className="mb-5">
        <label className="text-xs text-zinc-500 uppercase tracking-wider mb-2 block">
          {t?.music?.selectTrack || 'Select Track'}
        </label>
        <div className="relative">
          <Volume2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
          <select
            value={currentTrack || tracks[0]?.id || ''}
            onChange={handleTrackChange}
            className="w-full pl-10 pr-3 py-2.5 bg-zinc-800/50 border border-zinc-700 rounded-xl text-sm text-zinc-300 
                     focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 transition-all
                     hover:bg-zinc-800/70 cursor-pointer"
          >
            {tracks.map((track) => (
              <option key={track.id} value={track.id} className="bg-zinc-800">
                {track.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Volume Control */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs text-zinc-500 uppercase tracking-wider">
            {t?.music?.volume || 'Volume'}
          </label>
          <span className="text-xs font-mono text-zinc-400 bg-zinc-800/50 px-2 py-0.5 rounded-md">
            {musicVolume}%
          </span>
        </div>
        <div className="flex items-center gap-3">
          <VolumeX className="w-4 h-4 text-zinc-500 flex-shrink-0" />
          <div className="flex-1 relative">
            <input
              type="range"
              min="0"
              max="100"
              value={musicVolume}
              onChange={handleVolumeChange}
              className="w-full h-2 bg-zinc-800 rounded-full appearance-none cursor-pointer
                       [&::-webkit-slider-thumb]:appearance-none
                       [&::-webkit-slider-thumb]:w-4
                       [&::-webkit-slider-thumb]:h-4
                       [&::-webkit-slider-thumb]:rounded-full
                       [&::-webkit-slider-thumb]:bg-gradient-to-br
                       [&::-webkit-slider-thumb]:from-blue-400
                       [&::-webkit-slider-thumb]:to-blue-500
                       [&::-webkit-slider-thumb]:cursor-pointer
                       [&::-webkit-slider-thumb]:shadow-md
                       [&::-webkit-slider-thumb]:hover:shadow-lg
                       [&::-webkit-slider-thumb]:transition-all
                       [&::-moz-range-thumb]:w-4
                       [&::-moz-range-thumb]:h-4
                       [&::-moz-range-thumb]:rounded-full
                       [&::-moz-range-thumb]:bg-gradient-to-br
                       [&::-moz-range-thumb]:from-blue-400
                       [&::-moz-range-thumb]:to-blue-500
                       [&::-moz-range-thumb]:border-0
                       [&::-moz-range-thumb]:cursor-pointer
                       [&::-moz-range-thumb]:shadow-md"
              style={{
                background: `linear-gradient(to right, rgb(59, 130, 246) 0%, rgb(59, 130, 246) ${musicVolume}%, rgb(39, 39, 42) ${musicVolume}%, rgb(39, 39, 42) 100%)`
              }}
            />
          </div>
          <Volume2 className="w-4 h-4 text-zinc-500 flex-shrink-0" />
        </div>
      </div>
    </div>
  );
}
