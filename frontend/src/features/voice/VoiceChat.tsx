import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useToast } from '../../components/ui/Toast';
import {
  FaMicrophone,
  FaTimes,
} from 'react-icons/fa';
import { useVoiceAgent, VoiceAgentConfig, VoiceAgentStatus } from '../../agents';

const globalStyles = `
  @keyframes gentlePulse {
    0%, 100% { transform: scale(1); box-shadow: 0 0 40px rgba(14, 165, 233, 0.15); }
    50% { transform: scale(1.05); box-shadow: 0 0 60px rgba(124, 58, 237, 0.25); }
  }
  @keyframes activeShake {
    0% { transform: scale(1.1) translate(0, 0); box-shadow: 0 0 60px rgba(124, 58, 237, 0.3); }
    25% { transform: scale(1.12) translate(1px, 2px); box-shadow: 0 0 80px rgba(14, 165, 233, 0.4); }
    50% { transform: scale(1.08) translate(-1px, -1px); box-shadow: 0 0 50px rgba(124, 58, 237, 0.3); }
    75% { transform: scale(1.11) translate(-2px, 1px); box-shadow: 0 0 90px rgba(14, 165, 233, 0.45); }
    100% { transform: scale(1.1) translate(0, 0); box-shadow: 0 0 60px rgba(124, 58, 237, 0.3); }
  }
  @keyframes thinkingPulse {
    0%, 100% { transform: scale(1); box-shadow: 0 0 30px rgba(245, 158, 11, 0.2); }
    50% { transform: scale(1.02); box-shadow: 0 0 50px rgba(245, 158, 11, 0.4); }
  }
`;

interface LocationState {
  config: VoiceAgentConfig;
  listName: string;
}

export const VoiceChat: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const state = location.state as LocationState;
  const config = state?.config;

  const {
    status,
    conversation,
    isConnected,
    error,
    startConversation,
    endConversation,
    interrupt,
    clearError,
    startListening,
  } = useVoiceAgent();

  const [hasStartedOnce, setHasStartedOnce] = useState(false);
  const [isStarting, setIsStarting] = useState(false);

  const assistantMessages = useMemo(
    () => conversation.filter((m) => m.type === 'assistant'),
    [conversation]
  );
  
  const lastMessage = assistantMessages.length > 0 
    ? assistantMessages[assistantMessages.length - 1].content 
    : "I'm ready! Tap the microphone to start.";

  useEffect(() => {
    if (error) {
       toast({ title: 'Connection Error', description: error, status: 'error', duration: 4000 });
       clearError();
    }
  }, [error, toast, clearError]);

  if (!config) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-6">
          <p className="text-xl text-red-500 font-bold">Voice chat configuration missing</p>
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 px-6 py-3 rounded-full text-white font-medium bg-blue-500 hover:bg-blue-600 transition-colors"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const handleStartChat = async () => {
    if (isStarting || isConnected || status === 'connecting') return;
    setIsStarting(true);
    if (!hasStartedOnce) setHasStartedOnce(true);
    try {
      await startConversation(config);
    } catch (err) {
      console.error('Failed to start conversation:', err);
    } finally {
      setIsStarting(false);
    }
  };

  const handleEndChat = async () => {
    await endConversation();
    setHasStartedOnce(false);
    navigate(-1);
  };

  const handleMicrophoneClick = () => {
    if (!isConnected) {
      handleStartChat();
    } else if (status === 'speaking') {
      interrupt();
    } else {
      startListening();
    }
  };

  const isSpeaking = status === 'speaking';
  const isListeningActive = status === 'listening';
  const isThinking = status === 'processing';
  
  let animationName = 'gentlePulse 4s ease-in-out infinite';
  if (isSpeaking || isListeningActive) {
      animationName = 'activeShake 1s ease-in-out infinite';
  } else if (isThinking) {
      animationName = 'thinkingPulse 2s ease-in-out infinite';
  }

  let orbBackground = 'linear-gradient(135deg, #0EA5E9, #7C3AED)';
  if (isThinking) {
      orbBackground = 'linear-gradient(135deg, #F59E0B, #F97316)';
  } else if (status === 'connecting' || !isConnected) {
      orbBackground = 'linear-gradient(135deg, #94A3B8, #CBD5E1)';
  }

  const displayStatus = () => {
      if (status === 'connecting' || isStarting) return 'Connecting to server...';
      if (status === 'listening') return 'Listening...';
      if (status === 'processing') return 'Thinking...';
      if (!isConnected) return 'Tap microphone to connect';
      return lastMessage;
  };

  return (
    <>
      <style>{globalStyles}</style>

      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#FAFAFA] overflow-hidden">
        {/* Background Gradients (Light theme) */}
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none" style={{ background: 'radial-gradient(circle at top right, rgba(14, 165, 233, 0.05), transparent 50%), radial-gradient(circle at bottom left, rgba(124, 58, 237, 0.05), transparent 50%)' }} />

        {/* Central Orb Area */}
        <div className="flex-1 flex flex-col items-center justify-center w-full max-w-4xl z-10 p-8">
            <div className="relative mb-16">
              {/* Outer Glow */}
              <div 
                className="absolute inset-0 rounded-full blur-3xl opacity-60"
                style={{
                  background: orbBackground,
                  animation: animationName,
                }}
              />
              {/* Inner Orb */}
              <div 
                  className="relative w-48 h-48 md:w-64 md:h-64 rounded-full flex items-center justify-center transition-all duration-500 overflow-hidden"
                  style={{
                      background: orbBackground,
                      animation: animationName,
                      boxShadow: 'inset -15px -15px 40px rgba(0,0,0,0.15), inset 15px 15px 40px rgba(255,255,255,0.5), 0 20px 40px rgba(0,0,0,0.05)'
                  }}
              >
                {/* 3D Glass Effect Overlay */}
                <div className="absolute inset-0 rounded-full pointer-events-none" style={{ background: 'linear-gradient(135deg, rgba(255,255,255,0.6) 0%, transparent 60%)' }} />
              </div>
            </div>

            <h2 className="text-2xl md:text-3xl font-medium text-gray-800 text-center max-w-2xl transition-all duration-300 leading-relaxed min-h-[80px]">
                {displayStatus()}
            </h2>
        </div>

        {/* Bottom Controls Pill */}
        <div className="mb-12 z-10 flex items-center gap-6 bg-white px-8 py-4 rounded-[40px] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100">
            <button 
                onClick={handleEndChat}
                className="w-14 h-14 flex items-center justify-center rounded-full bg-gray-50 hover:bg-gray-100 text-gray-500 hover:text-gray-700 transition-colors"
                title="Close"
            >
                <FaTimes size={20} />
            </button>
            <button 
                onClick={handleMicrophoneClick}
                disabled={isStarting || status === 'connecting'}
                className="w-16 h-16 flex items-center justify-center rounded-full text-white transition-transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed shadow-md relative"
                style={{
                    background: (isSpeaking || isListeningActive) ? '#0EA5E9' : '#7C3AED',
                }}
                title="Microphone"
            >
                <FaMicrophone size={24} className="relative z-10" />
                {/* Active Mic Glow */}
                {(isSpeaking || isListeningActive) && (
                  <div className="absolute inset-0 rounded-full animate-ping opacity-30" style={{ background: '#0EA5E9' }} />
                )}
            </button>
        </div>
      </div>
    </>
  );
};
