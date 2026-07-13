import { useState, useCallback, useRef } from 'react';
import { VoiceAgentConfig, ConversationMessage, VoiceAgentStatus, UseVoiceAgentReturn } from './types';
import { apiService } from '../../services/api';

// Web Speech API interfaces
const SpeechRecognition = typeof window !== 'undefined'
  ? ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)
  : null;

export function useVoiceAgent(): UseVoiceAgentReturn {
  const [status, setStatus] = useState<VoiceAgentStatus>('idle');
  const [conversation, setConversation] = useState<ConversationMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  
  const recognitionRef = useRef<any>(null);
  const synthRef = useRef<SpeechSynthesis | null>(
    typeof window !== 'undefined' ? (window.speechSynthesis || null) : null
  );
  const configRef = useRef<VoiceAgentConfig | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isConnected = status === 'connected' || status === 'listening' || status === 'speaking' || status === 'processing';

  const addMessage = useCallback((type: 'user' | 'assistant', content: string, translation?: string) => {
    const message: ConversationMessage = {
      id: Date.now().toString(),
      type,
      content,
      translation,
      timestamp: new Date(),
    };
    setConversation(prev => [...prev, message]);
  }, []);

  const speakText = useCallback(async (text: string) => {
    // Stop any ongoing speech
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (synthRef.current) {
      synthRef.current.cancel();
    }
    
    // Determine language code
    const targetLang = configRef.current?.userLanguages?.targetLanguage?.toLowerCase() || 'en';
    const langCodeMap: Record<string, string> = {
      'french': 'fr', 'spanish': 'es', 'german': 'de', 'italian': 'it',
      'portuguese': 'pt', 'japanese': 'ja', 'korean': 'ko', 'chinese': 'zh',
      'russian': 'ru', 'arabic': 'ar', 'dutch': 'nl', 'english': 'en', 'turkish': 'tr'
    };
    
    let languageCode = targetLang;
    for (const [key, code] of Object.entries(langCodeMap)) {
      if (targetLang === key || new RegExp(`\\b${key}\\b`).test(targetLang)) {
        languageCode = code;
        break;
      }
    }

    setStatus('speaking');

    try {
      // Use high-quality backend audio generation (Google TTS)
      const response = await apiService.generateAudio(text, languageCode);
      
      if (response && response.success && response.data?.audioUrl) {
        const audio = new Audio(response.data.audioUrl);
        audioRef.current = audio;
        
        audio.onended = () => {
          setStatus('connected');
        };
        audio.onerror = (e) => {
          console.error('[Voice] Audio playback error:', e);
          // Fall through to browser synthesis on error
          fallbackSpeak(text, languageCode);
        };
        
        await audio.play();
        return;
      }
    } catch (err) {
      console.warn('[Voice] Google TTS failed, falling back to browser synthesis:', err);
    }
    
    fallbackSpeak(text, languageCode);
  }, []);

  const fallbackSpeak = useCallback((text: string, languageCode: string) => {
    if (!synthRef.current) {
      setStatus('connected');
      return;
    }
    
    const bcp47Map: Record<string, string> = {
      'fr': 'fr-FR', 'es': 'es-ES', 'de': 'de-DE', 'it': 'it-IT',
      'pt': 'pt-PT', 'ja': 'ja-JP', 'ko': 'ko-KR', 'zh': 'zh-CN',
      'ru': 'ru-RU', 'ar': 'ar-SA', 'nl': 'nl-NL', 'en': 'en-US'
    };

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = bcp47Map[languageCode] || 'en-US';
    
    if (utterance.lang) {
      const voices = synthRef.current.getVoices();
      const nativeVoice = voices.find(v => v.lang.startsWith(utterance.lang.split('-')[0]));
      if (nativeVoice) {
        utterance.voice = nativeVoice;
      }
    }
    
    utterance.onend = () => { setStatus('connected'); };
    utterance.onerror = () => { setStatus('connected'); };
    synthRef.current.speak(utterance);
  }, []);

  const startConversation = useCallback(async (config: VoiceAgentConfig) => {
    if (status === 'connecting' || isConnected) return;

    try {
      setStatus('connecting');
      setError(null);
      configRef.current = config;
      setConversation([]);

      if (!SpeechRecognition) {
        throw new Error('Your browser does not support Speech Recognition. Please use Chrome.');
      }

      // Request mic permission upfront so the browser shows the native prompt now,
      // rather than silently failing later when the user taps the mic button.
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        // We only needed the permission — release the tracks immediately.
        stream.getTracks().forEach(track => track.stop());
      } catch (permErr: any) {
        if (permErr?.name === 'NotAllowedError' || permErr?.name === 'PermissionDeniedError') {
          // Hard stop — user actively denied permission, needs manual action.
          throw new Error(
            'Microphone access was denied. Please click the camera/mic icon in your browser\'s address bar and allow access, then try again.'
          );
        }
        // Hardware not found or other device errors — warn but allow text-only mode.
        console.warn('[Voice] Microphone not available, starting in text-only mode:', permErr?.message);
        setError('No microphone detected — voice input is unavailable. You can still use the text box below to chat.');
      }

      // Initialize Speech Recognition
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;

      // Set the correct language for recognition to dramatically improve accuracy
      const targetLang = config.userLanguages?.targetLanguage?.toLowerCase() || 'en';
      const bcp47Map: Record<string, string> = {
        'french': 'fr-FR', 'spanish': 'es-ES', 'german': 'de-DE', 'italian': 'it-IT',
        'portuguese': 'pt-PT', 'japanese': 'ja-JP', 'korean': 'ko-KR', 'chinese': 'zh-CN',
        'russian': 'ru-RU', 'arabic': 'ar-SA', 'dutch': 'nl-NL', 'english': 'en-US', 'turkish': 'tr-TR'
      };
      
      let recognitionLang = 'en-US';
      for (const [key, code] of Object.entries(bcp47Map)) {
        if (targetLang === key || new RegExp(`\\b${key}\\b`).test(targetLang)) {
          recognitionLang = code;
          break;
        }
      }
      recognitionRef.current.lang = recognitionLang;

      // We start connected, waiting for user to speak
      setStatus('connected');

    } catch (err) {
      console.error('Failed to start conversation:', err);
      setError(err instanceof Error ? err.message : 'Failed to start conversation');
      setStatus('error');
    }
  }, [isConnected, status]);

  const endConversation = useCallback(async () => {
    try {
      setStatus('disconnecting');
      
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (synthRef.current) {
        synthRef.current.cancel();
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      
      recognitionRef.current = null;
      configRef.current = null;
      
      setStatus('idle');
    } catch (err) {
      console.error('Failed to end conversation:', err);
      setError(err instanceof Error ? err.message : 'Failed to end conversation');
      setStatus('error');
    }
  }, []);

  const sendTextToAgent = useCallback(async (text: string) => {
    try {
      if (!isConnected) throw new Error('Not connected');
      
      setStatus('processing');
      addMessage('user', text);
      
      const history = conversation.map(m => ({ role: m.type, content: m.content }));
      
      // Send to our new POC backend chat endpoint
      const response = await apiService.sendChatMessage(text, history, {
        listId: configRef.current?.listId,
        listName: configRef.current?.listName || 'General vocabulary',
        description: configRef.current?.listContext,
        userLanguages: configRef.current?.userLanguages,
      });
      
      if (response.success && response.data.reply) {
        // The backend knows the true targetLanguage based on preferences, update config
        if (response.data.targetLanguage && configRef.current?.userLanguages) {
          configRef.current.userLanguages.targetLanguage = response.data.targetLanguage;
        }
        
        addMessage('assistant', response.data.reply, response.data.translation);
        speakText(response.data.reply);
      } else {
        throw new Error('Failed to get reply');
      }
    } catch (err) {
      console.error('Chat error:', err);
      setError(err instanceof Error ? err.message : 'Chat error');
      setStatus('connected');
    }
  }, [isConnected, conversation, addMessage, speakText]);

  const sendMessage = useCallback((message: string) => {
    sendTextToAgent(message);
  }, [sendTextToAgent]);

  const interrupt = useCallback(() => {
    if (synthRef.current) {
      synthRef.current.cancel();
      setStatus('connected');
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setStatus('connected');
    }
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
  }, []);

  const clearError = useCallback(() => {
    setError(null);
    if (status === 'error') setStatus('idle');
  }, [status]);

  const clearConversation = useCallback(() => {
    setConversation([]);
  }, []);

  // Listen helper (this is what the microphone button will call)
  const startListening = useCallback(() => {
    if (!recognitionRef.current) return;
    
    try {
      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        sendTextToAgent(transcript);
      };
      
      recognitionRef.current.onstart = () => {
        setStatus('listening');
      };
      
      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error', event.error);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setError(
            'Microphone access was denied. Please click the camera/mic icon in your browser\'s address bar, allow access, then try again.'
          );
        } else if (event.error !== 'aborted') {
          setError('Microphone error: ' + event.error);
        }
        setStatus('connected');
      };
      
      recognitionRef.current.onend = () => {
        setStatus(prev => {
          if (prev === 'listening') {
            return 'connected';
          }
          return prev;
        });
      };
      
      recognitionRef.current.start();
    } catch (err) {
      console.error('Failed to start listening', err);
    }
  }, [sendTextToAgent]);

  // Expose startListening through the return value
  return {
    status,
    conversation,
    isConnected,
    error,
    startConversation,
    endConversation,
    sendMessage,
    interrupt,
    clearError,
    clearConversation,
    startListening, // Added for UI
  } as UseVoiceAgentReturn & { startListening: () => void };
}