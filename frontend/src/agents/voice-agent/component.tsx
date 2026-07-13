import React, { useState, useRef, useEffect } from 'react';
import {
  FaMicrophone,
  FaMicrophoneSlash,
  FaPlay,
  FaStop,
  FaPaperPlane,
  FaRobot,
  FaUser,
  FaVolumeUp,
  FaInfoCircle
} from 'react-icons/fa';
import { useVoiceAgent } from './hooks';
import { VoiceAgentStatus, ConversationMessage, VoiceAgentProps } from './types';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';

// --- LIVEKIT IMPORTS ---
import {
  LiveKitRoom,
  RoomAudioRenderer,
  VoiceAssistantControlBar,
  useConnectionState,
  useVoiceAssistant,
} from '@livekit/components-react';
import '@livekit/components-styles'; // Default styling for LiveKit components
import { ConnectionState } from 'livekit-client';
import { apiService } from '../../services/api';

const StatusIndicator: React.FC<{ status: VoiceAgentStatus }> = ({ status }) => {
  const getStatusConfig = (status: VoiceAgentStatus) => {
    switch (status) {
      case 'idle':
        return { bg: 'bg-gray-100 text-gray-700', text: 'Ready to start', icon: <FaMicrophone /> };
      case 'connecting':
        return { bg: 'bg-yellow-100 text-yellow-700', text: 'Connecting...', icon: <div className="w-3 h-3 border-2 border-yellow-500 border-t-transparent rounded-full animate-spin" /> };
      case 'connected':
        return { bg: 'bg-green-100 text-green-700', text: 'Connected', icon: <FaVolumeUp /> };
      case 'listening':
        return { bg: 'bg-blue-100 text-blue-700', text: 'Listening...', icon: <FaMicrophone /> };
      case 'speaking':
        return { bg: 'bg-purple-100 text-purple-700', text: 'Speaking', icon: <FaVolumeUp /> };
      case 'processing':
        return { bg: 'bg-orange-100 text-orange-700', text: 'Processing...', icon: <div className="w-3 h-3 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" /> };
      case 'error':
        return { bg: 'bg-red-100 text-red-700', text: 'Error', icon: <FaMicrophoneSlash /> };
      case 'disconnecting':
        return { bg: 'bg-gray-100 text-gray-700', text: 'Disconnecting...', icon: <div className="w-3 h-3 border-2 border-gray-500 border-t-transparent rounded-full animate-spin" /> };
      default:
        return { bg: 'bg-gray-100 text-gray-700', text: 'Unknown', icon: <FaMicrophone /> };
    }
  };

  const config = getStatusConfig(status);

  return (
    <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider ${config.bg}`}>
      {config.icon}
      <span>{config.text}</span>
    </div>
  );
};

const MessageBubble: React.FC<{ message: ConversationMessage }> = ({ message }) => {
  const isUser = message.type === 'user';

  return (
    <div className={`flex items-start gap-3 w-full ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-green-500 text-white flex items-center justify-center shadow-sm">
          <FaRobot size={14} />
        </div>
      )}

      <div className={`max-w-[75%] px-4 py-3 rounded-2xl ${isUser ? 'bg-blue-500 text-white rounded-tr-sm' : 'bg-[var(--surface-alt)] border border-[var(--border)] text-[var(--foreground)] rounded-tl-sm shadow-sm'}`}>
        <p className="text-[15px] leading-relaxed break-words whitespace-pre-wrap">
          {message.content}
        </p>
        {message.translation && (
          <p className={`text-[13px] leading-relaxed break-words whitespace-pre-wrap mt-2 pt-2 border-t ${isUser ? 'border-blue-400 opacity-90' : 'border-[var(--border)] opacity-80'}`}>
            {message.translation}
          </p>
        )}
        <div className={`text-[11px] mt-1.5 ${isUser ? 'text-blue-100' : 'text-[var(--text-muted)]'}`}>
          {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
      </div>

      {isUser && (
        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center shadow-sm">
          <FaUser size={14} />
        </div>
      )}
    </div>
  );
};

