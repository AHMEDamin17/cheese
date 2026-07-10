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
  
  const isConnected = status === 'connected' || status === 'listening' || status === 'speaking' || status === 'processing';

  const addMessage = useCallback((type: 'user' | 'assistant', content: string) => {
    const message: ConversationMessage = {
      id: Date.now().toString(),
      type,
      content,
      timestamp: new Date(),
    };
    setConversation(prev => [...prev, message]);
  }, []);

  const speakText = useCallback((text: string) => {
    if (!synthRef.current) return;
    
    // Stop any ongoing speech
    synthRef.current.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    // Find a good voice (optional, try to match target language if possible)
    
    utterance.onstart = () => {
      setStatus('speaking');
    };
    
    utterance.onend = () => {
      setStatus('connected');
    };
    
    utterance.onerror = (e) => {
      console.error('Speech synthesis error', e);
      setStatus('connected');
    };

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
      
      // Initialize Speech Recognition
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      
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
      
      recognitionRef.current = null;
      configRef.current = null;
      
      setStatus('idle');
    } catch (err) {
      console.error('Failed to end conversation:', err);
      setError(err instanceof Error ? err.message : 'Failed to end conversation');
      setStatus('error');
    }
  }, []);

  // For the POC, sendMessage acts as a trigger to speak/listen.
  // We'll rename it in functionality to handle sending a typed message or sending a transcript.
  const sendTextToAgent = useCallback(async (text: string) => {
    try {
      if (!isConnected) throw new Error('Not connected');
      
      setStatus('processing');
      addMessage('user', text);
      
      const history = conversation.map(m => ({ role: m.type, content: m.content }));
      
      // Send to our new POC backend chat endpoint
      const response = await apiService.sendChatMessage(text, history, {
        listName: configRef.current?.listName || 'General vocabulary',
      });
      
      if (response.success && response.data.reply) {
        addMessage('assistant', response.data.reply);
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
        if (event.error !== 'aborted') {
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