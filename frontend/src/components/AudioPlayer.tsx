import React, { useState, useRef, useEffect } from 'react';
import { FaPlay, FaPause, FaVolumeUp, FaRedo } from 'react-icons/fa';
import { useToast } from './ui/Toast';

export interface AudioPlayerProps {
  /** Audio URL to play */
  audioUrl?: string;
  /** Text being pronounced (for accessibility) */
  text?: string;
  /** Size variant of the player */
  size?: 'sm' | 'md' | 'lg';
  /** Show minimal controls only */
  minimal?: boolean;
  /** Show waveform animation */
  showWaveform?: boolean;
  /** Custom loading text */
  loadingText?: string;
  /** Callback when audio starts playing */
  onPlay?: () => void;
  /** Callback when audio pauses */
  onPause?: () => void;
  /** Callback when audio ends */
  onEnd?: () => void;
  /** Callback when audio fails to load */
  onError?: (error: string) => void;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  audioUrl,
  text = 'Audio content',
  size = 'md',
  minimal = false,
  showWaveform = true,
  loadingText = 'Loading audio...',
  onPlay,
  onPause,
  onEnd,
  onError,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [error, setError] = useState<string | null>(null);
  
  const audioRef = useRef<HTMLAudioElement>(null);
  const toast = useToast();

  const sizeClasses = {
    sm: { button: 'w-8 h-8 text-xs', icon: 'text-xs', space: 'space-x-2', text: 'text-xs', padding: 'p-2' },
    md: { button: 'w-10 h-10 text-sm', icon: 'text-sm', space: 'space-x-3', text: 'text-sm', padding: 'p-3' },
    lg: { button: 'w-12 h-12 text-base', icon: 'text-base', space: 'space-x-4', text: 'text-base', padding: 'p-4' },
  };

  const config = sizeClasses[size];

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadStart = () => {
      setIsLoading(true);
      setError(null);
    };

    const handleCanPlay = () => {
      setIsLoading(false);
      setDuration(audio.duration);
    };

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      onEnd?.();
    };

    const handleError = () => {
      setIsLoading(false);
      setIsPlaying(false);
      const errorMessage = 'Failed to load audio';
      setError(errorMessage);
      onError?.(errorMessage);
      
      toast({
        title: 'Audio Error',
        description: errorMessage,
        status: 'error',
        duration: 3000,
      });
    };

    audio.addEventListener('loadstart', handleLoadStart);
    audio.addEventListener('canplay', handleCanPlay);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    return () => {
      audio.removeEventListener('loadstart', handleLoadStart);
      audio.removeEventListener('canplay', handleCanPlay);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
    };
  }, [audioUrl, onEnd, onError, toast]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  const togglePlayPause = async () => {
    if (!audioRef.current || !audioUrl) return;

    try {
      if (isPlaying) {
        await audioRef.current.pause();
        setIsPlaying(false);
        onPause?.();
      } else {
        await audioRef.current.play();
        setIsPlaying(true);
        onPlay?.();
      }
    } catch (err) {
      console.error('Audio playback error:', err);
      setError('Playback failed');
    }
  };

  const replay = () => {
    if (!audioRef.current) return;
    
    audioRef.current.currentTime = 0;
    setCurrentTime(0);
    
    if (!isPlaying) {
      togglePlayPause();
    }
  };

  const formatTime = (seconds: number) => {
    if (isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const renderWaveform = () => {
    if (!showWaveform || minimal) return null;

    return (
      <div className="flex items-center space-x-1 px-2 h-6">
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={i}
            className={`w-[2px] rounded-full transition-all duration-300 ${isPlaying ? 'bg-[var(--accent)] opacity-80' : 'bg-gray-400 opacity-40'}`}
            style={{
              height: `${Math.random() * 20 + 10}px`,
              transform: isPlaying ? 'scaleY(1)' : 'scaleY(0.6)',
              animation: isPlaying ? `waveform 1s ease-in-out infinite` : 'none',
              animationDelay: `${i * 0.1}s`,
            }}
          />
        ))}
      </div>
    );
  };

  if (!audioUrl && !isLoading) {
    return null;
  }

  if (minimal) {
    return (
      <div className="relative inline-flex group">
        {audioUrl && (
          <audio ref={audioRef} src={audioUrl} preload="metadata" />
        )}
        
        <button
          aria-label={`Play pronunciation of ${text}`}
          title={`Play pronunciation: "${text}"`}
          onClick={togglePlayPause}
          disabled={isLoading || error !== null}
          className={`flex items-center justify-center rounded-full transition-all duration-200 
            ${config.button} ${error ? 'text-red-500' : 'text-gray-500 hover:text-[var(--accent)] hover:bg-[var(--accent)]/10 hover:scale-105 active:scale-95 disabled:opacity-50'}`}
        >
          {isLoading ? (
            <div className="w-4 h-4 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
          ) : isPlaying ? (
            <FaPause className={config.icon} />
          ) : (
            <FaVolumeUp className={config.icon} />
          )}
        </button>
      </div>
    );
  }

  return (
    <div className={`bg-white border border-[var(--border)] rounded-xl ${config.padding} shadow-sm max-w-[400px] w-full`}>
      {audioUrl && (
        <audio ref={audioRef} src={audioUrl} preload="metadata" />
      )}

      <div className={`flex flex-col ${config.space}`}>
        {/* Main Controls */}
        <div className="flex justify-between items-center w-full gap-4">
          <div className="flex items-center gap-2">
            <button
              aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
              onClick={togglePlayPause}
              disabled={isLoading || error !== null}
              className={`flex items-center justify-center rounded-full bg-[var(--accent)] text-white hover:bg-[var(--accent)]/90 hover:scale-105 active:scale-95 transition-all disabled:opacity-50 ${config.button}`}
            >
              {isLoading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : isPlaying ? (
                <FaPause className={config.icon} />
              ) : (
                <FaPlay className={`${config.icon} ml-1`} />
              )}
            </button>

            <button
              aria-label="Replay audio"
              onClick={replay}
              disabled={isLoading || error !== null}
              className={`flex items-center justify-center rounded-full text-gray-500 hover:text-[var(--accent)] hover:bg-[var(--accent)]/10 hover:scale-105 active:scale-95 transition-all disabled:opacity-50 ${config.button}`}
            >
              <FaRedo className={config.icon} />
            </button>
          </div>

          <div className="flex-1 flex justify-center">
            {renderWaveform()}
          </div>

          <div className={`${config.text} text-gray-500 min-w-[60px] text-right font-medium tabular-nums`}>
            {isLoading ? '...' : error ? 'Error' : `${formatTime(currentTime)} / ${formatTime(duration)}`}
          </div>
        </div>

        {/* Progress Bar */}
        {duration > 0 && !error && (
          <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
            <div 
              className="bg-[var(--accent)] h-full rounded-full transition-all duration-100" 
              style={{ width: `${(currentTime / duration) * 100}%` }}
            />
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="text-xs text-red-500 text-center font-medium mt-1">
            {error}
          </div>
        )}
      </div>
    </div>
  );
};

export default AudioPlayer;