/*
export const VoiceAgent: React.FC<VoiceAgentProps> = ({ config, isOpen, onClose }) => {
  const {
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
  } = useVoiceAgent();

  const [textInput, setTextInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom of conversation
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation]);

  // Auto-start conversation when modal opens
  useEffect(() => {
    if (isOpen && status === 'idle') {
      handleStartConversation();
    }
  }, [isOpen]);

  const handleStartConversation = async () => {
    try {
      await startConversation(config);
    } catch (err) {
      console.error('Failed to start conversation:', err);
    }
  };

  const handleEndConversation = async () => {
    try {
      await endConversation();
      onClose();
    } catch (err) {
      console.error('Failed to end conversation:', err);
    }
  };

  const handleSendMessage = () => {
    if (textInput.trim() && isConnected) {
      sendMessage(textInput.trim());
      setTextInput('');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="xl">
      <div className="flex flex-col h-[80vh] max-h-[800px] overflow-hidden">
        {/* Header */}//
<div className="px-6 py-4 border-b border-[var(--border)] flex justify-between items-center bg-[var(--surface-alt)]">
  <div>
    <h2 className="font-serif text-[20px] font-bold text-[var(--foreground)] tracking-tight">Voice Learning Assistant</h2>
    <p className="text-[13px] text-[var(--text-secondary)] font-medium mt-0.5">{config.listName}</p>
  </div>
  <StatusIndicator status={status} />
</div>

{/* Body */ }
<div className="flex-1 flex flex-col p-6 overflow-hidden bg-white">
  {/* Error Display */}
  {error && (
    <div className="mb-4 flex items-start gap-3 p-3 rounded-lg bg-red-50 border border-red-100 text-red-700 text-sm">
      <FaInfoCircle className="mt-0.5 flex-shrink-0" />
      <p className="flex-1 font-medium">{error}</p>
      <button onClick={clearError} className="px-2 py-0.5 text-xs bg-red-100 hover:bg-red-200 rounded font-bold transition-colors">
        Dismiss
      </button>
    </div>
  )}

  {/* Conversation Display */}
  <div className="flex-1 overflow-y-auto mb-4 border border-[var(--border)] rounded-xl bg-gray-50/50 p-4 custom-scrollbar">
    {conversation.length === 0 && (status === 'idle' || status === 'connected') && (
      <div className="flex flex-col items-center justify-center h-full text-[var(--text-secondary)]">
        <div className="w-16 h-16 rounded-full bg-white border border-[var(--border)] flex items-center justify-center shadow-sm mb-4">
          <FaRobot size={28} className="text-gray-400" />
        </div>
        <p className="font-medium">Start speaking or type a message to begin!</p>
      </div>
    )}

    <div className="flex flex-col gap-5">
      {conversation.map((message) => (
        <MessageBubble key={message.id} message={message} />
      ))}
      <div ref={messagesEndRef} />
    </div>
  </div>

  {/* Text Input */}
  {isConnected && (
    <div className="flex gap-3">
      <button
        onClick={startListening}
        disabled={status === 'listening' || status === 'processing'}
        title="Start Voice Recognition"
        className={`flex items-center justify-center w-12 h-12 rounded-xl transition-all shadow-sm ${status === 'listening'
          ? 'bg-blue-500 text-white animate-pulse'
          : status === 'processing'
            ? 'bg-orange-500 text-white opacity-50 cursor-not-allowed'
            : 'bg-[var(--surface-alt)] border border-[var(--border)] text-[var(--text-secondary)] hover:bg-gray-100 hover:text-[var(--foreground)]'
          }`}
      >
        {status === 'listening' ? <FaMicrophone /> : <FaMicrophoneSlash />}
      </button>

      <input
        value={textInput}
        onChange={(e) => setTextInput(e.target.value)}
        onKeyPress={handleKeyPress}
        placeholder={status === 'listening' ? "Listening..." : "Type a message or click mic to speak..."}
        disabled={status === 'listening'}
        className="flex-1 px-4 py-3 bg-white border border-[var(--border)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/15 focus:border-[var(--accent)] text-[15px] shadow-sm transition-all"
      />
      <button
        onClick={handleSendMessage}
        disabled={!textInput.trim()}
        title="Send message"
        className={`flex items-center justify-center w-12 h-12 rounded-xl transition-all ${textInput.trim()
          ? 'bg-[var(--accent)] text-white hover:bg-[var(--accent)]/90 shadow-sm hover:shadow active:scale-95'
          : 'bg-gray-100 text-gray-400 cursor-not-allowed'
          }`}
      >
        <FaPaperPlane />
      </button>
    </div>
  )}
