import React, { useState, useEffect } from 'react';
import { FaVolumeUp, FaPause } from 'react-icons/fa';

export interface PronunciationButtonProps {
  /** Text to pronounce */
  text: string;
  /** Type of content being pronounced */
  type?: 'word' | 'sentence' | 'general';
  /** Language code (e.g., 'en', 'tr', 'es') - if not provided, uses user's target language */
  language?: string;
  /** Additional context for word pronunciation */
  context?: string;
  /** Size of the button */
  size?: 'sm' | 'md' | 'lg';
  /** Show as minimal button only */
  minimal?: boolean;
  /** Custom tooltip text */
  tooltipText?: string;
  /** Playback speed (0.5 - 2.0) */
  speed?: number;
  /** Button variant */
  variant?: 'ghost' | 'outline' | 'solid';
  /** Color scheme */
  colorScheme?: string;
  /** Disable the button */
  disabled?: boolean;
  /** Callback when pronunciation starts */
  onPlay?: () => void;
  /** Callback when pronunciation ends */
  onEnd?: () => void;
  /** Custom icon */
  icon?: React.ReactElement;
}

export const PronunciationButton: React.FC<PronunciationButtonProps> = ({
  text = '',
  type = 'general',
  language,
  context: _context,
  size = 'md',
  minimal: _minimal = true,
  tooltipText,
  speed = 1.0,
  variant = 'ghost',
  colorScheme = 'blue',
  disabled = false,
  onPlay,
  onEnd,
  icon,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    // Reset playing state if text changes
    if (isPlaying) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
    }
  }, [text]);

  const defaultTooltip = `Listen to pronunciation${type === 'word' ? ` of "${text}"` : ''}${language ? ` in ${language.toUpperCase()}` : ''}`;

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled || !text || !text.trim()) return;

    if (isPlaying) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    if (language) {
      utterance.lang = language;
    }
    utterance.rate = speed;

    utterance.onstart = () => {
      setIsPlaying(true);
      onPlay?.();
    };

    utterance.onend = () => {
      setIsPlaying(false);
      onEnd?.();
    };

    utterance.onerror = (e) => {
      console.error('Speech synthesis error:', e);
      setIsPlaying(false);
    };

    window.speechSynthesis.cancel(); // Stop anything else currently playing
    setTimeout(() => {
      window.speechSynthesis.speak(utterance);
    }, 50);
  };

  const sizeClasses = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12 text-base'
  };

  return (
    <div className="relative inline-flex flex-col items-center group">
      <button
        aria-label={`Play pronunciation of ${text}`}
        onClick={handleClick}
        disabled={disabled}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`flex items-center justify-center rounded-full transition-all duration-200 
          ${sizeClasses[size]} 
          ${disabled ? 'opacity-50 cursor-not-allowed' : 'hover:scale-105 active:scale-95'}
          ${variant === 'solid' ? 'bg-[var(--accent)] text-white hover:bg-[var(--accent)]/90' : 
            variant === 'outline' ? 'border border-[var(--accent)] text-[var(--accent)] hover:bg-[var(--accent)]/10' : 
            'text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--accent)]/10'}`}
      >
        {isPlaying ? <FaPause /> : (icon || <FaVolumeUp />)}
      </button>
      
      {isHovered && !disabled && (
        <div className="absolute bottom-full mb-2 px-2 py-1 bg-gray-800 text-white text-xs rounded shadow-sm whitespace-nowrap z-10 pointer-events-none">
          {tooltipText || defaultTooltip}
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 border-[4px] border-transparent border-t-gray-800"></div>
        </div>
      )}
    </div>
  );
};

export default PronunciationButton;