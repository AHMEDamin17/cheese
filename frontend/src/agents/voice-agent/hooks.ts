import { useState, useCallback, useRef } from 'react';
import { VoiceAgentConfig, ConversationMessage, VoiceAgentStatus, UseVoiceAgentReturn } from './types';
import { apiService } from '../../services/api';

// Web Speech API interfaces
const SpeechRecognition = typeof window !== 'undefined'
  ? ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)
  : null;

/**
 * Map a target-language value (which may be a code like "fr" OR a full name
 * like "French") to a BCP-47 locale for speech recognition/synthesis.
 */
function toBcp47(value: string | undefined): string {
  const v = (value || '').toLowerCase().trim();
  const byCode: Record<string, string> = {
    en: 'en-US', tr: 'tr-TR', es: 'es-ES', de: 'de-DE', fr: 'fr-FR',
    it: 'it-IT', pt: 'pt-PT', ru: 'ru-RU', ja: 'ja-JP', ko: 'ko-KR',
    zh: 'zh-CN', ar: 'ar-SA', hi: 'hi-IN', nl: 'nl-NL', pl: 'pl-PL', sv: 'sv-SE',
  };
  const byName: Record<string, string> = {
    english: 'en-US', turkish: 'tr-TR', spanish: 'es-ES', german: 'de-DE',
    french: 'fr-FR', italian: 'it-IT', portuguese: 'pt-PT', russian: 'ru-RU',
    japanese: 'ja-JP', korean: 'ko-KR', chinese: 'zh-CN', arabic: 'ar-SA',
    hindi: 'hi-IN', dutch: 'nl-NL', polish: 'pl-PL', swedish: 'sv-SE',
  };
  return byCode[v] || byName[v] || 'en-US';
}