</div>

{/* Footer */ }
<div className="px-6 py-4 border-t border-[var(--border)] flex justify-between items-center bg-white">
  <div>
    {conversation.length > 0 && (
      <Button variant="ghost" onClick={clearConversation} className="!text-sm text-[var(--text-secondary)]">
        Clear Chat
      </Button>
    )}
  </div>

  <div className="flex items-center gap-3">
    {isConnected && status === 'speaking' && (
      <button
        onClick={interrupt}
        className="px-4 py-2 border border-orange-200 text-orange-600 bg-orange-50 hover:bg-orange-100 rounded-lg text-sm font-bold transition-colors"
      >
        Interrupt
      </button>
    )}

    {!isConnected && (
      <Button
        variant="primary"
        onClick={handleStartConversation}
        disabled={status === 'connecting' || status === 'disconnecting'}
        className="!bg-green-600 hover:!bg-green-700 !border-green-600 !text-sm flex items-center"
      >
        {status === 'connecting' ? (
          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
        ) : (
          <FaPlay className="mr-2" />
        )}
        {status === 'connecting' ? 'Connecting...' : 'Start Chat'}
      </Button>
    )}

    {isConnected && (
      <Button
        variant="secondary"
        onClick={handleEndConversation}
        disabled={status === 'disconnecting'}
        className="!border-red-200 !text-red-600 hover:!bg-red-50 !text-sm flex items-center"
      >
        {status === 'disconnecting' ? (
          <div className="w-4 h-4 border-2 border-red-600 border-t-transparent rounded-full animate-spin mr-2" />
        ) : (
          <FaStop className="mr-2" />
        )}
        {status === 'disconnecting' ? 'Ending...' : 'End Chat'}
      </Button>
    )}
  </div>
</div>
      </div >
    </Modal >
  );
};
*/

// --- NEW LIVEKIT IMPLEMENTATION ---
const LiveKitAgentVisualizer = () => {
  const { state, audioTrack } = useVoiceAssistant();

  // Custom visualizer based on the agent state
  return (
    <div className="flex flex-col items-center justify-center h-64 gap-6">
      <div className={`w-24 h-24 rounded-full border-4 flex items-center justify-center transition-colors duration-500 ${state === 'listening' ? 'border-blue-500 bg-blue-50 shadow-[0_0_30px_rgba(59,130,246,0.3)] animate-pulse' :
        state === 'speaking' ? 'border-purple-500 bg-purple-50 shadow-[0_0_30px_rgba(168,85,247,0.3)]' :
          state === 'thinking' ? 'border-orange-500 bg-orange-50' :
            'border-gray-200 bg-gray-50'
        }`}>
        {state === 'thinking' ? (
          <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
        ) : (
          <FaRobot size={40} className={
            state === 'listening' ? 'text-blue-500' :
              state === 'speaking' ? 'text-purple-500' :
                'text-gray-400'
          } />
        )}
      </div>

      <p className="font-medium text-[var(--text-secondary)] uppercase tracking-widest text-sm">
        {state === 'listening' ? 'Listening...' :
          state === 'speaking' ? 'Agent Speaking' :
            state === 'thinking' ? 'Thinking...' :
              'Idle'}
      </p>
    </div>
  );
};

