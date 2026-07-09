import React, { useState, useEffect } from 'react';
import {
  IconButton,
  Tooltip,
  useColorModeValue,
} from '@chakra-ui/react';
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
  text,
  type = 'general',
  language,
  context,
  size = 'md',
  minimal = true,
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
  
  // Theme colors
  const iconColor = useColorModeValue('gray.600', 'gray.400');
  const accentColor = useColorModeValue('blue.500', 'blue.400');

  useEffect(() => {
    // Reset playing state if text changes
    if (isPlaying) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
    }
  }, [text]);

  const defaultTooltip = `Listen to pronunciation${type === 'word' ? ` of "${text}"` : ''}${language ? ` in ${language.toUpperCase()}` : ''}`;

  const handleClick = () => {
    if (disabled || !text.trim()) return;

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
    window.speechSynthesis.speak(utterance);
  };

  return (
    <Tooltip label={tooltipText || defaultTooltip} hasArrow placement="top">
      <IconButton
        aria-label={`Play pronunciation of ${text}`}
        icon={
          isPlaying ? (
            <FaPause />
          ) : (
            icon || <FaVolumeUp />
          )
        }
        size={size}
        variant={variant}
        colorScheme={colorScheme}
        color={iconColor}
        onClick={handleClick}
        isDisabled={disabled}
        _hover={{
          bg: useColorModeValue(`${colorScheme}.50`, `${colorScheme}.900`),
          color: accentColor,
          transform: 'scale(1.05)',
        }}
        _active={{
          transform: 'scale(0.95)',
        }}
        transition="all 0.2s"
      />
    </Tooltip>
  );
};

export default PronunciationButton;