/** 2-letter code for the audio/TTS API (it accepts codes). */
function toLangCode(value: string | undefined): string {
  const bcp = toBcp47(value);
  return bcp.split('-')[0];
}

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
  // AbortControllers for any in-flight network work so interrupt/end can truly cancel.
  const chatAbortRef = useRef<AbortController | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  // Guard so async callbacks don't run after the session was torn down.
  const sessionIdRef = useRef<number>(0);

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

  /** Stop & clear any currently playing audio (TTS + browser synth). */
  const stopAllAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current = null;
    }
    if (synthRef.current) {
      synthRef.current.cancel();
    }
  }, []);

  const speakText = useCallback(async (text: string, sessionToken: number) => {
    // Cancel anything already in flight.
    stopAllAudio();
    if (ttsAbortRef.current) ttsAbortRef.current.abort();
    const ttsAbort = new AbortController();
    ttsAbortRef.current = ttsAbort;

    const languageCode = toLangCode(configRef.current?.userLanguages?.targetLanguage);

    setStatus('speaking');

    try {
      const response = await apiService.generateAudio(text, languageCode, undefined, undefined, ttsAbort.signal);

      // Session torn down or interrupted while we were fetching?
      if (sessionToken !== sessionIdRef.current || ttsAbort.signal.aborted) return;

      if (response && response.success && response.data?.audioUrl) {
        const audio = new Audio(response.data.audioUrl);
        audioRef.current = audio;

        audio.onended = () => {
          if (sessionToken === sessionIdRef.current) setStatus('connected');
        };
        audio.onerror = (e) => {
          console.error('[Voice] Audio playback error:', e);
          if (sessionToken === sessionIdRef.current) fallbackSpeak(text, languageCode, sessionToken);
        };

        await audio.play();
        return;
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || ttsAbort.signal.aborted) return; // intentional
      console.warn('[Voice] Google TTS failed, falling back to browser synthesis:', err);
    }

    if (sessionToken === sessionIdRef.current && !ttsAbort.signal.aborted) {
      fallbackSpeak(text, languageCode, sessionToken);
    }
  }, [stopAllAudio]);

  const fallbackSpeak = useCallback((text: string, bcp47: string, sessionToken: number) => {
    if (!synthRef.current) {
      if (sessionToken === sessionIdRef.current) setStatus('connected');
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = bcp47 || 'en-US';

    const voices = synthRef.current.getVoices();
    const nativeVoice = voices.find(v => v.lang.startsWith(bcp47.split('-')[0]));
    if (nativeVoice) {
      utterance.voice = nativeVoice;
    }

    utterance.onend = () => { if (sessionToken === sessionIdRef.current) setStatus('connected'); };
    utterance.onerror = () => { if (sessionToken === sessionIdRef.current) setStatus('connected'); };
    synthRef.current.speak(utterance);
  }, []);

  const startConversation = useCallback(async (config: VoiceAgentConfig) => {
    if (status === 'connecting' || isConnected) return;

    // Start a new session: bump the token so old async callbacks stop mutating state.
    sessionIdRef.current++;
    const sessionToken = sessionIdRef.current;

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
        stream.getTracks().forEach(track => track.stop());
      } catch (permErr: any) {
        if (permErr?.name === 'NotAllowedError' || permErr?.name === 'PermissionDeniedError') {
          throw new Error(
            'Microphone access was denied. Please click the camera/mic icon in your browser\'s address bar and allow access, then try again.'
          );
        }
        console.warn('[Voice] Microphone not available, starting in text-only mode:', permErr?.message);
        setError('No microphone detected — voice input is unavailable. You can still use the text box below to chat.');
      }

      // Initialize Speech Recognition
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = toBcp47(config.userLanguages?.targetLanguage);

      setStatus('connected');
    } catch (err) {
      if (sessionToken !== sessionIdRef.current) return; // superseded
      console.error('Failed to start conversation:', err);
      setError(err instanceof Error ? err.message : 'Failed to start conversation');
      setStatus('error');
    }
  }, [isConnected, status]);

  const endConversation = useCallback(async () => {
    // Invalidate this session so any in-flight callback becomes a no-op.
    sessionIdRef.current++;

    // Cancel any pending network work.
    if (chatAbortRef.current) { chatAbortRef.current.abort(); chatAbortRef.current = null; }
    if (ttsAbortRef.current) { ttsAbortRef.current.abort(); ttsAbortRef.current = null; }

    try {
      setStatus('disconnecting');

      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch { /* not started */ }
      }
      stopAllAudio();

      recognitionRef.current = null;
      configRef.current = null;

      setStatus('idle');
    } catch (err) {
      console.error('Failed to end conversation:', err);
      setError(err instanceof Error ? err.message : 'Failed to end conversation');
      setStatus('error');
    }
  }, [stopAllAudio]);

  const sendTextToAgent = useCallback(async (text: string) => {
    if (!isConnected) return;

    const sessionToken = sessionIdRef.current;

    // If a previous request is still in flight, cancel it.
    if (chatAbortRef.current) chatAbortRef.current.abort();
    const chatAbort = new AbortController();
    chatAbortRef.current = chatAbort;

    // Stop any audio that's currently playing (e.g. user typed while AI spoke).
    stopAllAudio();

    try {
      setStatus('processing');
      addMessage('user', text);

      const history = conversation.map(m => ({ role: m.type, content: m.content }));

      const response = await apiService.sendChatMessage(text, history, {
        listId: configRef.current?.listId,
        listName: configRef.current?.listName || 'General vocabulary',
        description: configRef.current?.listContext,
        userLanguages: configRef.current?.userLanguages,
      }, chatAbort.signal);

      // Cancelled / superseded — discard the result.
      if (sessionToken !== sessionIdRef.current || chatAbort.signal.aborted) return;

      if (response.success && response.data.reply) {
        if (response.data.targetLanguage && configRef.current?.userLanguages) {
          configRef.current.userLanguages.targetLanguage = response.data.targetLanguage;
        }
        addMessage('assistant', response.data.reply, response.data.translation);
        await speakText(response.data.reply, sessionToken);
      } else {
        throw new Error('Failed to get reply');
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || chatAbort.signal.aborted || sessionToken !== sessionIdRef.current) return;
      console.error('Chat error:', err);
      setError(err instanceof Error ? err.message : 'Chat error');
      setStatus('connected');
    }
  }, [isConnected, conversation, addMessage, speakText, stopAllAudio]);

  const sendMessage = useCallback((message: string) => {
    sendTextToAgent(message);
  }, [sendTextToAgent]);

  const interrupt = useCallback(() => {
    // Cancel in-flight chat + TTS fetches so a late reply can't auto-play.
    if (chatAbortRef.current) { chatAbortRef.current.abort(); chatAbortRef.current = null; }
    if (ttsAbortRef.current) { ttsAbortRef.current.abort(); ttsAbortRef.current = null; }
    stopAllAudio();
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch { /* ignore */ }
    }
    setStatus('connected');
  }, [stopAllAudio]);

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

    const sessionToken = sessionIdRef.current;

    try {
      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (sessionToken === sessionIdRef.current) sendTextToAgent(transcript);
      };

      recognitionRef.current.onstart = () => {
        if (sessionToken === sessionIdRef.current) setStatus('listening');
      };

      recognitionRef.current.onerror = (event: any) => {
        if (sessionToken !== sessionIdRef.current) return;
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
        if (sessionToken !== sessionIdRef.current) return;
        setStatus(prev => (prev === 'listening' ? 'connected' : prev));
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
    startListening,
  } as UseVoiceAgentReturn & { startListening: () => void };
}