export const VoiceAgent: React.FC<VoiceAgentProps> = ({ config, isOpen, onClose }) => {
  const [connectionDetails, setConnectionDetails] = useState<{ token: string, url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);

  useEffect(() => {
    // Reset connection state when modal closes
    if (!isOpen) {
      setConnectionDetails(null);
      setError(null);
    }
  }, [isOpen]);

  const connectToLiveKit = async () => {
    try {
      setIsConnecting(true);
      setError(null);

      // Call our new backend endpoint to get the LiveKit token
      const response = await apiService.get('/api/voice/token', { params: { listId: config.listId } });
      const { token } = response;

      // The LIVEKIT_URL should ideally come from env, but we can hardcode for the POC or let the user supply it
      // For now, we will use import.meta.env.VITE_LIVEKIT_URL or a placeholder
      const url = import.meta.env.VITE_LIVEKIT_URL || 'wss://wordpecker-rt-i5j9y3t5.livekit.cloud';

      setConnectionDetails({ token, url });
    } catch (err: any) {
      console.error('Failed to get LiveKit token:', err);
      setError('Failed to connect to voice server. Please check your LiveKit credentials.');
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="xl">
      <div className="flex flex-col h-[600px] max-h-[80vh] overflow-hidden bg-white">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--border)] flex justify-between items-center bg-[var(--surface-alt)]">
          <div>
            <h2 className="font-serif text-[20px] font-bold text-[var(--foreground)] tracking-tight">Gemini Live Tutor</h2>
            <p className="text-[13px] text-[var(--text-secondary)] font-medium mt-0.5">{config.listName}</p>
          </div>
          {connectionDetails && (
            <div className="flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-green-100 text-green-700">
              <FaVolumeUp />
              <span>Live</span>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col p-6 overflow-hidden relative" data-lk-theme="default">
          {error && (
            <div className="mb-4 flex items-start gap-3 p-3 rounded-lg bg-red-50 border border-red-100 text-red-700 text-sm">
              <FaInfoCircle className="mt-0.5 flex-shrink-0" />
              <p className="flex-1 font-medium">{error}</p>
            </div>
          )}

          {!connectionDetails ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <div className="w-20 h-20 rounded-2xl bg-[var(--surface-alt)] border border-[var(--border)] flex items-center justify-center shadow-sm mb-6">
                <FaMicrophone size={32} className="text-[var(--text-secondary)]" />
              </div>
              <h3 className="text-xl font-bold mb-2">Native Voice Mode</h3>
              <p className="text-[var(--text-secondary)] max-w-md mb-8">
                Connect directly to Gemini 3.1 Live via WebRTC for ultra-low latency conversational practice. The agent will hear your raw audio and respond instantly.
              </p>
              <Button
                variant="primary"
                onClick={connectToLiveKit}
                disabled={isConnecting}
                className="!bg-blue-600 hover:!bg-blue-700 !px-8"
              >
                {isConnecting ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                ) : (
                  <FaPlay className="mr-2" />
                )}
                {isConnecting ? 'Connecting...' : 'Connect to Agent'}
              </Button>
            </div>
          ) : (
            <LiveKitRoom
              serverUrl={connectionDetails.url}
              token={connectionDetails.token}
              connect={true}
              audio={true}
              video={false}
              className="flex-1 flex flex-col"
            >
              <div className="flex-1 flex items-center justify-center border border-[var(--border)] rounded-xl bg-gray-50/50 p-4">
                <LiveKitAgentVisualizer />
              </div>

              <div className="mt-6">
                <VoiceAssistantControlBar />
              </div>
              <RoomAudioRenderer />
            </LiveKitRoom>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default VoiceAgent;