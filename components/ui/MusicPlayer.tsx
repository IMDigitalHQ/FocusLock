/**
 * Music Player Component
 * Full-featured audio player with seek control, time display, and track navigation
 */

import { Volume2, VolumeX, Pause, Play, SkipBack, SkipForward, Shuffle, Repeat, Music } from 'lucide-react';
import { useEffect, useState, useRef, useCallback } from 'react';
import type { ChangeEvent, MouseEvent } from 'react';
import { backgroundMusic } from '../../lib/backgroundMusic';
import { useStore } from '../../store';
import { useLocale } from '../../hooks/useLocale';

interface MusicPlayerProps {
  className?: string;
}

export function MusicPlayer({ className = '' }: MusicPlayerProps) {
  const { t } = useLocale();
  const { musicEnabled, musicVolume, setMusicVolume } = useStore();
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<'off' | 'all' | 'one'>('all');
  const [isLoading, setIsLoading] = useState(false);
  const progressRef = useRef<HTMLDivElement>(null);
  const tracks = backgroundMusic.getTracks();

  // Format time in mm:ss
  const formatTime = (seconds: number): string => {
    if (isNaN(seconds) || !isFinite(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Define getNextTrackId first (before useEffect that needs it)
  const getNextTrackId = useCallback((direction: 'next' | 'prev'): string => {
    const currentIndex = tracks.findIndex(t => t.id === currentTrack);

    if (shuffle) {
      let randomIndex;
      do {
        randomIndex = Math.floor(Math.random() * tracks.length);
      } while (randomIndex === currentIndex && tracks.length > 1);
      return tracks[randomIndex].id;
    }

    if (direction === 'next') {
      const nextIndex = (currentIndex + 1) % tracks.length;
      return tracks[nextIndex].id;
    } else {
      const prevIndex = currentIndex <= 0 ? tracks.length - 1 : currentIndex - 1;
      return tracks[prevIndex].id;
    }
  }, [currentTrack, shuffle, tracks]);

  // handleNext defined before useEffect that uses it
  const handleNext = useCallback(() => {
    if (tracks.length === 0) return;
    const nextTrackId = getNextTrackId('next');
    setCurrentTrack(nextTrackId);
    backgroundMusic.play(nextTrackId, musicVolume).catch(console.error);
  }, [getNextTrackId, musicVolume, tracks.length]);

  // Sync playing state and time with audio element
  useEffect(() => {
    const audio = backgroundMusic.getAudioElement();
    if (!audio) {
      setIsPlaying(backgroundMusic.isPlaying());
      setCurrentTrack(backgroundMusic.getCurrentTrack()?.id || null);
      return;
    }

    const updateTime = () => {
      if (!isSeeking) {
        setCurrentTime(audio.currentTime);
      }
    };

    const updateDuration = () => {
      setDuration(audio.duration || 0);
    };

    const handlePlay = () => {
      setIsPlaying(true);
      setIsLoading(false);
    };

    const handlePause = () => {
      setIsPlaying(false);
    };

    const handleEnded = () => {
      if (repeat === 'one') {
        audio.currentTime = 0;
        audio.play().catch(console.error);
      } else {
        handleNext();
      }
    };

    const handleWaiting = () => setIsLoading(true);
    const handleCanPlay = () => setIsLoading(false);

    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('durationchange', updateDuration);
    audio.addEventListener('loadedmetadata', updateDuration);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('canplay', handleCanPlay);

    // Initial sync
    setCurrentTime(audio.currentTime);
    setDuration(audio.duration || 0);
    setIsPlaying(!audio.paused);

    return () => {
      audio.removeEventListener('timeupdate', updateTime);
      audio.removeEventListener('durationchange', updateDuration);
      audio.removeEventListener('loadedmetadata', updateDuration);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('canplay', handleCanPlay);
    };
  }, [currentTrack, isSeeking, repeat, handleNext]);

  // Poll for audio element if not immediately available
  useEffect(() => {
    const interval = setInterval(() => {
      const audio = backgroundMusic.getAudioElement();
      if (audio) {
        setIsPlaying(!audio.paused);
        setCurrentTrack(backgroundMusic.getCurrentTrack()?.id || null);
      }
    }, 500);

    return () => clearInterval(interval);
  }, []);

  const handlePrev = () => {
    const audio = backgroundMusic.getAudioElement();
    // If more than 3 seconds in, restart current track
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }

    if (tracks.length === 0) return;
    const prevTrackId = getNextTrackId('prev');
    setCurrentTrack(prevTrackId);
    backgroundMusic.play(prevTrackId, musicVolume).catch(console.error);
  };

  const togglePlay = () => {
    if (isPlaying) {
      backgroundMusic.pause();
      setIsPlaying(false);
    } else {
      if (tracks.length > 0) {
        const trackToPlay = currentTrack || tracks[0].id;
        backgroundMusic.play(trackToPlay, musicVolume).catch(console.error);
        setIsPlaying(true);
        setCurrentTrack(trackToPlay);
      }
    }
  };

  const handleSeek = (e: MouseEvent<HTMLDivElement>) => {
    if (!progressRef.current) return;

    const rect = progressRef.current.getBoundingClientRect();
    const percent = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const newTime = percent * duration;

    backgroundMusic.seek(newTime);
    setCurrentTime(newTime);
  };

  const handleSeekStart = (e: MouseEvent<HTMLDivElement>) => {
    setIsSeeking(true);
    handleSeek(e);
  };

  const handleSeekMove = (e: MouseEvent<HTMLDivElement>) => {
    if (isSeeking) {
      handleSeek(e);
    }
  };

  const handleSeekEnd = () => {
    setIsSeeking(false);
  };

  const handleTrackChange = (e: ChangeEvent<HTMLSelectElement>) => {
    const newTrackId = e.target.value;
    setCurrentTrack(newTrackId);
    if (isPlaying) {
      backgroundMusic.play(newTrackId, musicVolume).catch(console.error);
    }
  };

  const handleVolumeChange = (e: ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseInt(e.target.value, 10);
    setMusicVolume(newVolume);
    backgroundMusic.setVolume(newVolume);
  };

  const toggleShuffle = () => setShuffle(!shuffle);

  const toggleRepeat = () => {
    const modes: Array<'off' | 'all' | 'one'> = ['off', 'all', 'one'];
    const currentIndex = modes.indexOf(repeat);
    setRepeat(modes[(currentIndex + 1) % modes.length]);

    // Update loop setting on audio element
    const audio = backgroundMusic.getAudioElement();
    if (audio) {
      audio.loop = repeat === 'one';
    }
  };

  // Early return AFTER all hooks
  if (!musicEnabled) {
    return null;
  }

  const currentTrackData = tracks.find(t => t.id === currentTrack) || tracks[0];
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className={`bg-gradient-to-br from-zinc-800/95 to-zinc-900/95 backdrop-blur-sm border border-zinc-700/50 rounded-2xl p-5 shadow-xl ${className}`}>
      {/* Track Info & Album Art */}
      <div className="flex items-center gap-4 mb-4">
        <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 border border-zinc-700/30 flex items-center justify-center flex-shrink-0 shadow-inner">
          <Music className="w-7 h-7 text-blue-400" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs text-zinc-500 uppercase tracking-wider mb-0.5">
            {isPlaying ? (t?.music?.nowPlaying || 'Now Playing') : (t?.music?.paused || 'Paused')}
          </div>
          <div className="text-sm font-medium text-zinc-100 truncate">
            {currentTrackData?.name || 'Select a track'}
          </div>
          <div className="text-xs text-zinc-500 truncate">
            Focus Music
          </div>
        </div>
      </div>

      {/* Progress Bar with Seek */}
      <div className="mb-3">
        <div
          ref={progressRef}
          className="group relative h-2 bg-zinc-700/50 rounded-full cursor-pointer overflow-hidden"
          onClick={handleSeek}
          onMouseDown={handleSeekStart}
          onMouseMove={handleSeekMove}
          onMouseUp={handleSeekEnd}
          onMouseLeave={handleSeekEnd}
          role="slider"
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          {/* Progress fill */}
          <div
            className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-500 to-blue-400 rounded-full transition-all duration-75"
            style={{ width: `${progress}%` }}
          />
          {/* Seek thumb */}
          <div
            className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 bg-white rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"
            style={{ left: `calc(${progress}% - 7px)` }}
          />
          {/* Loading indicator */}
          {isLoading && (
            <div className="absolute inset-0 bg-zinc-600/50 animate-pulse rounded-full" />
          )}
        </div>
        {/* Time display */}
        <div className="flex justify-between mt-1.5 text-xs font-mono text-zinc-500">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      {/* Main Controls */}
      <div className="flex items-center justify-center gap-3 mb-4">
        {/* Shuffle */}
        <button
          onClick={toggleShuffle}
          className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200
            ${shuffle
              ? 'bg-blue-500/20 text-blue-400 ring-1 ring-blue-500/30'
              : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-700/50'
            }`}
          aria-label="Shuffle"
          title={shuffle ? 'Shuffle on' : 'Shuffle off'}
        >
          <Shuffle className="w-4 h-4" />
        </button>

        {/* Previous */}
        <button
          onClick={handlePrev}
          className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-300 hover:text-white hover:bg-zinc-700/50 transition-all duration-200"
          aria-label="Previous"
        >
          <SkipBack className="w-5 h-5" />
        </button>

        {/* Play/Pause */}
        <button
          onClick={togglePlay}
          className={`w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 shadow-lg
            ${isPlaying
              ? 'bg-gradient-to-br from-blue-500 to-blue-600 hover:from-blue-400 hover:to-blue-500 ring-2 ring-blue-400/30'
              : 'bg-gradient-to-br from-zinc-600 to-zinc-700 hover:from-zinc-500 hover:to-zinc-600'
            }`}
          aria-label={isPlaying ? (t?.music?.pause || 'Pause') : (t?.music?.play || 'Play')}
        >
          {isPlaying ? (
            <Pause className="w-6 h-6 text-white" />
          ) : (
            <Play className="w-6 h-6 text-white ml-0.5" />
          )}
        </button>

        {/* Next */}
        <button
          onClick={handleNext}
          className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-300 hover:text-white hover:bg-zinc-700/50 transition-all duration-200"
          aria-label="Next"
        >
          <SkipForward className="w-5 h-5" />
        </button>

        {/* Repeat */}
        <button
          onClick={toggleRepeat}
          className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 relative
            ${repeat !== 'off'
              ? 'bg-blue-500/20 text-blue-400 ring-1 ring-blue-500/30'
              : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-700/50'
            }`}
          aria-label="Repeat"
          title={repeat === 'off' ? 'Repeat off' : repeat === 'all' ? 'Repeat all' : 'Repeat one'}
        >
          <Repeat className="w-4 h-4" />
          {repeat === 'one' && (
            <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-blue-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center">
              1
            </span>
          )}
        </button>
      </div>

      {/* Track Selector */}
      <div className="mb-4">
        <label className="text-xs text-zinc-500 uppercase tracking-wider mb-2 block">
          {t?.music?.selectTrack || 'Select Track'}
        </label>
        <select
          value={currentTrack || tracks[0]?.id || ''}
          onChange={handleTrackChange}
          className="w-full px-3 py-2.5 bg-zinc-800/60 border border-zinc-700/50 rounded-xl text-sm text-zinc-300 
                   focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40 transition-all
                   hover:bg-zinc-800/80 cursor-pointer"
        >
          {tracks.map((track) => (
            <option key={track.id} value={track.id} className="bg-zinc-800">
              {track.name}
            </option>
          ))}
        </select>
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
          <button
            onClick={() => {
              const newVolume = musicVolume === 0 ? 50 : 0;
              setMusicVolume(newVolume);
              backgroundMusic.setVolume(newVolume);
            }}
            className="p-1.5 rounded-lg hover:bg-zinc-700/50 transition-colors"
            aria-label={musicVolume === 0 ? 'Unmute' : 'Mute'}
          >
            {musicVolume === 0 ? (
              <VolumeX className="w-4 h-4 text-zinc-500" />
            ) : (
              <Volume2 className="w-4 h-4 text-zinc-400" />
            )}
          </button>
          <div className="flex-1 relative">
            <input
              type="range"
              min="0"
              max="100"
              value={musicVolume}
              onChange={handleVolumeChange}
              className="w-full h-2 bg-zinc-700/50 rounded-full appearance-none cursor-pointer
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
                background: `linear-gradient(to right, rgb(59, 130, 246) 0%, rgb(59, 130, 246) ${musicVolume}%, rgb(63, 63, 70, 0.5) ${musicVolume}%, rgb(63, 63, 70, 0.5) 100%)`
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
